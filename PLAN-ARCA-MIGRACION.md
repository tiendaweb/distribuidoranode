# PLAN: ARCA + Migración completa distribuidora.aapp.host

**Fecha:** 2026-06-25  
**Alcance:** paridad total con la versión PHP original, migración de datos e imágenes, módulo ARCA/AFIP con interfaz estilo sistema operativo y página de documentación oficial.

---

## Estado actual (auditoría)

### Problemas críticos detectados

| # | Problema | Impacto |
|---|----------|---------|
| 1 | **MongoDB vacío** — 0 productos, 0 clientes en producción | Tienda y admin no muestran datos |
| 2 | **@afipsdk/afip.js NO está instalado** — `afipService.ts` usa `require()` en runtime pero no está en `package.json` ni en producción | AFIP falla en runtime silenciosamente |
| 3 | **73 imágenes PHP** no migradas al backend Node.js | Imágenes de productos subidas por admin perdidas |
| 4 | **Ruta `/admin/facturacion` no existe** — el POS está en `/admin/page.tsx` directamente | Navegación confusa; no hay URL directa al POS |

### Lo que SÍ existe y funciona

- 20 productos y 12 clientes definidos en `backend/src/seeders/defaultData.ts` (mismos IDs que versión PHP)
- 3 slides y 3 listas de precios en el seeder
- Imágenes de productos en `aapp.space/storage/images/` accesibles via URL (no locales)
- Todos los módulos admin tienen página Next.js (`/admin/productos`, `/admin/clientes`, etc.)
- `afipService.ts` tiene la lógica de autorización completa — solo falta el SDK y migración a arca-sdk
- Página `/admin/afip` existe (162 líneas) — necesita rediseño OS-style

---

## BLOQUE 1: Datos e imágenes (URGENTE — el sitio muestra vacío)

### 1.1 Sembrar base de datos MongoDB

**El sistema nunca fue inicializado en producción.** El seeder está listo en `backend/src/seeders/defaultData.ts`.

```bash
# Ejecutar desde el servidor (ya tiene Docker)
docker exec distribuidoranode-api npm run setup
```

Si falla porque `npm run setup` no está disponible en el contenedor de producción (build compilado):

```bash
# Alternativa: conectar directo a MongoDB e importar
docker exec -i distribuidoranode-mongo mongosh \
  "mongodb://admin:distribuidora2024@localhost:27017/distribuidora?authSource=admin" \
  --eval "db.products.countDocuments()" 
```

**Verificar en** `https://distribuidora.aapp.host/api/bootstrap` — debe devolver productos y clientes.  
(El endpoint de lectura es `/api/bootstrap`, no `/api/state`. Este último es un PUT para sincronización.)

**Si `npm run setup` no funciona en producción**, agregar endpoint de instalación accesible:

```
POST /api/install   →  ya existe en backend/src/routes/api.ts (línea 41)
```

Llamarlo desde curl o desde la página `/install` del frontend.

### 1.2 Migrar 73 imágenes PHP al backend Node.js

Las imágenes subidas por admin desde la versión PHP están en:
```
distribuidora-php/public/uploads/images/  →  73 archivos PNG/JPG
```

Están referenciadas en el backend/frontend como URLs relativas (`/uploads/images/<archivo>`).  
En Node.js, el backend sirve archivos desde `backend/uploads/images/`.

**Pasos:**

```bash
# 1. Copiar desde el repo PHP clonado al volumen del contenedor
SCRATCH="/tmp/claude-0/-/44a44140-370e-4e4f-9ddc-c8ca372b9474/scratchpad"

docker exec distribuidoranode-api mkdir -p /app/backend/uploads/images

# 2. Copiar archivos PHP al contenedor
docker cp "$SCRATCH/distribuidora-php/public/uploads/images/." \
  distribuidoranode-api:/app/backend/uploads/images/

# 3. Verificar
docker exec distribuidoranode-api ls /app/backend/uploads/images/ | wc -l
# Debe mostrar 73
```

