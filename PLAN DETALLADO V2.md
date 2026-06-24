Implementar las páginas admin en `distribuidora-node/frontend/src/app/(admin)/admin/`:



1. Crear `/admin` o `/admin/facturacion` para POS/facturación usando `useAppStore`, `saveOrder`, `saveInvoice` y autorización AFIP.

2. Crear `/admin/productos`, `/admin/clientes`, `/admin/pedidos`, `/admin/listas-precios`.

3. Crear módulos extendidos: `/admin/bulk-edit`, `/admin/stock-manage`, `/admin/venta-diaria`, `/admin/mapas`, `/admin/historial`, `/admin/reportes`, `/admin/ajustes`, `/admin/afip`.

4. Reutilizar `frontend/src/components/AdminNav.tsx` en un layout protegido.

5. Conectar cada módulo con los endpoints ya definidos en `backend/src/routes/api.ts`.


Crear `distribuidora-node/frontend/src/app/install/page.tsx`:



1. Consultar `GET /api/install/status` al montar la página.

2. Si `installed` es `false`, mostrar botón/formulario para ejecutar `POST /api/install`.

3. Mostrar errores devueltos por el backend.

4. Redirigir a `/login` al completar correctamente.

5. Si ya está instalado, redirigir a `/login` o mostrar estado instalado.


Actualizar la integración AFIP:



1. Agregar `@afipsdk/afip.js` a `distribuidora-node/backend/package.json`.

2. Reemplazar la rama de error en `backend/src/services/afipService.ts` que indica que el SDK no está disponible.

3. Implementar la autorización real en `AfipService.authorizeInvoice`, usando datos de `afipConfig`.

4. Verificar tipos A/B/C, cálculo de IVA 21%, resolución de DocTipo por CUIT/DNI y persistencia de CAE en `invoiceRepository.saveAfipData`.

5. Mantener `POST /api/afip/test` y `POST /api/afip/autorizar/:invoiceId` compatibles con el frontend admin.




Crear documentación en `distribuidora-node/`:



1. Agregar `README.md` con requisitos Node 20+, Docker, instalación, `npm run setup`, `npm run dev`, credenciales demo y flujo de reinstalación.

2. Crear `docs/SEGURIDAD-DATOS.md`.

3. Documentar la regla crítica de sync aditivo: `/api/state` no debe borrar datos en operaciones masivas.

4. Documentar tombstones para `orders` e `invoices`.

5. Incluir comandos operativos: setup, backup, docker up/down, build y test.




Extender `distribuidora-node/backend/src/tests/sync.test.ts` o crear nuevos tests en `backend/src/tests/`:



1. Agregar pruebas para `ClientRepository.replaceAll([])` verificando que no reduce conteos.

2. Agregar pruebas para `OrderRepository.replaceAll([])` e `InvoiceRepository.replaceAll([])`.

3. Probar que `OrderRepository.delete(id)` crea tombstone y que un `upsert` posterior del mismo ID no resucita la orden.

4. Probar lo mismo para `InvoiceRepository`.

5. Probar que `ProductRepository` y `ClientRepository` preservan campos string existentes cuando el payload trae strings vacíos.



