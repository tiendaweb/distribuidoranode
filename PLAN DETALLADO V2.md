# Plan detallado V2: cierre del port Node/Express/MongoDB + Next.js

Este plan V2 toma como base el **Plan 1** (`PLAN MIGRACION A NODE.md`) y detalla la ejecución de las fases pendientes. El objetivo es completar la paridad funcional con el sistema PHP/SQLite, respetando la regla crítica de sync aditivo, la instalación web/CLI, los 13 módulos admin y la integración AFIP/ARCA.

## Comparación contra Plan 1

### Coincidencias

- Mantiene el stack definido en Plan 1: backend Express + MongoDB + Mongoose, frontend Next.js App Router + React + TypeScript + Zustand.
- Conserva la prioridad de paridad total con el sistema PHP/SQLite original.
- Respeta la estructura esperada del monorepo `distribuidora-node/`.
- Reutiliza `frontend/src/components/AdminNav.tsx` y `useAppStore` como piezas centrales del panel admin.
- Mantiene los endpoints ya definidos en `backend/src/routes/api.ts` como contrato principal entre frontend y backend.
- Conserva la regla obligatoria: `/api/state` y los `replaceAll()` deben ser aditivos, sin borrados masivos.
- Mantiene tombstones para `orders` e `invoices` para evitar resurrección de registros eliminados.
- Incluye documentación operativa, tests de sync, instalación y AFIP.

### Diferencias y mejoras agregadas en V2

- Plan 1 describe el alcance completo por fases; V2 se enfoca en el **orden de implementación pendiente** y en los entregables concretos.
- V2 separa tareas en:
  - **Ruta crítica secuencial**, cuando una tarea depende de otra.
  - **Trabajo asíncrono/paralelizable**, cuando puede avanzarse sin bloquear la ruta crítica.
- V2 agrega checkpoints de validación por bloque para reducir regresiones.
- V2 explicita los contratos mínimos de cada módulo admin antes de implementar UI compleja.
- V2 agrega una matriz de dependencias para saber qué puede hacerse en paralelo.
- V2 prioriza primero seguridad de datos y navegación base, luego módulos CRUD, después módulos transaccionales y finalmente integraciones complejas.

---

## Principios obligatorios de implementación

1. **No romper datos existentes**
   - Ningún flujo masivo puede ejecutar borrados implícitos.
   - `replaceAll([])` debe preservar conteos en products, clients, orders e invoices.
   - Los strings vacíos en products/clients no deben pisar strings existentes.

2. **Contrato API-first**
   - Antes de cerrar una página frontend, validar que consume endpoints reales y maneja errores del backend.
   - Evitar datos mock en páginas finales salvo estados vacíos explícitos.

3. **Paridad progresiva**
   - Cada módulo admin debe tener primero una versión funcional mínima conectada al store/API.
   - Luego se agregan detalles equivalentes al PHP: filtros, exportaciones, PDF, modales, geocoding, etc.

4. **UX protegida**
   - Todo `/admin/*` debe estar detrás del layout protegido y auth/middleware.
   - La navegación admin debe ser consistente en desktop y mobile.

5. **Validación continua**
   - Correr tests de backend al modificar repositorios, sync, tombstones o AFIP.
   - Correr build/lint al modificar rutas Next.js, componentes compartidos o dependencias.

---

## Ruta crítica secuencial recomendada

### 0. Auditoría inicial del estado actual

**Objetivo:** confirmar qué ya existe antes de implementar.

1. Revisar estructura real de `distribuidora-node/frontend/src/app/`.
2. Revisar `frontend/src/store/appStore.ts` para confirmar acciones disponibles: `loadBootstrap`, `persistData`, `saveOrder`, `saveInvoice`, CRUDs y helpers.
3. Revisar `backend/src/routes/api.ts` para mapear endpoints disponibles y payloads esperados.
4. Revisar `backend/src/services/afipService.ts` y repositorios para entender brechas.
5. Revisar tests existentes en `backend/src/tests/`.