**Nota:** Los 20 productos del seeder usan URLs de `aapp.space/storage/images/` (CDN externo), **no** de `/uploads/images/`. Las imágenes PHP son imágenes adicionales subidas manualmente. No hay conflicto.

---

## BLOQUE 2: Ruta `/admin/facturacion` (POS dedicado)

Actualmente el POS está en `frontend/src/app/(admin)/admin/page.tsx` (549 líneas).  
El plan V2 define `/admin/facturacion` como ruta correcta.

**Opción A (recomendada):** mover el archivo y redirigir `/admin` → `/admin/facturacion`

```
# Crear:  frontend/src/app/(admin)/admin/facturacion/page.tsx
# (mover el contenido de admin/page.tsx)

# Actualizar admin/page.tsx a:
import { redirect } from 'next/navigation';
export default function AdminPage() {
  redirect('/admin/facturacion');
}
```

**Opción B:** dejar `/admin/page.tsx` como está y agregar una entrada "Facturación" en `AdminNav.tsx` que apunte a `/admin` (sin subpath).

La Opción A es más limpia y consistente con la URL esperada por el POS de la versión PHP.

---

## BLOQUE 3: Migración a `arca-sdk` y módulo ARCA OS-style

### 3.1 Por qué migrar de `@afipsdk/afip.js` a `arca-sdk`

| | `@afipsdk/afip.js` v1.2.3 | `arca-sdk` v1.3.4 |
|---|---|---|
| TypeScript nativo | No (port PHP/Java) | Sí, TypeScript 5.x |
| Tokens automáticos | No (manual) | Sí |
| QR oficial ARCA | No | Sí |
| Padrón A13 | No | Sí |
| Mantenimiento activo | Dudoso | Activo (2025) |
| Nombre | "AFIP" (viejo) | "ARCA" (oficial 2025) |

### 3.2 Instalar `arca-sdk` en backend

```bash
# En backend/package.json: agregar dependencia
# Luego rebuild del contenedor

cd /docker/distribuidoranode/repo/backend
# Editar package.json → dependencies → agregar: "arca-sdk": "^1.3.4"
# Remover @afipsdk/afip.js si aparece

# Rebuild
docker compose build distribuidoranode-api
docker compose up -d distribuidoranode-api
```

### 3.3 Reescribir `backend/src/services/afipService.ts`

Reemplazar toda la lógica de `@afipsdk/afip.js` con `arca-sdk`:

