# Eureka Clean 🧼

Plataforma web de productos y suministros de limpieza, con catálogo digital y herramientas de gestión.

**🌐 [Visitar la tienda virtual en Vercel](https://eurekaclean.vercel.app/)**

## Registro de clientes con Google

Entra a [Gestión comercial · Google](https://eurekaclean.vercel.app/gestion.html#google) con la clave del equipo. Desde allí puedes configurar el ID público de un cliente web de Google Auth Platform con el origen de JavaScript `https://eurekaclean.vercel.app`. El botón de [Mi cuenta](https://eurekaclean.vercel.app/login.html) abre Google en la misma pestaña. En el dominio de producción, registra la URI de redirección autorizada `https://eurekaclean.vercel.app/api/gestion` en el mismo cliente web. El selector del navegador y la ventana emergente siguen disponibles como alternativas. El retorno acepta el formulario de Google, comprueba el token CSRF y la credencial, y redirige al perfil. No pegues el secreto de cliente ni credenciales de servicio.

El acceso aparece en [Mi cuenta](https://eurekaclean.vercel.app/login.html) cuando guardas el ID. Prueba con una cuenta real antes de anunciarlo. Desactivar o sustituir el ID cierra las sesiones iniciadas con Google.

La API valida la credencial de Google mediante `google-auth-library` y usa el identificador estable del proveedor. [Mi historial](https://eurekaclean.vercel.app/login.html#proformas) separa proformas, consultas y pedidos por cuenta, en páginas de diez registros. Los pedidos de invitados se mantienen separados. El carrito y los borradores se conservan en el navegador. El perfil y el historial se guardan en la base privada. Las proformas antiguas guardadas solo en el navegador siguen disponibles allí desde el creador. La sesión del cliente dura siete días y está separada de la de administración.

Puedes ejecutar las pruebas aisladas con `node --test tests/gestion.test.mjs`. Simulan Google y la persistencia del archivo de SQLite sin alterar la tienda.

## Gestión comercial en Vercel

Desde la proforma puedes revisar el documento y descargarlo. **Enviar pedido a Eureka Clean** registra una solicitud y devuelve su número. WhatsApp y correo siguen siendo opciones manuales. El envío no realiza cobros ni reserva existencias.

- En [Gestión comercial](https://eurekaclean.vercel.app/gestion.html) puedes buscar por cliente, teléfono, producto o pedido, revisar el historial, añadir notas y cambiar el estado del pedido.
- Para habilitar tu primera cuenta, ingresa con Google en [Mi cuenta](https://eurekaclean.vercel.app/login.html). En [Equipo](https://eurekaclean.vercel.app/gestion.html#equipo) abre Acceso del administrador con la clave de gestión. Indica tu nombre, el mismo correo de Google y el rol Superadministrador. Cierra sesión y vuelve a entrar con Google. Reserva la clave para recuperar el acceso.
- El superadministrador configura Google y gestiona el equipo y su actividad reciente. El administrador mantiene el inventario y gestiona pedidos y consultas. El vendedor atiende pedidos y consultas. El almacenero ve pedidos atendidos y registra su preparación y despacho. Las autorizaciones previas conservan el rol de vendedor. Suspender o retirar acceso al equipo conserva la cuenta de cliente.
- El inventario permite crear productos y cambiar sus datos. El stock es manual. Si se deja vacío se confirma con la tienda. Con cero se retira el producto. Reponer existencias requiere marcarlo como visible. Los pedidos son solicitudes y no descuentan existencias ni generan cobros.
- En Pedidos, abre una solicitud para descargar su proforma en PDF, revisar el detalle y seleccionar **Atendido**, **Enviado** o **Entregado** según corresponda. Guarda el cambio. Si entraste con una cuenta autorizada, el sistema registra automáticamente el responsable. Con la clave sola tendrás que indicar un nombre y quedará marcado como registro manual. Cada cambio queda fechado. El estado se refleja en Mi cuenta del cliente. No se despacha mercancía ni se envían mensajes automáticamente.
- El PDF usa los artículos y precios registrados al enviar el pedido. Cuando falta el identificador de la proforma original, se utiliza el número de pedido. Las notas internas y los responsables quedan fuera del documento.
- Al generar una proforma con sesión iniciada se conserva una copia con los precios de emisión. Puedes reabrirla, imprimirla o guardarla como PDF. El envío del pedido vuelve a validar precios y disponibilidad.
- Desde **Contacto** el cliente con sesión iniciada puede enviar consultas a la tienda. Si accede desde una proforma, se incluyen sus artículos y el total. En [Gestión comercial · Consultas](https://eurekaclean.vercel.app/gestion.html#consultas) puedes responderlas. La respuesta aparece en **Mi cuenta → Consultas**. Los chats de WhatsApp y los correos externos se mantienen separados.
- En **Precios y fotos** puedes corregir precios y descuentos, publicar o retirar artículos y añadir una URL HTTPS para la imagen. Un precio cero impide la venta. Los cambios se reflejan al volver a cargar la tienda.
- Los invitados pueden cotizar y enviar pedidos sin crear una cuenta. Sus borradores y proformas quedan en ese navegador. La tienda valida precios y disponibilidad al generar y al enviar.

### Configuración técnica

La función `api/gestion.mjs` utiliza Node.js con `node:sqlite`, un almacén privado de Vercel Blob con `BLOB_READ_WRITE_TOKEN` y una clave aleatoria de gestión de al menos 24 caracteres en `EUREKA_GESTION_CLAVE`, solo en producción. Nunca pongas las claves en HTML ni en las variables públicas. Para cambiar la clave, reemplázala en Vercel y vuelve a desplegar. Las sesiones duran ocho horas.

El catálogo inicial procede de `catalogo_exportado.json`. Los cambios comerciales y los pedidos se guardan en `gestion/v1.sqlite`. Cada operación abre una copia temporal y cada escritura comprueba la versión previa. Esta arquitectura está pensada para un volumen bajo. Si aumenta el tráfico, conviene pasar a una base transaccional administrada y paginar las consultas en el servidor. Mantén copias de seguridad privadas y limita el acceso al almacén.

El despliegue de Vercel publica solo los archivos de la tienda y la función de gestión. El servidor Python local es independiente y no se usa en producción. Antes de abrir al público verifica con una cuenta externa el ingreso de Google, revisa los datos de contacto y confirma las condiciones de despacho.

---

## Herramientas locales independientes

El proyecto incluye un backend funcional con:

- API REST para autenticación y catálogo.
- Base de datos SQLite en `app.db`.
- Servidor estático para tus archivos HTML/CSS/JS del proyecto.

## 🚀 Ejecutar en local

Desde PowerShell en la raíz del proyecto:

```powershell
.\run_backend.ps1
```

Si PowerShell bloquea scripts por política de ejecución:

```powershell
powershell -ExecutionPolicy Bypass -File .\run_backend.ps1
```

Opcional (abre login al iniciar):

```powershell
.\run_backend.ps1 -OpenBrowser
```

Si configuraste usuarios seed por variables de entorno y quieres re-sincronizarlos:

```powershell
.\run_backend.ps1 -ResetDemoCredentials
```

También puedes usar:

```powershell
python server.py
```

Servidor por defecto:

- `http://127.0.0.1:8000`

Variables opcionales:

- `APP_HOST` (default `127.0.0.1`)
- `APP_PORT` (default `8000`)
- `APP_CORS_ORIGINS` lista separada por comas de origins permitidos. Si no se define, el backend solo acepta los orígenes locales comunes (`127.0.0.1`, `localhost` y `null` para `file://`).
- `APP_TRUST_PROXY` (default `0`) usa `1` solo cuando nginx u otro proxy confiable sea el único acceso al backend.
- `APP_GOOGLE_CLIENT_ID` activa el botón opcional `Continuar con Google` en la página de inicio de sesión.
- `APP_SEED_USERS` (default `0`) usa `1` solo si quieres sembrar usuarios de forma explícita en una DB nueva
- `APP_SEED_ADMIN_NAME`, `APP_SEED_ADMIN_EMAIL`, `APP_SEED_ADMIN_PASSWORD` sin defaults inseguros
- `APP_SEED_DEMO_NAME`, `APP_SEED_DEMO_EMAIL`, `APP_SEED_DEMO_PASSWORD` sin defaults inseguros

Para activar Google, crea un cliente OAuth 2.0 web, autoriza el dominio del sitio y define su Client ID en `APP_GOOGLE_CLIENT_ID`. Si no se configura, el botón muestra un aviso de configuración.

## Usuarios iniciales opcionales

- El proyecto ya no crea credenciales débiles por defecto.
- Si necesitas usuarios iniciales, define `APP_SEED_USERS=1` junto con los `APP_SEED_*_EMAIL` y `APP_SEED_*_PASSWORD` antes de iniciar el backend.

Si ya definiste esos valores y quieres re-aplicarlos sobre tu `app.db` actual, ejecuta `.\run_backend.ps1 -ResetDemoCredentials`.

## 📚 Endpoints principales

### Salud

- `GET /api/health`

### Auth

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me` (Bearer token)

### Catálogo

- `GET /api/catalog`
- `GET /api/catalog/categories`
- `GET /api/catalog/products`
- `GET /api/catalog/products/{code}`
- `POST /api/catalog/products` (admin)
- `PATCH /api/catalog/products/{code}` (admin)
- `DELETE /api/catalog/products/{code}` (admin)
- `POST /api/catalog/import` (admin)

### SUNAT RUC

- `GET /api/sunat/ruc?numero=20123456789`
- Valida solo RUC de 11 dígitos que empiecen en `10` o `20`.
- Consulta directa al sitio oficial `e-consultaruc.sunat.gob.pe`.
- Respuesta: `name` (nombre/razón social) y `details` (estado, condición, domicilio, nombre comercial cuando SUNAT los devuelve).

### Proformas (cliente)

- `GET /api/proformas` (auth)
- `POST /api/proformas` (auth, solo cliente)

## Nota importante

El frontend ya está conectado al backend para:

- Inicio de sesión y registro (`/api/auth/*`).
- Lectura/escritura del catálogo desde el editor (`/api/catalog/*`).

Para que funcione correctamente, abre el sitio desde este servidor (`.\run_backend.ps1` o `python server.py`).  
Si abres los `.html` directo desde el explorador de archivos, no habrá conexión con la API.

## Despliegue

- El backend ahora acepta `HOST` y `PORT` además de `APP_HOST` y `APP_PORT`.
- Para publicar en servidor, revisa `DEPLOY.md`.
- La configuración pública del frontend se centraliza en `js/runtime-config.js`.
