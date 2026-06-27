export interface Product {
  id: string;
  name: string;
  short?: string;
  desc?: string;
  price: number;
  sale: number;
  cat: string;
  badge?: string;
  img?: string;
  cost?: number;
  margin?: number;
  stock: number;
  sku?: string;
  position?: number;
  vat_rate?: number;
  vatRate?: number;
}

export interface Client {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  cuit?: string;
  tax?: string;
  notes?: string;
  client_code?: string;
  codigo?: string;
  price_list_id?: number | string | null;
  lat?: number;
  lng?: number;
}

export interface OrderItem {
  id?: string;
  name: string;
  qty: number;
  price: number;
  sale?: number;
  vatRate?: number;
}

export interface Order {
  id: string;
  orderNumber?: string;
  date?: string;
  client?: string;
  clientId?: string | null;
  address?: string;
  status: 'pending' | 'completed' | string;
  source: 'web' | 'pos' | string;
  total: number;
  invoiceId?: string | null;
  items: OrderItem[];
}

export interface InvoiceItem {
  id?: string;
  name: string;
  qty: number;
  price: number;
  sale?: number;
  vatRate?: number;
}

export interface Invoice {
  id: string;
  orderId?: string | null;
  orderNumber?: string;
  date?: string;
  client?: string;
  clientId?: string | null;
  docType?: string;
  doc_type?: string;
  total: number;
  items: InvoiceItem[];
  itemsCount?: number;
  cae?: string;
  cae_vencimiento?: string;
  caeVencimiento?: string;
  afip_numero?: number;
  afipNumero?: number;
  afip_respuesta?: string;
  afipRespuesta?: string;
  afip_punto_venta?: number;
  afipPuntoVenta?: number;
  qr_url?: string;
  qrUrl?: string;
}

export interface Slide {
  id?: number;
  image_url?: string;
  imageUrl?: string;
  title?: string;
  sort_order?: number;
  sortOrder?: number;
  is_active?: number | boolean;
  isActive?: number | boolean;
}

export interface UploadedImage {
  id?: number;
  filename: string;
  url: string;
  original_name?: string;
  originalName?: string;
  size?: number;
  mime_type?: string;
  mimeType?: string;
}

export interface PriceList {
  id: number | string;
  name: string;
  description?: string;
  factor: number;
  is_active?: number | boolean;
  isActive?: number | boolean;
  is_default?: number | boolean;
  isDefault?: number | boolean;
  overrides?: Record<string, number>;
}

export interface ChangeLogEntry {
  id: string;
  date?: string;
  type?: string;
  productId?: string;
  product_id?: string;
  productName?: string;
  product_name?: string;
  field?: string;
  oldValue?: string | number;
  old_value?: string | number;
  newValue?: string | number;
  new_value?: string | number;
  note?: string;
}

export interface AfipConfig {
  id?: number;
  cuit?: string;
  razon_social?: string;
  razonSocial?: string;
  tipo_contribuyente?: string;
  tipoContribuyente?: string;
  // Letras de comprobante habilitadas para emitir ('a' | 'b' | 'c'). Default efectivo ['c'].
  comprobantes_habilitados?: string[];
  comprobantesHabilitados?: string[];
  punto_venta?: number;
  puntoVenta?: number;
  entorno?: string;
  access_token?: string;
  accessToken?: string;
  certificado?: string;
  clave_privada?: string;
  clavePrivada?: string;
  // Certificado de PRODUCCIÓN (separado del de homologación, que usa los campos de arriba).
  certificado_prod?: string;
  certificadoProd?: string;
  clave_privada_prod?: string;
  clavePrivadaProd?: string;
  // CSR de producción generado (público) — se muestra en el admin para copiar y subir a AFIP.
  csr_prod?: string;
  csrProd?: string;
  habilitado?: boolean | number;
  iibb?: string;
  inicio_actividades?: string;
  inicioActividades?: string;
  domicilio_comercial?: string;
  domicilioComercial?: string;
}

export interface BootstrapData {
  products: Product[];
  clients: Client[];
  orders: Order[];
  invoices: Invoice[];
  slides: Slide[];
  images: UploadedImage[];
  price_lists: PriceList[];
  change_log: ChangeLogEntry[];
}

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  user: User;
  token?: string;
}