**Salida esperada:** lista breve de brechas antes de tocar código.

---

### 1. Seguridad de datos y tests de sync

**Debe hacerse primero** porque protege la migración completa.

1. Extender `backend/src/tests/sync.test.ts` o crear tests específicos en `backend/src/tests/`.
2. Agregar pruebas de no borrado:
   - `ClientRepository.replaceAll([])` no reduce conteos.
   - `OrderRepository.replaceAll([])` no reduce conteos.
   - `InvoiceRepository.replaceAll([])` no reduce conteos.
   - Mantener/priorizar prueba existente de `ProductRepository.replaceAll([])` si ya existe.
3. Agregar pruebas de tombstones:
   - `OrderRepository.delete(id)` crea tombstone.
   - Un `upsert` posterior con el mismo `id` no resucita la orden.
   - `InvoiceRepository.delete(id)` crea tombstone.
   - Un `upsert` posterior con el mismo `id` no resucita la factura.
4. Agregar pruebas merge-aware:
   - `ProductRepository` preserva campos string existentes cuando el payload trae strings vacíos.
   - `ClientRepository` preserva campos string existentes cuando el payload trae strings vacíos.
5. Corregir repositorios si algún test falla.

**Checkpoint:** `npm test` o test runner backend equivalente pasa para sync/repositorios.

---

### 2. Instalación web `/install`

**Depende de:** endpoints de instalación ya disponibles en backend.

1. Crear o completar `distribuidora-node/frontend/src/app/install/page.tsx`.
2. Al montar:
   - Consultar `GET /api/install/status`.
   - Mostrar loading mientras responde.
3. Si `installed === false`:
   - Mostrar formulario/botón de instalación.
   - Ejecutar `POST /api/install`.
   - Mostrar errores retornados por backend.
   - Redirigir a `/login` al finalizar correctamente.
4. Si `installed === true`:
   - Redirigir a `/login` o mostrar estado instalado con CTA a login.
5. Validar estados:
   - Backend caído.
   - Instalación en curso.
   - Error de seed/admin.
   - Éxito.

**Checkpoint:** flujo instalador probado contra backend real.

---

### 3. Layout protegido del admin

**Depende de:** login/auth y `AdminNav.tsx`.

1. Crear layout protegido en `frontend/src/app/(admin)/admin/layout.tsx` si no existe.
2. Reutilizar `frontend/src/components/AdminNav.tsx`.
3. Asegurar que el layout:
   - Verifique sesión o respete middleware existente.
   - Llame a `loadBootstrap()` cuando corresponda.
   - Muestre loading inicial.
   - Renderice errores de bootstrap de forma visible.
4. Definir comportamiento de `/admin`:
   - Redirigir a `/admin/facturacion`, o
   - Renderizar directamente el POS/facturación como página principal.
5. Validar navegación responsive.

**Checkpoint:** todas las rutas admin futuras heredan auth, bootstrap y navegación.

---

### 4. CRUD base admin: productos, listas de precios y clientes

**Depende de:** store cargado, layout admin y endpoints CRUD.

Implementar en este orden porque facturación/POS depende de productos, clientes y listas.

#### 4.1 `/admin/productos`

1. Listado con búsqueda/filtro por categoría.
2. Crear/editar/eliminar producto usando store/API.
3. Campos mínimos: nombre, descripción corta/larga, categoría, precio, oferta, costo, margen, stock, imagen, badge.
4. Integrar picker/upload de imágenes si el endpoint ya está disponible; si no, dejar botón deshabilitado con mensaje claro.
5. Persistir cambios con `persistData()` o acciones específicas del store.

#### 4.2 `/admin/listas-precios`

1. Listado de listas activas/inactivas.
2. Crear/editar nombre, descripción, factor, default, overrides.
3. Validar que haya una lista default.
4. Mostrar previsualización de precio por producto cuando sea útil.

