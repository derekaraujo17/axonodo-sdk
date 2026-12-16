# Dentro de un iframe

Las apps de nivel 1 y 2 se abren dentro de Axonodo, en un iframe en otro origen. Eso cambia algunas cosas del navegador.

## Dejar que Axonodo te abra

Manda esta cabecera en todas tus páginas:

```
Content-Security-Policy: frame-ancestors https://<origen de Axonodo>
```

Si pruebas en dos entornos de Axonodo, pon los dos orígenes separados por espacio. No uses `*`: cualquier sitio podría meter tu app en el suyo y engañar a la gente. Si mandas `X-Frame-Options: DENY` o `SAMEORIGIN`, quítalo: con `frame-ancestors` no hace falta.

## Lo que el iframe no puede hacer

El iframe tiene `sandbox="allow-scripts allow-forms allow-same-origin"`. Por eso:

- **No abre ventanas emergentes** (`window.open`, `target="_blank"`). Para salir de Axonodo usa `abrirEnlace()`; para ir a otra mini app, `abrirMiniApp()`.
- **No navega la página de Axonodo** (`top.location`). Para cerrar, `cerrar()`.
- **No usa la cámara, el micrófono, la ubicación ni lee el portapapeles.** Para leer un QR, `escanearQR()`.
- **No descarga archivos ni imprime**, salvo que tu versión lo declare (abajo).

## Descargar e imprimir {#descargar-e-imprimir}

Si tu app necesita bajar un archivo (un CSV, un PDF) o llamar a `window.print()`, declara en tu versión **Descargar archivos** o **Imprimir**, cada uno con su para qué. Son cambios sensibles: cada comunidad los aprueba con la versión.

- **Imprimir** también habilita `alert`, `confirm` y `prompt`: no los uses para pedir datos a la persona, y nunca una contraseña.
- Una comunidad puede seguir en una versión anterior, sin esos permisos. Revisa `inicio.version` y esconde los botones que no van a funcionar, o usa `abrirEnlace()` con la dirección del archivo como respaldo.

## Cookies {#cookies}

Dentro del iframe, las cookies de tu app son de terceros: Safari las bloquea y Chrome las separa por sitio. Una sesión en cookie puede funcionar en Chrome y fallar en un iPhone sin ningún error a la vista.

- **Lo recomendado:** la sesión en un token que tu frontend guarda en memoria o en `sessionStorage` y manda en `Authorization` ([servidor.md](servidor.md#tu-sesión)).
- **Si tu app solo funciona con cookies** (por ejemplo, porque cada página se arma en el servidor), una cookie con `SameSite=None; Secure; Partitioned` funciona en Chrome. Pruébala en Safari antes de publicar.

## Varias páginas y recargas

- Cada navegación dentro de tu app es una carga nueva: el SDK se vuelve a presentar y `listo` se cumple otra vez. Si tu sesión vive en `sessionStorage`, sobrevive a las navegaciones dentro de la pestaña.
- La barra de Axonodo tiene un botón para recargar tu app. Úsalo al probar.
- Si ves la app en blanco y la consola dice que el marco no se dejó abrir, revisa `frame-ancestors`.

## Seguridad

- **No confíes en `postMessage` de nadie más.** El SDK solo acepta mensajes del origen que le diste y de la ventana de Axonodo.
- **El navegador no decide quién es la persona.** Solo tu servidor, con el canje.
- **No pidas contraseñas dentro de tu app.** Si tienes login propio, que la persona entre una vez y después usa `vincular()`.
- **Manda las cabeceras de seguridad básicas** (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, una `Content-Security-Policy`, `Referrer-Policy`). Las comprobaciones avisan si faltan ([comprobaciones.md](comprobaciones.md)).
