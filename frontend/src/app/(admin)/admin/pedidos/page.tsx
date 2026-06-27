'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';
import { generateInvoicePDF } from '@/lib/pdf';
import { afipDocLetter } from '@distribuidora/shared';
import type { Order, Invoice } from '@distribuidora/shared';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

const SOURCE_LABELS: Record<string, string> = {
  web: 'Tienda web',
  pos: 'POS / Caja',
};

function OrderDetail({ order, onClose, onStatusChange, hasInvoice, onDownloadInvoice }: {
  order: Order;
  onClose: () => void;
  onStatusChange: (status: string) => void;
  hasInvoice: boolean;
  onDownloadInvoice: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-lg font-bold">Pedido #{order.orderNumber ?? order.id}</h2>
            <p className="text-sm text-gray-500">{order.client}</p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1 p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-gray-400 text-xs mb-1">Fecha</p>
              <p className="font-medium">{order.date ? new Date(order.date).toLocaleString('es-AR') : '—'}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-gray-400 text-xs mb-1">Origen</p>
              <p className="font-medium">{SOURCE_LABELS[order.source] ?? order.source}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-gray-400 text-xs mb-1">Total</p>
              <p className="font-bold text-blue-700">{formatPrice(order.total)}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-gray-400 text-xs mb-1">Dirección</p>
              <p className="font-medium truncate">{order.address || '—'}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-2 text-sm">Ítems</h3>
            <div className="border rounded-xl overflow-hidden">
              <table className="table-admin">
                <thead><tr><th>Producto</th><th className="text-right">Cant.</th><th className="text-right">Precio</th><th className="text-right">Subtotal</th></tr></thead>
                <tbody>
                  {(order.items ?? []).map((item, i) => (
                    <tr key={i}>
                      <td className="text-sm">{item.name}</td>
                      <td className="text-right text-sm">{item.qty}</td>
                      <td className="text-right text-sm">{formatPrice(item.price)}</td>
                      <td className="text-right text-sm font-medium">{formatPrice(item.price * item.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-2 text-sm">Estado</h3>
            <div className="flex gap-2">
              {['pending', 'completed', 'cancelled'].map((s) => (
                <button key={s} type="button" onClick={() => onStatusChange(s)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${order.status === s ? `${STATUS_COLORS[s]} border-transparent` : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}>
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="p-4 border-t flex gap-2">
          {hasInvoice && (
            <button onClick={onDownloadInvoice} className="btn-primary flex-1 flex items-center justify-center gap-2">
              <i className="fa-solid fa-file-invoice-dollar" />Descargar factura
            </button>
          )}
          <button onClick={onClose} className="btn-secondary flex-1">Cerrar</button>
        </div>
      </div>
    </div>
  );
}

export default function PedidosPage() {
  const orders = useAppStore((s) => s.adminOrders);
  const invoices = useAppStore((s) => s.adminInvoices);
  const clients = useAppStore((s) => s.clients);
  const saveOrder = useAppStore((s) => s.saveOrder);
  const setToast = useAppStore((s) => s.setToast);

  const invoiceForOrder = (order: Order): Invoice | undefined =>
    invoices.find((i) => i.id === order.invoiceId || i.orderId === order.id);

  const downloadInvoice = async (order: Order) => {
    const inv = invoiceForOrder(order);
    if (!inv) { setToast('Este pedido no tiene factura asociada'); return; }
    const letter = afipDocLetter(inv.docType ?? inv.doc_type) ?? 'x';
    const client = clients.find((c) => c.id === inv.clientId);
    const pdfItems = (inv.items ?? []).map((it) => ({ name: it.name, qty: it.qty, price: it.price, vatRate: it.vatRate }));
    await generateInvoicePDF(
      { name: client?.name ?? inv.client ?? 'Consumidor Final', address: client?.address, cuit: client?.cuit, tax: client?.tax },
      letter,
      pdfItems,
      inv.total,
      inv.id,
      inv.orderNumber ?? null,
      inv.cae ? {
        cae: inv.cae,
        cae_vencimiento: inv.caeVencimiento ?? inv.cae_vencimiento,
        afip_numero: inv.afipNumero ?? inv.afip_numero,
        afip_punto_venta: inv.afipPuntoVenta ?? inv.afip_punto_venta,
        qr_data: inv.qrUrl ?? inv.qr_url,
      } : null
    );
  };

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [detail, setDetail] = useState<Order | null>(null);

  const filtered = useMemo(() => {
    let list = [...orders].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    if (statusFilter !== 'all') list = list.filter((o) => o.status === statusFilter);
    if (sourceFilter !== 'all') list = list.filter((o) => o.source === sourceFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((o) =>
        (o.client ?? '').toLowerCase().includes(q) ||
        (o.orderNumber ?? '').includes(q) ||
        o.id.includes(q)
      );
    }
    return list;
  }, [orders, search, statusFilter, sourceFilter]);

  const handleStatusChange = async (status: string) => {
    if (!detail) return;
    try {
      await saveOrder({ ...detail, status });
      setDetail((prev) => prev ? { ...prev, status } : null);
      setToast('Estado actualizado');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  const totals = {
    total: orders.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    completed: orders.filter((o) => o.status === 'completed').length,
    amount: orders.filter((o) => o.status === 'completed').reduce((s, o) => s + o.total, 0),
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-box-open text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pedidos</h1>
            <p className="text-gray-500 text-sm">{orders.length} pedidos en total</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          {[
            { label: 'Total', value: totals.total, color: 'text-gray-700' },
            { label: 'Pendientes', value: totals.pending, color: 'text-yellow-600' },
            { label: 'Completados', value: totals.completed, color: 'text-green-600' },
            { label: 'Facturado', value: formatPrice(totals.amount), color: 'text-blue-700' },
          ].map((s) => (
            <div key={s.label} className="bg-gray-50 rounded-xl p-3">
              <p className="text-gray-400 text-xs">{s.label}</p>
              <p className={`font-bold text-lg ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="admin-card">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <input className="input-field flex-1 text-sm" placeholder="Buscar pedidos..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input-field text-sm sm:w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Todos los estados</option>
            <option value="pending">Pendientes</option>
            <option value="completed">Completados</option>
            <option value="cancelled">Cancelados</option>
          </select>
          <select className="input-field text-sm sm:w-40" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="all">Todos los orígenes</option>
            <option value="web">Tienda web</option>
            <option value="pos">POS / Caja</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="table-admin">
            <thead>
              <tr>
                <th>N°</th>
                <th>Cliente</th>
                <th>Origen</th>
                <th>Fecha</th>
                <th>Ítems</th>
                <th>Total</th>
                <th>Estado</th>
                <th className="w-20">Ver</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-gray-400">No hay pedidos</td></tr>}
              {filtered.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setDetail(o)}>
                  <td className="font-mono text-sm">#{o.orderNumber ?? o.id.slice(0, 8)}</td>
                  <td className="font-medium text-sm">{o.client ?? '—'}</td>
                  <td>
                    <span className={`text-xs rounded px-2 py-0.5 ${o.source === 'web' ? 'bg-teal-100 text-teal-700' : 'bg-blue-100 text-blue-700'}`}>
                      {SOURCE_LABELS[o.source] ?? o.source}
                    </span>
                  </td>
                  <td className="text-sm text-gray-500">{o.date ? new Date(o.date).toLocaleDateString('es-AR') : '—'}</td>
                  <td className="text-sm">{(o.items ?? []).length}</td>
                  <td className="font-semibold text-sm">{formatPrice(o.total)}</td>
                  <td>
                    <span className={`text-xs rounded-full px-2.5 py-0.5 font-medium ${STATUS_COLORS[o.status] ?? 'bg-gray-100 text-gray-600'}`}>
                      {STATUS_LABELS[o.status] ?? o.status}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <button type="button" className="text-blue-600 hover:underline text-sm" title="Ver detalle" onClick={(e) => { e.stopPropagation(); setDetail(o); }}>
                        <i className="fa-solid fa-eye" />
                      </button>
                      {invoiceForOrder(o) && (
                        <button type="button" className="text-indigo-600 hover:underline text-sm" title="Descargar factura" onClick={(e) => { e.stopPropagation(); downloadInvoice(o); }}>
                          <i className="fa-solid fa-file-invoice-dollar" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <OrderDetail
          order={detail}
          onClose={() => setDetail(null)}
          onStatusChange={handleStatusChange}
          hasInvoice={!!invoiceForOrder(detail)}
          onDownloadInvoice={() => downloadInvoice(detail)}
        />
      )}
    </div>
  );
}
