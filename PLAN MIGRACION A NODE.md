---
name: Distribuidora Node Port
overview: Crear la carpeta `distribuidora-node/` como monorepo con backend Express + MongoDB y frontend Next.js React TSX, replicando al 100% las funciones, vistas, datos de demo, instalación y reglas críticas de sync del proyecto PHP/SQLite existente.
todos:
  - id: scaffold-monorepo
    content: Crear carpeta distribuidora-node/ con workspaces, docker-compose MongoDB, packages/shared con tipos TS
    status: completed
  - id: backend-models-seed
    content: Implementar modelos Mongoose, seeder (20 productos, 12 clientes, slides, listas), scripts setup CLI + endpoint /api/install
    status: completed
  - id: backend-api
    content: Portar todos los endpoints REST con auth JWT, sync aditivo, tombstones, merge-aware upserts y tests de no-borrado
    status: completed
  - id: frontend-foundation
    content: "Next.js App Router: config, Zustand store, persistData 30s, layout, AdminNav, middleware auth, página /install y /login"
    status: in_progress
  - id: frontend-store
    content: "Tienda pública: catálogo, categorías, carrito, slider, checkout pedidos web"
    status: pending
  - id: frontend-admin-core
    content: "Admin: facturación/POS, productos, clientes, listas precios, pedidos"
    status: pending
  - id: frontend-admin-extended
    content: "Admin: bulk-edit, stock-manage, venta-diaria, mapas, historial, reportes, ajustes, editor masivo clientes"
    status: pending
  - id: integrations
    content: PDF (jsPDF), exports (xlsx), upload imágenes (multer), AFIP (@afipsdk/afip.js), geocoding Nominatim
    status: pending
  - id: docs-ops
    content: README, SEGURIDAD-DATOS.md portado, script backup mongodump, .env.example
    status: pending
isProject: false
---

# Plan: Port total de Distribuidora a Node/Express/MongoDB + Next.js

## Contexto del proyecto origen

El sistema actual vive en `[distribuidora php sqlite/](distribuidora%20php%20sqlite/)` y es una app de gestión mayorista con:

- **Tienda pública**: catálogo, categorías, carrito, pedidos web
- **Panel admin** (13 módulos): POS/facturación, productos, stock, edición masiva, pedidos, venta diaria, listas de precios, clientes, mapas, historial, reportes, ajustes, AFIP
- **API REST** en `[public/index.php](distribuidora%20php%20sqlite/public/index.php)` con sync aditivo (`PUT /api/state`)
- **Datos demo** en `[DefaultDataSeeder.php](distribuidora%20php%20sqlite/app/infra/seeders/DefaultDataSeeder.php)`: 20 productos, 12 clientes, 3 slides, 3 listas de precios
- **Auth binaria**: un admin (`admin@ladistribuidora.com` / misma contraseña), sesión PHP
- **Regla crítica**: ver `[docs/SEGURIDAD-DATOS.md](distribuidora%20php%20sqlite/docs/SEGURIDAD-DATOS.md)` — el sync masivo **nunca borra**

```mermaid
flowchart TB
  subgraph frontend [Next.js Frontend :3000]
    Store[Tienda publica]
    Admin[Panel Admin TSX]
    State[Zustand STATE]
    Store --> State
    Admin --> State
    State -->|"persistData cada 30s"| API
  end

  subgraph backend [Express API :4000]
    API["/api/* routes"]
    Auth[JWT + cookies]
    Services[Domain Services]
    API --> Auth
    API --> Services
  end

  subgraph db [MongoDB :27017]
    Collections[(products clients orders invoices ...)]
  end

  frontend --> backend
  Services --> db
```



---

## Estructura del monorepo

Crear en la raíz del workspace:

