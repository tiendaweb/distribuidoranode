'use client';

import { useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/appStore';
import { APP_CONFIG } from '@/lib/config';
import type { Client } from '@distribuidora/shared';

type Row = Client & { _dirty?: boolean; _isNew?: boolean };

const COLUMNS: { key: keyof Client; label: string; width: string }[] = [
  { key: 'name',        label: 'Nombre',    width: 'w-48' },
  { key: 'client_code', label: 'Código',    width: 'w-24' },
  { key: 'address',     label: 'Dirección', width: 'w-56' },
  { key: 'phone',       label: 'Teléfono',  width: 'w-32' },
  { key: 'email',       label: 'Email',     width: 'w-44' },
  { key: 'cuit',        label: 'CUIT',      width: 'w-36' },
  { key: 'tax',         label: 'Condición', width: 'w-44' },
];

function generateId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

function rowsToCSV(rows: Row[]): string {
  const header = COLUMNS.map((c) => c.label).join(',');
  const body = rows.map((r) =>
    COLUMNS.map((c) => `"${String(r[c.key] ?? '').replace(/"/g, '""')}"`).join(',')
  ).join('\n');
  return header + '\n' + body;
}

function csvToRows(csv: string, existingClients: Client[]): Partial<Client>[] {
  const lines = csv.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const COL_MAP: Record<string, keyof Client> = {
    'nombre': 'name', 'name': 'name',
    'código': 'client_code', 'codigo': 'client_code', 'code': 'client_code',
    'dirección': 'address', 'direccion': 'address', 'address': 'address',
    'teléfono': 'phone', 'telefono': 'phone', 'phone': 'phone',
    'email': 'email',
    'cuit': 'cuit',
    'condición': 'tax', 'condicion': 'tax', 'tax': 'tax',
  };
  return lines.slice(1).filter((l) => l.trim()).map((line) => {
    const vals = line.match(/("(?:[^"]|"")*"|[^,]*)/g) ?? [];
    const row: Partial<Client> = { id: generateId() };
    headers.forEach((h, i) => {
      const key = COL_MAP[h];
      if (key && vals[i] !== undefined) {
        (row as Record<string, string>)[key] = vals[i].replace(/^"|"$/g, '').replace(/""/g, '"').trim();
      }
    });
    // match by name to existing clients to preserve IDs
    if (row.name) {
      const existing = existingClients.find((c) => c.name.toLowerCase() === String(row.name).toLowerCase());
      if (existing) row.id = existing.id;
    }
    return row;
  });
}

export default function EditorMasivoPage() {
  const clients = useAppStore((s) => s.clients);
  const saveClient = useAppStore((s) => s.saveClient);
  const setToast = useAppStore((s) => s.setToast);

  const [rows, setRows] = useState<Row[]>(() => clients.map((c) => ({ ...c })));
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirtyCount = useMemo(() => rows.filter((r) => r._dirty || r._isNew).length, [rows]);

  const setField = (idx: number, key: keyof Client, value: string) => {
    setRows((prev) => prev.map((r, i) => i === idx ? { ...r, [key]: value, _dirty: true } : r));
  };

  const addRow = () => {
    setRows((prev) => [...prev, {
      id: generateId(), name: '', address: '', phone: '', email: '',
      cuit: '', tax: 'Consumidor Final', client_code: '', notes: '',
      _isNew: true, _dirty: true,
    }]);
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveAll = async () => {
    const changed = rows.filter((r) => r._dirty || r._isNew);
    if (!changed.length) { setToast('Sin cambios'); return; }
    if (!changed.every((r) => r.name.trim())) { setToast('Todos los clientes deben tener nombre'); return; }
    setSaving(true);
    let ok = 0; let err = 0;
    for (const row of changed) {
      try {
        await saveClient(row);
        ok++;
      } catch { err++; }
    }
    setSaving(false);
    setRows((prev) => prev.map((r) => ({ ...r, _dirty: false, _isNew: false })));
    setToast(`Guardados: ${ok}${err > 0 ? ` · Errores: ${err}` : ''}`);
  };

  const exportCSV = () => {
    const csv = rowsToCSV(rows);
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `clientes-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTemplate = () => {
    const header = COLUMNS.map((c) => c.label).join(',');
    const example = ['"Juan Pérez"','"C001"','"Calle Falsa 123"','"2291-555000"','"juan@ejemplo.com"','"20-12345678-9"','"Responsable Inscripto"'].join(',');
    const csv = header + '\n' + example;
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'plantilla-clientes.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const imported = csvToRows(text, clients);
      if (!imported.length) { setToast('No se encontraron filas válidas en el CSV'); return; }
      // Merge: update existing by id, append new
      setRows((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        imported.forEach((row) => {
          if (row.id && map.has(row.id)) {
            map.set(row.id, { ...map.get(row.id)!, ...row, _dirty: true });
          } else if (row.id) {
            map.set(row.id, { name:'', address:'', phone:'', email:'', cuit:'', tax:'Consumidor Final', client_code:'', notes:'', ...row, _isNew: true, _dirty: true } as Row);
          }
        });
        return Array.from(map.values());
      });
      setToast(`${imported.length} filas importadas`);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Editor masivo de clientes</h1>
          <p className="text-gray-400 text-xs">Editá como hoja de cálculo. {rows.length} clientes · {dirtyCount} con cambios</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={downloadTemplate} className="btn-secondary text-xs py-1.5 px-3">
            <i className="fa-solid fa-file-csv mr-1" />Plantilla
          </button>
          <button onClick={() => fileRef.current?.click()} className="btn-secondary text-xs py-1.5 px-3">
            <i className="fa-solid fa-upload mr-1" />Importar CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
          <button onClick={exportCSV} className="btn-secondary text-xs py-1.5 px-3">
            <i className="fa-solid fa-download mr-1" />Exportar CSV
          </button>
          <button onClick={addRow} className="btn-secondary text-xs py-1.5 px-3">
            <i className="fa-solid fa-plus mr-1" />Nueva fila
          </button>
          <Link href="/admin/clientes" className="btn-secondary text-xs py-1.5 px-3">← Volver</Link>
          <button onClick={saveAll} disabled={saving || !dirtyCount} className="btn-primary text-xs py-1.5 px-3 disabled:opacity-40">
            {saving ? 'Guardando...' : `Guardar${dirtyCount > 0 ? ` (${dirtyCount})` : ''}`}
          </button>
        </div>
      </div>

      <div className="admin-card overflow-x-auto p-0">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 border-b">
              <th className="px-3 py-2.5 text-left text-xs font-bold text-gray-500 w-8">#</th>
              {COLUMNS.map((col) => (
                <th key={col.key} className={`px-3 py-2.5 text-left text-xs font-bold text-gray-500 ${col.width}`}>{col.label}</th>
              ))}
              <th className="px-3 py-2.5 w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 && (
              <tr><td colSpan={COLUMNS.length + 2} className="text-center py-10 text-gray-400">Sin clientes. Importá un CSV o agrega filas.</td></tr>
            )}
            {rows.map((row, idx) => (
              <tr key={row.id ?? idx} className={`${row._dirty || row._isNew ? 'bg-yellow-50' : 'hover:bg-gray-50'}`}>
                <td className="px-3 py-1.5 text-gray-400 text-xs">{idx + 1}</td>
                {COLUMNS.map((col) => (
                  <td key={col.key} className="px-1 py-1">
                    {col.key === 'tax' ? (
                      <select
                        className="w-full input-field py-0.5 text-xs"
                        value={String(row[col.key] ?? '')}
                        onChange={(e) => setField(idx, col.key, e.target.value)}
                      >
                        {APP_CONFIG.TAX_CONDITIONS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="w-full input-field py-0.5 text-xs"
                        value={String(row[col.key] ?? '')}
                        onChange={(e) => setField(idx, col.key, e.target.value)}
                        placeholder={col.label}
                      />
                    )}
                  </td>
                ))}
                <td className="px-2 py-1">
                  <button type="button" onClick={() => removeRow(idx)} className="text-red-400 hover:text-red-600 text-xs">
                    <i className="fa-solid fa-trash" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="px-4 py-3 border-t bg-gray-50 flex justify-between items-center text-sm">
          <span className="text-gray-500">{rows.length} clientes · {dirtyCount} con cambios pendientes</span>
          <button onClick={addRow} className="text-blue-600 hover:text-blue-700 text-sm font-medium">
            <i className="fa-solid fa-plus mr-1" />Agregar fila
          </button>
        </div>
      </div>
    </div>
  );
}
