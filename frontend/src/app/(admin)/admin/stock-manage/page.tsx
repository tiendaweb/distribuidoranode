'use client';

import { useState } from 'react';
import { useAppStore } from '@/store/appStore';
import { APP_CONFIG } from '@/lib/config';
import type { Product, ChangeLogEntry } from '@distribuidora/shared';

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export default function StockManagePage() {
  const products = useAppStore((s) => s.products);
  const saveProduct = useAppStore((s) => s.saveProduct);
  const addChangeLog = useAppStore((s) => s.addChangeLog);
  const persistData = useAppStore((s) => s.persistData);
  const setToast = useAppStore((s) => s.setToast);

  const [search, setSearch] = useState('');
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || p.cat.includes(q);
  });

  const setAdj = (id: string, val: string) => setAdjustments((prev) => ({ ...prev, [id]: val }));
  const setNote = (id: string, val: string) => setNotes((prev) => ({ ...prev, [id]: val }));

  const applyAdjustment = async (product: Product) => {
    const delta = parseInt(adjustments[product.id] ?? '0', 10);
    if (isNaN(delta) || delta === 0) {
      setToast('Ingresá un ajuste distinto de 0');
      return;
    }
    setSaving(product.id);
    try {
      const newStock = Math.max(0, (product.stock ?? 0) + delta);
      await saveProduct({ ...product, stock: newStock });

      const entry: ChangeLogEntry = {
        id: generateId(),
        date: new Date().toISOString(),
        type: 'stock',
        productId: product.id,
        product_id: product.id,
        productName: product.name,
        product_name: product.name,
        field: 'stock',
        oldValue: product.stock,
        old_value: product.stock,
        newValue: newStock,
        new_value: newStock,
        note: notes[product.id] ?? '',
      };
      addChangeLog(entry);
      await persistData();

      setToast(`Stock de ${product.name} actualizado a ${newStock}`);
      setAdjustments((prev) => ({ ...prev, [product.id]: '' }));
      setNotes((prev) => ({ ...prev, [product.id]: '' }));
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(null);
    }
  };

  const stockLow = products.filter((p) => (p.stock ?? 0) <= 10);

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-warehouse text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gestión de Stock</h1>
            <p className="text-gray-500 text-sm">Ajustá el inventario — los cambios quedan registrados en el historial</p>
          </div>
        </div>
        {stockLow.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
            <i className="fa-solid fa-triangle-exclamation mr-2" />
            {stockLow.length} producto{stockLow.length > 1 ? 's' : ''} con stock bajo (≤10): {stockLow.slice(0, 3).map((p) => p.name).join(', ')}{stockLow.length > 3 ? '...' : ''}
          </div>
        )}
      </header>

      <div className="admin-card">
        <input
          className="input-field mb-4"
          placeholder="Buscar productos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="overflow-x-auto">
          <table className="table-admin">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th className="text-center">Stock actual</th>
                <th className="text-center">Ajuste (+/-)</th>
                <th>Nota</th>
                <th className="w-28">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">Sin resultados</td></tr>}
              {filtered.map((p) => {
                const delta = parseInt(adjustments[p.id] ?? '0', 10);
                const preview = !isNaN(delta) ? Math.max(0, (p.stock ?? 0) + delta) : p.stock;
                const isChange = !isNaN(delta) && delta !== 0;

                return (
                  <tr key={p.id} className={isChange ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                    <td>
                      <div className="flex items-center gap-2">
                        {p.img && <img src={p.img} alt="" className="w-8 h-8 rounded-lg object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                        <span className="font-medium text-sm">{p.name}</span>
                      </div>
                    </td>
                    <td><span className="text-xs bg-gray-100 rounded px-2 py-0.5 capitalize">{p.cat}</span></td>
                    <td className="text-center">
                      <span className={`font-bold text-lg ${(p.stock ?? 0) <= 5 ? 'text-red-600' : (p.stock ?? 0) <= 10 ? 'text-yellow-600' : 'text-green-600'}`}>
                        {p.stock ?? 0}
                      </span>
                      {isChange && <span className="ml-2 text-sm text-blue-600 font-medium">→ {preview}</span>}
                    </td>
                    <td className="text-center">
                      <input
                        type="number"
                        className="input-field text-center w-24 py-1"
                        placeholder="0"
                        value={adjustments[p.id] ?? ''}
                        onChange={(e) => setAdj(p.id, e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && applyAdjustment(p)}
                      />
                    </td>
                    <td>
                      <input
                        className="input-field text-sm py-1"
                        placeholder="Motivo..."
                        value={notes[p.id] ?? ''}
                        onChange={(e) => setNote(p.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        onClick={() => applyAdjustment(p)}
                        disabled={!isChange || saving === p.id}
                        className="btn-primary text-sm py-1.5 px-3 disabled:opacity-40"
                      >
                        {saving === p.id ? '...' : 'Aplicar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