```typescript
import { WsaaService, WsfeService, TaxIdType } from 'arca-sdk';
import type { Invoice, Client, AfipConfig } from '@distribuidora/shared';
import { AfipConfigRepository } from '../repositories/afipConfigRepository';

export class AfipService {
  private configRepo = new AfipConfigRepository();

  async getConfig(): Promise<AfipConfig | null> {
    return this.configRepo.get();
  }

  async testConnection(): Promise<{ ok: boolean; msg: string; serverStatus?: unknown }> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) {
      return { ok: false, msg: 'ARCA no está habilitado en la configuración.' };
    }
    try {
      // Verificar estado de servidores ARCA (no requiere credenciales)
      const serverStatus = await WsfeService.checkStatus(
        config.entorno === 'production' ? 'produccion' : 'homologacion'
      );
      return { ok: true, msg: 'Servidores ARCA operativos.', serverStatus };
    } catch (e) {
      return { ok: false, msg: e instanceof Error ? e.message : String(e) };
    }
  }

  async testConnectionWithCredentials(): Promise<{ ok: boolean; msg: string }> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) {
      return { ok: false, msg: 'ARCA no está habilitado en la configuración.' };
    }
    try {
      const { wsaa, wsfe } = await this.buildServices(config);
      const ticket = await wsaa.login();
      const wsfeWithTicket = new WsfeService({
        environment: config.entorno === 'production' ? 'produccion' : 'homologacion',
        cuit: String(config.cuit).replace(/\D/g, ''),
        ticket,
        pointOfSale: Number(config.punto_venta ?? 1),
      });
      await wsfeWithTicket.getPointsOfSale();
      return { ok: true, msg: 'Conexión con credenciales exitosa.' };
    } catch (e) {
      return { ok: false, msg: e instanceof Error ? e.message : String(e) };
    }
  }

  async authorizeInvoice(invoice: Invoice, client: Client): Promise<Record<string, unknown>> {
    const config = await this.configRepo.get();
    if (!config?.habilitado) throw new Error('ARCA no está habilitado.');

    const { wsaa } = await this.buildServices(config);
    const ticket = await wsaa.login();

    const wsfe = new WsfeService({
      environment: config.entorno === 'production' ? 'produccion' : 'homologacion',
      cuit: String(config.cuit).replace(/\D/g, ''),
      ticket,
      pointOfSale: Number(config.punto_venta ?? 1),
    });

    const docType = String(invoice.docType ?? invoice.doc_type ?? 'c').toLowerCase();
    const total = Number(invoice.total ?? 0);

    const cuitStr = String(client.cuit ?? '').replace(/\D/g, '');
    const buyer = cuitStr.length === 11
      ? { docType: TaxIdType.CUIT, docNumber: cuitStr }
      : undefined;

    const items = (invoice.items ?? []).map((item: { description?: string; name?: string; quantity?: number; qty?: number; unitPrice?: number; price?: number }) => ({
      description: item.description ?? item.name ?? 'Producto',
      quantity: Number(item.quantity ?? item.qty ?? 1),
      unitPrice: Number(item.unitPrice ?? item.price ?? 0),
      vatRate: docType === 'a' ? 21 : undefined,
    }));

    let result;
    if (docType === 'a') {
      result = await wsfe.issueInvoiceA({ items, buyer });
    } else if (docType === 'b') {
      result = await wsfe.issueInvoiceB({ items, buyer });
    } else {
      result = await wsfe.issueInvoiceC({ items, buyer });
    }

    return {
      cae: result.cae,
      cae_vencimiento: result.caeExpiry,
      caeVencimiento: result.caeExpiry,
      afip_numero: result.receiptNumber,
      afipNumero: result.receiptNumber,
      afip_punto_venta: Number(config.punto_venta ?? 1),
      afipPuntoVenta: Number(config.punto_venta ?? 1),
      qr_url: result.qrUrl,
      qrUrl: result.qrUrl,
      doc_type: docType,
    };
  }

  private async buildServices(config: AfipConfig) {
    const env = config.entorno === 'production' ? 'produccion' : 'homologacion';
    const cuit = String(config.cuit).replace(/\D/g, '');
    const cert = config.certificado ?? config.cert ?? '';
    const key  = config.clave_privada ?? config.clavePrivada ?? config.key ?? '';

    const wsaa = new WsaaService({
      environment: env,
      cuit,
      cert,
      key,
      service: 'wsfe',
    });
    return { wsaa };
  }
}
```

### 3.4 Agregar campo `qr_url` al modelo Invoice

En `packages/shared/src/types.ts` (o donde esté definido `Invoice`):

```typescript
// agregar al tipo Invoice:
qr_url?: string;
qrUrl?: string;
```

En el modelo Mongoose de invoices (`backend/src/models/invoice.ts`), agregar:

```typescript
qr_url: { type: String, default: '' },
```

---

## BLOQUE 4: Módulo ARCA estilo sistema operativo

La página actual `/admin/afip/page.tsx` tiene 162 líneas con un formulario básico. Hay que convertirla en una interfaz tipo "panel de control de sistema operativo" con:

- Estado del sistema (semáforos)
- Asistente paso a paso para configurar ARCA
- Secciones colapsables
- Estado de certificado con días hasta vencimiento
- Botón de test con resultado visual

### 4.1 Estructura de la nueva página `/admin/arca/page.tsx`

```
/admin/arca/
├── page.tsx          ← panel principal OS-style
├── docs/
│   └── page.tsx      ← documentación oficial y guía paso a paso
└── (componentes internos en la misma carpeta o en /components/arca/)
```

> Crear también un redirect: `/admin/afip` → `/admin/arca` para compatibilidad hacia atrás.

