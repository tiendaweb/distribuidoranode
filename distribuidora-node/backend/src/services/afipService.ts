import type { Invoice, Client, AfipConfig } from '@distribuidora/shared';
import { AfipConfigRepository } from '../repositories/afipConfigRepository';

const CBTE_TIPO: Record<string, number> = { a: 1, b: 6, c: 11 };

export class AfipService {
  private configRepo = new AfipConfigRepository();

  async getConfig(): Promise<AfipConfig | null> {
    return this.configRepo.get();
  }

  async testConnection(): Promise<{ ok: boolean; msg: string }> {
    const config = await this.configRepo.get();
    if (!config || !config.habilitado) {
      return { ok: false, msg: 'AFIP no está habilitado en la configuración.' };
    }

    try {
      const Afip = await this.loadAfipSdk(config);
      const puntoVenta = Number(config.punto_venta ?? config.puntoVenta ?? 1);
      await Afip.ElectronicBilling.getLastVoucher(puntoVenta, 11);
      return { ok: true, msg: 'Conexión exitosa con ARCA/AFIP.' };
    } catch (e) {
      return { ok: false, msg: this.cleanError(e instanceof Error ? e.message : String(e)) };
    }
  }

  async authorizeInvoice(invoice: Invoice, client: Client): Promise<Record<string, unknown>> {
    const config = await this.configRepo.get();
    if (!config || !config.habilitado) {
      throw new Error('AFIP no está habilitado en la configuración.');
    }

    const docType = String(invoice.docType ?? invoice.doc_type ?? '').toLowerCase();
    if (!(docType in CBTE_TIPO)) {
      throw new Error(`Tipo de comprobante '${docType}' no soportado para autorización AFIP.`);
    }

    const cbteTipo = CBTE_TIPO[docType];
    const puntoVenta = Number(config.punto_venta ?? config.puntoVenta ?? 1);
    const total = Number(invoice.total ?? 0);

    let impNeto = total;
    let impIva = 0;
    const ivaArray: { Id: number; BaseImp: number; Importe: number }[] = [];

    if (docType === 'a') {
      impNeto = Math.round((total / 1.21) * 100) / 100;
      impIva = Math.round((total - impNeto) * 100) / 100;
      ivaArray.push({ Id: 5, BaseImp: impNeto, Importe: impIva });
    }

    const docStr = String(client.cuit ?? '').replace(/\D/g, '');
    const docLen = docStr.length;
    let docTipo = 99;
    let docNro = 0;

    if (docLen === 11) {
      docTipo = 80;
      docNro = parseInt(docStr, 10);
    } else if (docLen >= 7 && docLen <= 8) {
      docTipo = 96;
      docNro = parseInt(docStr, 10);
    }

    const Afip = await this.loadAfipSdk(config);
    const lastVoucher = await Afip.ElectronicBilling.getLastVoucher(puntoVenta, cbteTipo);
    const cbteNum = lastVoucher + 1;

    const voucherData: Record<string, unknown> = {
      CantReg: 1,
      PtoVta: puntoVenta,
      CbteTipo: cbteTipo,
      Concepto: 1,
      DocTipo: docTipo,
      DocNro: docNro,
      CbteDesde: cbteNum,
      CbteHasta: cbteNum,
      CbteFch: this.formatDate(new Date()),
      ImpTotal: total,
      ImpTotConc: 0,
      ImpNeto: impNeto,
      ImpOpEx: 0,
      ImpIVA: impIva,
      ImpTrib: 0,
      MonId: 'PES',
      MonCotiz: 1,
    };

    if (ivaArray.length > 0) {
      voucherData.Iva = ivaArray;
    }

    const result = await Afip.ElectronicBilling.createVoucher(voucherData);

    return {
      cae: result.CAE,
      cae_vencimiento: result.CAEFchVto,
      caeVencimiento: result.CAEFchVto,
      afip_numero: cbteNum,
      afipNumero: cbteNum,
      afip_punto_venta: puntoVenta,
      afipPuntoVenta: puntoVenta,
      afip_respuesta: JSON.stringify(result),
      afipRespuesta: JSON.stringify(result),
      doc_type: docType,
    };
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  private cleanError(msg: string): string {
    return msg.replace(/<[^>]+>/g, '').trim();
  }

  private async loadAfipSdk(config: AfipConfig): Promise<{
    ElectronicBilling: {
      getLastVoucher: (pv: number, tipo: number) => Promise<number>;
      createVoucher: (data: Record<string, unknown>) => Promise<{ CAE: string; CAEFchVto: string }>;
    };
  }> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const AfipModule = require('@afipsdk/afip.js');
      const Afip = new AfipModule.default({
        CUIT: Number(String(config.cuit ?? '').replace(/\D/g, '')),
        production: (config.entorno ?? 'testing') === 'production',
        cert: config.certificado ?? '',
        key: config.clave_privada ?? config.clavePrivada ?? '',
        access_token: config.access_token ?? config.accessToken ?? '',
      });
      return Afip;
    } catch {
      throw new Error('SDK AFIP no disponible. Instale @afipsdk/afip.js y configure credenciales.');
    }
  }
}
