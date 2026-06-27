# Guía para Agente — Conexión ARCA / Facturación Electrónica

**Para:** Agente con acceso a terminal del servidor, portal AFIP/ARCA y app `distribuidora.aapp.host`  
**Objetivo:** Conectar la facturación electrónica ARCA con la distribuidora  
**CUIT del emisor:** 20-27457915-4 (TORRES EMANUEL SANTIAGO)  
**Fecha de referencia:** 2026-06-27

---

## Estado actual del sistema (verificado)

| Componente | Estado | Detalle |
|---|---|---|
| Contenedores Docker | OK | `distribuidoranode-api`, `-web`, `-mongo` en ejecución |
| Base de datos | OK | 20 productos, 12 clientes en MongoDB |
| `arca-sdk` | Instalado | v1.3.4 en `backend/package.json` |
| Certificado digital | Cargado | Válido hasta 2028-06-25 |
| Clave privada RSA | Cargada | `/docker/distribuidoranode/certs/private_rsa.key` |
| Servidores ARCA | Operativos | WSAA y WSFE responden correctamente |
| Registro en portal AFIP | **PENDIENTE** | Certificado no autorizado para WSFE aún |
| Panel `/admin/arca` | Implementado | Disponible en distribuidora.aapp.host |
| Página docs `/admin/arca/docs` | Implementada | Guía completa disponible |

**El único paso pendiente es registrar el certificado en el portal ARCA/AFIP.**

---

## Paso 1 — Verificar estado actual desde la terminal

```bash
# Confirmar que los contenedores están corriendo
docker ps --format "table {{.Names}}\t{{.Status}}" | grep distribuidora

# Verificar que los servidores ARCA responden
docker exec distribuidoranode-api node -e "
const http = require('http');
const r = http.request({host:'localhost',port:4000,path:'/api/afip/test',method:'POST'}, r=>{
  let d=''; r.on('data',c=>d+=c); r.on('end',()=>console.log(d));
});
r.end();
"
# Debe responder: {"ok":true,"msg":"Servidores ARCA operativos.",...}

# Verificar que el certificado y la clave privada están cargados
docker exec distribuidoranode-mongo mongosh \
  "mongodb://admin:distribuidora2024@localhost:27017/distribuidora?authSource=admin" \
  --eval "const d=db.afipconfigs.findOne(); print('cert_length:', d.data.certificado?.length ?? 0, 'key_length:', d.data.clave_privada?.length ?? 0, 'enabled:', d.data.habilitado)"
# Debe mostrar cert_length > 0, key_length > 0
```

Si los valores son 0, cargar el certificado y clave privada:

```bash
# Solo si hace falta recargarlos
docker exec distribuidoranode-api node /tmp/update_arca.js /tmp/private_rsa.key

# Si /tmp/private_rsa.key no existe dentro del contenedor:
docker cp /docker/distribuidoranode/certs/private_rsa.key distribuidoranode-api:/tmp/private_rsa.key
docker cp /docker/distribuidoranode/certs/update_arca.js distribuidoranode-api:/tmp/update_arca.js
```

---

## Paso 2 — Registrar el certificado en el portal ARCA

Este es el paso que requiere acceso al navegador en el portal AFIP.

### 2.1 Ingresar al portal

1. Ir a: `https://auth.afip.gob.ar/contribuyente_/login.xhtml`
2. Ingresar CUIT: `20274579154` (sin guiones)
3. Ingresar Clave Fiscal (nivel 3 requerido)

### 2.2 Acceder al Administrador de Relaciones

1. En el menú principal buscar **"Administrador de Relaciones de Clave Fiscal"**
   - Puede aparecer como "Rel. Clave Fiscal" o "Administración de Relaciones"
   - Si no aparece, buscarlo en el buscador de servicios ARCA
2. Hacer clic en **"Administrar Certificados"** o **"Certificados Digitales"**

### 2.3 Verificar si el certificado ya existe

