# Axonodo · SDK y plantilla para mini apps

[Axonodo](https://axonodo.vercel.app) reúne los servicios de una comunidad (una escuela, una empresa, un municipio) en un solo lugar. Cada servicio es una **mini app**: una web app normal, desplegada por su equipo en su propio dominio, que Axonodo abre dentro de su página y a la que le dice quién es la persona, si ella lo autoriza.

Este repositorio tiene lo que necesitas para hacer una:

| Carpeta | Qué es |
|---|---|
| [`packages/sdk`](packages/sdk) | `@axonodo/miniapp-sdk`: lo que tu app usa para hablar con Axonodo |
| [`packages/protocolo`](packages/protocolo) | Los mensajes entre Axonodo y la mini app, con sus esquemas. El SDK lo lleva dentro; no lo instalas aparte |
| [`plantillas/miniapp-next`](plantillas/miniapp-next) | Una mini app completa en Next.js: inicio de sesión, canje del código en el servidor, sesión con token, avisos y cada método del SDK |
| [`docs`](docs) | La guía para desarrolladores |

El resto de Axonodo (la plataforma) no está aquí.

## Empezar

Lee la [guía](docs/README.md). En corto:

1. Entra a Axonodo, abre **Desarrolladores** y registra tu app. Guarda el `clientId` y el secreto.
2. Pide al equipo de Axonodo el enlace de la comunidad de pruebas: ahí la abres en modo desarrollo sin que nadie la instale.
3. Conéctala con el SDK y canjea el código en tu servidor.
4. Publícala. Cada comunidad decide si la instala.

## Cargar el SDK

Axonodo sirve el SDK en `/sdk/v1/`, siempre en su última versión compatible:

```html
<script src="https://<origen de Axonodo>/sdk/v1/axonodo.js"></script>
```

```js
import { crearCliente } from "https://<origen de Axonodo>/sdk/v1/axonodo.mjs";

const axonodo = crearCliente({ origenAnfitriona: "https://<origen de Axonodo>" });
const { comunidad } = await axonodo.listo;
const { codigo } = await axonodo.login(); // mándalo a tu servidor y canjéalo
```

Los tipos están en `/sdk/v1/axonodo.d.ts`. También puedes construirlo desde aquí (abajo) y subir los archivos de `packages/sdk/dist` con tu app. Todavía no está en npm.

## Probar la plantilla

Necesitas Node 22 o más nuevo y pnpm 10.

```sh
pnpm install
cp plantillas/miniapp-next/.env.example plantillas/miniapp-next/.env.local
# llena .env.local con el origen de Axonodo y tus credenciales
pnpm dev
```

La plantilla corre en `http://localhost:3001`. Para verla dentro de Axonodo, registra una app con ese origen y ábrela en modo desarrollo.

## Desarrollo

```sh
pnpm build      # construye el SDK (packages/sdk/dist) y la plantilla
pnpm verificar  # lint, tipos y pruebas
```

## Versiones

- **El protocolo es la versión 1** y no se rompe: Axonodo solo le agrega métodos, campos opcionales y códigos de error. Una app hecha con un SDK viejo sigue funcionando; un SDK viejo trata un código de error que no conoce como `INTERNO`.
- **El SDK sigue [SemVer](https://semver.org/lang/es/).** Mientras esté en `0.x`, una versión menor (0.3 → 0.4) puede agregar métodos o campos; si alguna vez tiene que cambiar algo que ya funciona, lo dirá en sus notas.
- **`/sdk/v1/` siempre sirve la última `0.x`/`1.x`.** Si algún día hay un protocolo 2, vivirá en `/sdk/v2/` y `/sdk/v1/` seguirá funcionando.
- La versión del SDK viaja en cada saludo, así que Axonodo sabe qué versiones siguen en uso.

## Seguridad

Si encuentras un problema de seguridad en el SDK o en Axonodo, no abras un issue público: escribe al equipo de Axonodo por un canal privado.

## Licencia

[MIT](LICENSE).
