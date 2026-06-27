/**
 * PDF generation — Facturas y Pedidos
 * Genera un PDF A4 con Original + Duplicado usando jsPDF.
 * Soporta tipos: x (Presupuesto), a, b, c (Facturas AFIP)
 */

import { APP_CONFIG, formatPrice } from './config';
import type { AfipConfig } from '@distribuidora/shared';

const fmt = formatPrice;

const PDF_DOC_TYPES: Record<string, { label: string; letter: string; cod: string | null; showIva: boolean }> = {
  x: { label: 'PRESUPUESTO', letter: 'X', cod: null,         showIva: false },
  a: { label: 'FACTURA',     letter: 'A', cod: 'COD. 001',   showIva: true  },
  b: { label: 'FACTURA',     letter: 'B', cod: 'COD. 006',   showIva: false },
  c: { label: 'FACTURA',     letter: 'C', cod: 'COD. 011',   showIva: false },
};

export interface PdfClient {
  name: string;
  address?: string;
  cuit?: string;
  tax?: string;
}

export interface PdfItem {
  name: string;
  qty: number;
  price: number;
  vatRate?: number;
}

export interface PdfInvoiceData {
  cae?: string;
  cae_vencimiento?: string;
  afip_numero?: number | string;
  afip_punto_venta?: number | string;
  qr_data?: string;
}

