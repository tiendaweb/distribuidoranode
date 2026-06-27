'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAppStore } from '@/store/appStore';
import { EMISOR_CONDITIONS, allowedDocLetters } from '@distribuidora/shared';
import type { AfipConfig } from '@distribuidora/shared';

const EMPTY: AfipConfig = {
  cuit: '',
  razon_social: '',
  punto_venta: 1,
  entorno: 'testing',
  certificado: '',
  clave_privada: '',
  certificado_prod: '',
  clave_privada_prod: '',
  habilitado: false,
  iibb: '',
  inicio_actividades: '',
  domicilio_comercial: '',
  tipo_contribuyente: 'Monotributista',
  comprobantes_habilitados: ['c'],
};

type Status = 'unknown' | 'ok' | 'error' | 'loading';

interface PointOfSale { number: number; type: string; isBlocked: boolean; blockedSince?: string; }

interface CertInfo {
  ok: boolean;
  subject?: string;
  issuer?: string;
  validFrom?: string;
  validTo?: string;
  isTest?: boolean;
  error?: string;
}

function StatusDot({ status }: { status: Status }) {
  const colors: Record<Status, string> = {
    ok: 'bg-green-500',
    error: 'bg-red-500',
    loading: 'bg-yellow-400 animate-pulse',
    unknown: 'bg-gray-300',
  };
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${colors[status]}`} />;
}

function StatusCard({ label, status, detail }: { label: string; status: Status; detail?: string }) {
  const bg: Record<Status, string> = {
    ok: 'bg-green-50 border-green-200',
    error: 'bg-red-50 border-red-200',
    loading: 'bg-yellow-50 border-yellow-200',
    unknown: 'bg-gray-50 border-gray-200',
  };
  const text: Record<Status, string> = {
    ok: 'text-green-700',
    error: 'text-red-700',
    loading: 'text-yellow-700',
    unknown: 'text-gray-500',
  };
  return (
    <div className={`rounded-xl border p-4 flex items-start gap-3 ${bg[status]}`}>
      <StatusDot status={status} />
      <div>
        <p className={`font-semibold text-sm ${text[status]}`}>{label}</p>
        {detail && <p className={`text-xs mt-0.5 ${text[status]} opacity-80`}>{detail}</p>}
      </div>
    </div>
  );
}

function CertMeta({ info, expectTest }: { info: CertInfo | null; expectTest: boolean }) {
  if (!info) return null;
  if (!info.ok) {
    return <p className="text-xs text-red-600 mt-1"><i className="fa-solid fa-circle-xmark mr-1" />{info.error ?? 'Certificado inválido'}</p>;
  }
  const mismatch = info.isTest !== undefined && info.isTest !== expectTest;
  const validTo = info.validTo ? new Date(info.validTo) : null;
  const days = validTo ? Math.floor((validTo.getTime() - Date.now()) / 86400000) : null;
  return (
    <div className="text-xs mt-1 space-y-0.5">
      <p className="text-gray-500">
        <span className={`inline-block px-1.5 py-0.5 rounded font-semibold mr-1 ${info.isTest ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
          {info.isTest ? 'Homologación (test)' : 'Producción'}
        </span>
        {days !== null && (days > 0 ? `vence en ${days}d` : 'vencido')}
      </p>
      {info.subject && <p className="text-gray-400 truncate" title={info.subject}>Sujeto: {info.subject}</p>}
      {mismatch && (
        <p className="text-red-600 font-semibold">
          <i className="fa-solid fa-triangle-exclamation mr-1" />
          Este certificado es de {info.isTest ? 'homologación' : 'producción'} pero está en el bloque de {expectTest ? 'homologación' : 'producción'}. No funcionará en este entorno.
        </p>
      )}
    </div>
  );
}