```
distribuidora-node/
├── package.json                 # npm workspaces
├── docker-compose.yml           # MongoDB local
├── .env.example
├── README.md
├── packages/
│   └── shared/                  # Tipos TS compartidos (Product, Client, Order, etc.)
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts             # Express app
│   │   ├── config/
│   │   ├── db/mongoose.ts
│   │   ├── models/              # Mongoose schemas
│   │   ├── repositories/        # Paridad con domain/*Repository.php
│   │   ├── services/            # Paridad con domain/*Service.php
│   │   ├── routes/              # api/*.routes.ts
│   │   ├── middleware/          # auth, requireAdmin, upload
│   │   ├── seeders/defaultData.ts
│   │   └── scripts/setup.ts     # CLI install (paridad setup.php)
│   └── uploads/images/
└── frontend/
    ├── package.json
    ├── next.config.ts
    ├── tailwind.config.ts
    ├── src/
    │   ├── app/                 # App Router
    │   │   ├── (store)/         # Tienda pública
    │   │   ├── (auth)/login/
    │   │   ├── (admin)/admin/   # Panel protegido
    │   │   └── install/         # Instalador web
    │   ├── components/          # UI reutilizable
    │   ├── hooks/
    │   ├── lib/                 # api client, config, utils
    │   └── store/               # Zustand (reemplaza state.js)
    └── public/
```

**Stack técnico:**

- Backend: Express 4, TypeScript, Mongoose, bcrypt, jsonwebtoken, multer, cors, helmet
- Frontend: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Zustand, React Query (opcional para cache), Font Awesome
- Librerías cliente (paridad JS actual): jsPDF, html2pdf.js, Chart.js, Leaflet, SheetJS (xlsx), qrcode
- AFIP: `@afipsdk/afip.js` (mismo proveedor que el SDK PHP actual)
- Dev: docker-compose (MongoDB 7), concurrently para levantar ambos servicios

---

## Fase 1: Fundación e instalación

### 1.1 Bootstrap del monorepo

- Inicializar workspaces con scripts: `dev`, `setup`, `build`, `seed`
- `docker-compose.yml` con MongoDB + volumen persistente
- `.env.example`:
  - `MONGODB_URI`, `JWT_SECRET`, `API_PORT=4000`, `NEXT_PUBLIC_API_URL`, `UPLOAD_DIR`, `SESSION_COOKIE_NAME`

### 1.2 Modelos MongoDB (document-oriented, sin payload duplicado)

El modelo PHP guardaba JSON en `payload` + columnas indexadas. En MongoDB usamos documentos planos con los mismos campos del frontend:


| Colección           | Campos clave (del JS/PHP actual)                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `users`             | email, passwordHash, name                                                                                      |
| `products`          | id, name, short, desc, price, sale, cat, badge, img, cost, margin, stock                                       |
| `clients`           | id, name, address, phone, email, cuit, tax, notes, clientCode, priceListId, lat, lng                           |
| `orders`            | id, orderNumber, clientId, client, address, status, source, total, invoiceId, items[]                          |
| `invoices`          | id, orderId, clientId, docType, total, items[], cae, caeVencimiento, afipNumero, afipRespuesta, afipPuntoVenta |
| `slides`            | imageUrl, title, sortOrder, isActive                                                                           |
| `uploadedImages`    | filename, url, originalName, size, mimeType                                                                    |
| `priceLists`        | id, name, description, factor, isActive, isDefault, overrides                                                  |
| `changeLog`         | id, date, type, productId, productName, field, oldValue, newValue, note                                        |
| `afipConfig`        | singleton: cuit, razonSocial, certificado, clavePrivada, etc.                                                  |
| `orderTombstones`   | orderId (previene resurrección)                                                                                |
| `invoiceTombstones` | invoiceId                                                                                                      |
| `appMeta`           | `{ installed: true, installedAt }` — reemplaza `storage/.installed`                                            |


Índices: `products.id`, `clients.id`, `orders.id`, `invoices.id` (unique).

### 1.3 Seeder e instalación (paridad total)

Portar literalmente los arrays de `[DefaultDataSeeder.php](distribuidora%20php%20sqlite/app/infra/seeders/DefaultDataSeeder.php)`:

- **20 productos** con IDs e imágenes históricas de `aapp.space`
- **12 clientes** (`c1`–`c12`) de Necochea
- **3 slides** de banner
- **3 listas de precios**: Principal (factor 1.0, default), Lista B (0.9), Lista C (0.8)
- **Usuario admin** con bcrypt

**CLI** (`npm run setup` → `backend/src/scripts/setup.ts`):

