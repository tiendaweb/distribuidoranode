# Seguridad y protección de datos

## Autenticación

- JWT firmado con `JWT_SECRET` (configurar en `.env`, mínimo 32 caracteres aleatorios en producción).
- Token almacenado en **cookie httpOnly** — inaccesible desde JavaScript del cliente.
- Duración por defecto: 7 días.
- Todos los endpoints `/api/*` excepto `/api/install*` y `/api/auth/login` requieren token válido (`requireAdmin` middleware).

## Contraseñas

- Hasheadas con **bcrypt** (cost factor 12).
- Nunca se almacena la contraseña en texto plano.
- Cambiar la contraseña por defecto (`admin@ladistribuidora.com`) inmediatamente después del setup.

## Credenciales AFIP

- El certificado y la clave privada se guardan cifrados en MongoDB en el campo `data` del documento `AfipConfig`.
- **En producción**: usar MongoDB con autenticación habilitada y red privada.
- No exponer el campo `clave_privada` en respuestas de API al frontend (el backend debe filtrarlo antes de enviarlo).

## CORS

El backend (`backend/src/index.ts`) configura CORS para aceptar solicitudes sólo desde el origen del frontend. En producción, fijar `ALLOWED_ORIGIN` en `.env` al dominio real.

```env
ALLOWED_ORIGIN=https://mi-distribuidora.com
```

## Helmet

El backend usa `helmet` para fijar headers HTTP de seguridad (Content-Security-Policy, X-Frame-Options, HSTS, etc.).

## Uploads

- Las imágenes subidas se guardan en `backend/uploads/`.
- Sólo se permiten tipos MIME de imagen (`image/*`) via multer.
- No ejecutar código en la carpeta de uploads (configurar el servidor para servir archivos estáticos sin ejecución).
- Tamaño máximo por defecto: 5 MB.

## MongoDB

En producción:
1. Habilitar autenticación en MongoDB (`--auth`).
2. Usar usuario con permisos mínimos (sólo read/write sobre la base `distribuidora`).
3. No exponer el puerto 27017 a Internet.
4. Hacer backups periódicos con `mongodump`.

```bash
# Backup
mongodump --uri="mongodb://user:pass@localhost:27017/distribuidora" --out=./backup/$(date +%Y%m%d)

# Restore
mongorestore --uri="mongodb://user:pass@localhost:27017/distribuidora" ./backup/20240101/distribuidora
```

## Variables de entorno sensibles

**Nunca** commitear `.env` al repositorio. El archivo `.gitignore` ya lo excluye. Variables críticas:

| Variable | Descripción |
|----------|-------------|
| `JWT_SECRET` | Mínimo 32 caracteres aleatorios |
| `MONGODB_URI` | Incluir usuario y contraseña si MongoDB tiene auth |
| `NODE_ENV` | Fijar a `production` en producción |

Generar `JWT_SECRET` seguro:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Rate limiting (recomendado en producción)

Agregar rate limiting al endpoint de login para prevenir fuerza bruta:

```typescript
import rateLimit from 'express-rate-limit';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10, // máximo 10 intentos
  message: 'Demasiados intentos de login',
});

router.post('/auth/login', loginLimiter, authController.login);
```

## HTTPS

En producción, servir el frontend y el backend detrás de un reverse proxy (nginx / Caddy) con certificado TLS (Let's Encrypt). El flag `Secure` de la cookie JWT requiere HTTPS para funcionar correctamente.

## Datos personales (GDPR / Ley 25.326 Argentina)

Los clientes almacenados incluyen nombre, dirección, teléfono, email y CUIT. De acuerdo con la **Ley de Protección de Datos Personales 25.326**:

- Informar al cliente que sus datos están almacenados.
- Proveer mecanismo de eliminación si lo solicita (endpoint `DELETE /api/clients/:id`).
- No compartir datos con terceros sin consentimiento.
- Almacenar sólo los datos necesarios para la operación.
