# Niveles de integración

No tienes que rehacer tu app para estar en Axonodo. Cada versión declara uno de tres niveles; el administrador de cada comunidad lo ve antes de instalarla. Cambiar de nivel es un cambio sensible: va en una versión nueva.

| | Nivel 0 · Sitio externo | Nivel 1 · Incrustada | Nivel 2 · Con SDK |
|---|---|---|---|
| Dónde se abre | En otra pestaña | Dentro de Axonodo | Dentro de Axonodo |
| Barra de Axonodo | No | Sí | Sí |
| Sabe quién es la persona | No | No (usa su propio login) | Sí, con `login()` |
| Avisos, QR, compartir | No | No | Sí |
| Lo que te pide Axonodo | Nada | `frame-ancestors` y `miniapp.json` | Lo del nivel 1, el SDK y canjear en tu servidor |

## Nivel 0: sitio externo

La tarjeta del catálogo abre tu sitio en otra pestaña, con el dominio a la vista para que la persona sepa a dónde va. Sirve para portales que no puedes cambiar (el sistema escolar, el de nómina). No hace falta el `miniapp.json`: sin él, el administrador ve un aviso de que nadie comprobó que el origen sea tuyo. Varias apps de nivel 0 pueden enlazar el mismo sitio.

## Nivel 1: incrustada, con su propio login

Tu app se abre dentro de Axonodo con su barra, pero sigue con su propio inicio de sesión. Necesitas `frame-ancestors` con el origen de Axonodo y el `miniapp.json`.

Dos cosas pueden fallar, y conviene revisarlas antes de elegirlo:

- **"Entrar con Google" no funciona dentro de un iframe.** Google no deja abrir su página de login dentro de otra página. Si tu app solo entra con Google, usa el nivel 0, o el 2 con `vincular()`.
- **Safari bloquea las cookies de terceros** ([navegadores.md](navegadores.md)). Si tu sesión vive en una cookie, en iPhone y Mac puede no guardarse.

Por si el login no funciona dentro, la barra de una app de nivel 1 tiene "Abrir en otra pestaña" en su menú.

## Nivel 2: con el SDK

Tu app carga el SDK y Axonodo le dice quién es la persona: `login()` en el navegador te da un código, tu servidor lo canjea y recibe un `openid` y los datos que la persona autorizó. Es el único nivel que recibe datos de la persona, avisos, QR y lo demás de [sdk.md](sdk.md).

Si tu app ya tiene usuarios propios, no tienes que tirar tu login: deja que la persona entre con el tuyo la primera vez y después llama a `vincular()`. Desde entonces el canje te dice `vinculado: true` y la reconoces sin que vuelva a escribir su contraseña ([sdk.md](sdk.md#vincular)).

## Cuál elegir

- ¿Puedes cambiar la app? Si no, **nivel 0**.
- ¿Te sirve saber quién es la persona sin pedirle contraseña? **Nivel 2**: es lo que más le ahorra a la gente.
- ¿Tu app ya funciona sola y solo quieres que se vea dentro? **Nivel 1**, si su login no es solo con Google y no depende de cookies en Safari.