El certificado ya fue generado y está guardado en:
- **Archivo CRT:** Ver en la app → `https://distribuidora.aapp.host/admin/arca` → sección Certificado digital
- **CN del certificado:** `distribuidora-aapp`
- **CUIT:** `20274579154`
- **Válido hasta:** 2028-06-25

Si el certificado ya aparece en el portal ARCA asociado al servicio WSFE → ir al **Paso 3**.

### 2.4 Si el certificado NO está registrado — Subir CSR

El archivo CSR (Certificate Signing Request) está en el servidor:
```
/docker/distribuidoranode/certs/request.csr
```

Para obtener su contenido:
```bash
cat /docker/distribuidoranode/certs/request.csr
```

En el portal ARCA:
1. Hacer clic en **"Nueva relación"** o **"Agregar certificado"**
2. Seleccionar servicio: **`wsfe`** (Factura Electrónica - Web Service)
3. Pegar el contenido del archivo `.csr`
4. Confirmar y descargar el certificado `.crt` generado

Si ARCA generó un nuevo certificado `.crt`:
```bash
# Guardar el nuevo certificado
nano /docker/distribuidoranode/certs/certificado_nuevo.crt
# (pegar el contenido y guardar)

# Actualizar en la app (reemplaza el certificado actual en MongoDB)
# Ir a distribuidora.aapp.host/admin/arca → Certificado digital → Cargar archivo
```

### 2.5 Habilitar punto de venta (si no está habilitado)

En el portal ARCA:
1. Ir a **Facturación → Comprobantes en línea → Datos adicionales del emisor**
2. Ir a **Puntos de venta**
3. Si no existe un punto de venta **número 1** de tipo **ONLINE**: dar de alta
   - Número: `0001`
   - Tipo: **Venta por Internet** u **ONLINE** (para web services)
4. Confirmar el alta

---

## Paso 3 — Verificar la conexión desde la app

### Desde distribuidora.aapp.host

1. Ir a `https://distribuidora.aapp.host/admin/arca`
2. Iniciar sesión con `admin@ladistribuidora.com` / `admin@ladistribuidora.com`
3. En la sección **Estado del sistema** verificar:
   - "Servidores ARCA" → debe estar en verde
4. Hacer clic en **"Probar conexión"**
   - Si el resultado es verde con "Conexión exitosa" → configuración completa
   - Si aparece "no emitido por AC de confianza" → el certificado aún no fue aprobado en el portal ARCA (esperar o repetir Paso 2)
5. Una vez exitoso, hacer clic en **"Consultar ARCA"** para ver los puntos de venta habilitados

### Desde la terminal

```bash
# Test completo vía API
docker exec distribuidoranode-api node -e "
const http = require('http');
const loginBody = JSON.stringify({ email: 'admin@ladistribuidora.com', password: 'admin@ladistribuidora.com' });
const loginOpt = { host: 'localhost', port: 4000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginBody) } };
http.request(loginOpt, r => {
  let d = ''; r.on('data', c => d += c);
  r.on('end', () => {
    const cookie = r.headers['set-cookie'][0].split(';')[0];
    const opt = { host: 'localhost', port: 4000, path: '/api/afip/test-credentials', method: 'POST', headers: { 'Cookie': cookie } };
    http.request(opt, r2 => { let d2=''; r2.on('data',c=>d2+=c); r2.on('end',()=>console.log(d2)); }).end();
  });
}).write(loginBody);
"
# OK esperado: {"ok":true,"msg":"Conexión con credenciales exitosa. Punto de venta verificado."}
```

---

## Paso 4 — Configurar entorno de producción (cuando esté listo)

Actualmente el entorno está en **homologación (testing)**. Los CAE generados en homologación no tienen validez fiscal.

Para pasar a producción:
1. Ir a `https://distribuidora.aapp.host/admin/arca`
2. En **Configuración general → Entorno**: cambiar a **"Producción — Facturas reales"**
3. Hacer clic en **"Guardar configuración"**
4. Hacer clic en **"Probar conexión"** para verificar

