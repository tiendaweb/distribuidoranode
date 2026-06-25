'use client';

import { useState, useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { APP_CONFIG } from '@/lib/config';
import type { Client } from '@distribuidora/shared';

const EMPTY: Omit<Client, 'id'> = {
  name: '', address: '', phone: '', email: '', cuit: '',
  tax: 'Consumidor Final', notes: '', client_code: '', price_list_id: null, lat: undefined, lng: undefined,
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

function ClientForm({ initial, priceLists, onSave, onCancel, saving }: {
  initial: Partial<Client>;
  priceLists: { id: number | string; name: string }[];
  onSave: (c: Partial<Client>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<Partial<Client>>(initial);
  const set = (k: keyof Client, v: string | number | null) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Nombre *</label>
          <input required className="input-field" value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Dirección</label>
          <input className="input-field" value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Teléfono</label>
          <input className="input-field" value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input type="email" className="input-field" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">CUIT / DNI</label>
          <input className="input-field" value={form.cuit ?? ''} onChange={(e) => set('cuit', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Condición fiscal</label>
          <select className="input-field" value={form.tax ?? 'Consumidor Final'} onChange={(e) => set('tax', e.target.value)}>
            {APP_CONFIG.TAX_CONDITIONS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Código cliente</label>
          <input className="input-field" value={form.client_code ?? ''} onChange={(e) => set('client_code', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Lista de precios</label>
          <select className="input-field" value={String(form.price_list_id ?? '')} onChange={(e) => set('price_list_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">— Sin asignar —</option>
            {priceLists.map((pl) => <option key={pl.id} value={String(pl.id)}>{pl.name}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Notas</label>
          <textarea className="input-field h-16 resize-none" value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando...' : 'Guardar'}</button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
      </div>
    </form>
  );
}

export default function ClientesPage() {
  const clients = useAppStore((s) => s.clients);
  const priceLists = useAppStore((s) => s.priceLists);
  const saveClient = useAppStore((s) => s.saveClient);
  const deleteClient = useAppStore((s) => s.deleteClient);
  const setToast = useAppStore((s) => s.setToast);

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Client> | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return clients;
    const q = search.toLowerCase();
    return clients.filter((c) =>
      c.name.toLowerCase().includes(q) ||
      (c.address ?? '').toLowerCase().includes(q) ||
      (c.phone ?? '').includes(q) ||
      (c.cuit ?? '').includes(q) ||
      (c.client_code ?? '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const handleSave = async (form: Partial<Client>) => {
    setSaving(true);
    try {
      // new client: generate a simple id
      if (!form.id) form = { ...form, id: `c${Date.now()}` };
      await saveClient(form as Client);
      setToast('Cliente guardado');
      setEditing(null);
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este cliente?')) return;
    setDeleting(id);
    try {
      await deleteClient(id);
      setToast('Cliente eliminado');
    } catch (e) {
      setToast('Error: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setDeleting(null);
    }
  };

  const getPriceListName = (id: number | string | null | undefined) => {
    if (!id) return null;
    return priceLists.find((pl) => String(pl.id) === String(id))?.name ?? null;
  };

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-user-group text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
            <p className="text-gray-500 text-sm">{clients.length} clientes registrados</p>
          </div>
        </div>
        <button onClick={() => setEditing({ ...EMPTY })} className="btn-primary whitespace-nowrap">
          <i className="fa-solid fa-plus mr-2" />Nuevo cliente
        </button>
      </header>

      <div className="admin-card">
        <input
          className="input-field mb-4"
          placeholder="Buscar por nombre, dirección, CUIT, teléfono o código..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="overflow-x-auto">
          <table className="table-admin">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>CUIT / DNI</th>
                <th>Condición</th>
                <th>Teléfono</th>
                <th>Lista precios</th>
                <th>Notas</th>
                <th className="w-24">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No hay clientes</td></tr>
              )}
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td>
                    <div className="font-medium">{c.name}</div>
                    {c.address && <div className="text-xs text-gray-400 truncate max-w-xs">{c.address}</div>}
                  </td>
                  <td className="text-sm text-gray-600">{c.cuit || <span className="text-gray-300">—</span>}</td>
                  <td>
                    <span className={`text-xs rounded px-2 py-0.5 ${
                      c.tax === 'Responsable Inscripto' ? 'bg-blue-100 text-blue-700' :
                      c.tax === 'Monotributista' ? 'bg-purple-100 text-purple-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>{c.tax ?? 'CF'}</span>
                  </td>
                  <td className="text-sm">{c.phone || <span className="text-gray-300">—</span>}</td>
                  <td className="text-sm">{getPriceListName(c.price_list_id) ?? <span className="text-gray-300">—</span>}</td>
                  <td className="text-sm text-gray-500 max-w-[140px] truncate">{c.notes || <span className="text-gray-300">—</span>}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => setEditing({ ...c })} className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Editar">
                        <i className="fa-solid fa-pen text-xs" />
                      </button>
                      <button onClick={() => handleDelete(c.id)} disabled={deleting === c.id} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Eliminar">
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
        <Modal title={editing.id ? 'Editar cliente' : 'Nuevo cliente'} onClose={() => setEditing(null)}>
          <ClientForm
            initial={editing}
            priceLists={priceLists}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
            saving={saving}
          />
        </Modal>
      )}
    </div>
  );
}
