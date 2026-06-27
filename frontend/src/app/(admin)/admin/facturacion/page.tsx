'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice, APP_CONFIG } from '@/lib/config';
import { apiFetch } from '@/lib/api';
import { generateInvoicePDF } from '@/lib/pdf';
import { allowedDocLetters } from '@distribuidora/shared';
import type { Product, Client, Order, Invoice, OrderItem, AfipConfig } from '@distribuidora/shared';

type CartItem = { product: Product; qty: number };

// Alícuota IVA de un producto (default 21%).
function productVat(p: Product): number {
  const r = p.vat_rate ?? p.vatRate;
  return r === undefined || r === null ? 21 : Number(r);
}

// IVA del carrito. Solo Factura A suma IVA (precios netos); B lo incluye en el precio; C/X/pedido sin IVA.
function cartIva(cart: CartItem[], getPrice: (p: Product) => number, docTypeId: DocTypeId): number {
  if (docTypeId !== 'a') return 0;
  return cart.reduce((s, i) => s + getPrice(i.product) * i.qty * productVat(i.product) / 100, 0);
}

// Tipos de comprobante: x=Presupuesto, a=Factura A, b=Factura B, c=Factura C, pedido=Pedido negro
type DocTypeId = 'x' | 'a' | 'b' | 'c' | 'pedido';

const DOC_TYPES: { id: DocTypeId; label: string; color: string }[] = [
  { id: 'x',      label: 'Presupuesto', color: 'bg-gray-600'   },
  { id: 'a',      label: 'Factura A',   color: 'bg-blue-700'   },
  { id: 'b',      label: 'Factura B',   color: 'bg-blue-500'   },
  { id: 'c',      label: 'Factura C',   color: 'bg-indigo-500' },
  { id: 'pedido', label: 'Pedido',      color: 'bg-slate-700'  },
];

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function generateOrderNumber(orders: Order[]) {
  const max = orders.reduce((m, o) => {
    const n = parseInt(String(o.orderNumber ?? '').replace(/\D/g, '') || '0', 10);
    return Math.max(m, n);
  }, 0);
  return String(max + 1).padStart(5, '0');
}

function getAfipDocType(client: Client | null, docTypeId: DocTypeId): string {
  if (docTypeId === 'pedido') return 'Pedido';
  if (docTypeId === 'x')     return 'Presupuesto';
  if (docTypeId === 'a')     return 'Factura A';
  if (docTypeId === 'b')     return 'Factura B';
  return 'Factura C';
}

function getAfipLetter(docTypeId: DocTypeId): string {
  if (docTypeId === 'a') return 'a';
  if (docTypeId === 'b') return 'b';
  if (docTypeId === 'c') return 'c';
  return 'x';
}

// ─── Product Picker ────────────────────────────────────────────────────────────
function ProductPicker({ products, onAdd, getPrice, searchRef }: {
  products: Product[];
  onAdd: (p: Product) => void;
  getPrice: (p: Product) => number;
  searchRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');

  const filtered = useMemo(() => {
    let list = products;
    if (cat !== 'all') list = list.filter((p) => p.cat === cat);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.short ?? '').toLowerCase().includes(q));
    }
    return list;
  }, [products, search, cat]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-2 mb-3">
        <input
          ref={searchRef}
          id="pos-search"
          className="input-field flex-1 text-sm py-1.5"
          placeholder="Buscar producto... (/ para enfocar)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input-field w-36 text-sm py-1.5" value={cat} onChange={(e) => setCat(e.target.value)}>
          {APP_CONFIG.CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {filtered.map((p) => (
          <button key={p.id} type="button" onClick={() => onAdd(p)}
            className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 hover:border-blue-400 hover:shadow-sm text-left transition-all group">
            {p.img
              ? <img src={p.img} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
              : <div className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0"><i className="fa-solid fa-box text-gray-300" /></div>
            }
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm truncate group-hover:text-blue-700">{p.name}</p>
              <p className="text-blue-600 font-bold text-sm">{formatPrice(getPrice(p))}</p>
              {(p.stock ?? 0) <= 5 && <p className="text-xs text-red-500">Stock: {p.stock}</p>}
            </div>
          </button>
        ))}
        {filtered.length === 0 && <p className="col-span-3 text-center text-gray-400 py-8">Sin resultados</p>}
      </div>
    </div>
  );
}

