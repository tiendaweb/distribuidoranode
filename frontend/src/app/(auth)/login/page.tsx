'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAppStore } from '@/store/appStore';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = useAppStore((s) => s.setUser);
  const setAdminMode = useAppStore((s) => s.setAdminMode);
  const [email, setEmail] = useState('admin@ladistribuidora.com');
  const [password, setPassword] = useState('admin@ladistribuidora.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<{ user: { id: string; email: string; name: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(result.user);
      setAdminMode(true);
      router.push(searchParams.get('next') || '/admin');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciales inválidas');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-5">
        <div>
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Volver a tienda</Link>
          <h1 className="text-3xl font-bold text-slate-900 mt-4">Ingresar al panel</h1>
          <p className="text-slate-600 mt-2">Acceso administrativo protegido por sesión JWT.</p>
        </div>
        <label className="block text-sm font-medium text-slate-700">Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field mt-1" required />
        </label>
        <label className="block text-sm font-medium text-slate-700">Contraseña
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field mt-1" required />
        </label>
        {error && <p className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3">{loading ? 'Ingresando...' : 'Ingresar'}</button>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
