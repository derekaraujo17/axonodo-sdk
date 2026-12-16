# El SDK

El SDK (`@axonodo/miniapp-sdk`, licencia MIT) es lo que tu app usa para hablar con Axonodo. Por dentro manda mensajes con `postMessage` y valida todo lo que recibe; tú solo llamas funciones que devuelven promesas. Solo lo necesitan las apps de nivel 2 ([niveles.md](niveles.md)).

## Cargarlo

Axonodo lo sirve en `/sdk/v1/`, siempre en la última versión compatible con el protocolo v1. Un arreglo te llega sin cambiar nada.

Con una etiqueta `<script>` (deja `window.axonodo`):

```html
<script src="https://<origen de Axonodo>/sdk/v1/axonodo.js"></script>
<script>
  const cliente = window.axonodo.crearCliente({ origenAnfitriona: "https://<origen de Axonodo>" });
</script>
```

Como módulo:

```js
import { crearCliente } from "https://<origen de Axonodo>/sdk/v1/axonodo.mjs";
```

Los tipos están en `/sdk/v1/axonodo.d.ts`. Si tu app tiene CSP, agrega el origen de Axonodo a `script-src`.

Si prefieres no ejecutar código que venga de otro dominio, o no depender de que Axonodo esté en línea para cargar tu página, descarga los tres archivos y súbelos con tu app. A cambio, los arreglos ya no te llegan solos: vuelve a descargarlos de vez en cuando.

## Crear el cliente

```js
const cliente = crearCliente({ origenAnfitriona: "https://<origen de Axonodo>" });
```

- **`origenAnfitriona` es obligatorio**, sin ruta: `https://…` (o `http://localhost:<puerto>` si corres Axonodo en local). Si te equivocas, el navegador descarta los mensajes en silencio, así que el SDK lo revisa al crear el cliente y lanza un `TypeError`.
- **Si pruebas tu app en dos entornos de Axonodo** (pruebas y producción), cada uno tiene su origen y sus credenciales. Elige el origen con una variable de entorno de tu build.
- **Crea un solo cliente por página**, al arrancar, y guárdalo. Cada cliente se presenta como una carga nueva de la página, y el segundo deja sin validez al primero: sus peticiones se pierden y terminan en `TIEMPO_AGOTADO`. Si tu app tiene varias partes que lo usan, compártelo (un módulo, un contexto de React).

## El arranque: `listo`

```js
const info = await cliente.listo;
// {
//   miniAppId, version, modo: "publicada" | "desarrollo" | "revision",
//   tema: "claro" | "oscuro",
//   comunidad: { id, slug, nombre, verificada },
//   abiertaDesde: { id, slug, nombre } | null
// }
```

- **`comunidad`** es la institución desde la que se abrió tu app. Separa tus datos por `comunidad.id`.
- **`abiertaDesde`** es el área (un departamento, por ejemplo) si se abrió desde una de sus subcomunidades, o `null`. La identidad no cambia por eso: el `openid` y `comunidad` siempre son de la institución.
- **`verificada`** dice si el equipo de Axonodo comprobó que la comunidad es quien dice ser.
- **`version`** es el número de la versión de tu app que se cargó; **`modo`**, si es la aprobada, la de desarrollo (tu equipo) o una que un administrador está revisando.
- **`tema`** es el tema de Axonodo. Si cambia, llega el evento `tema`.

Si la página no está dentro de Axonodo, `listo` falla de inmediato con `NO_SOPORTADO`; si Axonodo no contesta en 10 s, con `TIEMPO_AGOTADO` (casi siempre, un `origenAnfitriona` de otro entorno). No hace falta esperar `listo` antes de llamar un método: cada uno lo espera.

## Errores

Todos los métodos fallan con un `ErrorAxonodo`, que trae `codigo` y un mensaje:

