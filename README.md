# La Distribuidora — Node.js / Next.js

Sistema de gestión para distribuidoras mayoristas. Port completo del sistema PHP/SQLite original hacia una arquitectura Node.js + MongoDB + Next.js con facturación AFIP/ARCA.

## Stack

| Capa | Tecnología |
|------|-----------|
| Backend | Node.js + Express + TypeScript + Mongoose |
| Frontend | Next.js 15 + React 19 + Zustand + Tailwind CSS |
| Base de datos | MongoDB 7 (Docker) |
| Auth | JWT en cookie httpOnly |
| PDF | jsPDF (A4, original + duplicado) |
| Mapas | Leaflet + Nominatim geocoding |
| Tipos compartidos | `packages/shared` |

## Estructura

```
distribuidora-node/
├── backend/
│   └── src/
│       ├── models/         Mongoose models (patrón entityId + data)
│       ├── repositories/   ProductRepo, OrderRepo (tombstones), etc.
│       ├── routes/         api.ts — todos los endpoints REST
│       ├── seeders/        Datos por defecto (productos, clientes, slides)
│       └── tests/          sync.test.ts (12 tests de sync)
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── (admin)/admin/   Módulos de administración
│       │   ├── (auth)/login/    Login
│       │   ├── (store)/         Tienda pública
│       │   └── install/         Wizard de instalación
│       ├── store/          appStore.ts — estado global Zustand
│       ├── components/     AdminNav, Toast, AppProvider
│       └── lib/            api.ts, config.ts, pdf.ts
└── packages/shared/        Types & config compartidos
```

## Inicio rápido

### Prerequisitos
- Node.js 20+
- Docker (para MongoDB)
- npm 10+

### Setup

```bash
# 1. Clonar
git clone https://github.com/tiendaweb/distribuidoranode.git
cd distribuidoranode

# 2. Levantar MongoDB
docker-compose up -d

# 3. Instalar dependencias
npm install

# 4. Compilar paquete shared
npm run build -w packages/shared

# 5. Dev (backend :4000 + frontend :3000 en paralelo)
npm run dev
```

### Primera vez

Navegar a `http://localhost:3000/install` para:
1. Verificar conexión con MongoDB
2. Crear usuario admin
3. Cargar datos por defecto (productos, clientes, slides)

Credenciales por defecto:
- Email: `admin@ladistribuidora.com`
- Password: `admin@ladistribuidora.com`

> ⚠️ Cambiar la contraseña inmediatamente después del setup.

## Variables de entorno

Crear `backend/.env`:

```env
MONGODB_URI=mongodb://localhost:27017/distribuidora
JWT_SECRET=cambiar-en-produccion-minimo-32-chars
API_PORT=4000
UPLOADS_DIR=./uploads
NODE_ENV=development
```

Generar `JWT_SECRET` seguro:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Módulos de administración

| Ruta | Descripción |
|------|-------------|
| `/admin` | **POS** — punto de venta con tipos Presupuesto / Factura A-B-C / Pedido negro. Atajos: `/` buscar, `F8` guardar, `F9` guardar+PDF, `F1` ayuda |
| `/admin/pedidos` | Gestión de pedidos web y POS |
| `/admin/venta-diaria` | Cierre y resumen del día |
| `/admin/productos` | CRUD de productos + imágenes |
| `/admin/listas-precios` | Listas de precios con factor y overrides por producto |
| `/admin/clientes` | CRUD de clientes + mapa integrado |
| `/admin/clientes/editor-masivo` | Edición masiva tipo hoja de cálculo, import/export CSV |
| `/admin/stock-manage` | Ajustes de stock con registro de cambios |
| `/admin/bulk-edit` | Edición masiva de precios/costos/stock |
| `/admin/mapas` | Mapa Leaflet de clientes + geocoding Nominatim |
| `/admin/historial` | Change log y historial de pedidos |
| `/admin/reportes` | Dashboard, Resumen, Productos, Clientes, Márgenes, Listas, Histórico — exporta Excel |
| `/admin/ajustes` | Slides, galería de imágenes, exportación JSON |
| `/admin/afip` | Configuración AFIP/ARCA + test de conexión |

### Tienda pública

| Ruta | Descripción |
|------|-------------|
| `/` | Catálogo con slides, categorías, búsqueda |
| `/carrito` | Carrito + checkout (pedido web) |
| `/categorias` | Vista por categoría |

## Generación de PDF

`frontend/src/lib/pdf.ts` genera facturas A4 con **original + duplicado** en la misma hoja:

- **Presupuesto (X)**: sin datos fiscales
- **Factura A**: precios netos + IVA 21% desglosado
- **Factura B / C**: precio final con total
- **Pedido negro**: comprobante interno sin letra AFIP
- Si tiene CAE: muestra "COMPROBANTE AUTORIZADO POR ARCA" + CAE + vencimiento + QR
- Si no tiene CAE: "PENDIENTE DE AUTORIZACIÓN AFIP/ARCA"

## AFIP / ARCA

Configurar en `/admin/afip`:
1. CUIT, razón social, punto de venta, domicilio comercial, IIBB
2. Certificado digital (.crt PEM) + clave privada (.key PEM)
3. Entorno: **testing** (homologación) o **producción**
4. Probar conexión con el botón "Probar conexión AFIP/ARCA"

El endpoint `POST /api/afip/autorizar/:invoiceId` llama a ARCA y guarda el CAE en la factura.

## Lógica de sync (crítica)

El sistema permite sincronizar datos entre múltiples instancias o desde backups:

- **`replaceAll()` es ADITIVO**: nunca elimina registros existentes, sólo upserts.
- **Merge-aware**: campos string vacíos **no** sobreescriben campos con datos (productos y clientes).
- **Tombstones**: pedidos e invoices eliminados guardan un tombstone; `replaceAll` no puede resucitarlos.

## Tests

```bash
cd backend
npm test
```

12 tests cubriendo:
- Sync aditivo de productos (replaceAll vacío no borra)
- Tombstones de orders e invoices (eliminados no resucitan)
- Merge-aware de clientes (string vacío no sobreescribe)

## Seguridad

Ver [SEGURIDAD-DATOS.md](./SEGURIDAD-DATOS.md) para detalles sobre JWT, bcrypt, CORS, Helmet, MongoDB auth, rate limiting y cumplimiento con Ley 25.326.