#### 4.3 `/admin/clientes`

1. Listado con búsqueda por nombre, código, CUIT/DNI, teléfono o dirección.
2. Crear/editar cliente.
3. Campos mínimos: nombre, dirección, teléfono, email, CUIT/DNI, condición fiscal, notas, código, lista asignada, lat/lng.
4. Preparar datos para mapas y facturación.

**Checkpoint:** POS puede consumir productos, clientes y listas reales.

---

### 5. POS/facturación `/admin` o `/admin/facturacion`

**Depende de:** productos, clientes, listas, store actions `saveOrder`/`saveInvoice`, endpoints de invoices/orders.

1. Crear ruta principal:
   - `/admin/facturacion/page.tsx`, y opcionalmente `/admin/page.tsx` que redirija.
2. Implementar carrito POS:
   - Buscar productos.
   - Agregar/quitar ítems.
   - Cambiar cantidades.
   - Aplicar lista de precios del cliente.
   - Calcular subtotal, descuentos, IVA y total.
3. Cliente y comprobante:
   - Seleccionar cliente existente.
   - Permitir consumidor final si aplica.
   - Elegir tipo A/B/C según condición fiscal y configuración.
4. Persistencia:
   - Crear order POS con `saveOrder`.
   - Crear invoice con `saveInvoice`.
   - Descontar stock si corresponde.
5. AFIP:
   - Botón de autorización que use `POST /api/afip/autorizar/:invoiceId`.
   - Mostrar CAE, vencimiento, número AFIP y errores.
6. PDF:
   - Integrar generación de factura/presupuesto si ya existe helper.
   - Si no existe, dejar punto de extensión y tarea asíncrona para PDF.

**Checkpoint:** una venta POS completa crea pedido/factura y queda visible en pedidos/reportes.

---

### 6. Pedidos y venta diaria

**Depende de:** orders/invoices reales generados por tienda o POS.

#### 6.1 `/admin/pedidos`

1. Tabla de pedidos web y POS.
2. Filtros por estado, origen, cliente y fecha.
3. Cambio de estado.
4. Ver detalle de ítems y totales.
5. Acceso a factura relacionada si existe.

#### 6.2 `/admin/venta-diaria`

1. Resumen de ventas del día.
2. Totales por tipo de comprobante/medio/origen si la data existe.
3. Listado de comprobantes del día.
4. Export/PDF como mejora posterior si no existe aún.

**Checkpoint:** los datos transaccionales se consultan y resumen correctamente.

---

### 7. Módulos extendidos admin

**Depende parcialmente de:** CRUD base y transacciones.

#### 7.1 `/admin/stock-manage`

1. Ajustes de stock por producto.
2. Registrar cambios en `changeLog`.
3. Mostrar historial básico de ajustes.

#### 7.2 `/admin/bulk-edit`

1. Edición masiva tipo tabla para productos.
2. Validación antes de guardar.
3. Guardado incremental, evitando sobrescribir strings con vacío.

#### 7.3 `/admin/historial`

1. Mostrar `changeLog`.
2. Filtros por producto, campo, tipo y fecha.

#### 7.4 `/admin/reportes`

1. Dashboard con métricas de ventas, productos y clientes.
2. Gráficos con Chart.js.
3. Exportación Excel/PDF si dependencias están disponibles.

#### 7.5 `/admin/mapas`

1. Mapa Leaflet con clientes geocodificados.
2. Geocoding Nominatim con cache localStorage.
3. Acciones para completar lat/lng faltantes.

#### 7.6 `/admin/ajustes`

1. Configuración de slides.
2. Gestión de imágenes.
3. Export/import de datos si ya existe endpoint.
4. Configuraciones generales de app.

#### 7.7 `/admin/afip`

1. Formulario de configuración AFIP/ARCA.
2. Guardar CUIT, razón social, punto de venta, certificado y clave privada.
3. Probar conexión con `POST /api/afip/test`.
4. Mostrar estado de credenciales y errores legibles.