```js
import { esErrorAxonodo } from ".../axonodo.mjs";

try {
  const { codigo } = await cliente.login();
} catch (e) {
  if (esErrorAxonodo(e) && e.codigo === "USUARIO_CANCELO") {
    // la persona dijo "Ahora no"
  }
}
```

| Código | Qué pasó |
|---|---|
| `USUARIO_CANCELO` | La persona cerró el diálogo o dijo que no |
| `PERMISO_DENEGADO` | Tu versión no declara lo que pide ese método (la cámara, los avisos, un dato) |
| `NO_INTEGRANTE` | La persona no es integrante activa de la comunidad |
| `REQUISITO_PENDIENTE` | Le falta cumplir un requisito de la comunidad (por ejemplo, verificar su credencial). Axonodo ya le dijo qué hacer |
| `NO_AUTORIZADA` | La app o la comunidad están suspendidas, la app está pausada en la comunidad, o no se puede abrir lo que pediste |
| `LIMITE` | Demasiadas peticiones, o ya hay un diálogo de Axonodo abierto |
| `PARAMS_INVALIDOS` | Los parámetros no cumplen lo de abajo. El SDK lo revisa antes de mandar |
| `NO_SOPORTADO` | El método no existe en esa versión de Axonodo, tu nivel no lo permite o la página no está dentro de Axonodo |
| `TIEMPO_AGOTADO` | No hubo respuesta: 10 s en general, 60 s en los métodos que esperan a la persona |
| `INTERNO` | Cualquier otra cosa, incluido un código nuevo que tu versión del SDK no conoce |

## Topes

Axonodo frena a las apps que le hacen demasiadas peticiones. Una app normal no llega a ellos; si recibes `LIMITE`, espera un momento y vuelve a intentar, no repitas en un ciclo.

| Qué | Tope |
|---|---|
| Peticiones de cualquier método, por app abierta | 20 por segundo |
| Las que van al servidor de Axonodo (`login`, `vincular`, `obtenerAlcances`, `solicitarAlcances`, `permitirNotificaciones`, `abrirMiniApp`) | 5 por segundo y 60 por minuto por app abierta, y 120 por minuto por persona entre todas sus pestañas |
| `login()` y `vincular()` que dan código | 30 cada 10 minutos por persona en tu app |
| Páginas nuevas que se presentan en la misma app abierta | 30 por minuto. Pasado eso, Axonodo deja de contestar el saludo y `listo` termina en `TIEMPO_AGOTADO` |
| Diálogos de Axonodo | Uno a la vez |

Los topes no se reinician al navegar a otra página de tu app. `obtenerAlcances()` responde desde lo que Axonodo ya sabe durante unos segundos, así que llamarlo seguido no cuesta, pero tampoco hace falta: lo autorizado solo cambia con un diálogo de Axonodo.

## Métodos

Los métodos que abren un diálogo (`login`, `vincular`, `solicitarAlcances`, `escanearQR`, `permitirNotificaciones`, `compartir`, `abrirEnlace`) esperan a la persona hasta 60 s. Solo puede haber un diálogo de Axonodo abierto a la vez.

### `login()` → `{ codigo }`

Si la persona ya autorizó todo lo que pide tu versión, no enseña nada y devuelve el código. Si falta algo, enseña el diálogo de permisos con cada dato, su valor y tu para qué. El código es de un solo uso y vence en 60 s: mándalo a tu servidor para canjearlo ([servidor.md](servidor.md)). Nunca lo canjees desde el navegador.

Es todo o nada: la persona acepta lo que pide la versión o no entra. Pide solo lo que usas.

### `vincular({ cuenta? })` → `{ codigo }` {#vincular}

Para apps con usuarios propios. Después de que la persona entre con tu login, llama a `vincular()`. Axonodo siempre pregunta ("*Tu app* quiere vincular tu cuenta") y enseña `cuenta` si la mandas: una línea de hasta 80 caracteres con cómo se llama en tu app ("ana@empresa.com"). Axonodo no comprueba ese texto y se lo dice a la persona.

