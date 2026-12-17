# Para agentes de IA

Si eres un agente que va a conectar una app a Axonodo, esto es lo esencial. Los detalles están en [`docs/`](docs/README.md).

## Dónde

- Pruebas (empieza aquí): `https://axonodo-develop.vercel.app`
- Producción: `https://axonodo.vercel.app`

Son dos entornos separados, cada uno con sus credenciales. `<origen de Axonodo>` es el del entorno en uso; ponlo en una variable de entorno, no fijo en el código.

## Lo que la persona tiene que hacer (tú no puedes)
0. Pedir al equipo de Axonodo que agregue su cuenta de Google a la lista de acceso y que le dé el enlace de la comunidad de pruebas. Por ahora registrar y publicar es solo del equipo de Axonodo: si la persona no es del equipo, pide que registren la app y la inviten a su equipo.
1. Entrar a Axonodo con su cuenta de Google y registrar la app en **Desarrolladores**: nombre, slug, origen, ruta de inicio, URL del aviso de privacidad, nivel de integración y datos que pide con su para qué.
2. Darte el `clientId` y guardar el secreto en las variables de entorno del servidor. **Nunca le pidas que pegue el secreto en el chat ni lo escribas en un archivo versionado.**
3. Abrir la app en modo desarrollo desde **Pruebas** y aceptar los diálogos de Axonodo.
4. Publicar la versión (o pedir al equipo de Axonodo que la publique) y pedir a una comunidad que la instale.

## Lo que tú haces en el código

Para una app de nivel 2 (con SDK):

- [ ] Responder en **todas** las páginas `Content-Security-Policy: frame-ancestors <origen de Axonodo>`, y quitar `X-Frame-Options`.
- [ ] Servir `GET /.well-known/miniapp.json` → `{ "clientId": "<clientId>" }`.
- [ ] Mandar `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` y una `Content-Security-Policy` (con el origen de Axonodo en `script-src` si cargas el SDK desde allá).
- [ ] Cargar el SDK (`/sdk/v1/axonodo.mjs` o `axonodo.js` del origen de Axonodo) y crear **un solo** cliente por página con `crearCliente({ origenAnfitriona })`.
- [ ] Esperar `cliente.listo` y separar los datos por `comunidad.id`.
- [ ] Llamar a `login()` en el navegador y mandar el `codigo` a tu servidor.
- [ ] En el servidor, `POST <origen de Axonodo>/api/v1/auth/canjear` con `Authorization: Basic base64(clientId:secreto)` y `{ "codigo" }`. Guardar el usuario por `(comunidad.id, openid)`.
- [ ] Abrir una sesión propia con un token firmado de una hora, guardado en `sessionStorage` y mandado en `Authorization: Bearer`. **No uses cookies** dentro del iframe.
- [ ] Al vencer la sesión, volver a llamar a `login()`.
- [ ] Manejar los errores por `codigo` (`USUARIO_CANCELO`, `NO_INTEGRANTE`, `REQUISITO_PENDIENTE`, `LIMITE`…), no por el texto.

Para nivel 1 bastan los tres primeros puntos. Para nivel 0, nada.

## Reglas

- El navegador nunca decide quién es la persona: solo el canje en tu servidor.
- No abras ventanas (`window.open`, `target="_blank"`): usa `abrirEnlace()`. No pidas contraseñas dentro de la app.
- Pide solo los datos que la app usa. Cambiar lo que pides, el origen, el nombre, el icono o el nivel requiere una versión nueva que cada comunidad aprueba.
- La plantilla `plantillas/miniapp-next` hace todo esto en Next.js: úsala como referencia.

## Comprobar que quedó

1. `curl -I https://<tu origen>/` trae `frame-ancestors` con el origen de Axonodo.
2. `curl https://<tu origen>/.well-known/miniapp.json` trae el `clientId`.
3. Dentro de Axonodo, en modo desarrollo, la app recibe `listo` y `login()` devuelve un código que el canje acepta.
4. En la página de la app en Axonodo, **Comprobar ahora** sale en verde en lo que bloquea.