**Checkpoint:** todos los módulos del Plan 1 tienen ruta, navegación y funcionalidad base conectada.

---

### 8. Integración AFIP/ARCA real

**Depende de:** modelo `afipConfig`, repositorios de invoices y página admin AFIP.

1. Agregar `@afipsdk/afip.js` a `distribuidora-node/backend/package.json`.
2. Reemplazar la rama de error en `backend/src/services/afipService.ts` que indica SDK no disponible.
3. Implementar `AfipService.authorizeInvoice` con:
   - Lectura de `afipConfig`.
   - CUIT emisor, punto de venta y ambiente.
   - Certificado y clave privada.
   - Tipos de comprobante A/B/C.
   - Cálculo de IVA 21% cuando corresponde.
   - Resolución de `DocTipo` por CUIT/DNI/consumidor final.
   - Fechas y numeración requeridas por AFIP.
4. Persistir respuesta con `invoiceRepository.saveAfipData`:
   - CAE.
   - Vencimiento CAE.
   - Número AFIP.
   - Punto de venta.
   - Respuesta cruda o normalizada.
5. Mantener compatibilidad con:
   - `POST /api/afip/test`.
   - `POST /api/afip/autorizar/:invoiceId`.
   - Página `/admin/afip`.
   - POS/facturación.
6. Agregar tests unitarios con mocks para evitar depender de AFIP real en CI.

**Checkpoint:** flujo AFIP probado con mocks y preparado para credenciales reales.

---

### 9. Documentación y operación

**Puede cerrarse al final, pero conviene redactarla en paralelo.**

1. Crear/actualizar `distribuidora-node/README.md` con:
   - Requisitos: Node 20+, Docker y npm.
   - Variables de entorno.
   - Instalación local.
   - `npm run setup`.
   - `npm run dev`.
   - Credenciales demo.
   - Reinstalación: borrar DB/volumen o usar `--force` si existe.
   - Build/test.
   - Backup/restore.
2. Crear `distribuidora-node/docs/SEGURIDAD-DATOS.md` con:
   - Regla crítica de sync aditivo.
   - Prohibición de borrados masivos.
   - Comportamiento de `replaceAll()`.
   - Tombstones de `orders` e `invoices`.
   - Casos de prueba esperados.
3. Documentar comandos operativos:
   - `npm run setup`.
   - `npm run dev`.
   - `npm run build`.
   - `npm test` o equivalentes.
   - `docker compose up -d` / `docker compose down`.
   - backup con `mongodump`.

**Checkpoint:** una persona nueva puede levantar, instalar, probar y respaldar el sistema siguiendo README.

---

## Tareas asíncronas/paralelizables

Estas tareas pueden ejecutarse en paralelo siempre que se respeten los contratos compartidos.

### Paralelo A: Backend seguridad + frontend layout

- Persona/tarea 1: tests de sync, tombstones y merge-aware.
- Persona/tarea 2: layout protegido admin, navegación y `/install`.
- Riesgo compartido: cambios en store/auth; coordinar nombres de acciones y endpoints.

### Paralelo B: CRUD base

Una vez listo el layout admin:

- Persona/tarea 1: `/admin/productos`.
- Persona/tarea 2: `/admin/clientes`.
- Persona/tarea 3: `/admin/listas-precios`.
- Riesgo compartido: componentes de formularios/table UI; extraer componentes comunes sin bloquear.

### Paralelo C: Módulos transaccionales y reportes

Después de tener pedidos/facturas reales:

- Persona/tarea 1: POS/facturación.
- Persona/tarea 2: `/admin/pedidos` y `/admin/venta-diaria`.
- Persona/tarea 3: `/admin/reportes` y `/admin/historial`.
- Riesgo compartido: estructura de `Order` e `Invoice`; fijar tipos compartidos antes de divergir.

