'use client';

import { useState, useMemo, useCallback } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';
import type { Invoice, Product } from '@distribuidora/shared';

/* ─── helpers ─────────────────────────────────────────────────────────────── */
function fmt(n: number) { return formatPrice(n); }
function pct(a: number, b: number) { return b > 0 ? ((a / b) * 100).toFixed(1) : '0.0'; }

function parseInvDate(date?: string): Date | null {
  if (!date) return null;
  const iso = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(`${iso[1]}-${iso[2]}-${iso[3]}T12:00:00`);
  const ar = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (ar) return new Date(`${ar[3]}-${ar[2].padStart(2,'0')}-${ar[1].padStart(2,'0')}T12:00:00`);
  return null;
}

function getItemCost(item: { id?: string; cost?: number | null }, products: Product[]) {
  if (item.cost != null && Number.isFinite(Number(item.cost))) return Number(item.cost);
  const p = products.find((p) => p.id === item.id);
  return p ? Number(p.cost) || 0 : 0;
}

type Tab = 'dashboard' | 'resumen' | 'productos' | 'clientes' | 'margenes' | 'listas' | 'historico';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard',  icon: 'fa-gauge'      },
  { id: 'resumen',   label: 'Resumen',    icon: 'fa-chart-pie'  },
  { id: 'productos', label: 'Productos',  icon: 'fa-box'        },
  { id: 'clientes',  label: 'Clientes',   icon: 'fa-users'      },
  { id: 'margenes',  label: 'Márgenes',   icon: 'fa-percent'    },
  { id: 'listas',    label: 'Listas',     icon: 'fa-tags'       },
  { id: 'historico', label: 'Histórico',  icon: 'fa-history'    },
];

function StatCard({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className={`rounded-xl p-4 ${color}`}>
      <p className="text-xs font-semibold opacity-80 mb-1">{label}</p>
      <p className="text-xl font-black">{value}</p>
      {sub && <p className="text-xs opacity-70 mt-0.5">{sub}</p>}
    </div>
  );
}