- Verifica que no exista `appMeta.installed`
- Conecta MongoDB, ejecuta seed si colecciones vacías
- Verifica 20 productos + URLs de imagen (misma lógica `verifyHistoricalSeed`)
- Crea admin y marca instalado

**Web** (`/install` en Next.js):

- Si backend responde "no instalado", muestra formulario
- POST `/api/install` ejecuta mismo flujo que CLI
- Redirige a `/login` al completar

**Reinstalar**: `npm run setup -- --force` o borrar DB + volumen Docker

---

## Fase 2: API Express (paridad REST)

Replicar **todos** los endpoints de `[public/index.php](distribuidora%20php%20sqlite/public/index.php)`:


| Endpoint                             | Auth           | Notas de port                                                                             |
| ------------------------------------ | -------------- | ----------------------------------------------------------------------------------------- |
| `GET /api/bootstrap`                 | Público        | Devuelve todo el STATE inicial                                                            |
| `GET /api/defaults`                  | Público        | Datos seed estáticos                                                                      |
| `PUT /api/state`                     | Parcial        | **Aditivo only** — ver regla crítica abajo                                                |
| CRUD `/api/products`                 | Write: admin   | Merge-aware upsert                                                                        |
| CRUD `/api/clients`                  | Write: admin   | Merge-aware upsert                                                                        |
| CRUD `/api/orders`                   | Write: público | Respeta tombstones                                                                        |
| CRUD `/api/invoices`                 | Write: público | Respeta tombstones                                                                        |
| CRUD `/api/slides`                   | Write: admin   |                                                                                           |
| GET/DELETE `/api/images`             | Delete: admin  |                                                                                           |
| POST `/api/images/upload`            | Admin          | multer, max 5MB                                                                           |
| CRUD `/api/price-lists`              | Write: admin   |                                                                                           |
| GET/PUT `/api/afip/config`           | PUT: admin     |                                                                                           |
| POST `/api/afip/test`                | Admin          |                                                                                           |
| POST /api/afip/autorizar/:invoiceId` | Admin          | Port de `[AfipService.php](distribuidora%20php%20sqlite/app/domain/Afip/AfipService.php)` |
| POST `/api/auth/login`               | Público        | Reemplaza sesión PHP                                                                      |
| POST `/api/auth/logout`              | Auth           | Limpia cookie JWT                                                                         |
| GET `/api/auth/me`                   | Auth           | Estado sesión                                                                             |


### Regla crítica de sync (OBLIGATORIA)

Implementar en cada `repository.replaceAll()`:

1. **Solo upsert** — nunca `deleteMany` ni reemplazo total
2. **Solo procesar claves presentes** en el payload de `/api/state`
3. **Merge-aware** en products/clients: strings vacíos no sobrescriben valores existentes
4. **Tombstones** en orders/invoices: ignorar upserts de IDs tombstoneados
5. Tests automatizados que verifiquen: `replaceAll([])` no reduce conteos

Auth: JWT en cookie `httpOnly` + middleware `requireAdmin` equivalente a `$requireAdmin()`.

---

## Fase 3: Frontend — capa compartida

### 3.1 Config y constantes

Portar `[config.js](distribuidora%20php%20sqlite/public/js/config.js)` a `frontend/src/lib/config.ts`:

- APP_NAME, LOCALE es-AR, categorías, condiciones fiscales, tipos documento, centro mapa Necochea

### 3.2 Estado global (Zustand)

Reemplazar `[state.js](distribuidora%20php%20sqlite/public/js/state.js)` + `[utils.js](distribuidora%20php%20sqlite/public/js/utils.js)`:

```typescript
// frontend/src/store/appStore.ts
interface AppState {
  products: Product[];
  clients: Client[];
  orders: Order[];
  invoices: Invoice[];
  slides: Slide[];
  images: UploadedImage[];
  priceLists: PriceList[];
  changeLog: ChangeLogEntry[];
  // actions + loadBootstrap() + persistData()
}
```

- `loadBootstrap()` → `GET /api/bootstrap` al montar app
- `persistData()` → `PUT /api/state` cada 30s y tras mutaciones
- En contexto tienda pública: enviar **solo** `orders` e `invoices` (igual que PHP)
- Helpers: `formatPrice`, geocoding Nominatim (con cache localStorage), generación orderNumber

### 3.3 Layout compartido

Portar `[layout.php](distribuidora%20php%20sqlite/app/views/layout.php)`:

- Modales globales (confirmación, toast, image picker)
- Header tienda / header admin
- `[admin_nav.php](distribuidora%20php%20sqlite/app/views/partials/admin_nav.php)` → componente `AdminNav.tsx` (sidebar colapsable + barra móvil inferior)

---

## Fase 4: Vistas — Tienda pública


| Ruta Next.js  | Origen PHP             | Lógica JS a portar                                                         |
| ------------- | ---------------------- | -------------------------------------------------------------------------- |
| `/`           | `store/catalogo.php`   | `store.js` — slider, búsqueda, filtros categoría, carrito drawer, WhatsApp |
| `/categorias` | `store/categorias.php` | Navegación por categoría                                                   |
| `/login`      | `auth/login.php`       | Form login → JWT cookie                                                    |


Componentes clave:

- `ProductCard`, `CartDrawer`, `CategoryFilter`, `HeroSlider`
- Carrito con persistencia local + checkout → crea order en STATE + persistData

---

## Fase 5: Vistas — Panel Admin (13 módulos)

Cada página bajo `frontend/src/app/(admin)/admin/` con middleware de auth (redirect a `/login`):


| Ruta                            | Página TSX                | JS origen                                 | Funcionalidad                                                                                      |
| ------------------------------- | ------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `/admin`                        | `facturacion/page.tsx`    | `pos.js`, `admin.js`, `pdf.js`, `afip.js` | POS: selector cliente, listas precio, carrito, tipos factura, PDF, autorizar AFIP, descuento stock |
| `/admin/productos`              | `productos/page.tsx`      | `products.js`                             | CRUD productos, picker imágenes, categorías                                                        |
| `/admin/bulk-edit`              | `bulk-edit/page.tsx`      | `bulk-edit.js`                            | Edición masiva tipo spreadsheet                                                                    |
| `/admin/stock-manage`           | `stock-manage/page.tsx`   | `stock-manage.js`                         | Ajustes stock + change_log                                                                         |
| `/admin/pedidos`                | `pedidos/page.tsx`        | `orders.js`                               | Tabla pedidos web/POS, estados                                                                     |
| `/admin/venta-diaria`           | `venta-diaria/page.tsx`   | `daily-sales.js`                          | Resumen ventas del día + PDF                                                                       |
| `/admin/listas-precios`         | `listas-precios/page.tsx` | `price-lists.js`                          | CRUD listas, factor, overrides por producto                                                        |
| `/admin/clientes`               | `clientes/page.tsx`       | `clients.js`                              | CRUD clientes, condición fiscal, lista asignada                                                    |
| `/admin/clientes/editor-masivo` | `editor-masivo/page.tsx`  | inline PHP                                | Import/export CSV, edición masiva                                                                  |
| `/admin/mapas`                  | `mapas/page.tsx`          | `clients.js`                              | Leaflet + geocoding clientes                                                                       |
| `/admin/historial`              | `historial/page.tsx`      | `history.js`                              | Historial transacciones/cambios                                                                    |
| `/admin/reportes`               | `reportes/page.tsx`       | `reports.js`                              | Dashboard Chart.js, export Excel/PDF                                                               |
| `/admin/ajustes`                | `ajustes/page.tsx`        | `admin.js`, `images.js`                   | Sliders, export/import datos                                                                       |
| `/admin/afip`                   | `afip/page.tsx`           | `afip.js`                                 | Config AFIP, test conexión                                                                         |


**Orden de implementación sugerido** (por dependencias):

1. Layout + auth + bootstrap
2. Productos + listas precios (base del catálogo)
3. Clientes
4. Facturación/POS (módulo más complejo)
5. Pedidos + venta diaria
6. Stock manage + bulk edit
7. Reportes + historial + mapas
8. Ajustes + imágenes
9. AFIP / ARCA SDK

---

## Fase 6: Funcionalidades transversales

### PDF (`pdf.js`)

- Portar generación de facturas/presupuestos con jsPDF + html2pdf
- Componente `InvoicePdfGenerator.tsx` reutilizable desde POS y venta diaria

### Exportaciones (`reports.js`, `daily-sales.js`)

- Excel via SheetJS (xlsx)
- PDF via jsPDF

### Imágenes (`images.js`)

- Upload multipart a Express → guardar en `backend/uploads/images/`
- Servir estáticos en `/uploads/`*
- Galería picker modal compartido

### Geocoding

- Nominatim client-side con cache localStorage (igual que PHP)
- Opcional fase 2: proxy en Express para rate limits

### AFIP

- Portar lógica de `[AfipService.php](distribuidora%20php%20sqlite/app/domain/Afip/AfipService.php)`:
  - Tipos A/B/C, cálculo IVA 21%, resolución DocTipo por CUIT/DNI
  - Guardar CAE, vencimiento, número AFIP en invoice
- Usar `@afipsdk/afip.js` con certificado + clave privada en afipConfig

---

## Fase 7: Estilos y UX

- **Tailwind CSS** (reemplaza CDN del PHP) con mismos colores del admin nav (`#1a2332`, `#3b82f6`)
- Responsive: sidebar desktop + bottom nav móvil (copiar breakpoints de `admin_nav.php`)
- Toasts, modales de confirmación, loading states
- Locale `es-AR` en formatters de precio/fecha

