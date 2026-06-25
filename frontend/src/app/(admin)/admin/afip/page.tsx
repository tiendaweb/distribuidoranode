'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { useAppStore } from '@/store/appStore';
import type { AfipConfig } from '@distribuidora/shared';

const EMPTY: AfipConfig = {
  cuit: '',
  razon_social: '',
  punto_venta: 1,
  entorno: 'testing',
  certificado: '',
  clave_privada: '',
  habilitado: false,
  iibb: '',
  inicio_actividades: '',
  domicilio_comercial: '',
};

export default function AfipPage() {
  const setToast = useAppStore((s) => s.setToast);
  const [config, setConfig] = useState<AfipConfig>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message?: string; error?: string } | null>(null);

  useEffect(() => {
    apiFetch<AfipConfig>('/afip/config')
      .then((cfg) => setConfig({ ...EMPTY, ...cfg }))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const set = (k: keyof AfipConfig, v: string | number | boolean) => setConfig((c) => ({ ...c, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await apiFetch<AfipConfig>('/afip/config', { method: 'PUT', body: JSON.stringify(config) });
      setConfig({ ...EMPTY, ...saved });
      setToast('Configuración AFIP guardada');
    } catch (err) {
      setToast('Error: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiFetch<{ ok: boolean; message?: string; error?: string }>('/afip/test', { method: 'POST' });
      setTestResult(result);
    } catch (err) {
      setTestResult({ ok: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <div className="admin-card text-center py-10 text-gray-400">Cargando configuración AFIP...</div>;

  return (
    <div className="space-y-6">
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
          <i className="fa-solid fa-file-invoice text-xl" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AFIP / ARCA</h1>
          <p className="text-gray-500 text-sm">Configuración de facturación electrónica</p>
        </div>
      </header>

      <form onSubmit={save} className="space-y-4">
        <div className="admin-card space-y-4">
          <h2 className="font-bold text-gray-700 border-b pb-2">Datos del contribuyente</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">CUIT</label>
              <input className="input-field" value={config.cuit ?? ''} onChange={(e) => set('cuit', e.target.value)} placeholder="20-12345678-9" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Razón social</label>
              <input className="input-field" value={config.razon_social ?? ''} onChange={(e) => set('razon_social', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Punto de venta</label>
              <input type="number" min="1" className="input-field" value={config.punto_venta ?? 1} onChange={(e) => set('punto_venta', Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Entorno</label>
              <select className="input-field" value={config.entorno ?? 'testing'} onChange={(e) => set('entorno', e.target.value)}>
                <option value="testing">Testing (homologación)</option>
                <option value="production">Producción</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">IIBB</label>
              <input className="input-field" value={config.iibb ?? ''} onChange={(e) => set('iibb', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Inicio de actividades</label>
              <input type="date" className="input-field" value={config.inicio_actividades ?? ''} onChange={(e) => set('inicio_actividades', e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Domicilio comercial</label>
              <input className="input-field" value={config.domicilio_comercial ?? ''} onChange={(e) => set('domicilio_comercial', e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!config.habilitado} onChange={(e) => set('habilitado', e.target.checked)} className="rounded" />
            <span className="text-sm font-medium">Facturación AFIP habilitada</span>
          </label>
        </div>

        <div className="admin-card space-y-4">
          <h2 className="font-bold text-gray-700 border-b pb-2">Credenciales digitales</h2>
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-sm text-yellow-800">
            <i className="fa-solid fa-triangle-exclamation mr-2" />
            El certificado y la clave privada se guardan en la base de datos. Usá el entorno de <strong>testing</strong> para pruebas.
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Certificado (.crt / PEM)</label>
            <textarea className="input-field h-28 font-mono text-xs resize-none" value={config.certificado ?? ''} onChange={(e) => set('certificado', e.target.value)} placeholder="-----BEGIN CERTIFICATE-----&#10;..." />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Clave privada (.key / PEM)</label>
            <textarea className="input-field h-28 font-mono text-xs resize-none" value={config.clave_privada ?? ''} onChange={(e) => set('clave_privada', e.target.value)} placeholder="-----BEGIN PRIVATE KEY-----&#10;..." />
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
          <button type="button" onClick={testConnection} disabled={testing} className="btn-secondary px-6">
            {testing ? <><i className="fa-solid fa-spinner fa-spin mr-2" />Probando...</> : <><i className="fa-solid fa-plug mr-2" />Probar conexión</>}
          </button>
        </div>
      </form>

      {testResult && (
        <div className={`admin-card border ${testResult.ok ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
          <div className={`flex items-start gap-3 ${testResult.ok ? 'text-green-800' : 'text-red-800'}`}>
            <i className={`fa-solid ${testResult.ok ? 'fa-check-circle text-green-500' : 'fa-times-circle text-red-500'} text-xl mt-0.5`} />
            <div>
              <p className="font-semibold">{testResult.ok ? 'Conexión exitosa' : 'Error de conexión'}</p>
              <p className="text-sm mt-1">{testResult.message ?? testResult.error ?? ''}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