/* ─── main ────────────────────────────────────────────────────────────────── */
export default function ReportesPage() {
  const products  = useAppStore((s) => s.products);
  const clients   = useAppStore((s) => s.clients);
  const invoices  = useAppStore((s) => s.adminInvoices);
  const priceLists = useAppStore((s) => s.priceLists);
  const changeLog = useAppStore((s) => s.changeLog);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo,   setDateTo]   = useState('');

  const filteredInvoices = useMemo<Invoice[]>(() => {
    const from = dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date('2020-01-01');
    const to   = dateTo   ? new Date(dateTo   + 'T23:59:59') : new Date();
    return invoices.filter((inv) => {
      const d = parseInvDate(inv.date);
      return d && d >= from && d <= to;
    });
  }, [invoices, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const totalSales = filteredInvoices.reduce((s, i) => s + (Number(i.total) || 0), 0);
    const count = filteredInvoices.length;
    const avg = count ? totalSales / count : 0;
    let margin = 0;
    filteredInvoices.forEach((inv) => (inv.items ?? []).forEach((item) => {
      const cost = getItemCost(item, products) * item.qty;
      margin += (item.price * item.qty) - cost;
    }));
    const today = new Date().toISOString().slice(0, 10);
    const todaySales = invoices.filter((i) => (i.date ?? '').startsWith(today)).reduce((s, i) => s + (Number(i.total)||0), 0);
    const afipCount = invoices.filter((i) => !!i.cae).length;
    return { totalSales, count, avg, margin, todaySales, afipCount };
  }, [filteredInvoices, invoices, products]);

  const topProducts = useMemo(() => {
    const m: Record<string, { name: string; qty: number; revenue: number; cost: number; margin: number }> = {};
    filteredInvoices.forEach((inv) => (inv.items ?? []).forEach((item) => {
      if (!item.id) return;
      if (!m[item.id]) m[item.id] = { name: item.name, qty: 0, revenue: 0, cost: 0, margin: 0 };
      const cost = getItemCost(item, products) * item.qty;
      m[item.id].qty     += item.qty;
      m[item.id].revenue += item.price * item.qty;
      m[item.id].cost    += cost;
      m[item.id].margin  += (item.price * item.qty) - cost;
    }));
    return Object.values(m).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [filteredInvoices, products]);

  const topClients = useMemo(() => {
    const m: Record<string, { name: string; orders: number; total: number; margin: number }> = {};
    filteredInvoices.forEach((inv) => {
      const key = inv.clientId || inv.client || '?';
      if (!m[key]) m[key] = { name: inv.client || '—', orders: 0, total: 0, margin: 0 };
      m[key].orders += 1;
      m[key].total  += Number(inv.total) || 0;
      (inv.items ?? []).forEach((item) => {
        const cost = getItemCost(item, products) * item.qty;
        m[key].margin += (item.price * item.qty) - cost;
      });
    });
    return Object.values(m).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [filteredInvoices, products]);

  const margins = useMemo(() => {
    const m: Record<string, { name: string; revenue: number; cost: number; margin: number }> = {};
    filteredInvoices.forEach((inv) => (inv.items ?? []).forEach((item) => {
      if (!item.id) return;
      if (!m[item.id]) m[item.id] = { name: item.name, revenue: 0, cost: 0, margin: 0 };
      const cost = getItemCost(item, products) * item.qty;
      m[item.id].revenue += item.price * item.qty;
      m[item.id].cost    += cost;
      m[item.id].margin  += (item.price * item.qty) - cost;
    }));
    return Object.values(m).sort((a, b) => b.margin - a.margin).slice(0, 15);
  }, [filteredInvoices, products]);

  const last7 = useMemo(() => {
    const days: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days[d.toISOString().slice(0, 10)] = 0;
    }
    filteredInvoices.forEach((inv) => {
      const day = (inv.date ?? '').slice(0, 10);
      if (day in days) days[day] += Number(inv.total) || 0;
    });
    return Object.entries(days);
  }, [filteredInvoices]);
  const maxDay = Math.max(...last7.map(([, v]) => v), 1);

  const stockStats = useMemo(() => ({
    low:    products.filter((p) => (p.stock ?? 0) > 0 && (p.stock ?? 0) <= 5).length,
    zero:   products.filter((p) => (p.stock ?? 0) === 0).length,
    normal: products.filter((p) => (p.stock ?? 0) > 5).length,
    total:  products.length,
  }), [products]);

  const exportExcel = useCallback(async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const s1 = [['Resumen',''],['Total ventas',summary.totalSales],['Pedidos',summary.count],['Ticket prom.',summary.avg.toFixed(2)],['Margen total',summary.margin.toFixed(2)]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s1), 'Resumen');
    const s2 = [['Producto','Qty','Ingresos','Costo','Margen'],...topProducts.map((p)=>[p.name,p.qty,p.revenue.toFixed(2),p.cost.toFixed(2),p.margin.toFixed(2)])];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s2), 'Productos');
    const s3 = [['Cliente','Pedidos','Total','Promedio','Margen'],...topClients.map((c)=>[c.name,c.orders,c.total.toFixed(2),(c.orders?c.total/c.orders:0).toFixed(2),c.margin.toFixed(2)])];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s3), 'Clientes');
    const s4 = [['Producto','Ingresos','Costo','Margen','%'],...margins.map((p)=>[p.name,p.revenue.toFixed(2),p.cost.toFixed(2),p.margin.toFixed(2),pct(p.margin,p.revenue)+'%'])];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s4), 'Márgenes');
    XLSX.writeFile(wb, `reportes-${new Date().toISOString().slice(0,10)}.xlsx`);
  }, [summary, topProducts, topClients, margins]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-chart-line" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Reportes</h1>
            <p className="text-gray-400 text-xs">{filteredInvoices.length} comprobantes en el período</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field text-sm py-1.5 w-36" />
          <input type="date" value={dateTo}   onChange={(e) => setDateTo(e.target.value)}   className="input-field text-sm py-1.5 w-36" />
          <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="btn-secondary text-xs py-1.5 px-3">Todo</button>
          <button onClick={exportExcel} className="btn-primary text-xs py-1.5 px-3">
            <i className="fa-solid fa-file-excel mr-1" />Excel
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="admin-card">
        <div className="flex gap-0.5 border-b mb-4 overflow-x-auto">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap -mb-px transition-colors ${tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              <i className={`fa-solid ${t.icon}`} />{t.label}
            </button>
          ))}
        </div>

        {/* DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatCard label="Productos"      value={products.length}     color="bg-gray-50 text-gray-800" />
              <StatCard label="Stock bajo (≤5)" value={stockStats.low}     color="bg-yellow-50 text-yellow-800" />
              <StatCard label="Sin stock"      value={stockStats.zero}     color="bg-red-50 text-red-800" />
              <StatCard label="Clientes"       value={clients.length}      color="bg-blue-50 text-blue-800" />
              <StatCard label="Ventas hoy"     value={fmt(summary.todaySales)} color="bg-green-50 text-green-800" />
              <StatCard label="AFIP autorizados" value={summary.afipCount} color="bg-purple-50 text-purple-800" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <h3 className="font-bold text-sm text-gray-700">Estado del stock</h3>
                {[['Normal', stockStats.normal,'bg-green-500'],['Bajo (≤5)', stockStats.low,'bg-yellow-400'],['Sin stock', stockStats.zero,'bg-red-500']].map(([l,v,c])=>(
                  <div key={String(l)}>
                    <div className="flex justify-between text-xs mb-0.5"><span>{l}</span><span>{v}</span></div>
                    <div className="h-2 bg-gray-200 rounded-full"><div className={`h-full ${c} rounded-full`} style={{ width: `${stockStats.total ? (Number(v)/stockStats.total)*100 : 0}%` }} /></div>
                  </div>
                ))}
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="font-bold text-sm text-gray-700 mb-3">Listas de precios</h3>
                {priceLists.length === 0 ? <p className="text-gray-400 text-sm">Sin listas</p> : (
                  <div className="space-y-2">
                    {priceLists.map((pl)=>(
                      <div key={pl.id} className="flex justify-between text-sm">
                        <span className="font-medium">{pl.name}{pl.is_default ? ' ★' : ''}</span>
                        <span className={pl.is_active ? 'text-green-600' : 'text-gray-400'}>×{Number(pl.factor||1).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-sm text-gray-700 mb-2">Últimos cambios de datos</h3>
              {changeLog.length === 0 ? <p className="text-gray-400 text-sm">Sin cambios</p> : (
                <div className="space-y-1">
                  {changeLog.slice(0,6).map((e)=>(
                    <div key={e.id} className="flex items-center gap-2 text-xs py-1.5 border-b">
                      <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-semibold">{e.type}</span>
                      <span className="flex-1 truncate">{e.productName ?? e.note ?? '—'}</span>
                      {e.oldValue && e.newValue && <span><span className="text-red-500">{e.oldValue}</span> → <span className="text-green-600">{e.newValue}</span></span>}
                      <span className="text-gray-400 whitespace-nowrap">{e.date ? new Date(e.date).toLocaleDateString('es-AR') : ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* RESUMEN */}
        {tab === 'resumen' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Total ventas"    value={fmt(summary.totalSales)} color="bg-blue-50 text-blue-800" />
              <StatCard label="Pedidos"         value={summary.count}           color="bg-gray-50 text-gray-800" />
              <StatCard label="Ticket promedio" value={fmt(summary.avg)}        color="bg-green-50 text-green-800" />
              <StatCard label="Margen total"    value={fmt(summary.margin)}     color="bg-purple-50 text-purple-800" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-700 mb-3">Ventas últimos 7 días (filtro activo)</h3>
              {last7.every(([,v])=>v===0) ? <p className="text-gray-400 text-sm text-center py-6">Sin ventas</p> : (
                <div className="flex items-end gap-2 h-36">
                  {last7.map(([day,val])=>{
                    const label = new Date(day+'T12:00:00').toLocaleDateString('es-AR',{weekday:'short',day:'numeric'});
                    return (
                      <div key={day} className="flex flex-col items-center gap-0.5 flex-1">
                        <span className="text-[10px] text-gray-400">{val>0?fmt(val):''}</span>
                        <div className="w-full bg-gray-100 rounded-t-lg relative" style={{height:80}}>
                          <div className="absolute bottom-0 left-0 right-0 bg-blue-500 rounded-t-lg" style={{height:`${(val/maxDay)*100}%`}} />
                        </div>
                        <span className="text-[10px] text-gray-400 text-center">{label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRODUCTOS */}
        {tab === 'productos' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-bold text-sm text-gray-700 mb-3">Top 10 productos por ingresos</h3>
              {topProducts.length===0 ? <p className="text-gray-400 text-center py-8">Sin ventas en el período</p> : (
                <div className="overflow-x-auto">
                  <table className="table-admin">
                    <thead><tr><th>Producto</th><th className="text-right">Cantidad</th><th className="text-right">Ingresos</th><th className="text-right">Costo</th><th className="text-right">Margen</th></tr></thead>
                    <tbody>
                      {topProducts.map((p)=>(
                        <tr key={p.name} className="hover:bg-gray-50">
                          <td className="font-medium text-sm">{p.name}</td>
                          <td className="text-right text-sm">{p.qty} u.</td>
                          <td className="text-right font-semibold text-blue-700 text-sm">{fmt(p.revenue)}</td>
                          <td className="text-right text-gray-500 text-sm">{fmt(p.cost)}</td>
                          <td className="text-right font-semibold text-green-600 text-sm">{fmt(p.margin)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div>
              <h3 className="font-bold text-sm text-gray-700 mb-3">Productos con stock bajo (≤5 u.)</h3>
              {products.filter((p)=>(p.stock??0)<=5).length===0
                ? <p className="text-green-600 text-sm">✓ Todos los productos tienen stock suficiente</p>
                : (
                  <div className="overflow-x-auto">
                    <table className="table-admin">
                      <thead><tr><th>Producto</th><th>Categoría</th><th className="text-center">Stock</th></tr></thead>
                      <tbody>
                        {products.filter((p)=>(p.stock??0)<=5).sort((a,b)=>(a.stock??0)-(b.stock??0)).map((p)=>(
                          <tr key={p.id} className="hover:bg-gray-50">
                            <td className="font-medium text-sm">{p.name}</td>
                            <td className="text-sm text-gray-500 capitalize">{p.cat}</td>
                            <td className="text-center">
                              <span className={`text-xs px-2 py-0.5 rounded font-bold ${p.stock===0?'bg-red-100 text-red-700':'bg-yellow-100 text-yellow-700'}`}>{p.stock} u.</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </div>
          </div>
        )}

        {/* CLIENTES */}
        {tab === 'clientes' && (
          <div>
            <h3 className="font-bold text-sm text-gray-700 mb-3">Top 10 clientes por compras</h3>
            {topClients.length===0 ? <p className="text-gray-400 text-center py-8">Sin ventas en el período</p> : (
              <div className="overflow-x-auto">
                <table className="table-admin">
                  <thead><tr><th>Cliente</th><th className="text-center">Pedidos</th><th className="text-right">Total</th><th className="text-right">Promedio</th><th className="text-right">Margen</th></tr></thead>
                  <tbody>
                    {topClients.map((c)=>(
                      <tr key={c.name} className="hover:bg-gray-50">
                        <td className="font-medium text-sm">{c.name}</td>
                        <td className="text-center text-sm">{c.orders}</td>
                        <td className="text-right font-semibold text-blue-700 text-sm">{fmt(c.total)}</td>
                        <td className="text-right text-gray-500 text-sm">{fmt(c.orders?c.total/c.orders:0)}</td>
                        <td className="text-right font-semibold text-green-600 text-sm">{fmt(c.margin)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* MÁRGENES */}
        {tab === 'margenes' && (
          <div>
            {margins.length>0 && (()=>{
              const tRev = margins.reduce((s,p)=>s+p.revenue,0);
              const tCost= margins.reduce((s,p)=>s+p.cost,0);
              const tMgn = margins.reduce((s,p)=>s+p.margin,0);
              return (
                <div className="grid grid-cols-4 gap-3 mb-4">
                  <StatCard label="Ingresos"       value={fmt(tRev)}  color="bg-blue-50 text-blue-800" />
                  <StatCard label="Costo total"    value={fmt(tCost)} color="bg-gray-50 text-gray-800" />
                  <StatCard label="Margen ganado"  value={fmt(tMgn)}  color="bg-green-50 text-green-800" />
                  <StatCard label="% Margen prom." value={pct(tMgn,tRev)+'%'} color="bg-purple-50 text-purple-800" />
                </div>
              );
            })()}
            {margins.length===0 ? <p className="text-gray-400 text-center py-8">Sin ventas en el período</p> : (
              <div className="overflow-x-auto">
                <table className="table-admin">
                  <thead><tr><th>Producto</th><th className="text-right">Ingresos</th><th className="text-right">Costo</th><th className="text-right">Margen</th><th className="text-right">%</th></tr></thead>
                  <tbody>
                    {margins.map((p)=>(
                      <tr key={p.name} className="hover:bg-gray-50">
                        <td className="font-medium text-sm">{p.name}</td>
                        <td className="text-right text-sm">{fmt(p.revenue)}</td>
                        <td className="text-right text-gray-500 text-sm">{fmt(p.cost)}</td>
                        <td className="text-right font-semibold text-green-600 text-sm">{fmt(p.margin)}</td>
                        <td className="text-right text-sm">{pct(p.margin,p.revenue)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* LISTAS */}
        {tab === 'listas' && (
          <div>
            <h3 className="font-bold text-sm text-gray-700 mb-3">Comparativa de precios por lista activa</h3>
            {priceLists.filter((pl)=>pl.is_active).length===0 ? <p className="text-gray-400 text-sm">Sin listas activas</p> : (
              <div className="overflow-x-auto">
                <table className="table-admin">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className="text-right">Costo</th>
                      {priceLists.filter((pl)=>pl.is_active).map((pl)=>(
                        <th key={pl.id} className="text-right">{pl.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product)=>(
                      <tr key={product.id} className="hover:bg-gray-50">
                        <td className="font-medium text-sm">{product.name}</td>
                        <td className="text-right text-gray-500 text-xs">{fmt(Number(product.cost)||0)}</td>
                        {priceLists.filter((pl)=>pl.is_active).map((pl)=>{
                          const base = product.sale > 0 ? product.sale : product.price;
                          const override = pl.overrides?.[product.id];
                          const price = override !== undefined ? override : Math.round(base * (pl.factor ?? 1) * 100) / 100;
                          const cost  = Number(product.cost)||0;
                          const markup = cost>0 ? ((price-cost)/cost*100).toFixed(0) : null;
                          return (
                            <td key={pl.id} className="text-right text-sm">
                              <div className="font-semibold">{fmt(price)}</div>
                              {markup!==null && <div className={`text-xs ${Number(markup)<0?'text-red-500':'text-green-600'}`}>{markup}%</div>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* HISTÓRICO */}
        {tab === 'historico' && (
          <div>
            {changeLog.length===0 ? <p className="text-gray-400 text-center py-8">Sin historial</p> : (
              <>
                <div className="flex flex-wrap gap-2 mb-4">
                  {Object.entries(changeLog.reduce<Record<string,number>>((m,e)=>{m[e.type??'otro']=(m[e.type??'otro']??0)+1;return m;},{})).map(([type,count])=>(
                    <span key={type} className="bg-gray-100 text-gray-700 text-xs font-bold px-2 py-1 rounded">{type.toUpperCase()}: {count}</span>
                  ))}
                </div>
                <div className="space-y-0.5 max-h-[500px] overflow-y-auto">
                  {[...changeLog].sort((a,b)=>(b.date??'').localeCompare(a.date??'')).map((e)=>(
                    <div key={e.id} className="flex items-center gap-2 text-xs py-2 border-b">
                      <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold whitespace-nowrap">{e.type}</span>
                      <span className="flex-1 truncate font-medium">{e.productName ?? e.note ?? '—'}</span>
                      {e.field && <span className="text-gray-400">{e.field}</span>}
                      {e.oldValue && <span className="text-red-500 line-through">{String(e.oldValue)}</span>}
                      {e.newValue && <span className="text-green-600 font-semibold">{String(e.newValue)}</span>}
                      <span className="text-gray-400 whitespace-nowrap">{e.date ? new Date(e.date).toLocaleString('es-AR') : '—'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
