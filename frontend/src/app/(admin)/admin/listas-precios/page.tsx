'use client';

import { useState } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';
import { apiFetch } from '@/lib/api';
import type { PriceList, Product } from '@distribuidora/shared';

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

function PriceListForm({ initial, products, onSave, onCancel, saving }: {
  initial: Partial<PriceList>;
  products: Product[];
  onSave: (p: Partial<PriceList>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<Partial<PriceList>>(initial);
  const [overrides, setOverrides] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(initial.overrides ?? {}).map(([k, v]) => [k, String(v)]))
  );

  const set = (k: keyof PriceList, v: string | number | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const setOverride = (productId: string, val: string) => {
    setOverrides((prev) => ({ ...prev, [productId]: val }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOverrides: Record<string, number> = {};
    for (const [k, v] of Object.entries(overrides)) {
      const n = parseFloat(v);
      if (!isNaN(n) && n > 0) cleanOverrides[k] = n;
    }
    onSave({ ...form, overrides: cleanOverrides });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Nombre *</label>
          <input required className="input-field" value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Descripción</label>
          <input className="input-field" value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Factor de precio</label>
          <input type="number" min="0.01" step="0.01" className="input-field" value={form.factor ?? 1} onChange={(e) => set('factor', Number(e.target.value))} />
          <p className="text-xs text-gray-400 mt-1">1.0 = precio base, 0.9 = 10% descuento</p>
        </div>
        <div className="flex flex-col gap-3 justify-center">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!form.is_active} onChange={(e) => set('is_active', e.target.checked ? 1 : 0)} className="rounded" />
            <span className="text-sm font-medium">Lista activa</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!form.is_default} onChange={(e) => set('is_default', e.target.checked ? 1 : 0)} className="rounded" />
            <span className="text-sm font-medium">Lista por defecto</span>
          </label>
        </div>
      </div>

      {products.length > 0 && (
        <div>
          <h3 className="font-semibold text-sm mb-2">Precios específicos por producto <span className="text-gray-400 font-normal">(sobreescriben el factor)</span></h3>
          <div className="border rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            <table className="table-admin">
              <thead><tr><th>Producto</th><th>Precio base</th><th>Override</th></tr></thead>
              <tbody>
                {products.slice(0, 30).map((p) => (
                  <tr key={p.id}>
                    <td className="text-sm">{p.name}</td>
                    <td className="text-sm text-gray-500">{formatPrice(p.sale > 0 ? p.sale : p.price)}</td>
                    <td>
                      <input
                        type="number" min="0" step="0.01"
                        className="input-field py-1 text-sm w-28"
                        placeholder="—"
                        value={overrides[p.id] ?? ''}
                        onChange={(e) => setOverride(p.id, e.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando...' : 'Guardar'}</button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
      </div>
    </form>
  );
}

export default function ListasPreciosPage() {
  const priceLists = useAppStore((s) => s.priceLists);
  const products = useAppStore((s) => s.products);
  const setToast = useAppStore((s) => s.setToast);
  const loadBootstrap = useAppStore((s) => s.loadBootstrap);

  const [editing, setEditing] = useState<Partial<PriceList> | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | string | null>(null);

  const handleSave = async (form: Partial<PriceList>) => {
    setSaving(true);
    try {
      const method = form.id ? 'PUT' : 'POST';
      const path = form.id ? `/price-lists/${form.id}` : '/price-lists';
      await apiFetch(path, { method, body: JSON.stringify(form) });
      await loadBootstrap();
      setToast('Lista guardada');
      setEditing(null);
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number | string) => {
    if (!confirm('¿Eliminar esta lista?')) return;
    setDeleting(id);
    try {
      await apiFetch(`/price-lists/${id}`, { method: 'DELETE' });
      await loadBootstrap();
      setToast('Lista eliminada');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-tags text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Listas de precios</h1>
            <p className="text-gray-500 text-sm">{priceLists.length} listas configuradas</p>
          </div>
        </div>
        <button onClick={() => setEditing({ name: '', factor: 1, is_active: 1, is_default: 0, overrides: {} })} className="btn-primary whitespace-nowrap">
          <i className="fa-solid fa-plus mr-2" />Nueva lista
        </button>
      </header>

      <div className="grid gap-4">
        {priceLists.length === 0 && (
          <div className="admin-card text-center py-10 text-gray-400">No hay listas de precios</div>
        )}
        {priceLists.map((pl) => (
          <div key={pl.id} className="admin-card flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${pl.is_default ? 'bg-yellow-100 text-yellow-600' : 'bg-gray-100 text-gray-500'}`}>
                <i className={`fa-solid ${pl.is_default ? 'fa-star' : 'fa-tag'}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{pl.name}</span>
                  {pl.is_default ? <span className="text-xs bg-yellow-100 text-yellow-700 rounded px-2 py-0.5">Por defecto</span> : null}
                  {!pl.is_active ? <span className="text-xs bg-gray-100 text-gray-500 rounded px-2 py-0.5">Inactiva</span> : null}
                </div>
                <p className="text-sm text-gray-500">
                  {pl.description ? `${pl.description} · ` : ''}
                  Factor: <strong>{pl.factor}</strong>
                  {Object.keys(pl.overrides ?? {}).length > 0 && ` · ${Object.keys(pl.overrides!).length} overrides`}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setEditing({ ...pl })} className="btn-secondary text-sm py-1.5">
                <i className="fa-solid fa-pen mr-1" />Editar
              </button>
              <button onClick={() => handleDelete(pl.id)} disabled={deleting === pl.id} className="px-3 py-1.5 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors">
                <i className="fa-solid fa-trash" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing !== null && (
        <Modal title={editing.id ? 'Editar lista' : 'Nueva lista'} onClose={() => setEditing(null)}>
          <PriceListForm
            initial={editing}
            products={products}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
            saving={saving}
          />
        </Modal>
      )}
    </div>
  );
}