// ─── Post-Sale Panel (slide-in bottom-right) ───────────────────────────────────
function PostSalePanel({ invoice, client, items, total, docTypeId, onClose }: {
  invoice: Invoice;
  client: { name: string; address?: string; cuit?: string; tax?: string };
  items: PdfItem[];
  total: number;
  docTypeId: DocTypeId;
  onClose: () => void;
}) {
  const [authorizing, setAuthorizing] = useState(false);
  const [caeOk, setCaeOk] = useState(!!invoice.cae);
  const [currentInvoice, setCurrentInvoice] = useState(invoice);
  const setToast = useAppStore((s) => s.setToast);

  const downloadPdf = () => {
    const inv = caeOk ? currentInvoice : null;
    generateInvoicePDF(client, getAfipLetter(docTypeId), items, total, invoice.id, invoice.orderNumber, inv ? {
      cae: inv.cae,
      cae_vencimiento: inv.caeVencimiento ?? inv.cae_vencimiento,
      afip_numero: inv.afipNumero ?? inv.afip_numero,
      afip_punto_venta: inv.afipPuntoVenta ?? inv.afip_punto_venta,
      qr_data: inv.qrUrl ?? inv.qr_url,
    } : null);
  };

  const authorize = async () => {
    setAuthorizing(true);
    try {
      const updated = await apiFetch<Invoice>(`/afip/autorizar/${invoice.id}`, { method: 'POST' });
      setCurrentInvoice(updated);
      setCaeOk(true);
      setToast('CAE obtenido: ' + (updated.cae ?? ''));
    } catch (e) {
      setToast('Error AFIP: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setAuthorizing(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => onClose(), 60_000);
    return () => clearTimeout(t);
  }, [onClose]);

  const typeLabel = DOC_TYPES.find((d) => d.id === docTypeId)?.label ?? docTypeId.toUpperCase();

  return (
    <div className="fixed bottom-6 right-6 z-[200] w-72 bg-white rounded-2xl shadow-2xl border border-gray-100 p-4 animate-[slideInRight_0.25s_ease]">
      <style>{`@keyframes slideInRight{from{transform:translateX(110%);opacity:0}to{transform:translateX(0);opacity:1}}`}</style>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-sm font-bold">✓</span>
          <div>
            <p className="font-bold text-sm text-gray-900">Venta procesada</p>
            <p className="text-xs text-gray-500">{typeLabel} · {(client.name || '').substring(0, 22)}</p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
      </div>
      <div className="space-y-2">
        <button onClick={downloadPdf} className="w-full text-left px-3 py-2 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800">
          <i className="fa-solid fa-file-pdf mr-2" />Descargar PDF{caeOk ? ' (con CAE)' : ''}
        </button>
        {!caeOk && docTypeId !== 'x' && docTypeId !== 'pedido' && (
          <button onClick={authorize} disabled={authorizing} className="w-full text-left px-3 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60">
            {authorizing
              ? <><i className="fa-solid fa-spinner fa-spin mr-2" />Solicitando CAE...</>
              : <><i className="fa-solid fa-lock mr-2" />Autorizar con AFIP/ARCA</>}
          </button>
        )}
        {caeOk && (
          <p className="text-xs text-green-600 font-semibold">✔ CAE: {currentInvoice.cae}</p>
        )}
      </div>
    </div>
  );
}

type PdfItem = { name: string; qty: number; price: number };

// ─── Cart Panel ────────────────────────────────────────────────────────────────
function CartPanel({ cart, client, clients, docTypeId, availableTypes, onQtyChange, onRemove, onClientChange, onDocTypeChange, onSave, onSaveAndPrint, saving, getPrice }: {
  cart: CartItem[];
  client: Client | null;
  clients: Client[];
  docTypeId: DocTypeId;
  availableTypes: DocTypeId[];
  onQtyChange: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onClientChange: (c: Client | null) => void;
  onDocTypeChange: (t: DocTypeId) => void;
  onSave: () => void;
  onSaveAndPrint: () => void;
  saving: boolean;
  getPrice: (p: Product) => number;
}) {
  const [clientSearch, setClientSearch] = useState('');
  const [showClientList, setShowClientList] = useState(false);

  const filteredClients = useMemo(() => {
    const q = clientSearch.toLowerCase();
    if (!q) return clients.slice(0, 10);
    return clients.filter((c) => c.name.toLowerCase().includes(q) || (c.cuit ?? '').includes(q) || (c.phone ?? '').includes(q)).slice(0, 10);
  }, [clients, clientSearch]);

  const total = cart.reduce((sum, i) => sum + getPrice(i.product) * i.qty, 0);
  const iva = cartIva(cart, getPrice, docTypeId);
  const grandTotal = total + iva;
  const invLabel = getAfipDocType(client, docTypeId);
  const visibleTypes = DOC_TYPES.filter((t) => availableTypes.includes(t.id));

  return (
    <div className="flex flex-col h-full">
      {/* Client combobox */}
      <div className="mb-3 relative">
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Cliente</label>
        <input
          className="input-field text-sm"
          placeholder="Buscar por nombre, CUIT o teléfono..."
          value={showClientList ? clientSearch : (client ? client.name : '')}
          onFocus={() => { setClientSearch(''); setShowClientList(true); }}
          onBlur={() => setTimeout(() => setShowClientList(false), 150)}
          onChange={(e) => { setClientSearch(e.target.value); setShowClientList(true); }}
        />
        {showClientList && (
          <div className="absolute top-full left-0 right-0 z-30 bg-white border rounded-xl shadow-xl mt-1 max-h-52 overflow-y-auto">
            <button className="w-full text-left px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 border-b"
              onMouseDown={() => { onClientChange(null); setClientSearch(''); setShowClientList(false); }}>
              — Consumidor Final —
            </button>
            {filteredClients.map((c) => (
              <button key={c.id} className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50"
                onMouseDown={() => { onClientChange(c); setClientSearch(''); setShowClientList(false); }}>
                <span className="font-medium">{c.name}</span>
                {c.cuit && <span className="text-gray-400 text-xs ml-2">{c.cuit}</span>}
                {c.phone && <span className="text-gray-400 text-xs ml-2">{c.phone}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Document type */}
      <div className="mb-3">
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Comprobante</label>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${visibleTypes.length}, minmax(0, 1fr))` }}>
          {visibleTypes.map((t) => (
            <button key={t.id} type="button" onClick={() => onDocTypeChange(t.id)}
              className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${docTypeId === t.id ? t.color + ' text-white border-transparent' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}>
              {t.id === 'a' ? 'A' : t.id === 'b' ? 'B' : t.id === 'c' ? 'C' : t.id === 'x' ? 'X' : 'Ped.'}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-1">{invLabel}</p>
      </div>

      {/* Cart items */}
      <div className="flex-1 overflow-y-auto space-y-2 mb-3 min-h-[120px]">
        {cart.length === 0 ? (
          <div className="text-center text-gray-400 py-8">
            <i className="fa-solid fa-cart-shopping text-3xl mb-2" />
            <p className="text-sm">Carrito vacío</p>
            <p className="text-xs text-gray-300 mt-1">/ para buscar · F8 guardar · F9 imprimir</p>
          </div>
        ) : cart.map((item) => (
          <div key={item.product.id} className="flex items-center gap-2 bg-white rounded-xl p-2.5 border border-gray-100">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-xs truncate">{item.product.name}</p>
              <p className="text-blue-600 text-xs">{formatPrice(getPrice(item.product))} c/u</p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onQtyChange(item.product.id, item.qty - 1)} className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 text-sm font-bold">−</button>
              <input type="number" min="1" value={item.qty}
                onChange={(e) => onQtyChange(item.product.id, Math.max(1, parseInt(e.target.value) || 1))}
                className="w-8 text-center text-xs border border-gray-200 rounded py-0.5" />
              <button type="button" onClick={() => onQtyChange(item.product.id, item.qty + 1)} className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 text-sm font-bold">+</button>
            </div>
            <div className="text-right w-16">
              <p className="font-semibold text-xs">{formatPrice(getPrice(item.product) * item.qty)}</p>
            </div>
            <button type="button" onClick={() => onRemove(item.product.id)} className="text-red-400 hover:text-red-600">
              <i className="fa-solid fa-times text-xs" />
            </button>
          </div>
        ))}
      </div>

      {/* Totals */}
      {cart.length > 0 && (
        <div className="border-t pt-2 space-y-0.5 mb-3 text-sm">
          <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{formatPrice(total)}</span></div>
          {iva > 0 && <div className="flex justify-between text-gray-500"><span>IVA</span><span>{formatPrice(iva)}</span></div>}
          <div className="flex justify-between font-bold text-base"><span>Total</span><span className="text-blue-700">{formatPrice(grandTotal)}</span></div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button onClick={onSave} disabled={cart.length === 0 || saving} className="btn-secondary py-2.5 text-sm font-bold disabled:opacity-40">
          {saving ? '...' : <>Guardar <span className="opacity-60 text-xs">(F8)</span></>}
        </button>
        <button onClick={onSaveAndPrint} disabled={cart.length === 0 || saving} className="btn-primary py-2.5 text-sm font-bold disabled:opacity-40">
          {saving ? '...' : <>Cobrar+PDF <span className="opacity-60 text-xs">(F9)</span></>}
        </button>
      </div>
    </div>
  );
}

// ─── Atajos modal ──────────────────────────────────────────────────────────────
function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-80" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-lg mb-4">Atajos de teclado</h2>
        <div className="space-y-2 text-sm">
          {[['/', 'Enfocar buscador'],['F8', 'Guardar sin imprimir'],['F9', 'Guardar e imprimir PDF'],['F1', 'Ver esta ayuda'],['Esc', 'Cerrar esta ayuda']].map(([k,v]) => (
            <div key={k} className="flex justify-between"><kbd className="bg-gray-100 px-2 py-0.5 rounded font-mono">{k}</kbd><span className="text-gray-600">{v}</span></div>
          ))}
        </div>
        <button onClick={onClose} className="btn-secondary w-full mt-4 text-sm">Cerrar</button>
      </div>
    </div>
  );
}

// ─── Main POS Page ─────────────────────────────────────────────────────────────
export default function AdminPage() {
  const products = useAppStore((s) => s.products);
  const clients = useAppStore((s) => s.clients);
  const adminOrders = useAppStore((s) => s.adminOrders);
  const saveOrder = useAppStore((s) => s.saveOrder);
  const saveInvoice = useAppStore((s) => s.saveInvoice);
  const setToast = useAppStore((s) => s.setToast);
  const getProductPrice = useAppStore((s) => s.getProductPrice);
  const setProducts = useAppStore((s) => s.setProducts);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [docTypeId, setDocTypeId] = useState<DocTypeId>('pedido');
  const [saving, setSaving] = useState(false);
  const [postSale, setPostSale] = useState<{ invoice: Invoice; items: PdfItem[]; total: number } | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [afipConfig, setAfipConfig] = useState<AfipConfig | null>(null);

  useEffect(() => {
    apiFetch<AfipConfig>('/afip/config').then(setAfipConfig).catch(() => {});
  }, []);

  // Tipos de comprobante disponibles = habilitados en config ∩ permitidos por la condición del emisor.
  // 'x' (presupuesto) y 'pedido' (no fiscales) siempre disponibles.
  const availableTypes = useMemo<DocTypeId[]>(() => {
    const allowed = allowedDocLetters(afipConfig?.tipo_contribuyente ?? afipConfig?.tipoContribuyente);
    const enabled = afipConfig?.comprobantes_habilitados ?? afipConfig?.comprobantesHabilitados ?? ['c'];
    const fiscal = (['a', 'b', 'c'] as const).filter((l) => allowed.includes(l) && enabled.includes(l));
    return ['x', ...fiscal, 'pedido'] as DocTypeId[];
  }, [afipConfig]);

  const searchRef = useRef<HTMLInputElement>(null);

  const getPrice = useCallback((p: Product) => getProductPrice(p, selectedClient?.id ?? null), [getProductPrice, selectedClient]);

  const addToCart = useCallback((p: Product) => {
    setCart((prev) => {
      const ex = prev.find((i) => i.product.id === p.id);
      if (ex) return prev.map((i) => i.product.id === p.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { product: p, qty: 1 }];
    });
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    if (qty <= 0) { setCart((prev) => prev.filter((i) => i.product.id !== id)); return; }
    setCart((prev) => prev.map((i) => i.product.id === id ? { ...i, qty } : i));
  }, []);

  const removeFromCart = useCallback((id: string) => setCart((prev) => prev.filter((i) => i.product.id !== id)), []);

  // ─── Keyboard shortcuts ──────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'F1') { e.preventDefault(); setShowShortcuts((v) => !v); }
      if (e.key === 'Escape') { setShowShortcuts(false); }
      if (e.key === '/' && !isEditing) { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F8') { e.preventDefault(); handleSave(false); }
      if (e.key === 'F9') { e.preventDefault(); handleSave(true); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, selectedClient, docTypeId]);

  // ─── Process sale ────────────────────────────────────────────
  const handleSave = async (printPdf = false) => {
    if (!cart.length) return;
    setSaving(true);
    try {
      const total = cart.reduce((sum, i) => sum + getPrice(i.product) * i.qty, 0);
      const iva = cartIva(cart, getPrice, docTypeId);
      const grandTotal = total + iva;
      const invType = getAfipDocType(selectedClient, docTypeId);
      const orderId = generateId();
      const orderNum = generateOrderNumber(adminOrders);
      const date = new Date().toISOString();

      const items: OrderItem[] = cart.map((i) => ({
        id: i.product.id,
        name: i.product.name,
        qty: i.qty,
        price: getPrice(i.product),
        sale: i.product.sale,
        cost: i.product.cost,
        vatRate: productVat(i.product),
      }));

      const pdfItems: PdfItem[] = cart.map((i) => ({ name: i.product.name, qty: i.qty, price: getPrice(i.product), vatRate: productVat(i.product) }));

      const order: Order = {
        id: orderId,
        orderNumber: orderNum,
        date,
        client: selectedClient?.name ?? 'Consumidor Final',
        clientId: selectedClient?.id ?? 'c1',
        address: selectedClient?.address ?? '',
        status: 'completed',
        source: 'pos',
        total: grandTotal,
        items,
        invoiceId: null,
      };

      const invoice: Invoice = {
        id: generateId(),
        orderId,
        orderNumber: orderNum,
        date,
        client: selectedClient?.name ?? 'Consumidor Final',
        clientId: selectedClient?.id ?? 'c1',
        docType: invType,
        total: grandTotal,
        items,
        itemsCount: items.length,
      };

      await saveOrder({ ...order, invoiceId: invoice.id });
      await saveInvoice(invoice);

      const updatedProducts = products.map((p) => {
        const cartItem = cart.find((i) => i.product.id === p.id);
        if (!cartItem) return p;
        return { ...p, stock: Math.max(0, (p.stock ?? 0) - cartItem.qty) };
      });
      setProducts(updatedProducts);

      if (printPdf) {
        await generateInvoicePDF(
          { name: selectedClient?.name ?? 'Consumidor Final', address: selectedClient?.address, cuit: selectedClient?.cuit, tax: selectedClient?.tax },
          getAfipLetter(docTypeId),
          pdfItems,
          grandTotal,
          invoice.id,
          orderNum,
          null
        );
      }

      // Show post-sale panel for facturas
      if (docTypeId !== 'pedido') {
        setPostSale({ invoice, items: pdfItems, total: grandTotal });
      } else {
        setToast('Pedido registrado');
      }

      setCart([]);
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const todaySales = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return adminOrders.filter((o) => o.source === 'pos' && (o.date ?? '').startsWith(today));
  }, [adminOrders]);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Ventas hoy', value: todaySales.length, icon: 'fa-receipt', color: 'bg-blue-100 text-blue-700' },
          { label: 'Total hoy', value: formatPrice(todaySales.reduce((s, o) => s + o.total, 0)), icon: 'fa-dollar-sign', color: 'bg-green-100 text-green-700' },
          { label: 'Productos', value: products.length, icon: 'fa-boxes-stacked', color: 'bg-purple-100 text-purple-700' },
          { label: 'Clientes', value: clients.length, icon: 'fa-user-group', color: 'bg-orange-100 text-orange-700' },
        ].map((s) => (
          <div key={s.label} className="admin-card flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${s.color} flex items-center justify-center flex-shrink-0`}>
              <i className={`fa-solid ${s.icon}`} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="font-bold text-lg">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Shortcuts hint */}
      <div className="flex justify-end">
        <button onClick={() => setShowShortcuts(true)} className="text-xs text-blue-500 hover:text-blue-700">
          <i className="fa-solid fa-keyboard mr-1" />Atajos (F1)
        </button>
      </div>

      {/* POS Layout */}
      <div className="grid lg:grid-cols-[1fr_340px] gap-4" style={{ minHeight: 560 }}>
        <div className="admin-card flex flex-col">
          <h2 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
            <i className="fa-solid fa-search text-gray-400 text-sm" />Seleccionar productos
          </h2>
          <div className="flex-1">
            <ProductPicker products={products} onAdd={addToCart} getPrice={getPrice} searchRef={searchRef} />
          </div>
        </div>

        <div className="admin-card flex flex-col">
          <h2 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
            <i className="fa-solid fa-cash-register text-gray-400 text-sm" />Mi Caja
          </h2>
          <div className="flex-1 flex flex-col">
            <CartPanel
              cart={cart}
              client={selectedClient}
              clients={clients}
              docTypeId={docTypeId}
              availableTypes={availableTypes}
              onQtyChange={updateQty}
              onRemove={removeFromCart}
              onClientChange={setSelectedClient}
              onDocTypeChange={setDocTypeId}
              onSave={() => handleSave(false)}
              onSaveAndPrint={() => handleSave(true)}
              saving={saving}
              getPrice={getPrice}
            />
          </div>
        </div>
      </div>

      {postSale && (
        <PostSalePanel
          invoice={postSale.invoice}
          client={{ name: selectedClient?.name ?? postSale.invoice.client ?? 'Consumidor Final', address: selectedClient?.address, cuit: selectedClient?.cuit, tax: selectedClient?.tax }}
          items={postSale.items}
          total={postSale.total}
          docTypeId={docTypeId}
          onClose={() => setPostSale(null)}
        />
      )}

      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
    </div>
  );
}
