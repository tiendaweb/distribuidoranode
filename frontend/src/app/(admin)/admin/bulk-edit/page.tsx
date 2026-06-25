'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { formatPrice } from '@/lib/config';
import type { Product } from '@distribuidora/shared';

type EditField = 'price' | 'sale' | 'cost' | 'stock' | 'badge';

const FIELDS: { key: EditField; label: string; type: 'number' | 'text' }[] = [
  { key: 'price', label: 'Precio', type: 'number' },
  { key: 'sale', label: 'Oferta', type: 'number' },
  { key: 'cost', label: 'Costo', type: 'number' },
  { key: 'stock', label: 'Stock', type: 'number' },
  { key: 'badge', label: 'Badge', type: 'text' },
];

export default function BulkEditPage() {
  const products = useAppStore((s) => s.products);
  const saveProduct = useAppStore((s) => s.saveProduct);
  const setToast = useAppStore((s) => s.setToast);

  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<string, Partial<Product>>>({});
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.cat.includes(q));
  }, [products, search]);

  const setEdit = (id: string, field: EditField, value: string) => {
    setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), [field]: field === 'badge' ? value : (Number(value) || 0) } }));
  };

  const changed = Object.keys(edits).filter((id) => {
    const e = edits[id];
    return e && Object.keys(e).length > 0;
  });

  const saveAll = async () => {
    if (!changed.length) return;
    setSaving(true);
    let saved = 0;
    let errors = 0;
    for (const id of changed) {
      const product = products.find((p) => p.id === id);
      if (!product) continue;
      try {
        await saveProduct({ ...product, ...edits[id] });
        saved++;
      } catch {
        errors++;
      }
    }
    setSaving(false);
    setEdits({});
    setToast(`Guardados: ${saved}${errors > 0 ? ` · Errores: ${errors}` : ''}`);
  };

  const getVal = (p: Product, field: EditField): string => {
    const editVal = edits[p.id]?.[field];
    if (editVal !== undefined) return String(editVal);
    return String(p[field] ?? '');
  };

  const isDirty = (id: string) => changed.includes(id);

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-table-list text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edición masiva</h1>
            <p className="text-gray-500 text-sm">Editá precios, stock y badges directamente en la tabla</p>
          </div>
        </div>
        <div className="flex gap-2">
          {changed.length > 0 && (
            <button onClick={() => setEdits({})} className="btn-secondary text-sm">
              Descartar ({changed.length})
            </button>
          )}
          <button onClick={saveAll} disabled={!changed.length || saving} className="btn-primary disabled:opacity-40">
            {saving ? 'Guardando...' : `Guardar ${changed.length > 0 ? `(${changed.length})` : 'cambios'}`}
          </button>
        </div>
      </header>

      <div className="admin-card">
        <input
          className="input-field mb-4"
          placeholder="Filtrar productos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="overflow-x-auto">
          <table className="table-admin">
            <thead>
              <tr>
                <th className="min-w-[200px]">Producto</th>
                {FIELDS.map((f) => <th key={f.key} className="min-w-[100px]">{f.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={FIELDS.length + 1} className="text-center py-8 text-gray-400">Sin resultados</td></tr>}
              {filtered.map((p) => (
                <tr key={p.id} className={isDirty(p.id) ? 'bg-yellow-50' : 'hover:bg-gray-50'}>
                  <td>
                    <div className="flex items-center gap-2">
                      {p.img && <img src={p.img} alt="" className="w-8 h-8 rounded object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                      <div>
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="text-xs text-gray-400 capitalize">{p.cat}</p>
                      </div>
                    </div>
                  </td>
                  {FIELDS.map((f) => (
                    <td key={f.key}>
                      <input
                        type={f.type}
                        min={f.type === 'number' ? 0 : undefined}
                        step={f.type === 'number' && f.key !== 'stock' ? 'any' : undefined}
                        className={`input-field py-1 text-sm ${isDirty(p.id) && edits[p.id]?.[f.key] !== undefined ? 'border-yellow-400 bg-yellow-50' : ''}`}
                        value={getVal(p, f.key)}
                        onChange={(e) => setEdit(p.id, f.key, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {changed.length > 0 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-sm text-yellow-800">
            <i className="fa-solid fa-pen mr-2" />{changed.length} producto{changed.length > 1 ? 's' : ''} con cambios pendientes. Hacé clic en <strong>Guardar</strong> para confirmar.
          </div>
        )}
      </div>
    </div>
  );
}
