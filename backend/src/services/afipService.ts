import { X509Certificate } from 'node:crypto';
import { WsaaService, WsfeService, TaxIdType } from 'arca-sdk';
import type { Invoice, Client, AfipConfig } from '@distribuidora/shared';
import { afipDocLetter, allowedDocLetters } from '@distribuidora/shared';
import { AfipConfigRepository } from '../repositories/afipConfigRepository';
import { AfipTicketModel } from '../models';

export interface CertInfo {
  ok: boolean;
  subject?: string;
  issuer?: string;
  validFrom?: string;
  validTo?: string;
  isTest?: boolean;
  error?: string;
}

// ─── Persistencia de Tickets de Acceso (TA) en MongoDB ────────────────────────
// WSAA emite un TA por certificado+servicio, válido hasta 12h.
// Al persistirlo evitamos llamar a WSAA en cada request y el error
// "El CEE ya posee un TA valido para el acceso al WSN solicitado".

interface CachedTicket {
  token: string;
  sign: string;
  generationTime: Date;
  expirationTime: Date;
}

const taStorage = {
  async get(cuit: string, environment: string): Promise<CachedTicket | null> {
    try {
      const doc = await AfipTicketModel.findOne({ key: `${cuit}:${environment}` });
      if (!doc) return null;
      return {
        token: doc.token,
        sign: doc.sign,
        generationTime: doc.generationTime,
        expirationTime: doc.expirationTime,
      };
    } catch {
      return null;
    }
  },
  async save(cuit: string, environment: string, ticket: CachedTicket): Promise<void> {
    try {
      await AfipTicketModel.findOneAndUpdate(
        { key: `${cuit}:${environment}` },
        {
          key: `${cuit}:${environment}`,
          token: ticket.token,
          sign: ticket.sign,
          generationTime: new Date(ticket.generationTime),
          expirationTime: new Date(ticket.expirationTime),
        },
        { upsert: true, new: true }
      );
    } catch { /* silently ignore storage errors */ }
  },
};

// ─── Detección del error "ya posee TA" ────────────────────────────────────────
function isYaPoseeTA(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes('ya posee un TA') || msg.includes('ya posee un ticket');
}

export class AfipService {
  private configRepo = new AfipConfigRepository();

  async getConfig(): Promise<AfipConfig | null> {
    return this.configRepo.get();
  }

