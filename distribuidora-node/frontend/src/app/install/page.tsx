'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

type InstallStatus = { installed: boolean };

export default function InstallPage() {
  const router = useRouter();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<InstallStatus>('/install/status')
      .then((status) => setInstalled(status.installed))
      .catch((err: Error) => setError(err.message));
  }, []);

  const runInstall = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<{ message?: string }>('/install', { method: 'POST', body: JSON.stringify({}) });
      setMessage(result.message ?? 'Instalación completada');
      setInstalled(true);
      setTimeout(() => router.push('/login'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo instalar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-xl bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
        <div>
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Instalador web</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-2">La Distribuidora</h1>
          <p className="text-slate-600 mt-2">Inicializa MongoDB con datos demo, listas de precios y el usuario administrador.</p>
        </div>

        {installed === null && !error && <p className="text-slate-500">Consultando estado de instalación...</p>}

        {installed === true && (
          <div className="rounded-xl bg-green-50 border border-green-200 p-4 text-green-800">
            El sistema ya está instalado. Puede ingresar al panel desde <button type="button" onClick={() => router.push('/login')} className="font-semibold underline">/login</button>.
          </div>
        )}

        {installed === false && (
          <div className="space-y-4">
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-blue-900">
              Se crearán 20 productos, 12 clientes, 3 slides, 3 listas de precios y el usuario admin de demostración.
            </div>
            <button type="button" onClick={runInstall} disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Instalando...' : 'Ejecutar instalación'}
            </button>
          </div>
        )}

        {message && <p className="rounded-lg bg-green-50 text-green-700 p-3">{message}</p>}
        {error && <p className="rounded-lg bg-red-50 text-red-700 p-3">{error}</p>}
      </section>
    </main>
  );
}