---

## Fase 8: Scripts operativos


| Script                   | Paridad                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `npm run setup`          | `php setup.php`                                                                           |
| `npm run dev`            | Levanta Mongo + API + Next                                                                |
| `npm run backup`         | Port de `[backup-db.sh](distribuidora%20php%20sqlite/scripts/backup-db.sh)` → `mongodump` |
| `npm run migrate:sqlite` | **Opcional**: script one-time para importar `database.sqlite` existente a MongoDB         |


Documentar en README:

- Requisitos: Node 20+, Docker
- Credenciales demo
- Flujo reinstalación
- Regla de sync aditivo (link a doc portado de SEGURIDAD-DATOS.md)

---

## Mapeo de archivos origen → destino

```
distribuidora php sqlite/          →  distribuidora-node/
├── app/domain/*Repository.php     →  backend/src/repositories/
├── app/domain/*Service.php        →  backend/src/services/
├── public/index.php (API)         →  backend/src/routes/
├── app/infra/seeders/             →  backend/src/seeders/
├── setup.php / install.php        →  backend/scripts/setup.ts + frontend/install/
├── public/js/*.js                 →  frontend/src/lib/ + hooks/ + components/
├── app/views/store/               →  frontend/src/app/(store)/
├── app/views/admin/               →  frontend/src/app/(admin)/admin/
├── public/css/                    →  frontend/src/app/globals.css + Tailwind
├── public/uploads/images/         →  backend/uploads/images/
└── docs/SEGURIDAD-DATOS.md        →  distribuidora-node/docs/SEGURIDAD-DATOS.md
```