export default function ArcaPage() {
  const setToast = useAppStore((s) => s.setToast);
  const [config, setConfig] = useState<AfipConfig>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverStatus, setServerStatus] = useState<Status>('loading');
  const [credStatus, setCredStatus] = useState<Status>('unknown');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg?: string; error?: string } | null>(null);
  const [pointsOfSale, setPointsOfSale] = useState<PointOfSale[]>([]);
  const [loadingPuntos, setLoadingPuntos] = useState(false);
  const [openSection, setOpenSection] = useState<'config' | 'cert' | null>('config');
  const [certInfoHomo, setCertInfoHomo] = useState<CertInfo | null>(null);
  const [certInfoProd, setCertInfoProd] = useState<CertInfo | null>(null);
  const [csrCopied, setCsrCopied] = useState(false);
  const certRef = useRef<HTMLTextAreaElement>(null);
  const keyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    apiFetch<AfipConfig>('/afip/config')
      .then((cfg) => setConfig({ ...EMPTY, ...cfg }))
      .catch(() => {})
      .finally(() => setLoading(false));

    apiFetch<{ ok: boolean }>('/afip/test', { method: 'POST' })
      .then((r) => setServerStatus(r.ok ? 'ok' : 'error'))
      .catch(() => setServerStatus('error'));
  }, []);

  const set = (k: keyof AfipConfig, v: string | number | boolean | string[]) =>
    setConfig((c) => ({ ...c, [k]: v }));

  const copyCsr = async () => {
    const csr = config.csr_prod ?? '';
    if (!csr) return;
    try {
      await navigator.clipboard.writeText(csr);
      setCsrCopied(true);
      setTimeout(() => setCsrCopied(false), 2000);
    } catch {
      setToast('No se pudo copiar. Seleccioná y copiá manualmente.');
    }
  };

  const downloadCsr = () => {
    const csr = config.csr_prod ?? '';
    if (!csr) return;
    const blob = new Blob([csr], { type: 'application/pkcs10' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'request_prod.csr';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (field: keyof AfipConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => set(field, String(ev.target?.result ?? ''));
    reader.readAsText(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await apiFetch<AfipConfig>('/afip/config', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig({ ...EMPTY, ...saved });
      setToast('Configuración ARCA guardada');
    } catch (err) {
      setToast('Error: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleTestServer = async () => {
    setServerStatus('loading');
    try {
      const r = await apiFetch<{ ok: boolean; msg?: string }>('/afip/test', { method: 'POST' });
      setServerStatus(r.ok ? 'ok' : 'error');
    } catch {
      setServerStatus('error');
    }
  };

  const handleTestCredentials = async () => {
    setTesting(true);
    setTestResult(null);
    setCredStatus('loading');
    try {
      const r = await apiFetch<{ ok: boolean; msg?: string }>('/afip/test-credentials', { method: 'POST' });
      setTestResult(r);
      setCredStatus(r.ok ? 'ok' : 'error');
      if (r.ok) loadPointsOfSale();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestResult({ ok: false, error: msg });
      setCredStatus('error');
    } finally {
      setTesting(false);
    }
  };

  const loadPointsOfSale = async () => {
    setLoadingPuntos(true);
    try {
      const pts = await apiFetch<PointOfSale[]>('/afip/puntos-venta');
      setPointsOfSale(Array.isArray(pts) ? pts : []);
    } catch {
      setPointsOfSale([]);
    } finally {
      setLoadingPuntos(false);
    }
  };

  const inspectCert = async (pem: string, setter: (i: CertInfo | null) => void) => {
    if (!pem.trim()) { setter(null); return; }
    try {
      const info = await apiFetch<CertInfo>('/afip/cert-info', {
        method: 'POST',
        body: JSON.stringify({ cert: pem }),
      });
      setter(info);
    } catch {
      setter(null);
    }
  };

  // Inspeccionar ambos certificados cuando se carga/cambia la configuración.
  useEffect(() => {
    inspectCert(config.certificado ?? '', setCertInfoHomo);
    inspectCert(config.certificado_prod ?? '', setCertInfoProd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.certificado, config.certificado_prod]);

  const isProd = config.entorno === 'production' || config.entorno === 'produccion';
  const activeCertInfo = isProd ? certInfoProd : certInfoHomo;

  const certDaysLeft = (() => {
    if (!activeCertInfo?.ok || !activeCertInfo.validTo) return null;
    const days = Math.floor((new Date(activeCertInfo.validTo).getTime() - Date.now()) / 86400000);
    return isNaN(days) ? null : days;
  })();

  // Aviso de entorno equivocado: cert de test en producción o cert de producción en homologación.
  const certEnvMismatch = activeCertInfo?.ok && activeCertInfo.isTest !== undefined
    ? (isProd && activeCertInfo.isTest) || (!isProd && !activeCertInfo.isTest)
    : false;

  const certStatus: Status = certDaysLeft === null ? 'unknown' : certDaysLeft > 30 ? 'ok' : 'error';

  if (loading) return <div className="admin-card text-center py-10 text-gray-400">Cargando configuración ARCA...</div>;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i className="fa-solid fa-file-invoice text-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">ARCA / Facturación Electrónica</h1>
            <p className="text-gray-500 text-sm">Antes llamado AFIP — Web Services de facturación electrónica Argentina</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/arca/agente" className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors">
            <i className="fa-solid fa-robot" />
            Playbook agente
          </Link>
          <Link href="/admin/arca/docs" className="btn-secondary text-sm flex items-center gap-2">
            <i className="fa-solid fa-book" />
            Documentación
          </Link>
        </div>
      </header>

      {/* Estado del sistema */}
      <div className="admin-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-700 flex items-center gap-2">
            <i className="fa-solid fa-desktop text-gray-400" />
            Estado del sistema
          </h2>
          <button onClick={handleTestServer} className="text-xs text-blue-600 hover:underline">Actualizar</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StatusCard
            label="Servidores ARCA"
            status={serverStatus}
            detail={serverStatus === 'ok' ? 'Operativos' : serverStatus === 'loading' ? 'Verificando...' : 'No disponibles o sin conexión'}
          />
          <StatusCard
            label="Credenciales"
            status={credStatus}
            detail={credStatus === 'unknown' ? 'Probar conexión para verificar' : credStatus === 'ok' ? 'Certificado verificado' : 'Credenciales inválidas o sin configurar'}
          />
          <StatusCard
            label="Certificado digital"
            status={certStatus}
            detail={certDaysLeft === null ? 'Sin certificado cargado' : certDaysLeft > 0 ? `Vence en ${certDaysLeft} días` : 'Certificado vencido'}
          />
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className={`text-xs px-3 py-1 rounded-full font-semibold ${config.habilitado ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
            {config.habilitado ? '● Facturación habilitada' : '○ Facturación deshabilitada'}
          </span>
          <span className={`text-xs px-3 py-1 rounded-full ${isProd ? 'bg-red-100 text-red-700 font-bold' : 'bg-blue-100 text-blue-700'}`}>
            {isProd ? '⚠ PRODUCCIÓN' : 'Homologación (testing)'}
          </span>
        </div>
        {certEnvMismatch && (
          <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 flex gap-2">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
            <div>
              <strong>Certificado del entorno equivocado.</strong> Estás en <strong>{isProd ? 'Producción' : 'Homologación'}</strong> pero
              el certificado cargado es de <strong>{isProd ? 'homologación (test)' : 'producción'}</strong>. AFIP lo rechazará con
              &quot;Certificado no emitido por AC de confianza&quot;. {isProd
                ? 'Cargá el certificado de producción en su bloque.'
                : 'Seleccioná entorno Producción o cargá un certificado de homologación.'}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={save} className="space-y-4">
        {/* Configuración general */}
        <div className="admin-card">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'config' ? null : 'config')}
            className="w-full flex items-center justify-between text-left"
          >
            <h2 className="font-bold text-gray-700 flex items-center gap-2">
              <i className="fa-solid fa-sliders text-gray-400" />
              Configuración general
            </h2>
            <i className={`fa-solid fa-chevron-${openSection === 'config' ? 'up' : 'down'} text-gray-400`} />
          </button>

          {openSection === 'config' && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">CUIT emisor</label>
                  <input className="input-field" value={config.cuit ?? ''} onChange={(e) => set('cuit', e.target.value)} placeholder="20-12345678-9" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Razón social</label>
                  <input className="input-field" value={config.razon_social ?? ''} onChange={(e) => set('razon_social', e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Punto de venta</label>
                  <input type="number" min="1" className="input-field" value={config.punto_venta ?? 1} onChange={(e) => set('punto_venta', Number(e.target.value))} />
                  <p className="text-xs text-gray-400 mt-1">Debe estar habilitado en ARCA como tipo "ONLINE"</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Entorno</label>
                  <select className="input-field" value={config.entorno ?? 'testing'} onChange={(e) => set('entorno', e.target.value)}>
                    <option value="testing">Testing — Homologación (sin efecto fiscal)</option>
                    <option value="production">Producción — Facturas reales</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">IIBB (Ingresos Brutos)</label>
                  <input className="input-field" value={config.iibb ?? ''} onChange={(e) => set('iibb', e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Inicio de actividades</label>
                  <input type="date" className="input-field" value={config.inicio_actividades ?? ''} onChange={(e) => set('inicio_actividades', e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Condición fiscal del emisor</label>
                  <select className="input-field" value={config.tipo_contribuyente ?? 'Monotributista'} onChange={(e) => set('tipo_contribuyente', e.target.value)}>
                    {EMISOR_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <p className="text-xs text-gray-400 mt-1">Determina qué comprobantes podés emitir. Monotributista/Exento: solo Factura C.</p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">Domicilio comercial</label>
                  <input className="input-field" value={config.domicilio_comercial ?? ''} onChange={(e) => set('domicilio_comercial', e.target.value)} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">Comprobantes habilitados</label>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const allowed = allowedDocLetters(config.tipo_contribuyente);
                      const enabled = config.comprobantes_habilitados ?? ['c'];
                      return (['a', 'b', 'c'] as const).map((l) => {
                        const permitido = allowed.includes(l);
                        const activo = enabled.includes(l);
                        return (
                          <label key={l} className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer text-sm ${!permitido ? 'opacity-40 cursor-not-allowed bg-gray-50' : activo ? 'border-blue-400 bg-blue-50' : 'hover:bg-gray-50'}`}>
                            <input
                              type="checkbox"
                              className="w-4 h-4"
                              disabled={!permitido}
                              checked={permitido && activo}
                              onChange={(e) => {
                                const cur = new Set(config.comprobantes_habilitados ?? ['c']);
                                if (e.target.checked) cur.add(l); else cur.delete(l);
                                set('comprobantes_habilitados', Array.from(cur));
                              }}
                            />
                            Factura {l.toUpperCase()}
                          </label>
                        );
                      });
                    })()}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Tipos que aparecen en el POS. Los no permitidos por la condición del emisor quedan deshabilitados.</p>
                </div>
              </div>
              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border hover:bg-gray-50">
                <input type="checkbox" checked={!!config.habilitado} onChange={(e) => set('habilitado', e.target.checked)} className="rounded w-4 h-4" />
                <div>
                  <p className="text-sm font-semibold">Habilitar facturación electrónica</p>
                  <p className="text-xs text-gray-400">Activa el botón de autorizar factura en el POS</p>
                </div>
              </label>
            </div>
          )}
        </div>

        {/* Certificado digital */}
        <div className="admin-card">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'cert' ? null : 'cert')}
            className="w-full flex items-center justify-between text-left"
          >
            <h2 className="font-bold text-gray-700 flex items-center gap-2">
              <i className="fa-solid fa-shield-halved text-gray-400" />
              Certificado digital
              {certDaysLeft !== null && (
                <span className={`text-xs px-2 py-0.5 rounded-full ml-1 ${certDaysLeft > 30 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {certDaysLeft > 0 ? `${certDaysLeft}d` : 'Vencido'}
                </span>
              )}
            </h2>
            <i className={`fa-solid fa-chevron-${openSection === 'cert' ? 'up' : 'down'} text-gray-400`} />
          </button>

          {openSection === 'cert' && (
            <div className="mt-4 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 flex gap-2">
                <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
                <div>
                  <strong>Seguridad:</strong> Las credenciales se guardan cifradas en la base de datos.
                  Nunca las subas al repositorio Git ni las compartas por email.
                  <Link href="/admin/arca/docs#certificado" className="underline ml-1">Ver guía completa →</Link>
                </div>
              </div>

              {/* ── Bloque HOMOLOGACIÓN ── */}
              <div className={`rounded-xl border p-4 space-y-3 ${!isProd ? 'border-blue-300 bg-blue-50/40' : 'border-gray-200'}`}>
                <p className="text-sm font-bold text-blue-800 flex items-center gap-2">
                  <i className="fa-solid fa-flask" /> Certificado de Homologación (testing)
                  {!isProd && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-600 text-white">ENTORNO ACTIVO</span>}
                </p>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">Certificado (.crt / .pem)</label>
                    <label className="text-xs text-blue-600 cursor-pointer hover:underline">
                      <i className="fa-solid fa-upload mr-1" />Cargar archivo
                      <input type="file" accept=".pem,.crt,.cer" className="hidden" onChange={handleFileUpload('certificado')} />
                    </label>
                  </div>
                  <textarea
                    ref={certRef}
                    className="input-field h-24 font-mono text-xs resize-none"
                    value={config.certificado ?? ''}
                    onChange={(e) => set('certificado', e.target.value)}
                    placeholder={'-----BEGIN CERTIFICATE-----\nMIIE...\n-----END CERTIFICATE-----'}
                  />
                  <CertMeta info={certInfoHomo} expectTest={true} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">Clave privada (.key / .pem)</label>
                    <label className="text-xs text-blue-600 cursor-pointer hover:underline">
                      <i className="fa-solid fa-upload mr-1" />Cargar archivo
                      <input type="file" accept=".key,.pem" className="hidden" onChange={handleFileUpload('clave_privada')} />
                    </label>
                  </div>
                  <textarea
                    ref={keyRef}
                    className="input-field h-24 font-mono text-xs resize-none"
                    value={config.clave_privada ?? ''}
                    onChange={(e) => set('clave_privada', e.target.value)}
                    placeholder={'-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----'}
                  />
                </div>
              </div>

              {/* ── Bloque PRODUCCIÓN ── */}
              <div className={`rounded-xl border p-4 space-y-3 ${isProd ? 'border-red-300 bg-red-50/40' : 'border-gray-200'}`}>
                <p className="text-sm font-bold text-red-800 flex items-center gap-2">
                  <i className="fa-solid fa-building-columns" /> Certificado de Producción (facturas reales)
                  {isProd && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-600 text-white">ENTORNO ACTIVO</span>}
                </p>
                <p className="text-xs text-gray-500">
                  Generá este certificado en AFIP &gt; <strong>Administración de Certificados Digitales</strong> (no WSASS) y autorizá el servicio <strong>wsfe en producción</strong>.
                  <Link href="/admin/arca/agente#produccion" className="underline ml-1">Ver procedimiento →</Link>
                </p>

                {/* CSR de producción para subir a AFIP */}
                {config.csr_prod && (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-gray-700">
                        <i className="fa-solid fa-file-signature mr-1 text-gray-400" />
                        Paso 1 — CSR de producción (subí esto a AFIP)
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={copyCsr}
                          className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-colors ${csrCopied ? 'bg-green-100 text-green-700' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                        >
                          <i className={`fa-solid ${csrCopied ? 'fa-check' : 'fa-copy'} mr-1`} />
                          {csrCopied ? 'Copiado' : 'Copiar CSR'}
                        </button>
                        <button
                          type="button"
                          onClick={downloadCsr}
                          className="text-xs px-2.5 py-1 rounded-lg font-semibold bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors"
                        >
                          <i className="fa-solid fa-download mr-1" />
                          Descargar
                        </button>
                      </div>
                    </div>
                    <textarea
                      readOnly
                      onFocus={(e) => e.currentTarget.select()}
                      className="input-field h-24 font-mono text-[11px] resize-none bg-white"
                      value={config.csr_prod}
                    />
                    <p className="text-[11px] text-gray-400">
                      En AFIP → Administración de Certificados Digitales → Agregar certificado → pegá/subí este CSR. Después descargá el .crt y cargalo abajo.
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">Certificado de producción (.crt / .pem)</label>
                    <label className="text-xs text-blue-600 cursor-pointer hover:underline">
                      <i className="fa-solid fa-upload mr-1" />Cargar archivo
                      <input type="file" accept=".pem,.crt,.cer" className="hidden" onChange={handleFileUpload('certificado_prod')} />
                    </label>
                  </div>
                  <textarea
                    className="input-field h-24 font-mono text-xs resize-none"
                    value={config.certificado_prod ?? ''}
                    onChange={(e) => set('certificado_prod', e.target.value)}
                    placeholder={'-----BEGIN CERTIFICATE-----\nMIIE...\n-----END CERTIFICATE-----'}
                  />
                  <CertMeta info={certInfoProd} expectTest={false} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">Clave privada de producción (.key / .pem)</label>
                    <label className="text-xs text-blue-600 cursor-pointer hover:underline">
                      <i className="fa-solid fa-upload mr-1" />Cargar archivo
                      <input type="file" accept=".key,.pem" className="hidden" onChange={handleFileUpload('clave_privada_prod')} />
                    </label>
                  </div>
                  <textarea
                    className="input-field h-24 font-mono text-xs resize-none"
                    value={config.clave_privada_prod ?? ''}
                    onChange={(e) => set('clave_privada_prod', e.target.value)}
                    placeholder={'-----BEGIN RSA PRIVATE KEY-----\nMIIE...\n-----END RSA PRIVATE KEY-----'}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button type="submit" disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
            <i className="fa-solid fa-floppy-disk" />
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
          <button
            type="button"
            onClick={handleTestCredentials}
            disabled={testing}
            className="btn-secondary px-6 flex items-center justify-center gap-2"
          >
            <i className={`fa-solid ${testing ? 'fa-spinner fa-spin' : 'fa-plug'}`} />
            {testing ? 'Probando...' : 'Probar conexión'}
          </button>
        </div>
      </form>

      {/* Test result */}
      {testResult && (
        <div className={`admin-card border ${testResult.ok ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
          <div className={`flex items-start gap-3 ${testResult.ok ? 'text-green-800' : 'text-red-800'}`}>
            <i className={`fa-solid ${testResult.ok ? 'fa-circle-check text-green-500' : 'fa-circle-xmark text-red-500'} text-xl mt-0.5`} />
            <div>
              <p className="font-semibold">{testResult.ok ? 'Conexión exitosa' : 'Error de conexión'}</p>
              <p className="text-sm mt-1 font-mono">{testResult.msg ?? testResult.error ?? ''}</p>
            </div>
          </div>
        </div>
      )}

      {/* Puntos de venta */}
      <div className="admin-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-gray-700 flex items-center gap-2">
            <i className="fa-solid fa-store text-gray-400" />
            Puntos de venta habilitados
          </h2>
          <button
            onClick={loadPointsOfSale}
            disabled={loadingPuntos}
            className="text-xs text-blue-600 hover:underline flex items-center gap-1"
          >
            <i className={`fa-solid ${loadingPuntos ? 'fa-spinner fa-spin' : 'fa-arrows-rotate'}`} />
            {loadingPuntos ? 'Consultando...' : 'Consultar ARCA'}
          </button>
        </div>
        {pointsOfSale.length === 0 ? (
          <p className="text-sm text-gray-400 py-2">
            Guardá la configuración y hacé clic en &quot;Probar conexión&quot; para ver los puntos de venta habilitados en ARCA.
          </p>
        ) : (
          <div className="space-y-2">
            {pointsOfSale.map((pv) => {
              const active = !pv.isBlocked;
              const inUse = Number(config.punto_venta) === pv.number;
              return (
                <div key={pv.number} className={`flex items-center justify-between rounded-xl px-4 py-2 text-sm ${inUse ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50'}`}>
                  <span className="font-mono font-semibold flex items-center gap-2">
                    PV {String(pv.number).padStart(4, '0')}
                    {inUse && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-600 text-white font-sans">EN USO</span>}
                  </span>
                  <span className="text-gray-500 truncate px-2">{pv.type}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {active ? 'Activo' : 'Bloqueado'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Link to docs */}
      <div className="admin-card bg-blue-50 border border-blue-200">
        <div className="flex items-center gap-4">
          <i className="fa-solid fa-book-open text-blue-400 text-2xl" />
          <div className="flex-1">
            <p className="font-semibold text-blue-800">¿Primera vez configurando ARCA?</p>
            <p className="text-sm text-blue-600">Seguí la guía paso a paso: cómo obtener el certificado, habilitar el punto de venta y emitir tu primera factura.</p>
          </div>
          <Link href="/admin/arca/docs" className="btn-primary text-sm whitespace-nowrap">
            Ver guía completa
          </Link>
        </div>
      </div>
    </div>
  );
}