### Paralelo D: Integraciones transversales

Pueden avanzar sin bloquear CRUD base si se mockean contratos:

- PDF/jsPDF.
- Export Excel/xlsx.
- Upload y picker de imágenes.
- Geocoding Leaflet/Nominatim.
- AFIP con mocks.
- Documentación README y `SEGURIDAD-DATOS.md`.

---

## Matriz de dependencias

| Tarea | Depende de | Puede hacerse asíncrona | Bloquea a |
| --- | --- | --- | --- |
| Tests sync/tombstones | Repositorios existentes | Sí, en paralelo con frontend | Seguridad de datos y confianza en `/api/state` |
| `/install` | Endpoints install | Sí | Onboarding local |
| Layout admin protegido | Auth/login/AdminNav | Parcial | Todas las páginas admin |
| Productos | Layout + store/API | Sí, con clientes/listas | POS, stock, bulk edit, reportes |
| Clientes | Layout + store/API | Sí, con productos/listas | POS, mapas, reportes |
| Listas precios | Layout + productos | Sí | POS y precios por cliente |
| POS/facturación | Productos + clientes + listas | No en su núcleo | Pedidos, invoices, venta diaria, AFIP |
| Pedidos | Orders API/store | Sí después de transacciones | Venta diaria/reportes |
| Venta diaria | Orders/invoices | Sí | Reportes operativos |
| Stock manage | Productos + changeLog | Sí | Historial/reportes stock |
| Bulk edit | Productos | Sí | Productividad admin |
| Mapas | Clientes + lat/lng | Sí | Visualización logística |
| Reportes | Productos + clientes + orders/invoices | Sí después de datos base | Dashboard final |
| Ajustes/imágenes | Endpoints slides/images | Sí | Experiencia final tienda/admin |
| AFIP real | Config + invoices + SDK | Sí con mocks; integración final secuencial | Autorización fiscal real |
| Documentación | Decisiones estabilizadas | Sí | Entrega operativa |

---

## Orden final recomendado de ejecución

1. Auditoría inicial del estado actual.
2. Tests y correcciones de sync/tombstones/merge-aware.
3. `/install` web.
4. Layout protegido admin + navegación.
5. `/admin/productos`.
6. `/admin/listas-precios`.
7. `/admin/clientes`.
8. `/admin/facturacion` y redirección desde `/admin`.
9. `/admin/pedidos`.
10. `/admin/venta-diaria`.
11. `/admin/stock-manage`.
12. `/admin/bulk-edit`.
13. `/admin/historial`.
14. `/admin/reportes`.
15. `/admin/mapas`.
16. `/admin/ajustes`.
17. `/admin/afip`.
18. AFIP real en backend con `@afipsdk/afip.js` y tests mockeados.
19. README y `docs/SEGURIDAD-DATOS.md`.
20. Build/test final completo.

---

## Criterios de aceptación específicos para V2

- [ ] `/install` permite instalar o redirige correctamente si ya está instalado.
- [ ] Todas las rutas admin existen y se ven en `AdminNav`.
- [ ] Productos, clientes y listas tienen CRUD funcional conectado al backend/store.
- [ ] POS crea pedidos/facturas reales y descuenta stock cuando corresponde.
- [ ] Pedidos y venta diaria muestran datos reales.
- [ ] Módulos extendidos tienen funcionalidad base conectada, no solo placeholders.
- [ ] AFIP test y autorización mantienen contratos frontend/backend.
- [ ] `@afipsdk/afip.js` está integrado con mocks de test para CI.
- [ ] `replaceAll([])` nunca borra datos en tests.
- [ ] Tombstones impiden resurrección de orders/invoices.
- [ ] Strings vacíos no pisan valores existentes en products/clients.
- [ ] README y `SEGURIDAD-DATOS.md` documentan instalación, operación y seguridad de datos.
- [ ] Build y tests pasan antes de cerrar la implementación.
