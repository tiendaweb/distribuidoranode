'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';

export default function HistorialPage() {
  const changeLog = useAppStore((s) => s.changeLog);
  const orders = useAppStore((s) => s.adminOrders);

  const [tab, setTab] = useState<'cambios' | 'pedidos'>('cambios');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const sortedLog = useMemo(() => {
    let list = [...changeLog].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    if (typeFilter !== 'all') list = list.filter((e) => (e.type ?? '') === typeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => (e.productName ?? e.product_name ?? '').toLowerCase().includes(q) || (e.note ?? '').toLowerCase().includes(q));
    }
    return list;
  }, [changeLog, search, typeFilter]);

  const sortedOrders = useMemo(() => {
    let list = [...orders].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((o) => (o.client ?? '').toLowerCase().includes(q) || (o.orderNumber ?? '').includes(q));
    }
    return list;
  }, [orders, search]);

  const types = [...new Set(changeLog.map((e) => e.type ?? 'otro'))];

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
          <i className="fa-solid fa-history text-xl" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Historial</h1>
          <p className="text-gray-500 text-sm">{changeLog.length} entradas de cambios · {orders.length} pedidos</p>
        </div>
      </header>

      <div className="admin-card">
        <div className="flex gap-2 mb-4 border-b">
          {[{ key: 'cambios', label: 'Cambios de stock/datos' }, { key: 'pedidos', label: 'Historial de pedidos' }].map((t) => (
            <button key={t.key} onClick={() => setTab(t.key as typeof tab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-3 mb-4">
          <input className="input-field flex-1 text-sm" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} />
          {tab === 'cambios' && (
            <select className="input-field text-sm w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">Todos los tipos</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
        </div>

        {tab === 'cambios' && (
          sortedLog.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <i className="fa-solid fa-history text-4xl mb-3" />
              <p>Sin entradas en el historial</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-admin">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Campo</th><th>Antes</th><th>Después</th><th>Nota</th></tr></thead>
                <tbody>
                  {sortedLog.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50">
                      <td className="text-xs text-gray-500 whitespace-nowrap">
                        {e.date ? new Date(e.date).toLocaleString('es-AR') : '—'}
                      </td>
                      <td><span className="text-xs bg-blue-100 text-blue-700 rounded px-2 py-0.5">{e.type ?? 'cambio'}</span></td>
                      <td className="text-sm font-medium">{e.productName ?? e.product_name ?? '—'}</td>
                      <td className="text-sm text-gray-500">{e.field ?? '—'}</td>
                      <td className="text-sm text-red-500">{String(e.oldValue ?? e.old_value ?? '—')}</td>
                      <td className="text-sm text-green-600 font-medium">{String(e.newValue ?? e.new_value ?? '—')}</td>
                      <td className="text-xs text-gray-400">{e.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'pedidos' && (
          sortedOrders.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <i className="fa-solid fa-box-open text-4xl mb-3" />
              <p>Sin pedidos registrados</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-admin">
                <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Origen</th><th>Ítems</th><th className="text-right">Total</th><th>Estado</th></tr></thead>
                <tbody>
                  {sortedOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-gray-50 text-sm">
                      <td className="font-mono">#{o.orderNumber ?? o.id.slice(0, 8)}</td>
                      <td className="text-gray-500 whitespace-nowrap">{o.date ? new Date(o.date).toLocaleString('es-AR') : '—'}</td>
                      <td className="font-medium">{o.client ?? '—'}</td>
                      <td><span className={`text-xs rounded px-2 py-0.5 ${o.source === 'web' ? 'bg-teal-100 text-teal-700' : 'bg-blue-100 text-blue-700'}`}>{o.source === 'web' ? 'Web' : 'POS'}</span></td>
                      <td>{(o.items ?? []).length}</td>
                      <td className="text-right font-semibold">${o.total.toLocaleString('es-AR')}</td>
                      <td><span className={`text-xs rounded-full px-2 py-0.5 ${o.status === 'completed' ? 'bg-green-100 text-green-700' : o.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>{o.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
}
