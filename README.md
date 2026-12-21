# Eureka Clean 🧼

Plataforma web de productos y suministros de limpieza, con catálogo digital y herramientas de gestión.

**🌐 [Visitar la tienda virtual en Vercel](https://eurekaclean.vercel.app/)**

## Registro de clientes con Google

El cliente web de Google Auth Platform usa el origen de JavaScript `https://eurekaclean.vercel.app`. El botón de [Mi cuenta](https://eurekaclean.vercel.app/login.html) abre Google en la misma pestaña. En el dominio de producción, registra la URI de redirección autorizada `https://eurekaclean.vercel.app/api/gestion` en el mismo cliente web. El selector del navegador y la ventana emergente siguen disponibles como alternativas. El retorno acepta el formulario de Google, comprueba el token CSRF y la credencial, y abre el perfil del cliente o los pedidos pendientes del administrador. No pegues el secreto de cliente ni credenciales de servicio.

Para entrar, utiliza **Continuar con Google** en [Mi cuenta](https://eurekaclean.vercel.app/login.html). El servidor comprueba la cuenta de Google en cada solicitud de gestión.

La API valida la credencial de Google mediante `google-auth-library` y usa el identificador estable del proveedor. [Mi historial](https://eurekaclean.vercel.app/login.html#proformas) separa proformas, consultas y pedidos por cuenta, en páginas de diez registros. Los pedidos de invitados se mantienen separados. El carrito y los borradores se conservan en el navegador. El perfil y el historial se guardan en la base privada. Las proformas antiguas guardadas solo en el navegador siguen disponibles allí desde el creador. La sesión del cliente dura siete días y está separada de la de administración.

Puedes ejecutar las pruebas aisladas con `node --test tests/gestion.test.mjs`. Simulan Google y la persistencia del archivo de SQLite sin alterar la tienda.

## Gestión comercial en Vercel

Desde la proforma puedes revisar el documento y descargarlo. **Enviar pedido a Eureka Clean** registra una solicitud y devuelve su número. WhatsApp y correo siguen siendo opciones manuales. El envío no realiza cobros ni reserva existencias.

- En [Gestión comercial](https://eurekaclean.vercel.app/gestion.html) puedes buscar por cliente, teléfono, producto o pedido, revisar el historial, añadir notas y cambiar el estado del pedido.
- La cuenta de Gmail autorizada en producción entra directamente en **Pendientes**. El botón **Todos los pedidos** incluye los atendidos, enviados y cerrados. Las cuentas con contraseña de la tienda, incluso con el mismo correo, solo tienen acceso de cliente.
- La administración incluye pedidos, consultas e inventario. La incorporación de otros miembros del equipo queda deshabilitada en producción.
- El [editor original](https://eurekaclean.vercel.app/editor.html) reúne el resumen del catálogo, inventario, categorías y marcas, promociones y productos por revisar. Permite crear productos, actualizar existencias e imágenes, editar por lotes e importar o exportar Excel. Los cambios se guardan en el servidor en grupos de hasta 50 filas. Si un grupo falla, los anteriores se conservan. Desde el menú también puedes volver a Pedidos y Consultas.
- El inventario permite crear productos y cambiar sus datos. El stock es manual. Si se deja vacío se confirma con la tienda. Con cero se retira el producto. Reponer existencias requiere marcarlo como visible. Los pedidos son solicitudes y no descuentan existencias ni generan cobros.
- En Pedidos, abre una solicitud para descargar su proforma en PDF, revisar el detalle y seleccionar **Atendido**, **Enviado** o **Entregado** según corresponda. Guarda el cambio. El sistema registra automáticamente el nombre de la cuenta de Google responsable. Cada cambio queda fechado. El estado se refleja en Mi cuenta del cliente. No se despacha mercancía ni se envían mensajes automáticamente.
- El PDF usa los artículos y precios registrados al enviar el pedido. Cuando falta el identificador de la proforma original, se utiliza el número de pedido. Las notas internas y los responsables quedan fuera del documento.
- Al generar una proforma con sesión iniciada se conserva una copia con los precios de emisión. Puedes reabrirla, imprimirla o guardarla como PDF. El envío del pedido vuelve a validar precios y disponibilidad.
- Desde **Contacto** el cliente con sesión iniciada puede enviar consultas a la tienda. Si accede desde una proforma, se incluyen sus artículos y el total. En [Gestión comercial · Consultas](https://eurekaclean.vercel.app/gestion.html#consultas) puedes responderlas. La respuesta aparece en **Mi cuenta → Consultas**. Los chats de WhatsApp y los correos externos se mantienen separados.
- En **Precios y fotos** puedes corregir precios y descuentos, publicar o retirar artículos y añadir una URL HTTPS para la imagen. Un precio cero impide la venta. Los cambios se reflejan al volver a cargar la tienda.
- Los invitados pueden cotizar y enviar pedidos sin crear una cuenta. Sus borradores y proformas quedan en ese navegador. La tienda valida precios y disponibilidad al generar y al enviar.

### Configuración técnica

La función `api/gestion.mjs` utiliza Node.js con `node:sqlite`, un almacén privado de Vercel Blob con `BLOB_READ_WRITE_TOKEN` y el secreto de firmas `EUREKA_GESTION_CLAVE` de al menos 24 caracteres. Conserva su valor para mantener las firmas existentes. En producción, `EUREKA_RECOVERY_EMAIL` contiene la única dirección de Gmail autorizada para administrar, como variable privada del servidor. El acceso por clave está deshabilitado en producción. La tienda requiere el ID de Google ya configurado en su base de datos.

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
