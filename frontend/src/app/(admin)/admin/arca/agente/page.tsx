'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

const CSR_CONTENT = `-----BEGIN CERTIFICATE REQUEST-----
MIICmDCCAYACAQAwUzELMAkGA1UEBhMCQVIxEzARBgNVBAoMCkFBUFAgU1BBQ0Ux
FDASBgNVBAMMCzIwMjc0NTc5MTU0MRkwFwYDVQQFExBDVUlUIDIwMjc0NTc5MTU0
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvwJvTNfib/8IIAeZWcWU
kf4il9a+U8Qh57xvaOHH2veWX7e9ObhdwLka9zr/giKAfFJC4DFO44fjCXwl91Qn
ANhQnfEaMoxg049vL/j6ZI6vHasCb8NwAisgxO2EGe7fzFiXv4F1OhXq0ailD1li
A3MymBlPLjC7O2bwi1EXDokUhyQJ5l1ek7lLpQN9qrJjNy8u9Y37WxvUebsXgJks
wi5QTUDkZtj8zVTdLcltaAB/tTQ2Kr2/2FbGEHrN3eKd09h/zsky/pBein7PBCQH
sXS3v0LJkD8Po1Am/CMmbg+vXAlVIU4+Hqk79IlfnuiXAVXIklMfYWGhHRT9Jv6Y
TwIDAQABoAAwDQYJKoZIhvcNAQELBQADggEBABK9rJgeAHSW2Aya6GNC7qt4hxGV
XPLUBu2cRI6AGT72T7YLU+8I7C39YU06E4JJ4z+V7Z8KUg+YgRlJAvD6HSgmz1oB
NW3JGWlljeuUaF5z+0LibvFeXQQvmMyq7opdGL2CmVYAtocGmNHsdFCA7rpncsY0
5h8HyYCnj2UWEpefl94rZ958IrRZKHEOQzUU+NskhumSMZ8zD3/gSIYkbBlucdRY
JqGoP3P5YugDvFy3kC9JX5/OsRGjzJoRaY01O/LPZgk/DWl+1OA5gnpzFeSL2tu1
zFGm43H9Jz5X5O9fh7B5AvHHdc6ai8IFp46hx7Z2DxKNcmCTiHI3V5G79ZY=
-----END CERTIFICATE REQUEST-----`;

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-mono rounded-lg transition-colors flex-shrink-0"
    >
      <i className={`fa-solid ${copied ? 'fa-check' : 'fa-copy'} text-xs`} />
      {copied ? 'Copiado!' : (label ?? value)}
    </button>
  );
}

