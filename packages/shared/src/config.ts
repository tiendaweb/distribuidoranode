export const APP_CONFIG = {
  APP_NAME: 'La Distribuidora',
  LOCATION: 'Necochea, Buenos Aires',
  BASE_IMG: 'https://aapp.space/storage/',
  LOCALE: 'es-AR',
  TOAST_TIMEOUT: 2500,
  MAP: {
    DEFAULT_LAT: -38.5545,
    DEFAULT_LNG: -58.7396,
    DEFAULT_ZOOM: 13,
    LOCATION_NAME: 'Necochea, Buenos Aires, Argentina',
  },
  CATEGORIES: [
    { id: 'all', name: 'Todos' },
    { id: 'helados', name: 'Helados' },
    { id: 'pastas', name: 'Pastas Frescas' },
    { id: 'congelados', name: 'Congelados' },
  ],
  TAX_CONDITIONS: ['Consumidor Final', 'Responsable Inscripto', 'Monotributista'],
  DOCUMENT_TYPES: [
    { id: 'blanco', name: 'Factura AFIP (Blanco)', label: 'Factura' },
    { id: 'negro', name: 'Pedido (Negro)', label: 'Pedido' },
  ],
  DEFAULT_ADMIN_EMAIL: 'admin@ladistribuidora.com',
  DEFAULT_ADMIN_PASSWORD: 'admin@ladistribuidora.com',
} as const;

// Alícuotas de IVA configurables por producto.
export const VAT_RATES: { value: number; label: string }[] = [
  { value: 21,   label: '21%' },
  { value: 10.5, label: '10,5%' },
  { value: 0,    label: 'Exento' },
];

// Condición fiscal del emisor (determina qué comprobantes puede emitir).
export const EMISOR_CONDITIONS = ['Responsable Inscripto', 'Monotributista', 'Exento'] as const;

export function formatPrice(n: number | string | null | undefined): string {
  return '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function unformatPrice(s: number | string | null | undefined): number {
  if (typeof s === 'number') return s;
  const normalized = String(s || '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  return Number(normalized) || 0;
}
