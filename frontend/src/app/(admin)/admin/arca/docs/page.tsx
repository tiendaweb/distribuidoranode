'use client';

import { useState } from 'react';
import Link from 'next/link';

function Section({ id, title, icon, children }: { id: string; title: string; icon: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section id={id} className="admin-card scroll-mt-20">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between text-left gap-3 group"
      >
        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <i className={`fa-solid ${icon} text-sm`} />
          </span>
          {title}
        </h2>
        <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-gray-400`} />
      </button>
      {open && <div className="mt-4 space-y-4">{children}</div>}
    </section>
  );
}

function CodeBlock({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(children.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="relative group">
      <pre className="bg-gray-900 text-gray-100 rounded-xl p-4 text-xs overflow-x-auto font-mono leading-relaxed whitespace-pre-wrap">
        {children.trim()}
      </pre>
      <button
        onClick={copy}
        className="absolute top-2 right-2 text-gray-400 hover:text-white text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {copied ? 'Copiado!' : 'Copiar'}
      </button>
    </div>
  );
}

function InfoBox({ type, children }: { type: 'info' | 'warning' | 'tip'; children: React.ReactNode }) {
  const styles = {
    info: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-800', icon: 'fa-circle-info text-blue-500' },
    warning: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', icon: 'fa-triangle-exclamation text-amber-500' },
    tip: { bg: 'bg-green-50 border-green-200', text: 'text-green-800', icon: 'fa-lightbulb text-green-500' },
  }[type];
  return (
    <div className={`border rounded-xl p-4 flex gap-3 ${styles.bg}`}>
      <i className={`fa-solid ${styles.icon} mt-0.5 flex-shrink-0`} />
      <div className={`text-sm ${styles.text}`}>{children}</div>
    </div>
  );
}

export default function ArcaDocsPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <i className="fa-solid fa-book text-xl" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Guía ARCA — Facturación Electrónica</h1>
              <p className="text-gray-500 text-sm">Cómo obtener credenciales, configurar y emitir tu primera factura</p>
            </div>
          </div>
          <Link href="/admin/arca" className="btn-secondary text-sm">
            ← Volver al panel
          </Link>
        </div>

        {/* TOC */}
        <nav className="mt-5 flex flex-wrap gap-2 text-xs">
          <Link href="/admin/arca/agente" className="px-3 py-1 bg-indigo-600 text-white hover:bg-indigo-700 rounded-full font-semibold flex items-center gap-1.5 transition-colors">
            <i className="fa-solid fa-robot text-xs" />
            Playbook para el agente
          </Link>
          {[
            ['#que-es', '¿Qué es ARCA?'],
            ['#requisitos', 'Requisitos'],
            ['#certificado', 'Certificado digital'],
            ['#punto-venta', 'Punto de venta'],
            ['#tipos', 'Tipos de comprobante'],
            ['#sdk', 'SDK en código'],
            ['#faq', 'Preguntas frecuentes'],
          ].map(([href, label]) => (
            <a key={href} href={href} className="px-3 py-1 bg-gray-100 hover:bg-blue-100 hover:text-blue-700 rounded-full transition-colors">
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* Sección 1 */}
      <Section id="que-es" title="¿Qué es ARCA?" icon="fa-building-columns">
        <p className="text-sm text-gray-700 leading-relaxed">
          <strong>ARCA</strong> (Agencia de Recaudación y Control Aduanero) es el nuevo nombre de AFIP desde 2025. Es el organismo fiscal de Argentina que administra la facturación electrónica. Los web services (WSAA y WSFE v1) siguen siendo los mismos.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-left p-3 border border-gray-200 font-semibold">Servicio</th>
                <th className="text-left p-3 border border-gray-200 font-semibold">URL Producción</th>
                <th className="text-left p-3 border border-gray-200 font-semibold">URL Homologación</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-3 border border-gray-200 font-mono text-xs">WSAA (auth)</td>
                <td className="p-3 border border-gray-200 text-xs">wsaa.afip.gov.ar</td>
                <td className="p-3 border border-gray-200 text-xs">wsaahomo.afip.gov.ar</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="p-3 border border-gray-200 font-mono text-xs">WSFE v1 (facturas)</td>
                <td className="p-3 border border-gray-200 text-xs">servicios1.afip.gov.ar</td>
                <td className="p-3 border border-gray-200 text-xs">wswhomo.afip.gov.ar</td>
              </tr>
            </tbody>
          </table>
        </div>
        <InfoBox type="tip">
          El <strong>entorno de homologación</strong> es una copia de producción pero los CAE generados no tienen validez fiscal. Úsalo para probar sin emitir facturas reales.
        </InfoBox>
      </Section>

      {/* Sección 2 */}
      <Section id="requisitos" title="Requisitos previos" icon="fa-list-check">
        <ol className="space-y-3 text-sm text-gray-700">
          {[
            ['CUIT activo', 'El CUIT del emisor debe estar activo y con actividades declaradas en ARCA.'],
            ['Clave Fiscal nivel 3', 'Necesitás Clave Fiscal nivel 3 para acceder al Administrador de Relaciones. Podés subir el nivel en cualquier agencia ARCA o banco habilitado.'],
            ['Punto de venta habilitado', 'Debe estar dado de alta en ARCA como tipo "ONLINE" (factura electrónica vía web services). Ver Sección 4.'],
            ['Certificado digital X.509', 'Se genera con OpenSSL y se asocia en el portal de ARCA. Ver Sección 3.'],
          ].map(([title, desc], i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-gray-500 mt-0.5">{desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {/* Sección 3 */}
      <Section id="certificado" title="Obtener certificado digital (paso a paso)" icon="fa-certificate">
        <InfoBox type="warning">
          El certificado tiene validez de <strong>2 años</strong>. Guardá el archivo <code>.key</code> en un lugar seguro. Si lo perdés, debés generar uno nuevo.
        </InfoBox>

        <InfoBox type="warning">
          <strong>Homologación y producción usan certificados DISTINTOS.</strong> El de homologación lo emite la AC de test
          (&quot;AFIP Computadores Test&quot;) vía <strong>WSASS</strong>; el de producción se genera en la app
          <strong> &quot;Administración de Certificados Digitales&quot;</strong>. Usar el de test en producción da el error
          <em> &quot;Certificado no emitido por AC de confianza&quot;</em>. Esta app guarda ambos por separado (bloques
          &quot;Homologación&quot; y &quot;Producción&quot; en <Link href="/admin/arca" className="text-blue-600 underline">/admin/arca</Link>)
          y elige el correcto según el entorno. Procedimiento completo de producción en el
          <Link href="/admin/arca/agente#produccion" className="text-blue-600 underline"> Playbook → Pasar a producción</Link>.
        </InfoBox>

        <div className="space-y-5">
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Paso 1 — Generar clave privada y CSR</h3>
            <p className="text-sm text-gray-600 mb-2">Ejecutar en la terminal (requiere OpenSSL instalado):</p>
            <CodeBlock>{`# Generar clave privada 2048 bits
openssl genrsa -out mi_empresa.key 2048

# Generar solicitud de certificado (CSR)
# Reemplazá "Mi Empresa SRL" y el CUIT con los tuyos
openssl req -new -key mi_empresa.key \\
  -subj "/C=AR/O=Mi Empresa SRL/CN=mi-empresa.com.ar/serialNumber=CUIT 20123456789" \\
  -out mi_empresa.csr`}</CodeBlock>
            <InfoBox type="tip">En Windows podés usar Git Bash o WSL para ejecutar estos comandos.</InfoBox>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Paso 2 — Cargar el CSR en el portal ARCA</h3>
            <ol className="text-sm text-gray-600 space-y-1.5 list-decimal pl-5">
              <li>Ingresá a <a href="https://auth.afip.gob.ar/contribuyente_/login.xhtml" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">portal ARCA</a> con tu CUIT + Clave Fiscal</li>
              <li>Ir a: <strong>Administrador de Relaciones de Clave Fiscal</strong></li>
              <li>Clic en <strong>Adherir Servicio</strong> → <strong>AFIP</strong> → <strong>WebServices</strong> → <strong>wsfe</strong></li>
              <li>Luego ir a <strong>Administrador de Certificados</strong> → <strong>Nuevo certificado</strong></li>
              <li>Cargar el archivo <code>mi_empresa.csr</code> generado en el Paso 1</li>
              <li>ARCA genera y descarga el archivo <code>mi_empresa.crt</code></li>
            </ol>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Paso 3 — Cargar en esta aplicación</h3>
            <ol className="text-sm text-gray-600 space-y-1.5 list-decimal pl-5">
              <li>Ir a <Link href="/admin/arca" className="text-blue-600 underline">/admin/arca</Link></li>
              <li>En <strong>Certificado digital</strong>, hacer clic en <em>Cargar archivo</em> y seleccionar <code>mi_empresa.crt</code></li>
              <li>En <strong>Clave privada</strong>, hacer clic en <em>Cargar archivo</em> y seleccionar <code>mi_empresa.key</code></li>
              <li>Guardar configuración → Probar conexión</li>
            </ol>
          </div>
        </div>
      </Section>

      {/* Sección 4 */}
      <Section id="punto-venta" title="Habilitar punto de venta en ARCA" icon="fa-store">
        <p className="text-sm text-gray-600">El punto de venta <strong>debe ser de tipo ONLINE</strong> (no el de Biller o tickeadora):</p>
        <ol className="text-sm text-gray-600 space-y-1.5 list-decimal pl-5">
          <li>Ingresá al <a href="https://auth.afip.gob.ar/contribuyente_/login.xhtml" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">portal ARCA</a></li>
          <li>Ir a: <strong>Mis Servicios</strong> → <strong>Comprobantes en línea</strong></li>
          <li>Menú <strong>Datos adicionales del emisor</strong> → <strong>Puntos de venta</strong></li>
          <li>Clic en <strong>Alta</strong></li>
          <li>Sistema de emisión: <strong>Webservices</strong> (o "RCEL" según la pantalla)</li>
          <li>Número: el que configuraste en esta app (ej: <code>0001</code>)</li>
          <li>Guardar</li>
        </ol>
        <InfoBox type="info">
          El número de punto de venta en ARCA y en esta app deben coincidir exactamente. Si usás el 1, configurá <code>0001</code> en ambos lados.
        </InfoBox>
      </Section>

      {/* Sección 5 */}
      <Section id="tipos" title="Tipos de comprobante y cuándo usar cada uno" icon="fa-file-invoice">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-left p-3 border border-gray-200">Comprobante</th>
                <th className="text-left p-3 border border-gray-200">Emisor</th>
                <th className="text-left p-3 border border-gray-200">Receptor</th>
                <th className="text-left p-3 border border-gray-200">IVA</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Factura A', 'Resp. Inscripto', 'Resp. Inscripto', 'Discriminado (21%)'],
                ['Factura B', 'Resp. Inscripto', 'Consumidor Final / Monotributista', 'Incluido en precio'],
                ['Factura C', 'Monotributista', 'Cualquiera', 'No aplica'],
                ['Ticket C', 'Cualquiera', 'Sin datos fiscales (consumidor)', 'No aplica'],
              ].map(([comp, emisor, receptor, iva], i) => (
                <tr key={i} className={i % 2 === 1 ? 'bg-gray-50' : ''}>
                  <td className="p-3 border border-gray-200 font-semibold">{comp}</td>
                  <td className="p-3 border border-gray-200 text-xs">{emisor}</td>
                  <td className="p-3 border border-gray-200 text-xs">{receptor}</td>
                  <td className="p-3 border border-gray-200 text-xs">{iva}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <InfoBox type="tip">
          En esta app, al crear una venta en el POS, el tipo de comprobante se selecciona automáticamente según la condición fiscal del cliente (A/B/C). También podés elegirlo manualmente.
        </InfoBox>
      </Section>

      {/* Sección 6 */}
      <Section id="sdk" title="Uso del SDK arca-sdk en código" icon="fa-code">
        <p className="text-sm text-gray-600 mb-2">
          Esta app usa <a href="https://www.npmjs.com/package/arca-sdk" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">arca-sdk</a> — SDK TypeScript moderno con tokens automáticos y QR oficial.
        </p>

        <CodeBlock>{`import { WsaaService, WsfeService, TaxIdType } from 'arca-sdk';

// 1. Autenticación (tokens automáticos, válidos 12 horas)
const wsaa = new WsaaService({
  environment: 'produccion',   // o 'homologacion' para testing
  cuit: '20123456789',
  cert: '-----BEGIN CERTIFICATE-----\\n...\\n-----END CERTIFICATE-----',
  key:  '-----BEGIN RSA PRIVATE KEY-----\\n...\\n-----END RSA PRIVATE KEY-----',
  service: 'wsfe',
});

const ticket = await wsaa.login();

// 2. Servicio de facturación
const wsfe = new WsfeService({
  environment: 'produccion',
  cuit: '20123456789',
  ticket,
  pointOfSale: 1,
});

// 3. Factura C (monotributista o consumidor final sin discriminar IVA)
const resultC = await wsfe.issueInvoiceC({
  items: [
    { description: 'Ravioles x 1kg', quantity: 2, unitPrice: 3000 },
  ],
});
console.log('CAE:', resultC.cae);
console.log('QR:', resultC.qrUrl);

// 4. Factura B con IVA
const resultB = await wsfe.issueInvoiceB({
  items: [
    { description: 'Milanesas de Soja x500g', quantity: 5, unitPrice: 8000, vatRate: 21 },
  ],
  buyer: { docType: TaxIdType.CUIT, docNumber: '20987654321' },
});

// 5. Factura A (RI a RI, IVA discriminado)
const resultA = await wsfe.issueInvoiceA({
  items: [
    { description: 'Helado Summun x24u', quantity: 2, unitPrice: 14000, vatRate: 21 },
  ],
  buyer: { docType: TaxIdType.CUIT, docNumber: '30712223338' },
});

// 6. Verificar estado de servidores (sin credenciales)
const status = await WsfeService.checkStatus('produccion');

// 7. Consultar puntos de venta habilitados
const puntos = await wsfe.getPointsOfSale();

// 8. Nota de crédito (anular factura)
const nc = await wsfe.issueCreditNoteC({
  items: [{ description: 'Devolución', quantity: 1, unitPrice: 3000 }],
  associatedReceipts: [{ type: 11, number: 1, date: '20260625', cuit: '20123456789', cae: '75157992335329' }],
});`}</CodeBlock>

        <InfoBox type="warning">
          Nunca subas los archivos <code>.key</code> a Git. Esta app los guarda en la base de datos MongoDB, no en el filesystem.
        </InfoBox>
      </Section>

      {/* Sección 7 */}
      <Section id="faq" title="Preguntas frecuentes" icon="fa-circle-question">
        <div className="space-y-4">
          {[
            {
              q: '¿Puedo usar homologación para probar sin emitir facturas reales?',
              a: 'Sí. En /admin/arca → Entorno → "Testing (homologación)". Los CAE de homologación son ficticios y no tienen validez fiscal.',
            },
            {
              q: '¿Cuánto dura el certificado?',
              a: 'Los certificados de ARCA tienen validez de 2 años. Esta app muestra los días restantes en el panel ARCA.',
            },
            {
              q: '¿Hay que gestionar los tokens de sesión (TA)?',
              a: 'No. arca-sdk maneja automáticamente los Tickets de Acceso (TA) generados por WSAA. Son válidos 12 horas y se renuevan solos.',
            },
            {
              q: '¿Qué pasa si me equivoqué en una factura?',
              a: 'Las facturas autorizadas no se pueden modificar. Debés emitir una Nota de Crédito. Ver wsfe.issueCreditNoteC/B/A() en la sección SDK.',
            },
            {
              q: 'El test pasa pero la factura falla con "punto de venta inválido"',
              a: 'El punto de venta debe estar habilitado en ARCA y ser de tipo "ONLINE" (no tickeadora). El número debe coincidir exactamente con el configurado en esta app.',
            },
            {
              q: '¿Dónde puedo consultar las facturas emitidas?',
              a: 'En esta app: /admin/historial y /admin/reportes. En ARCA: portal → Comprobantes → Consultar emitidos.',
            },
            {
              q: 'Error: "CUIT no habilitado para operar"',
              a: 'El CUIT debe tener el servicio "wsfe" asociado en el Administrador de Relaciones de Clave Fiscal. Ver Paso 2 de la sección Certificado digital.',
            },
          ].map(({ q, a }, i) => (
            <div key={i} className="border border-gray-200 rounded-xl overflow-hidden">
              <div className="bg-gray-50 p-4 font-semibold text-sm text-gray-800">{q}</div>
              <div className="p-4 text-sm text-gray-600">{a}</div>
            </div>
          ))}
        </div>
      </Section>

      {/* Links oficiales */}
      <div className="admin-card">
        <h2 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
          <i className="fa-solid fa-link text-gray-400" />
          Links oficiales
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
          {[
            ['Portal ARCA (login)', 'https://auth.afip.gob.ar/contribuyente_/login.xhtml'],
            ['Comprobantes en línea', 'https://www.arca.gob.ar/comprobantes'],
            ['Manual desarrollador WSFE v1', 'https://www.afip.gob.ar/fe/documentos/manual_desarrollador_COMPG_v2_pdf.pdf'],
            ['Manual WSAA', 'https://www.afip.gob.ar/ws/WSAA/wsaa.pdf'],
            ['Estado de servicios ARCA', 'https://www.afip.gob.ar/ws/documentos/estadoServicios.pdf'],
            ['arca-sdk en npm', 'https://www.npmjs.com/package/arca-sdk'],
          ].map(([label, url]) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 p-3 rounded-xl border hover:bg-blue-50 hover:border-blue-200 transition-colors"
            >
              <i className="fa-solid fa-external-link text-blue-400 text-xs" />
              <span className="text-blue-600">{label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Back button */}
      <div className="pb-4 text-center">
        <Link href="/admin/arca" className="btn-secondary">
          ← Volver al panel ARCA
        </Link>
      </div>
    </div>
  );
}
