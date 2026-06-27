'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice, APP_CONFIG } from '@/lib/config';
import { VAT_RATES } from '@distribuidora/shared';
import type { Product } from '@distribuidora/shared';

const EMPTY: Omit<Product, 'id'> = {
  name: '', short: '', desc: '', price: 0, sale: 0,
  cat: 'pastas', badge: '', img: '', cost: 0, margin: 0, stock: 0, vat_rate: 21,
};

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}

function ProductForm({ initial, onSave, onCancel, saving }: {
  initial: Partial<Product>;
  onSave: (p: Partial<Product>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<Partial<Product>>(initial);
  const set = (k: keyof Product, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Nombre *</label>
          <input required className="input-field" value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Descripción corta</label>
          <input className="input-field" value={form.short ?? ''} onChange={(e) => set('short', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Categoría</label>
          <select className="input-field" value={form.cat ?? 'pastas'} onChange={(e) => set('cat', e.target.value)}>
            {APP_CONFIG.CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Badge</label>
          <input className="input-field" value={form.badge ?? ''} onChange={(e) => set('badge', e.target.value)} placeholder="Ofertas, Nuevo..." />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Precio lista *</label>
          <input required type="number" min="0" step="0.01" className="input-field" value={form.price ?? 0} onChange={(e) => set('price', Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Precio oferta</label>
          <input type="number" min="0" step="0.01" className="input-field" value={form.sale ?? 0} onChange={(e) => set('sale', Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Costo</label>
          <input type="number" min="0" step="0.01" className="input-field" value={form.cost ?? 0} onChange={(e) => set('cost', Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Stock</label>
          <input type="number" min="0" className="input-field" value={form.stock ?? 0} onChange={(e) => set('stock', Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Alícuota IVA</label>
          <select className="input-field" value={form.vat_rate ?? 21} onChange={(e) => set('vat_rate', Number(e.target.value))}>
            {VAT_RATES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <p className="text-xs text-gray-400 mt-1">Se usa al facturar A/B. Default 21%.</p>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">URL imagen</label>
          <input className="input-field" value={form.img ?? ''} onChange={(e) => set('img', e.target.value)} placeholder="https://..." />
          {form.img && <img src={form.img} alt="" className="mt-2 h-20 rounded-lg object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Descripción larga</label>
          <textarea className="input-field h-20 resize-none" value={form.desc ?? ''} onChange={(e) => set('desc', e.target.value)} />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando...' : 'Guardar'}</button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
      </div>
    </form>
  );
}

export default function ProductosPage() {
  const products = useAppStore((s) => s.products);
  const saveProduct = useAppStore((s) => s.saveProduct);
  const deleteProduct = useAppStore((s) => s.deleteProduct);
  const toast = useAppStore((s) => s.setToast);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = products;
    if (catFilter !== 'all') list = list.filter((p) => p.cat === catFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.short ?? '').toLowerCase().includes(q));
    }
    return list;
  }, [products, search, catFilter]);

  const handleSave = async (form: Partial<Product>) => {
    setSaving(true);
    try {
      await saveProduct(form as Product);
      toast('Producto guardado');
      setEditing(null);
    } catch (e) {
      toast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este producto?')) return;
    setDeleting(id);
    try {
      await deleteProduct(id);
      toast('Producto eliminado');
    } catch (e) {
      toast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-boxes-stacked text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
            <p className="text-gray-500 text-sm">{products.length} productos en total</p>
          </div>
        </div>
        <button onClick={() => setEditing({ ...EMPTY })} className="btn-primary whitespace-nowrap">
          <i className="fa-solid fa-plus mr-2" />Nuevo producto
        </button>
      </header>

      <div className="admin-card">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <input
            className="input-field flex-1"
            placeholder="Buscar productos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="input-field sm:w-48" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            {APP_CONFIG.CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="table-admin">
            <thead>
              <tr>
                <th className="w-16">Img</th>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Oferta</th>
                <th>Stock</th>
                <th>Badge</th>
                <th className="w-24">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center py-8 text-gray-400">No hay productos</td></tr>
              )}
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td>
                    {p.img ? (
                      <img src={p.img} alt={p.name} className="w-10 h-10 rounded-lg object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center"><i className="fa-solid fa-image text-gray-300" /></div>
                    )}
                  </td>
                  <td>
                    <div className="font-medium">{p.name}</div>
                    {p.short && <div className="text-xs text-gray-400 truncate max-w-xs">{p.short}</div>}
                  </td>
                  <td><span className="text-xs bg-gray-100 rounded px-2 py-0.5 capitalize">{p.cat}</span></td>
                  <td className="text-sm">{formatPrice(p.price)}</td>
                  <td className="text-sm">{p.sale > 0 ? formatPrice(p.sale) : <span className="text-gray-300">—</span>}</td>
                  <td>
                    <span className={`text-sm font-medium ${p.stock <= 5 ? 'text-red-600' : p.stock <= 15 ? 'text-yellow-600' : 'text-green-600'}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td>{p.badge ? <span className="text-xs bg-blue-100 text-blue-700 rounded px-2 py-0.5">{p.badge}</span> : <span className="text-gray-300">—</span>}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => setEditing({ ...p })} className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Editar">
                        <i className="fa-solid fa-pen text-xs" />
                      </button>
                      <button onClick={() => handleDelete(p.id)} disabled={deleting === p.id} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Eliminar">
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing !== null && (
        <Modal title={editing.id ? 'Editar producto' : 'Nuevo producto'} onClose={() => setEditing(null)}>
          <ProductForm initial={editing} onSave={handleSave} onCancel={() => setEditing(null)} saving={saving} />
        </Modal>
      )}
    </div>
  );
}