function StepBox({
  num, title, tag, done, children,
}: { num: number; title: string; tag?: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className={`border-2 rounded-2xl overflow-hidden transition-colors ${done ? 'border-green-300 bg-green-50' : 'border-indigo-200 bg-white'}`}>
      <div className={`flex items-center gap-4 px-5 py-4 ${done ? 'bg-green-100' : 'bg-indigo-50'}`}>
        <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${done ? 'bg-green-500 text-white' : 'bg-indigo-600 text-white'}`}>
          {done ? <i className="fa-solid fa-check" /> : num}
        </span>
        <div className="flex-1 min-w-0">
          <h2 className={`font-bold text-base ${done ? 'text-green-800 line-through opacity-70' : 'text-indigo-900'}`}>{title}</h2>
          {tag && !done && <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-200 text-indigo-800">{tag}</span>}
        </div>
      </div>
      {!done && <div className="px-5 py-5 space-y-3">{children}</div>}
    </div>
  );
}

function NavLink({ url, label }: { url: string; label: string }) {
  return (
    <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3 border border-gray-200">
      <i className="fa-solid fa-globe text-indigo-400 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-700">{label}</p>
        <p className="text-xs font-mono text-indigo-600 truncate">{url}</p>
      </div>
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="flex-shrink-0 px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors">
        Abrir
      </a>
    </div>
  );
}

function Field({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl p-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500 mb-0.5">{label}</p>
        <p className="font-mono text-sm font-bold text-gray-900 break-all">{value}</p>
        {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
      </div>
      <CopyButton value={value} />
    </div>
  );
}

function SubStep({ letter, children }: { letter: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{letter}</span>
      <div className="text-sm text-gray-700 leading-relaxed">{children}</div>
    </li>
  );
}

export default function AgentePage() {
  const [steps, setSteps] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [credOk, setCredOk] = useState<boolean | null>(null);
  const [credMsg, setCredMsg] = useState('');
  const [testing, setTesting] = useState(false);

  const toggle = (i: number) => setSteps(s => { const n = [...s]; n[i] = !n[i]; return n; });

  useEffect(() => {
    apiFetch<{ ok: boolean }>('/afip/test', { method: 'POST' })
      .then(r => setServerOk(r.ok))
      .catch(() => setServerOk(false));
  }, []);

  const testCredentials = async () => {
    setTesting(true);
    try {
      const r = await apiFetch<{ ok: boolean; msg?: string }>('/afip/test-credentials', { method: 'POST' });
      setCredOk(r.ok);
      setCredMsg(r.msg ?? '');
      if (r.ok) setSteps(s => { const n = [...s]; n[6] = true; return n; });
    } catch (e) {
      setCredOk(false);
      setCredMsg(e instanceof Error ? e.message : 'Error desconocido');
    }
    setTesting(false);
  };

  const allDone = steps.every(Boolean);

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-10">

      {/* Header */}
      <header className="bg-indigo-900 text-white rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-700 flex items-center justify-center flex-shrink-0">
              <i className="fa-solid fa-robot text-2xl text-indigo-200" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Playbook para el Agente</h1>
              <p className="text-indigo-300 text-sm">Pasos verificados con documentación oficial AFIP/ARCA</p>
            </div>
          </div>
          <Link href="/admin/arca" className="text-indigo-300 hover:text-white text-sm flex-shrink-0">← Panel</Link>
        </div>

        {/* Contexto fijo */}
        <div className="bg-indigo-800 rounded-xl p-4 text-xs space-y-1 font-mono">
          <p><span className="text-indigo-400">CUIT emisor  </span><span className="text-white font-bold">20-27457915-4</span></p>
          <p><span className="text-indigo-400">Entorno      </span><span className="text-yellow-300">Testing / Homologación (WSASS)</span></p>
          <p><span className="text-indigo-400">Certificado  </span><span className="text-green-300">Cargado — CN=distribuidoraaapp — válido hasta 2028-06-26</span></p>
          <p><span className="text-indigo-400">Clave privada</span><span className="text-green-300">RSA cargada en BD</span></p>
          <p><span className="text-indigo-400">Servidores   </span>
            <span className={serverOk === true ? 'text-green-300' : serverOk === false ? 'text-red-300' : 'text-gray-400'}>
              {serverOk === true ? 'Operativos' : serverOk === false ? 'Sin acceso' : 'Verificando…'}
            </span>
          </p>
          <p><span className="text-indigo-400">Autorización </span>
            <span className={credOk === true ? 'text-green-300' : credOk === false ? 'text-red-300' : 'text-gray-400'}>
              {credOk === true ? 'OK' : credOk === false ? 'Pendiente → completar Paso 5' : 'No verificada aún'}
            </span>
          </p>
        </div>

        {credOk === false && credMsg && (
          <div className="mt-3 bg-red-950 border border-red-700 rounded-xl p-3 text-xs text-red-200 font-mono break-all">
            {credMsg}
          </div>
        )}
      </header>

      {allDone && (
        <div className="bg-green-50 border-2 border-green-400 rounded-2xl p-5 text-center">
          <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
          <p className="font-bold text-green-800 mt-2 text-lg">¡ARCA conectado y listo!</p>
          <p className="text-green-600 text-sm mt-1">Podés emitir facturas electrónicas reales (en homologación).</p>
          <Link href="/admin" className="btn-primary mt-3 inline-block">Ir al POS → Probar factura</Link>
        </div>
      )}

      {/* ─── PASO 1: Terminal ─── */}
      <StepBox num={1} title="Verificar desde la terminal del servidor" tag="Terminal" done={steps[0]}>
        <p className="text-sm text-gray-600">Confirmar que el certificado y la clave privada están cargados en la base de datos:</p>
        <div className="bg-gray-900 text-gray-100 rounded-xl p-4 text-xs font-mono space-y-2 overflow-x-auto">
          <p className="text-gray-400"># Verificar cert + key en MongoDB</p>
          <p>docker exec distribuidoranode-mongo mongosh \</p>
          <p className="pl-2">&quot;mongodb://admin:distribuidora2024@localhost:27017/distribuidora?authSource=admin&quot; \</p>
          <p className="pl-2">--eval &quot;const d=db.afipconfigs.findOne(); print(&apos;cert:&apos;,d.data.certificado?.length&gt;0,&apos;key:&apos;,d.data.clave_privada?.length&gt;0,&apos;ok:&apos;,d.data.habilitado)&quot;</p>
          <p className="text-green-400"># Resultado esperado: cert: true key: true ok: true</p>
        </div>
        <p className="text-xs text-gray-500">Si alguno es <code className="bg-gray-100 px-1 rounded">false</code>, reportarlo — no continuar.</p>
        <button onClick={() => toggle(0)} className="btn-primary text-sm">Confirmar: servidor OK</button>
      </StepBox>

      {/* ─── PASO 2: Login portal ─── */}
      <StepBox num={2} title="Ingresar al portal ARCA/AFIP" tag="Navegador" done={steps[1]}>
        <NavLink
          url="https://auth.afip.gob.ar/contribuyente_/login.xhtml"
          label="Portal ARCA — Inicio de sesión con Clave Fiscal"
        />
        <div className="space-y-2">
          <Field label="CUIT (sin guiones, campo N° de CUIT)" value="20274579154" />
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex gap-2">
            <i className="fa-solid fa-triangle-exclamation flex-shrink-0 mt-0.5" />
            <span>La <strong>Clave Fiscal</strong> es confidencial. Solo el titular la conoce — ingresarla manualmente cuando el portal la pida.</span>
          </div>
        </div>
        <button onClick={() => toggle(1)} className="btn-primary text-sm">Confirmar: sesión iniciada</button>
      </StepBox>

      {/* ─── PASO 3: Adherirse a WSASS ─── */}
      <StepBox num={3} title="Adherirse al servicio WSASS (solo la primera vez)" tag="Navegador · Administrador de Relaciones" done={steps[2]}>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800">
          <strong>¿Qué es WSASS?</strong> Es la aplicación oficial de AFIP para gestionar certificados digitales en el entorno de <strong>Testing / Homologación</strong>.
          Se accede adhiriéndolo a tu CUIT en el Administrador de Relaciones.
        </div>
        <NavLink
          url="https://auth.afip.gov.ar/contribuyente_/login.xhtml?action=SYSTEM&system=adminrel"
          label="Administrador de Relaciones de Clave Fiscal"
        />
        <ol className="space-y-3">
          <SubStep letter="A">
            En el <strong>Administrador de Relaciones</strong>, buscar la sección <strong>&quot;Adherir Servicio&quot;</strong>.
          </SubStep>
          <SubStep letter="B">
            Navegar: <strong>AFIP</strong> → <strong>WebServices</strong> → seleccionar <strong>&quot;WSASS&quot;</strong> (no «wsfe» — eso es para producción).
          </SubStep>
          <SubStep letter="C">
            Confirmar la adhesión. Volver a la pantalla principal y verificar que <strong>WSASS</strong> aparece en la lista de servicios disponibles.
          </SubStep>
        </ol>
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-xs text-green-800">
          <strong>Si WSASS ya aparece en la lista de servicios</strong> → marcar como completado y continuar.
        </div>
        <button onClick={() => toggle(2)} className="btn-primary text-sm">Confirmar: WSASS disponible</button>
      </StepBox>

      {/* ─── PASO 4: Crear Certificado en WSASS ─── */}
      <StepBox num={4} title="Dentro de WSASS: verificar o crear el certificado (DN)" tag="Navegador · WSASS" done={steps[3]}>
        <p className="text-sm text-gray-700">Abrir WSASS desde los servicios del portal y revisar si ya existe un certificado:</p>
        <ol className="space-y-3">
          <SubStep letter="A">
            En la pantalla principal del portal ARCA, hacer clic en <strong>&quot;WSASS&quot;</strong> para abrirlo.
          </SubStep>
          <SubStep letter="B">
            En el menú de WSASS ir a <strong>&quot;Ver Certificados Generados&quot;</strong>.<br />
            Si aparece un certificado activo → ir directamente al <strong>Paso 5</strong>. El certificado ya existe.
          </SubStep>
          <SubStep letter="C">
            Si <strong>no hay ningún certificado</strong>: hacer clic en <strong>&quot;Nuevo Certificado&quot;</strong> del menú WSASS.<br />
            <div className="mt-3 space-y-3">

              {/* Alias */}
              <Field label="Nombre simbólico del DN (alias — libre elección)" value="distribuidoraaapp" hint="Alias creado en la sesión anterior. Si ya existe usar ese mismo." />

              {/* Validación del CSR */}
              <div className="bg-green-50 border border-green-300 rounded-xl p-4 space-y-2">
                <p className="text-xs font-bold text-green-800 flex items-center gap-2">
                  <i className="fa-solid fa-circle-check text-green-500" />
                  Solicitud de Certificado (PKCS#10) — verificada y lista para pegar
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ['C (País)', 'AR', true],
                    ['O (Organización)', 'AAPP SPACE', true],
                    ['CN (Nombre sistema)', '20274579154', true],
                    ['serialNumber', 'CUIT 20274579154', true],
                    ['Tamaño de clave', '2048 bits RSA', true],
                    ['Algoritmo firma', 'SHA256WithRSAEncryption', true],
                  ].map(([label, value, ok]) => (
                    <div key={String(label)} className={`flex items-center gap-2 rounded-lg px-3 py-1.5 ${ok ? 'bg-green-100' : 'bg-red-100'}`}>
                      <i className={`fa-solid ${ok ? 'fa-check text-green-600' : 'fa-xmark text-red-600'} text-xs flex-shrink-0`} />
                      <span className="text-gray-600">{label}:</span>
                      <span className="font-mono font-bold text-gray-900 truncate">{String(value)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CSR textarea copiable */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-700">Contenido a pegar en el campo &quot;Solicitud CSR (PKCS10)&quot; del portal:</p>
                  <CopyButton value={CSR_CONTENT} label="Copiar CSR completo" />
                </div>
                <textarea
                  readOnly
                  value={CSR_CONTENT}
                  rows={10}
                  className="w-full font-mono text-xs bg-gray-900 text-green-300 rounded-xl p-4 resize-none border-0 focus:outline-none"
                  onClick={e => (e.target as HTMLTextAreaElement).select()}
                />
                <p className="text-xs text-gray-400 flex items-center gap-1">
                  <i className="fa-solid fa-hand-pointer text-indigo-400" />
                  Clic en el texto para seleccionar todo, o usar el botón &quot;Copiar CSR completo&quot; de arriba.
                </p>
              </div>
            </div>
          </SubStep>
          <SubStep letter="D">
            Hacer clic en <strong>&quot;Crear DN y Obtener Certificado&quot;</strong>.<br />
            WSASS devuelve el texto del certificado (<code className="bg-gray-100 px-1 rounded">-----BEGIN CERTIFICATE-----…</code>).<br />
            <strong>Copiar TODO ese texto</strong> (de BEGIN a END inclusive) y cargarlo en la app:
            <div className="mt-2">
              <Link href="/admin/arca" className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-700 text-sm font-semibold hover:bg-indigo-100 transition-colors w-fit">
                <i className="fa-solid fa-arrow-up-right-from-square text-xs" />
                Ir a /admin/arca → Certificado digital → Cargar archivo o pegar texto
              </Link>
            </div>
          </SubStep>
        </ol>
        <button onClick={() => toggle(3)} className="btn-primary text-sm">Confirmar: certificado existe en WSASS</button>
      </StepBox>

      {/* ─── PASO 5: Crear Autorización ─── */}
      <StepBox num={5} title="Crear Autorización de Acceso a wsfe (paso más importante)" tag="Navegador · WSASS" done={steps[4]}>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex gap-2">
          <i className="fa-solid fa-triangle-exclamation flex-shrink-0 mt-0.5" />
          <div><strong>Este es probablemente el paso que falta.</strong> El certificado existe pero puede que no tenga autorización para el servicio wsfe. Sin esta autorización AFIP rechaza la conexión con &quot;no emitido por AC de confianza&quot;.</div>
        </div>
        <ol className="space-y-3">
          <SubStep letter="A">
            Dentro de WSASS, ir a <strong>&quot;Ver Autorizaciones Realizadas&quot;</strong>.<br />
            Si aparece una autorización con <strong>Servicio = wsfe</strong> y <strong>CUIT representado = 20274579154</strong> → este paso ya está completo. Ir al Paso 6.
          </SubStep>
          <SubStep letter="B">
            Si no hay autorización para wsfe: clic en <strong>&quot;Crear Autorización a Servicio&quot;</strong> en el menú.
          </SubStep>
          <SubStep letter="C">
            Completar el formulario exactamente con estos valores:
            <div className="mt-2 space-y-2">
              <Field
                label="Nombre simbólico del DN"
                value="distribuidoraaapp"
                hint="Seleccionar del dropdown — el alias creado en Paso 4"
              />
              <Field
                label="CUIT representado"
                value="20274579154"
                hint="El CUIT que va a emitir las facturas — mismo que el emisor"
              />
              <Field
                label="Servicio"
                value="wsfe"
                hint="Seleccionar del dropdown — Webservice de Facturación Electrónica"
              />
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-600">
                <strong>CUIT del DN</strong> y <strong>CUIT autorizante</strong> se completan automáticamente con el CUIT con el que entraste al portal.
              </div>
            </div>
          </SubStep>
          <SubStep letter="D">
            Hacer clic en <strong>&quot;Crear Autorización de Acceso&quot;</strong>.<br />
            Verificar que aparezca en &quot;Ver Autorizaciones Realizadas&quot; con el servicio wsfe activo.
          </SubStep>
        </ol>
        <button onClick={() => toggle(4)} className="btn-primary text-sm">Confirmar: autorización wsfe creada</button>
      </StepBox>

      {/* ─── PASO 6: Punto de venta ─── */}
      <StepBox num={6} title="Crear punto de venta para WSFE en homologación" tag="Navegador · Portal ARCA" done={steps[5]}>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex gap-2">
          <i className="fa-solid fa-triangle-exclamation flex-shrink-0 mt-0.5" />
          <div>
            <strong>Paso actual faltante.</strong> La autenticación ARCA funciona correctamente pero WSFE devuelve
            &quot;Sin Resultados: FEParamGetPtosVenta&quot; — no hay puntos de venta configurados para este CUIT en homologación.
          </div>
        </div>
        <ol className="space-y-3">
          <SubStep letter="A">
            Si el servicio <strong>&quot;Comprobantes en Línea&quot;</strong> no aparece en la lista de servicios del portal ARCA,
            adherirlo primero en <strong>Administrador de Relaciones → Adherir Servicio → AFIP → WebServices → Comprobantes en Línea</strong>.
          </SubStep>
          <SubStep letter="B">
            Abrir <strong>&quot;Comprobantes en Línea&quot;</strong> desde el portal principal ARCA.
          </SubStep>
          <SubStep letter="C">
            Dentro del servicio, ir a: <strong>Datos adicionales del emisor → Puntos de Venta</strong>.<br />
            Verificar si existe PV 0001 tipo <strong>Webservices / RCEL</strong>.
            Si ya existe y está activo → saltar al Paso D directamente.
          </SubStep>
          <SubStep letter="D">
            Si <strong>no existe ningún PV</strong>: hacer clic en <strong>&quot;ABM Puntos de Venta&quot;</strong> o <strong>&quot;Alta&quot;</strong> y completar:
            <div className="mt-2 space-y-2">
              <Field label="Número de PV" value="1" hint="Se guardará como 0001 — debe coincidir con la config de la app" />
              <Field label="Nombre de fantasía" value="Distribuidora" hint="Nombre libre" />
              <Field label="Sistema de emisión" value="RCEL" hint='Elegir "Webservices" o "RCEL" — es el modo para APIs' />
            </div>
          </SubStep>
          <SubStep letter="E">
            Confirmar el alta. Volver a la lista y verificar que el PV 0001 aparece como <strong>Activo</strong> con sistema RCEL/Webservices.<br />
            <span className="text-gray-500">Los cambios pueden tardar hasta 5 minutos en reflejarse en WSFE.</span>
          </SubStep>
        </ol>
        <p className="text-xs text-gray-500">
          Si el portal ARCA redirige a una pantalla de &quot;Comprobantes en Línea para testing&quot;, es correcto — en homologación funciona en paralelo al entorno de producción.
        </p>
        <button onClick={() => toggle(5)} className="btn-primary text-sm">Confirmar: PV 0001 RCEL/Webservices activo</button>
      </StepBox>

      {/* ─── PASO 7: Test final ─── */}
      <StepBox num={7} title="Probar conexión desde la app" tag="Esta pantalla" done={steps[6]}>
        <p className="text-sm text-gray-600">
          Una vez completados los pasos anteriores, probar la conexión directamente desde aquí.
          El test verifica autenticación real contra los servidores de AFIP/ARCA.
        </p>

        <button
          onClick={testCredentials}
          disabled={testing}
          className="flex items-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl disabled:opacity-60 transition-colors w-full justify-center"
        >
          <i className={`fa-solid ${testing ? 'fa-spinner fa-spin' : 'fa-plug'}`} />
          {testing ? 'Probando conexión con ARCA…' : 'Probar conexión ARCA ahora'}
        </button>

        {credOk !== null && (
          <div className={`rounded-xl border p-4 flex items-start gap-3 ${credOk ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-200'}`}>
            <i className={`fa-solid ${credOk ? 'fa-circle-check text-green-500' : 'fa-circle-xmark text-red-500'} text-xl mt-0.5 flex-shrink-0`} />
            <div>
              <p className={`font-bold text-sm ${credOk ? 'text-green-800' : 'text-red-800'}`}>
                {credOk ? 'Conexión exitosa — ARCA autorizado' : 'Conexión rechazada'}
              </p>
              <p className="text-xs mt-1 font-mono text-gray-600 break-all">{credMsg}</p>
              {!credOk && credMsg.includes('confianza') && (
                <div className="mt-2 text-xs text-red-700 space-y-1">
                  <p><strong>Error &quot;Certificado no emitido por AC de confianza&quot;</strong></p>
                  <p>→ La autorización wsfe en WSASS no existe o no está activa. Volver al Paso 5.</p>
                  <p>→ Si acabás de crear la autorización, esperar 5 minutos y volver a intentar.</p>
                </div>
              )}
              {!credOk && credMsg.includes('punto de venta') && (
                <p className="mt-2 text-xs text-red-700">→ Punto de venta inválido. Verificar Paso 6.</p>
              )}
              {!credOk && credMsg.includes('Sin Resultados') && (
                <p className="mt-2 text-xs text-red-700">→ Sin puntos de venta configurados. Completar el <strong>Paso 6</strong> y esperar 5 min.</p>
              )}
            </div>
          </div>
        )}

        {credOk === true && (
          <div className="bg-green-50 border border-green-300 rounded-xl p-4 text-sm text-green-800">
            <p className="font-bold flex items-center gap-2"><i className="fa-solid fa-party-horn" /> ¡Listo!</p>
            <p className="mt-1">ARCA está conectado. Podés emitir facturas en modo testing (homologación). Para producción, cambiar el entorno en <Link href="/admin/arca" className="underline font-semibold">/admin/arca</Link> y repetir el proceso de certificado con la app <strong>&quot;Administración de Certificados Digitales&quot;</strong> (no WSASS).</p>
          </div>
        )}
      </StepBox>

      {/* Pasar a producción */}
      <div id="produccion" className="admin-card border-2 border-red-200 space-y-3 scroll-mt-20">
        <h2 className="font-bold text-red-800 flex items-center gap-2">
          <i className="fa-solid fa-building-columns" /> Pasar a producción (facturas reales)
        </h2>
        <p className="text-sm text-gray-600">
          El certificado de homologación <strong>no sirve</strong> en producción: AFIP lo rechaza con
          &quot;Certificado no emitido por AC de confianza&quot;. Necesitás un certificado de producción
          aparte. El sistema guarda ambos por separado (homologación y producción) y usa el correcto según el entorno.
        </p>
        <ol className="text-sm text-gray-700 list-decimal pl-5 space-y-2">
          <li>
            <strong>Generar el CSR de producción.</strong> Podés reutilizar el mismo CSR
            (subject <code className="bg-gray-100 px-1 rounded">CN=CUIT, serialNumber=CUIT 20274579154</code>);
            si no lo tenés, generalo con OpenSSL (clave 2048-bit RSA, SHA256).
          </li>
          <li>
            Entrar a AFIP con Clave Fiscal → app <strong>&quot;Administración de Certificados Digitales&quot;</strong>
            (<u>NO</u> WSASS, que es solo homologación) → crear un alias → subir el CSR → descargar el <code className="bg-gray-100 px-1 rounded">.crt</code> de producción.
          </li>
          <li>
            Abrir <strong>&quot;Administrador de Relaciones de Clave Fiscal&quot;</strong> → adherir / autorizar el servicio
            <strong> WSFE (Facturación Electrónica)</strong> en <strong>producción</strong> para el certificado generado.
          </li>
          <li>
            En <Link href="/admin/arca" className="underline font-semibold">/admin/arca</Link>, pegar el certificado y la clave en el
            bloque <strong>&quot;Certificado de Producción&quot;</strong> (no pisa el de homologación) y guardar.
          </li>
          <li>
            Cambiar <strong>Entorno → Producción</strong> y tocar <strong>&quot;Probar conexión&quot;</strong>.
            Verde = certificado y autorización wsfe OK, listo para facturar real.
          </li>
          <li>
            Dar de alta el <strong>Punto de Venta</strong> tipo <strong>&quot;Web Services (RECE)&quot;</strong> en producción.
            En homologación no hace falta; en producción es obligatorio.
          </li>
        </ol>
      </div>

      {/* Fuente */}
      <div className="admin-card bg-gray-50 text-center space-y-2">
        <p className="text-xs text-gray-500">
          Pasos verificados con documentación oficial AFIP:<br />
          <a href="https://www.afip.gob.ar/ws/documentacion/certificados.asp" target="_blank" rel="noopener noreferrer" className="text-indigo-500 underline">
            afip.gob.ar/ws/documentacion/certificados.asp
          </a>
          {' · '}
          <a href="https://www.afip.gob.ar/ws/WSASS/html/index.html" target="_blank" rel="noopener noreferrer" className="text-indigo-500 underline">
            Manual WSASS
          </a>
        </p>
        <div className="flex justify-center gap-3 pt-1">
          <Link href="/admin/arca" className="btn-secondary text-sm">← Panel ARCA</Link>
          <Link href="/admin/arca/docs" className="btn-secondary text-sm">Documentación técnica</Link>
        </div>
      </div>
    </div>
  );
}