---

## Criterios de aceptación (copia total)

- [ ] Instalación CLI y web con mismos datos demo (20 productos, 12 clientes, 3 slides, 3 listas)
- [ ] Login admin con mismas credenciales
- [ ] Todas las rutas públicas y admin accesibles
- [ ] API REST con mismos paths, métodos y comportamiento de auth
- [ ] Sync aditivo `/api/state` con tests que demuestren no-borrado
- [ ] Tombstones funcionando en orders/invoices
- [ ] POS completo: venta, factura, PDF, descuento stock
- [ ] Listas de precios con overrides
- [ ] Mapas con geocoding
- [ ] Reportes con gráficos y export
- [ ] AFIP: config, test, autorización CAE
- [ ] Upload imágenes
- [ ] Import/export CSV clientes
- [ ] UI responsive equivalente (sidebar + mobile nav)

---

## Estimación de esfuerzo


| Fase | Alcance            | Complejidad              |
| ---- | ------------------ | ------------------------ |
| 1-2  | Fundación + API    | Media — base sólida      |
| 3-4  | Store + estado     | Media                    |
| 5    | Admin (13 módulos) | **Alta** — mayor volumen |
| 6    | PDF/AFIP/exports   | Alta (AFIP)              |
| 7-8  | Polish + docs      | Baja                     |


El proyecto es grande (~180 archivos origen, 20+ módulos JS). La estrategia es **API-first**: tener backend completo y testeado antes de portar cada vista admin.