### 4.2 Diseño del panel OS-style

```
┌─────────────────────────────────────────────────────────────────┐
│  🟢 ARCA / Facturación Electrónica          [Docs] [Ayuda]      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ESTADO DEL SISTEMA                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ 🟢 Servidores│  │ 🔴 Credencial│  │ ⚠️  Cert vence en    │  │
│  │  ARCA OK     │  │  no config.  │  │   --- días            │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
│                                                                  │
│  CONFIGURACIÓN                                            [▼]   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  Entorno: ○ Homologación (testing)  ○ Producción        │    │
│  │  CUIT emisor: [20-12345678-9      ]                      │    │
│  │  Razón Social: [Mi Empresa SRL    ]                      │    │
│  │  Punto de venta: [0001  ]                               │    │
│  │  IIBB: [____________] Inicio actividades: [____-__-__]  │    │
│  │  Domicilio comercial: [_____________________________]   │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
│  CERTIFICADO DIGITAL                                      [▼]   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  Certificado (.pem / .crt):  [📋 Pegar texto]           │    │
│  │  [Cargar archivo .pem]                                  │    │
│  │                                                         │    │
│  │  Clave privada (.key):       [📋 Pegar texto]           │    │
│  │  [Cargar archivo .key]                                  │    │
│  │                                                         │    │
│  │  ⚠ Nunca subir claves al repositorio Git.              │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [💾 Guardar configuración]  [🔗 Probar conexión]               │
│                                                                  │
│  RESULTADO TEST                                                  │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  (vacío hasta que se pruebe)                            │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
│  PUNTOS DE VENTA HABILITADOS             [Actualizar]           │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  PV 0001 — Venta electrónica (habilitado)               │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [📄 Ver documentación completa →]                              │
└─────────────────────────────────────────────────────────────────┘
```

### 4.3 Implementación del panel principal

Crear `frontend/src/app/(admin)/admin/arca/page.tsx`:

```tsx
'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

type SystemStatus = 'loading' | 'ok' | 'error' | 'unconfigured';

export default function ArcaPage() {
  const [config, setConfig] = useState<AfipConfig | null>(null);
  const [serverStatus, setServerStatus] = useState<SystemStatus>('loading');
  const [credStatus, setCredStatus] = useState<SystemStatus>('loading');
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pointsOfSale, setPointsOfSale] = useState<unknown[]>([]);

  useEffect(() => {
    // 1. Cargar config guardada
    fetch('/api/afip/config').then(r => r.json()).then(setConfig);
    // 2. Verificar estado de servidores ARCA (no requiere credenciales)
    fetch('/api/afip/test', { method: 'POST' })
      .then(r => r.json())
      .then(d => setServerStatus(d.ok ? 'ok' : 'error'))
      .catch(() => setServerStatus('error'));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await fetch('/api/afip/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) });
    setSaving(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const r = await fetch('/api/afip/test-credentials', { method: 'POST' });
    const d = await r.json();
    setTestResult(d);
    setCredStatus(d.ok ? 'ok' : 'error');
    if (d.ok) {
      const r2 = await fetch('/api/afip/puntos-venta');
      if (r2.ok) setPointsOfSale(await r2.json());
    }
    setTesting(false);
  };

  // ... render del panel
}
```

### 4.4 Nuevos endpoints de backend necesarios

Agregar en `backend/src/routes/api.ts`:

```typescript
// GET /api/afip/config  →  AfipConfigRepository.get()
// POST /api/afip/config  →  AfipConfigRepository.save(body)  [ya existe como POST /api/afip/config?]
// POST /api/afip/test  →  AfipService.testConnection()  (solo servidores, sin credenciales)
// POST /api/afip/test-credentials  →  AfipService.testConnectionWithCredentials()
// GET /api/afip/puntos-venta  →  wsfe.getPointsOfSale()
// POST /api/afip/autorizar/:invoiceId  →  AfipService.authorizeInvoice(...)  [ya existe]
```

---

## BLOQUE 5: Página de documentación ARCA `/admin/arca/docs`

