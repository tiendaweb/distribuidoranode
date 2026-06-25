'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';

export default function VentaDiariaPage() {
  const orders = useAppStore((s) => s.adminOrders);
  const invoices = useAppStore((s) => s.adminInvoices);

  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);

  const dayOrders = useMemo(
    () => orders.filter((o) => (o.date ?? '').startsWith(selectedDate)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [orders, selectedDate]
  );

  const dayInvoices = useMemo(
    () => invoices.filter((i) => (i.date ?? '').startsWith(selectedDate)),
    [invoices, selectedDate]
  );

  const posOrders = dayOrders.filter((o) => o.source === 'pos');
  const webOrders = dayOrders.filter((o) => o.source === 'web');
  const afipAuthorized = dayInvoices.filter((i) => !!i.cae);

  const totalPos = posOrders.reduce((s, o) => s + o.total, 0);
  const totalWeb = webOrders.reduce((s, o) => s + o.total, 0);
  const totalDia = totalPos + totalWeb;

  const byType = dayInvoices.reduce<Record<string, number>>((acc, inv) => {
    const t = inv.docType ?? inv.doc_type ?? 'Pedido';
    acc[t] = (acc[t] ?? 0) + inv.total;
    return acc;
  }, {});

  const isToday = selectedDate === today;

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-4 flex-1">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <i className="fa-solid fa-calendar-day text-xl" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Venta diaria</h1>
              <p className="text-gray-500 text-sm">
                {isToday ? 'Hoy — ' : ''}
                {new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
          </div>
          <input
            type="date"
            className="input-field text-sm sm:w-44"
            value={selectedDate}
            max={today}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-blue-600 rounded-2xl p-4 text-white col-span-2 sm:col-span-1">
          <p className="text-blue-200 text-xs">Total del día</p>
          <p className="font-bold text-2xl">{formatPrice(totalDia)}</p>
          <p className="text-blue-200 text-xs mt-1">{dayOrders.length} comprobantes</p>
        </div>
        {[
          { label: 'Ventas POS', value: `${posOrders.length} op.`, sub: formatPrice(totalPos), icon: 'fa-receipt', color: 'bg-green-100 text-green-700' },
          { label: 'Pedidos web', value: `${webOrders.length} op.`, sub: formatPrice(totalWeb), icon: 'fa-globe', color: 'bg-purple-100 text-purple-700' },
          { label: 'AFIP aut.', value: afipAuthorized.length, sub: 'comprobantes', icon: 'fa-file-invoice', color: 'bg-orange-100 text-orange-700' },
        ].map((s) => (
          <div key={s.label} className="admin-card">
            <div className={`w-8 h-8 rounded-lg ${s.color} flex items-center justify-center mb-2`}>
              <i className={`fa-solid ${s.icon} text-sm`} />
            </div>
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="font-bold text-lg">{s.value}</p>
            <p className="text-xs text-gray-400">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* By invoice type */}
      {Object.keys(byType).length > 0 && (
        <div className="admin-card">
          <h2 className="font-bold mb-4 text-gray-700">Por tipo de comprobante</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {Object.entries(byType).map(([type, amount]) => (
              <div key={type} className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">{type}</p>
                <p className="font-bold text-lg">{formatPrice(amount)}</p>
                <p className="text-xs text-gray-400">{dayInvoices.filter((i) => (i.docType ?? i.doc_type) === type).length} comprobantes</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orders list */}
      <div className="admin-card">
        <h2 className="font-bold mb-4 text-gray-700 flex items-center justify-between">
          <span>Detalle del día</span>
          <span className="text-sm font-normal text-gray-400">{dayOrders.length} registros</span>
        </h2>

        {dayOrders.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <i className="fa-solid fa-calendar-xmark text-4xl mb-3" />
            <p>No hay ventas para esta fecha</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-admin">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Hora</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Origen</th>
                  <th>Ítems</th>
                  <th className="text-right">Total</th>
                  <th>AFIP</th>
                </tr>
              </thead>
              <tbody>
                {dayOrders.map((o) => {
                  const inv = dayInvoices.find((i) => i.orderId === o.id || i.id === o.invoiceId);
                  return (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="font-mono text-sm">#{o.orderNumber ?? o.id.slice(0, 8)}</td>
                      <td className="text-sm text-gray-500">
                        {o.date ? new Date(o.date).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="text-sm font-medium">{o.client ?? '—'}</td>
                      <td className="text-sm">{inv?.docType ?? inv?.doc_type ?? '—'}</td>
                      <td>
                        <span className={`text-xs rounded px-2 py-0.5 ${o.source === 'web' ? 'bg-teal-100 text-teal-700' : 'bg-blue-100 text-blue-700'}`}>
                          {o.source === 'web' ? 'Web' : 'POS'}
                        </span>
                      </td>
                      <td className="text-sm">{(o.items ?? []).length}</td>
                      <td className="text-right font-semibold text-sm">{formatPrice(o.total)}</td>
                      <td>
                        {inv?.cae
                          ? <span className="text-xs bg-green-100 text-green-700 rounded px-2 py-0.5">CAE ✓</span>
                          : <span className="text-xs text-gray-300">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={6} className="p-2 text-sm text-gray-600">Total</td>
                  <td className="p-2 text-right text-blue-700">{formatPrice(totalDia)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