  async testConnection(): Promise<{ ok: boolean; msg: string; serverStatus?: unknown }> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) {
      return { ok: false, msg: 'ARCA no está habilitado en la configuración.' };
    }
    try {
      const env = this.resolveEnv(config);
      const serverStatus = await WsfeService.checkStatus(env);
      return { ok: true, msg: 'Servidores ARCA operativos.', serverStatus };
    } catch (e) {
      return { ok: false, msg: this.cleanError(e instanceof Error ? e.message : String(e)) };
    }
  }

  async testConnectionWithCredentials(): Promise<{ ok: boolean; msg: string }> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) {
      return { ok: false, msg: 'ARCA no está habilitado en la configuración.' };
    }
    try {
      const wsfe = await this.buildWsfe(config);
      await wsfe.getPointsOfSale();
      return { ok: true, msg: 'Conexión con credenciales exitosa. Punto de venta verificado.' };
    } catch (e) {
      // "El CEE ya posee un TA valido" = el certificado ES válido y está autorizado.
      // WSAA emitió un TA en una llamada anterior que no pudimos cachear.
      // El TA se almacenará en la próxima sesión exitosa. De momento confirmamos la conexión.
      const errMsg = e instanceof Error ? e.message : String(e);

      // "El CEE ya posee un TA valido" = certificado válido y autorizado; TA activo en ARCA.
      if (isYaPoseeTA(e)) {
        return {
          ok: true,
          msg: 'Certificado verificado y autorizado en ARCA. Ticket de Acceso activo (≤12h). El token se almacenará en el próximo ciclo.',
        };
      }

      // "Sin Resultados: FEParamGetPtosVenta" = autenticación OK.
      // En HOMOLOGACIÓN este método SIEMPRE devuelve "Sin Resultados" aunque el PV
      // exista (comportamiento documentado de AFIP/ARCA): los puntos de venta no se
      // exponen por webservice en testing, hay que facturar con el número directamente.
      // En PRODUCCIÓN sí significa que falta dar de alta el PV (servicio wsfe).
      if (errMsg.includes('Sin Resultados')) {
        const env = this.resolveEnv(config);
        const pv = Number(config.punto_venta ?? config.puntoVenta ?? 1);
        if (env === 'homologacion') {
          return {
            ok: true,
            msg: `Autenticación ARCA exitosa (homologación). AFIP no lista puntos de venta por webservice en homologación — es normal. Podés facturar con el punto de venta ${pv}; la conexión está OK.`,
          };
        }
        return {
          ok: true,
          msg: 'Autenticación ARCA exitosa. Sin puntos de venta configurados — dar de alta en ARCA > Mis Puntos de Venta > Agregar (servicio wsfe) antes de facturar.',
        };
      }

      return { ok: false, msg: this.cleanError(errMsg) };
    }
  }

  async getPointsOfSale(): Promise<unknown[]> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) throw new Error('ARCA no está habilitado.');
    const wsfe = await this.buildWsfe(config);
    return wsfe.getPointsOfSale();
  }

  async authorizeInvoice(invoice: Invoice, client: Client): Promise<Record<string, unknown>> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) {
      throw new Error('ARCA no está habilitado en la configuración.');
    }

    const docType = afipDocLetter(invoice.docType ?? invoice.doc_type);
    if (!docType) {
      const original = String(invoice.docType ?? invoice.doc_type ?? '');
      throw new Error(
        `El comprobante '${original}' no es fiscal (Presupuesto/Pedido) o el tipo es inválido; no se puede autorizar en AFIP. Use Factura A, B o C.`
      );
    }

    // Guard por condición fiscal del emisor: un monotributista/exento solo puede emitir Factura C.
    const allowed = allowedDocLetters(config.tipo_contribuyente ?? config.tipoContribuyente);
    if (!allowed.includes(docType)) {
      const cond = config.tipo_contribuyente ?? config.tipoContribuyente ?? 'Monotributista';
      throw new Error(
        `El emisor (${cond}) solo puede emitir ${allowed.map((l) => 'Factura ' + l.toUpperCase()).join('/')}. ` +
        `Cambiá la condición fiscal del emisor en /admin/arca para emitir Factura ${docType.toUpperCase()}.`
      );
    }

    let wsfe: WsfeService;
    try {
      wsfe = await this.buildWsfe(config);
    } catch (e) {
      if (isYaPoseeTA(e)) {
        // El TA está activo en WSAA pero no tenemos el token en caché.
        // Esto ocurre solo después de un reinicio del servidor dentro de las 12h.
        // El TA se cacheará automáticamente en la próxima sesión exitosa.
        throw new Error(
          'Ticket de ARCA activo pero no disponible en caché. Por favor, esperá unos minutos y volvé a intentar, o reiniciá la sesión ARCA desde /admin/arca.'
        );
      }
      throw e;
    }

    const cuitStr = String(client.cuit ?? '').replace(/\D/g, '');
    const hasCuit = cuitStr.length === 11;

    const invoiceAny = invoice as unknown as Record<string, unknown>;
    const rawItems = (Array.isArray(invoiceAny.items) ? invoiceAny.items : []) as Array<Record<string, unknown>>;
    // vatRate por ítem (alícuota del producto). Para A/B default 21% si no viene; exento = 0. C sin IVA.
    const items = rawItems.map((item) => {
      const rate = item.vatRate ?? item.vat_rate;
      const vatRate = (docType === 'a' || docType === 'b')
        ? (rate === undefined || rate === null ? 21 : Number(rate))
        : undefined;
      return {
        description: String(item.description ?? item.name ?? 'Producto'),
        quantity: Number(item.quantity ?? item.qty ?? 1),
        unitPrice: Number(item.unitPrice ?? item.price ?? 0),
        vatRate,
      };
    });

    let result: { cae: string; caeExpiry: string; receiptNumber?: number; qrUrl?: string };
    if (docType === 'a') {
      // Factura A: comprador Responsable Inscripto con CUIT obligatorio. Precios NETOS (no incluyen IVA).
      if (!hasCuit) {
        throw new Error('Factura A requiere un cliente con CUIT válido (11 dígitos) y condición Responsable Inscripto.');
      }
      const buyer = { docType: TaxIdType.CUIT, docNumber: cuitStr };
      result = await wsfe.issueInvoiceA({ items, buyer, includesVAT: false });
    } else if (docType === 'b') {
      // Factura B: a consumidor final. Precios FINALES (IVA incluido) → includesVAT: true.
      const buyer = hasCuit ? { docType: TaxIdType.CUIT, docNumber: cuitStr } : { docType: TaxIdType.DNI, docNumber: cuitStr || '0' };
      result = await wsfe.issueInvoiceB({ items, buyer, includesVAT: true });
    } else {
      const buyer = hasCuit ? { docType: TaxIdType.CUIT, docNumber: cuitStr } : undefined;
      result = await wsfe.issueInvoiceC({ items, buyer });
    }

    const puntoVenta = Number(config.punto_venta ?? config.puntoVenta ?? 1);
    return {
      cae: result.cae,
      cae_vencimiento: result.caeExpiry,
      caeVencimiento: result.caeExpiry,
      afip_numero: result.receiptNumber,
      afipNumero: result.receiptNumber,
      afip_punto_venta: puntoVenta,
      afipPuntoVenta: puntoVenta,
      qr_url: result.qrUrl ?? '',
      qrUrl: result.qrUrl ?? '',
      doc_type: docType,
    };
  }

  // Devuelve el par certificado/clave del entorno activo.
  // Producción usa los campos *_prod; homologación usa los campos base.
  private resolveCredentials(config: AfipConfig): { cert: string; key: string } {
    const cfg = config as Record<string, unknown>;
    const env = this.resolveEnv(config);
    if (env === 'produccion') {
      const cert = (config.certificado_prod ?? config.certificadoProd ?? '') as string;
      const key  = (config.clave_privada_prod ?? config.clavePrivadaProd ?? '') as string;
      return { cert, key };
    }
    const cert = config.certificado ?? (cfg.cert as string) ?? '';
    const key  = config.clave_privada ?? config.clavePrivada ?? (cfg.key as string) ?? '';
    return { cert, key };
  }

  private async buildWsfe(config: AfipConfig): Promise<WsfeService> {
    const env = this.resolveEnv(config);
    const cuit = String(config.cuit ?? '').replace(/\D/g, '');
    const { cert, key } = this.resolveCredentials(config);
    if (!cert || !key) {
      throw new Error(
        `No hay certificado cargado para el entorno ${env === 'produccion' ? 'producción' : 'homologación'}. Cargalo en /admin/arca.`
      );
    }

    const wsaa = new WsaaService({
      environment: env,
      cuit,
      cert,
      key,
      service: 'wsfe',
      storage: taStorage,
    });

    const ticket = await wsaa.login();

    return new WsfeService({
      environment: env,
      cuit,
      ticket,
      pointOfSale: Number(config.punto_venta ?? config.puntoVenta ?? 1),
    });
  }

  // Inspecciona un certificado PEM y reporta emisor, validez y si es de homologación (test).
  // Si no se pasa PEM, usa el del entorno activo en la config guardada.
  async inspectCert(pem?: string): Promise<CertInfo> {
    let cert = pem;
    if (!cert) {
      const config = await this.configRepo.get();
      if (config) cert = this.resolveCredentials(config).cert;
    }
    return AfipService.parseCert(cert);
  }

  static parseCert(pem?: string): CertInfo {
    const trimmed = String(pem ?? '').trim();
    if (!trimmed) return { ok: false, error: 'No hay certificado cargado.' };
    try {
      const x = new X509Certificate(trimmed);
      const issuer = x.issuer.replace(/\n/g, ', ');
      const subject = x.subject.replace(/\n/g, ', ');
      // Los certificados de homologación los emite "AFIP Computadores Test".
      const isTest = /computadores\s*test/i.test(issuer);
      return {
        ok: true,
        subject,
        issuer,
        validFrom: x.validFrom,
        validTo: x.validTo,
        isTest,
      };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  private resolveEnv(config: AfipConfig): 'produccion' | 'homologacion' {
    return (config.entorno === 'production' || config.entorno === 'produccion')
      ? 'produccion'
      : 'homologacion';
  }

  // Detecta el error de AFIP de certificado del entorno equivocado.
  private isCertUntrusted(msg: string): boolean {
    return /cms\.cert\.untrusted/i.test(msg) || /no emitido por AC de confianza/i.test(msg);
  }

  private cleanError(msg: string): string {
    const clean = msg.replace(/<[^>]+>/g, '').trim();
    if (this.isCertUntrusted(clean)) {
      return 'El certificado no corresponde al entorno seleccionado. En producción usá un certificado generado en "Administración de Certificados Digitales" (no WSASS, que es solo homologación) y autorizá el servicio wsfe en producción. Revisá que el Entorno coincida con el tipo de certificado cargado.';
    }
    return clean;
  }
}