### 5.1 Estructura de la página

Crear `frontend/src/app/(admin)/admin/arca/docs/page.tsx` con:

- Barra de navegación interna (anclas)
- Secciones expandibles
- Bloques de código copiables
- Links oficiales

### 5.2 Contenido completo de la documentación

```tsx
export default function ArcaDocsPage() {
  return (
    <div className="max-w-4xl mx-auto p-6 space-y-10">
      <h1>Guía para conectar ARCA con esta aplicación</h1>
      {/* Secciones detalladas abajo */}
    </div>
  );
}
```

**Secciones a incluir:**

---

#### Sección 1 — ¿Qué es ARCA?

```
ARCA (Agencia de Recaudación y Control Aduanero) es el nuevo nombre de AFIP desde 2025.
Los web services de facturación electrónica siguen funcionando en las mismas URLs.
- WSAA (autenticación): https://wsaa.afip.gov.ar/ws/services/LoginCms
- WSFE v1 (facturación): https://servicios1.afip.gov.ar/wsfev1/service.asmx
- Homologación WSAA: https://wsaahomo.afip.gov.ar/ws/services/LoginCms
- Homologación WSFE: https://wswhomo.afip.gov.ar/wsfev1/service.asmx
```

#### Sección 2 — Requisitos previos

```
1. CUIT (emisor) activo y con actividades declaradas
2. Clave Fiscal nivel 3 en ARCA/AFIP
3. Punto de venta habilitado en ARCA (ver Sección 4)
4. Certificado digital (X.509) y clave privada (.key)
```

#### Sección 3 — Obtener certificado digital (paso a paso)

```
Paso 1: Generar clave privada y CSR (Certificate Signing Request)

  openssl genrsa -out mi_empresa.key 2048
  openssl req -new -key mi_empresa.key -subj "/C=AR/O=Mi Empresa SRL/CN=mi.empresa.com.ar/serialNumber=CUIT 20123456789" -out mi_empresa.csr

Paso 2: Cargar el CSR en el portal ARCA
  URL: https://auth.afip.gob.ar/contribuyente_/login.xhtml
  → Ingresar con CUIT + Clave Fiscal
  → Ir a: Administrador de Relaciones de Clave Fiscal
  → Administrador de Certificados
  → Agregar relación → Web Services → wsfe
  → Cargar el archivo .csr generado
  → Descargar el certificado .crt

Paso 3: Cargar en esta aplicación
  → Ir a /admin/arca
  → Pegar el contenido del .crt en "Certificado"
  → Pegar el contenido del .key en "Clave privada"
  → Guardar → Probar conexión
```

#### Sección 4 — Habilitar punto de venta

```
URL: https://auth.afip.gob.ar/contribuyente_/login.xhtml
→ Facturación → Comprobantes en línea → Datos adicionales del emisor
→ Puntos de venta → Alta
  Tipo: ONLINE (para facturación electrónica vía API)
  Número: 0001 (o el que desees, debe coincidir con la config de esta app)
```

#### Sección 5 — Tipos de comprobante y condición fiscal

```
┌────────────────────────────────────────────────────────────────┐
│  Emisor                │ Receptor              │ Comprobante   │
├────────────────────────┼───────────────────────┼───────────────┤
│  Responsable Inscripto │ Responsable Inscripto  │ Factura A     │
│  Responsable Inscripto │ Consumidor Final /     │ Factura B     │
│                        │ Monotributista         │               │
│  Monotributista        │ Cualquiera             │ Factura C     │
│  Cualquiera            │ Sin datos fiscales     │ Ticket C      │
└────────────────────────┴───────────────────────┴───────────────┘
```

#### Sección 6 — Uso del SDK en código (arca-sdk)