El código se canjea igual que el de `login()`, y desde entonces cada canje trae `vinculado: true`. Guarda el `openid` junto a tu usuario. Si la persona deshace el vínculo desde Axonodo, el canje trae `vinculado: false`: vuelve a pedirle tu login antes de reconocerla.

### `obtenerAlcances()` → `{ alcances }`

Los datos que la persona te dio en esta comunidad y que tu versión todavía declara. No pregunta nada.

### `solicitarAlcances(alcances)` → `{ alcances }`

Pide datos que tu versión declara pero la persona aún no te dio. Pregunta solo lo que falta. No da código: después llama a `login()`, que ya no pregunta eso. No sirve para la cámara ni para los avisos, que tienen su método.

### `escanearQR({ titulo? })` → `{ texto }`

Axonodo abre la cámara en su propio diálogo (tu app nunca la toca), lee el código y le enseña a la persona el texto antes de mandártelo. También tiene un campo para escribirlo a mano. `titulo`: una línea, hasta 60. Tu versión tiene que declarar la cámara (`CAMARA_QR`); la persona no la autoriza al entrar, sino en cada escaneo.

### `permitirNotificaciones()`

Pide permiso para mandarle avisos en esta comunidad. Tu versión tiene que declarar `NOTIFICACIONES`. Si la persona acepta, tus avisos llegan a su campana de Axonodo y, si su navegador puede, como notificación del teléfono o la computadora. El permiso vale aunque su navegador no pueda recibir notificaciones (un iPhone sin Axonodo instalado): en ese caso llegan solo a la campana. Los avisos se mandan desde tu servidor ([servidor.md](servidor.md#avisos)).

### `compartir({ titulo, texto, ruta? })` → `{ via }`

Axonodo arma un enlace a tu app en esta comunidad (`/c/<comunidad>/a/<tu-slug><ruta>`) y abre el menú de compartir del sistema o copia el enlace. `via` es `"nativo"` o `"portapapeles"`. Quien abra el enlace tiene que poder abrir tu app ahí. `titulo` hasta 100 caracteres (una línea), `texto` hasta 500, `ruta` empieza con una sola `/`.

### `abrirMiniApp({ slug, ruta? })`

Abre otra mini app instalada en la misma comunidad. Si no existe, no está instalada o la persona no la puede abrir, responde `NO_AUTORIZADA` sin decir cuál de las tres.

### `abrirEnlace({ url })`

Abre un sitio fuera de Axonodo en otra pestaña, después de que la persona confirme ("Vas a salir de Axonodo", con el dominio a la vista). Solo `https://`, sin usuario ni contraseña en la dirección, hasta 2048 caracteres. Úsalo para enlaces externos y descargas cuando tu versión no declara el permiso de descargar ([navegadores.md](navegadores.md#descargar-e-imprimir)).

### `establecerTitulo(texto)`

Pone un subtítulo junto al nombre de tu app en la barra de Axonodo (la sección donde está la persona, por ejemplo). Texto plano, hasta 40 caracteres; vacío lo quita.

### `cerrar()`

Cierra tu app y vuelve al catálogo de la comunidad.

## Eventos

```js
const dejar = cliente.escuchar("tema", ({ tema }) => aplicarTema(tema));
cliente.escuchar("visible", () => refrescar());
cliente.escuchar("oculta", () => pausar());
dejar(); // deja de escuchar
```

## Desconectar

`cliente.desconectar()` deja de escuchar y rechaza lo pendiente. Solo hace falta si desmontas tu app sin recargar la página; para volver a hablar con Axonodo, crea otro cliente.

## Las rutas de tu app

Tu app puede tener varias páginas. Cada carga de documento se vuelve a presentar con Axonodo (el SDK lo hace solo). Las direcciones de Axonodo llevan la ruta de tu app al final: `/c/<comunidad>/a/<tu-slug>/informes/3` abre `<tu origen>/informes/3`. Eso es lo que usan los avisos, `compartir` y `abrirMiniApp`.