> **IMPORTANTE:** En producción las facturas tienen validez fiscal. Asegurarse de que:
> - El punto de venta esté habilitado en ARCA como tipo ONLINE
> - Los datos del emisor (CUIT, razón social, IIBB, domicilio) estén completos
> - Se haya probado el flujo completo en homologación primero

---

## Paso 5 — Probar el ciclo completo de facturación

Una vez que la conexión con credenciales sea exitosa:

1. Ir a `https://distribuidora.aapp.host/admin` (POS / Facturación)
2. Agregar un producto al carrito
3. Seleccionar un cliente (ej: "Almacén Don José")
4. Hacer clic en **"Facturar"**
5. En el modal de factura, hacer clic en **"Autorizar ARCA"**
6. Verificar que aparezca:
   - CAE (número de 14 dígitos)
   - Fecha de vencimiento CAE
   - QR oficial ARCA (imagen del código QR)

---

## Referencia de archivos importantes

| Archivo / Ruta | Descripción |
|---|---|
| `/docker/distribuidoranode/certs/private_rsa.key` | Clave privada RSA (PKCS#1) — NO compartir |
| `/docker/distribuidoranode/certs/private.key` | Clave privada original (PKCS#8) |
| `/docker/distribuidoranode/certs/request.csr` | CSR para registrar en portal ARCA |
| `repo/backend/src/services/afipService.ts` | Lógica de integración con arca-sdk |
| `repo/backend/src/repositories/afipConfigRepository.ts` | Repositorio de configuración ARCA |
| `repo/frontend/src/app/(admin)/admin/arca/page.tsx` | Panel admin ARCA |
| `repo/frontend/src/app/(admin)/admin/arca/docs/page.tsx` | Documentación en la app |

---

## Comandos útiles de diagnóstico

```bash
# Ver logs del backend en tiempo real
docker logs distribuidoranode-api -f --tail=50

# Verificar estado de todos los contenedores
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep distribuidora

# Reiniciar backend si hay cambios de código
cd /docker/distribuidoranode && docker compose restart distribuidoranode-api

# Rebuild completo si se modificaron dependencias
cd /docker/distribuidoranode && docker compose build distribuidoranode-api && docker compose up -d distribuidoranode-api

# Verificar config ARCA en MongoDB directamente
docker exec distribuidoranode-mongo mongosh \
  "mongodb://admin:distribuidora2024@localhost:27017/distribuidora?authSource=admin" \
  --eval "JSON.stringify(db.afipconfigs.findOne().data, null, 2)" 2>/dev/null | grep -v "^[A-Z]"

# Test rápido de todos los endpoints ARCA
curl -s http://distribuidora.aapp.host/api/afip/config | python3 -m json.tool 2>/dev/null | grep -E '"cuit|entorno|habilitado|certificado"'
```

---

## Error más común y solución

| Error | Causa | Solución |
|---|---|---|
| `"Certificado no emitido por AC de confianza"` | El certificado no está registrado en el portal ARCA para el CUIT | Seguir Paso 2 de esta guía |
| `"ARCA no está habilitado en la configuración"` | `habilitado: false` en la config | Ir a `/admin/arca` → tildar "Habilitar facturación electrónica" → Guardar |
| `"Clave privada inválida: debe estar en formato PEM"` | Clave privada vacía o formato incorrecto | Verificar que se cargó `private_rsa.key` (PKCS#1, no PKCS#8) |
| `"punto de venta inválido"` | PV no habilitado en ARCA o tipo incorrecto | Ir al portal ARCA → dar de alta PV 0001 tipo ONLINE |
| Servidores ARCA `error` | Sin conexión a internet o servidores AFIP caídos | Verificar conectividad del servidor; chequear `https://www.afip.gob.ar/ws/documentos/estadoServicios.pdf` |