```typescript
import { WsaaService, WsfeService, TaxIdType } from 'arca-sdk';

// 1. Autenticación (tokens automáticos)
const wsaa = new WsaaService({
  environment: 'produccion',  // o 'homologacion' para testing
  cuit: '20123456789',
  cert: '-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----',
  key:  '-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----',
  service: 'wsfe',
});

// 2. Servicio de facturación
const ticket = await wsaa.login();
const wsfe = new WsfeService({
  environment: 'produccion',
  cuit: '20123456789',
  ticket,
  pointOfSale: 1,
});

// 3. Emitir Factura C (monotributista o consumidor final)
const result = await wsfe.issueInvoiceC({
  items: [
    { description: 'Ravioles x 1kg', quantity: 2, unitPrice: 3000 },
  ],
});

console.log('CAE:', result.cae);         // ej: '75157992335329'
console.log('Vence:', result.caeExpiry); // ej: '20260102'
console.log('QR:', result.qrUrl);        // URL QR oficial ARCA

// 4. Emitir Factura B (RI a consumidor final / monotributista)
const resultB = await wsfe.issueInvoiceB({
  items: [
    { description: 'Helado Summun x24', quantity: 1, unitPrice: 14000, vatRate: 21 },
  ],
  buyer: { docType: TaxIdType.CUIT, docNumber: '20987654321' },
});

// 5. Emitir Factura A (RI a RI, con IVA discriminado)
const resultA = await wsfe.issueInvoiceA({
  items: [
    { description: 'Milanesas de Soja', quantity: 10, unitPrice: 8000, vatRate: 21 },
  ],
  buyer: { docType: TaxIdType.CUIT, docNumber: '30712223338' },
});

// 6. Verificar estado de servidores (sin credenciales)
const status = await WsfeService.checkStatus('produccion');

// 7. Consultar puntos de venta habilitados
const puntos = await wsfe.getPointsOfSale();

// 8. Consultar comprobante ya emitido
const invoice = await wsfe.getInvoice(11, 1); // tipo C, número 1
```

#### Sección 7 — Preguntas frecuentes

```
P: ¿Puedo usar homologación (testing) para probar sin facturar real?
R: Sí. En esta app: /admin/arca → Entorno → Homologación.
   Los CAE de homologación son ficticios y no tienen validez fiscal.

P: ¿Cuánto dura el certificado?
R: Los certificados de ARCA tienen validez de 2 años desde la fecha de emisión.
   Esta app muestra el aviso de vencimiento en el panel ARCA.

P: ¿Hay que renovar el token de sesión?
R: No. arca-sdk maneja los tokens (TA - Ticket de Acceso) automáticamente.
   Se generan con WSAA y tienen validez de 12 horas.

P: ¿Qué pasa si me equivoco en una factura?
R: Las facturas autorizadas no se pueden modificar. Hay que emitir una Nota de Crédito.
   Usar: wsfe.issueCreditNoteC/B/A() pasando el número de factura original.

P: El test de conexión pasa pero la factura falla con "punto de venta inválido"
R: El punto de venta debe estar habilitado en ARCA (ver Sección 4) y el tipo
   debe ser "ONLINE" (Factura electrónica vía Web Services).

P: ¿Dónde veo las facturas emitidas?
R: En esta app: /admin/historial y /admin/reportes.
   En ARCA: https://www.arca.gob.ar/comprobantes → Consultar emitidos.
```

---

## BLOQUE 6: Checklist de implementación

Ordenado por prioridad:

### Urgente (sin esto el sitio no funciona)

- [ ] **Sembrar MongoDB**: ejecutar `docker exec distribuidoranode-api npm run setup` o llamar `POST /api/install`
- [ ] **Verificar** que `GET /api/state` devuelve 20 productos y 12 clientes
- [ ] **Verificar tienda** en `https://distribuidora.aapp.host` — deben aparecer los productos

### Datos e imágenes

- [ ] Copiar 73 imágenes PHP al contenedor: `docker cp .../distribuidora-php/public/uploads/images/. distribuidoranode-api:/app/backend/uploads/images/`
- [ ] Verificar que imágenes son accesibles vía `https://distribuidora.aapp.host/uploads/images/<archivo>`

### Backend ARCA