function getCurrentDate(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

async function fetchCompanyData(): Promise<Partial<AfipConfig>> {
  try {
    const res = await fetch('/api/afip/config', { credentials: 'include' });
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

let _companyCache: Partial<AfipConfig> | null = null;
let _companyCacheTime = 0;

async function getCompanyData(): Promise<Partial<AfipConfig>> {
  const now = Date.now();
  if (_companyCache && now - _companyCacheTime < 300_000) return _companyCache;
  _companyCache = await fetchCompanyData();
  _companyCacheTime = now;
  return _companyCache;
}

async function generateQRDataURL(text: string): Promise<string | null> {
  try {
    // @ts-expect-error — qrcode loaded from CDN or package
    const QRCode = (await import('qrcode')).default;
    return await QRCode.toDataURL(text, { width: 80, margin: 1 });
  } catch {
    return null;
  }
}

export async function generateInvoicePDF(
  client: PdfClient,
  docType: string,
  items: PdfItem[],
  total: number,
  invoiceId: string | null = null,
  orderNumber: string | number | null = null,
  invoiceData: PdfInvoiceData | null = null
): Promise<void> {
  // @ts-expect-error — jspdf from package
  const { jsPDF } = (await import('jspdf'));
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const typeInfo = PDF_DOC_TYPES[docType] ?? PDF_DOC_TYPES.x;
  const dateStr  = getCurrentDate();
  const isPresup = docType === 'x';

  const cae    = invoiceData?.cae ?? null;
  const caeVto = invoiceData?.cae_vencimiento ?? null;
  const afipNum = invoiceData?.afip_numero ?? null;
  const afipPv  = invoiceData?.afip_punto_venta ?? null;
  const qrUrl   = invoiceData?.qr_data ?? null;

  const company = await getCompanyData();
  const co = {
    name:      ((company.razon_social || APP_CONFIG.APP_NAME) as string).toUpperCase(),
    domicilio: ((company.domicilio_comercial || 'MAYORISTA DE ALIMENTOS - NECOCHEA') as string).toUpperCase(),
    cuit:      company.cuit ?? null,
    iibb:      company.iibb ?? null,
    inicioAct: company.inicio_actividades ?? null,
    cond:      company.tipo_contribuyente ?? null,
  };

  // Número de comprobante
  let numDoc: string;
  if (afipPv && afipNum) {
    numDoc = String(afipPv).padStart(4, '0') + '-' + String(afipNum).padStart(8, '0');
  } else {
    const rawNum = orderNumber
      ? String(orderNumber).padStart(8, '0')
      : invoiceId
        ? invoiceId.slice(-8).padEnd(8, '0')
        : String(Math.floor(Math.random() * 99_999_999)).padStart(8, '0');
    numDoc = `0001-${rawNum}`;
  }

  const showNetPrices = docType === 'a';
  // Factura A: precios netos. Neto = Σ(precio*cant); IVA discriminado por alícuota del ítem.
  const vatByRate: Record<number, number> = {};
  let netFromItems = 0;
  for (const it of items) {
    const base = it.price * it.qty;
    netFromItems += base;
    const rate = it.vatRate ?? 21;
    if (rate > 0) vatByRate[rate] = (vatByRate[rate] ?? 0) + base * rate / 100;
  }
  const ivaFromItems = Object.values(vatByRate).reduce((s, v) => s + v, 0);
  const netAmount = typeInfo.showIva ? netFromItems : total;
  const ivaAmount = typeInfo.showIva ? ivaFromItems : 0;
  // Alícuotas presentes (para discriminar). Si no hay info por ítem, cae a 21%.
  const vatRatesPresent = Object.keys(vatByRate).map(Number).sort((a, b) => b - a);

  let qrImgData: string | null = null;
  if (qrUrl) {
    qrImgData = await generateQRDataURL(qrUrl);
  }

  const lM    = 7;
  const pageW = 196;
  const rEdge = lM + pageW;
  const qX    = lM + 3;
  const dX    = lM + 16;
  const puX   = 152;
  const stX   = 181;

  function drawHalf(oY: number, copyLabel: string) {
    const boxH = 115;

    doc.setDrawColor(0);
    doc.setLineWidth(0.4);
    doc.rect(lM, oY + 4, pageW, boxH);

    // ── Empresa (izquierda) ──────────────────────────────────
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(co.name.substring(0, 40), lM + 3, oY + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(co.domicilio.substring(0, 52), lM + 3, oY + 15);

    const row2 = [];
    if (co.cuit) row2.push(`CUIT: ${co.cuit}`);
    if (co.cond) row2.push(`IVA: ${co.cond}`);
    if (row2.length) { doc.setFontSize(6); doc.text(row2.join('  |  '), lM + 3, oY + 18.5); }

    const row3 = [];
    if (co.iibb) row3.push(`IIBB: ${co.iibb}`);
    if (co.inicioAct) {
      const [y, m, d] = String(co.inicioAct).split('-');
      if (d && m && y) row3.push(`Inicio Actividades: ${d}/${m}/${y}`);
    }
    if (row3.length) { doc.setFontSize(6); doc.text(row3.join('  |  '), lM + 3, oY + 22); }

    // ── Letra central ────────────────────────────────────────
    doc.setLineWidth(0.6);
    doc.rect(92, oY + 4, 26, 18);
    doc.setLineWidth(0.4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.text(typeInfo.letter, 105, oY + 17.5, { align: 'center' });
    if (typeInfo.cod) {
      doc.setFontSize(6);
      doc.setFont('helvetica', 'normal');
      doc.text(typeInfo.cod, 105, oY + 22, { align: 'center' });
    }

    // ── Número y fecha (derecha) ──────────────────────────────
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(typeInfo.label, 121, oY + 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`N°: ${numDoc}`, 121, oY + 14.5);
    doc.text(`FECHA: ${dateStr}`, 121, oY + 18.5);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.5);
    doc.text(copyLabel.toUpperCase(), 121, oY + 22);

    doc.setFont('helvetica', 'normal');
    doc.line(lM, oY + 26.5, rEdge, oY + 26.5);

    // ── Cliente ───────────────────────────────────────────────
    doc.setFontSize(8);
    const col2 = 112;

    doc.setFont('helvetica', 'bold'); doc.text('Cliente:', lM + 3, oY + 30);
    doc.setFont('helvetica', 'normal');
    doc.text((client.name || '').toUpperCase().substring(0, 38), lM + 22, oY + 30);
    doc.setFont('helvetica', 'bold'); doc.text('COND.:', col2, oY + 30);
    doc.setFont('helvetica', 'normal');
    doc.text((isPresup ? '—' : (client.tax || '—')).toUpperCase().substring(0, 15), col2 + 15, oY + 30);

    doc.setFont('helvetica', 'bold'); doc.text('DOMICILIO:', lM + 3, oY + 33);
    doc.setFont('helvetica', 'normal');
    doc.text((client.address || '—').toUpperCase().substring(0, 38), lM + 22, oY + 33);
    doc.setFont('helvetica', 'bold'); doc.text('CUIT:', col2, oY + 33);
    doc.setFont('helvetica', 'normal');
    doc.text(client.cuit || '—', col2 + 15, oY + 33);

    doc.line(lM, oY + 36, rEdge, oY + 36);

    // ── Tabla de ítems ────────────────────────────────────────
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('CANT.',   qX,  oY + 39.5);
    doc.text('DESCRIPCIÓN', dX, oY + 39.5);
    doc.text(showNetPrices ? 'P. NETO' : 'P. UNIT.', puX, oY + 39.5);
    doc.text('SUBTOTAL', stX, oY + 39.5);
    doc.line(lM, oY + 41, rEdge, oY + 41);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const rowH     = 4.5;
    const maxDescW = puX - dX - 4;
    const maxItemY = oY + 100;
    let rowY       = oY + 44.5;

    items.forEach((item) => {
      if (rowY > maxItemY) return;
      const nameLine  = doc.splitTextToSize(String(item.name || '').toUpperCase(), maxDescW)[0] as string;
      const unitPrice = showNetPrices ? item.price / 1.21 : item.price;
      const subtotal  = unitPrice * item.qty;
      doc.text(String(item.qty), qX, rowY);
      doc.text(nameLine,         dX, rowY);
      doc.text(fmt(unitPrice),   puX, rowY);
      doc.text(fmt(subtotal),    stX, rowY);
      rowY += rowH;
    });

    doc.line(lM, oY + 100.5, rEdge, oY + 100.5);

    // ── Totales ───────────────────────────────────────────────
    if (typeInfo.showIva) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      doc.text('NETO GRAVADO:', 140, oY + 102.5); doc.text(fmt(netAmount), stX, oY + 102.5);
      // Discriminar IVA por alícuota (21%, 10,5%, …). Si no hay detalle, mostrar el total de IVA.
      let ivaY = oY + 105;
      const rates = vatRatesPresent.length ? vatRatesPresent : [21];
      for (const r of rates) {
        const amount = vatByRate[r] ?? ivaAmount;
        const label = `IVA ${String(r).replace('.', ',')}%:`;
        doc.text(label, 140, ivaY); doc.text(fmt(amount), stX, ivaY);
        ivaY += 2.5;
      }
      doc.setLineWidth(0.2);
      doc.line(138, ivaY - 0.8, rEdge, ivaY - 0.8);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
      doc.text(`TOTAL: ${fmt(total)}`, 105, ivaY + 1.5, { align: 'center' });
    } else {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
      doc.text(`TOTAL: ${fmt(total)}`, 105, oY + 105.5, { align: 'center' });
    }

    // ── Pie: CAE / leyenda ────────────────────────────────────
    if (cae) {
      const fmtVto = caeVto
        ? String(caeVto).replace(/(\d{4})-?(\d{2})-?(\d{2})/, '$3/$2/$1')
        : '';
      doc.setFont('helvetica', 'bold'); doc.setFontSize(5.5);
      doc.text('COMPROBANTE AUTORIZADO POR ARCA', lM + 3, oY + 110.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(5.5);
      doc.text(`CAE: ${cae}   Vto: ${fmtVto}`, lM + 3, oY + 113);
      if (qrImgData) {
        doc.addImage(qrImgData, 'PNG', rEdge - 20, oY + 108.5, 18, 18);
      }
    } else if (!isPresup) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(5);
      doc.text('PENDIENTE DE AUTORIZACIÓN AFIP/ARCA', lM + 3, oY + 114.5);
    } else {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(5);
      doc.text('DOCUMENTO NO VÁLIDO COMO COMPROBANTE FISCAL. USO INTERNO.', lM + 3, oY + 114.5);
    }
  }

  drawHalf(0,     'ORIGINAL');

  doc.setDrawColor(140);
  doc.setLineDashPattern([2.5, 2.5], 0);
  doc.line(0, 148.5, 210, 148.5);
  doc.setLineDashPattern([], 0);
  doc.setDrawColor(0);

  drawHalf(148.5, 'DUPLICADO');

  const prefix   = isPresup ? 'Presupuesto' : `Factura-${typeInfo.letter}`;
  const safeName = (client.name || 'cliente').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]/g, '_');
  const safeDate = dateStr.replace(/\//g, '-');
  const suffix   = cae ? `_CAE${cae.slice(-6)}` : '';
  doc.save(`${prefix}_${safeName}_${safeDate}${suffix}.pdf`);
}