- [ ] Agregar `"arca-sdk": "^1.3.4"` a `backend/package.json` → `dependencies`
- [ ] Remover o dejar como fallback `@afipsdk/afip.js` (no está instalado de todos modos)
- [ ] Reescribir `backend/src/services/afipService.ts` con la implementación de la Sección 3.3
- [ ] Agregar campo `qr_url` al tipo `Invoice` en `packages/shared`
- [ ] Agregar campo `qr_url` al modelo Mongoose de invoices
- [ ] Agregar endpoints nuevos: `POST /api/afip/test-credentials`, `GET /api/afip/puntos-venta`
- [ ] Rebuild del contenedor backend

### Frontend ARCA

- [ ] Crear `frontend/src/app/(admin)/admin/arca/page.tsx` (panel OS-style, Sección 4.3)
- [ ] Crear `frontend/src/app/(admin)/admin/arca/docs/page.tsx` (documentación, Sección 5.2)
- [ ] Agregar redirect `frontend/src/app/(admin)/admin/afip/page.tsx` → `/admin/arca`
- [ ] Actualizar `AdminNav.tsx`: cambiar "AFIP" por "ARCA" con link a `/admin/arca`

### POS/Facturación

- [ ] Crear `frontend/src/app/(admin)/admin/facturacion/page.tsx` (mover contenido de `admin/page.tsx`)
- [ ] Actualizar `frontend/src/app/(admin)/admin/page.tsx` para redirigir a `/admin/facturacion`
- [ ] Agregar botón "Ver QR" en el modal de factura cuando hay `qr_url`
- [ ] Agregar link "Ver en ARCA" para consultar comprobante emitido

### Verificación final

- [ ] Probar ciclo completo: crear venta en POS → autorizar ARCA → ver CAE + QR
- [ ] Verificar que `/admin/arca` muestra estado del sistema en tiempo real
- [ ] Verificar que `/admin/arca/docs` es accesible y tiene el contenido completo
- [ ] Verificar que imágenes subidas en admin siguen accesibles

---

## Resumen de cambios por archivo

| Archivo | Acción | Motivo |
|---------|--------|--------|
| `backend/package.json` | + `arca-sdk ^1.3.4` | SDK ARCA nuevo |
| `backend/src/services/afipService.ts` | Reescribir | Migrar a arca-sdk |
| `backend/src/routes/api.ts` | + 2 endpoints | test-credentials, puntos-venta |
| `backend/src/models/invoice.ts` | + campo `qr_url` | QR oficial ARCA |
| `packages/shared/src/types.ts` | + campo `qr_url` en Invoice | Compartir tipo |
| `frontend/src/app/(admin)/admin/arca/page.tsx` | Crear | Panel OS-style |
| `frontend/src/app/(admin)/admin/arca/docs/page.tsx` | Crear | Documentación oficial |
| `frontend/src/app/(admin)/admin/afip/page.tsx` | Reemplazar con redirect | Compatibilidad |
| `frontend/src/app/(admin)/admin/facturacion/page.tsx` | Crear (mover de `/admin/page.tsx`) | Ruta correcta POS |
| `frontend/src/app/(admin)/admin/page.tsx` | Cambiar a redirect | Apuntar a /facturacion |
| `frontend/src/components/AdminNav.tsx` | Actualizar links AFIP → ARCA | Coherencia |

---

## Referencias oficiales

| Recurso | URL |
|---------|-----|
| Portal ARCA (login) | https://auth.afip.gob.ar/contribuyente_/login.xhtml |
| Comprobantes en línea | https://www.arca.gob.ar/comprobantes |
| Documentación WSFE v1 | https://www.afip.gob.ar/fe/documentos/manual_desarrollador_COMPG_v2_pdf.pdf |
| Documentación WSAA | https://www.afip.gob.ar/ws/WSAA/wsaa.pdf |
| Estado de servicios ARCA | https://www.afip.gob.ar/ws/documentos/estadoServicios.pdf |
| arca-sdk en npm | https://www.npmjs.com/package/arca-sdk |
| arca-sdk changelog | https://github.com/nicoglennon/arca-sdk/blob/main/CHANGELOG.md |
