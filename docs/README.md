# Guía para desarrolladores de Axonodo

Axonodo reúne los servicios de una comunidad (una escuela, una empresa, un municipio) en un solo lugar. Cada servicio es una **mini app**: una web app normal, hecha con el framework que quieras y desplegada por tu equipo en su propio dominio. Axonodo la abre dentro de su página, le dice quién es la persona (si ella lo autoriza) y le presta algunas cosas del teléfono, como la cámara para leer un QR o los avisos.

Tu app se registra una vez. Después, cada comunidad decide si la instala.

## Qué hay en esta guía

| Archivo | Para qué |
|---|---|
| Este archivo | Lo que hay que saber antes de empezar y los pasos, de registrar a publicar |
| [niveles.md](niveles.md) | Las tres formas de integrar una app, y cuál elegir |
| [sdk.md](sdk.md) | El SDK: cómo cargarlo, el arranque, cada método y sus errores |
| [servidor.md](servidor.md) | Lo que hace tu servidor: canjear el código, la sesión, los avisos |
| [navegadores.md](navegadores.md) | Lo que cambia por estar dentro de un iframe: cookies, Safari, descargas, seguridad |
| [comprobaciones.md](comprobaciones.md) | Lo que Axonodo revisa antes de dejarte publicar |
| [problemas.md](problemas.md) | Qué revisar cuando algo no funciona |

La plantilla (`plantillas/miniapp-next`) es una mini app completa en Next.js que hace todo lo de esta guía. Si algo no queda claro, su código es la referencia.

## Dónde está Axonodo

| Entorno | Origen | Para qué |
|---|---|---|
| Pruebas | `https://axonodo-develop.vercel.app` | Empieza aquí: registra tu app, conéctala y pruébala |
| Producción | `https://axonodo.vercel.app` | Donde la usan las comunidades de verdad. Repites el registro cuando tu app ya funciona en pruebas ([De pruebas a producción](#de-pruebas-a-producción)) |

En esta guía, `<origen de Axonodo>` es el del entorno donde estés trabajando. Son dos Axonodo separados: cuentas, comunidades, apps y credenciales de uno no existen en el otro.

**Para entrar necesitas que te den acceso.** Mientras Axonodo está en pruebas, Google solo deja entrar a las cuentas que el equipo de Axonodo agregó a una lista; con otra verás un aviso de acceso bloqueado. Pide al equipo que agregue tu cuenta de Google y que te mande el enlace de la comunidad de pruebas, donde vas a abrir tu app.

**Por ahora, registrar y publicar mini apps es solo del equipo de Axonodo.** Si no eres del equipo, pide que registren tu app y te inviten a su equipo: desde ahí la editas, la conectas y la pruebas en modo desarrollo, y alguien del equipo de Axonodo la publica cuando esté lista. Más adelante el registro se abrirá a todos.

## Lo que conviene entender primero

- **La persona ya entró a Axonodo.** Tu app no le pide contraseña. Si necesitas saber quién es, llamas a `login()` y Axonodo le pregunta qué datos te da.
- **Todo pasa en una comunidad.** La misma persona puede estar en dos comunidades, y en cada una tu app recibe un identificador distinto (`openid`). Separa tus datos por comunidad.
- **Axonodo dice quién es la persona, no qué puede hacer en tu app.** Te da su nombre, correo, tipo (alumno, profesor…) y grupo (su carrera, su área) si los autoriza. Quién es administrador dentro de tu app lo decide tu servidor, con tus propios datos.
- **Cada comunidad aprueba lo que tu app pide.** El origen, el nombre, el icono, los datos que pides y para qué, el nivel y los permisos del navegador son "sensibles": solo cambian con una versión nueva, y cada comunidad la aprueba antes de que su gente la vea.
- **La interfaz sensible es de Axonodo.** La barra de arriba (cerrar, el nombre de tu app, la comunidad) y todos los diálogos (permisos, QR, compartir, enlaces externos) los dibuja Axonodo fuera de tu app. Tu app no puede taparlos.

## Pasos

### 1. Entra y regístrala

Entra a Axonodo con tu cuenta de Google y abre **Desarrolladores → Registrar mini app** (por ahora solo lo ve el equipo de Axonodo; ver arriba). Te pide:

- **Nombre, slug y descripción.** El slug va en la dirección (`/c/<comunidad>/a/<slug>`), lleva de 3 a 40 minúsculas, números o guiones y no cambia nunca. La descripción, de 10 a 200 caracteres.
- **Origen:** `https://tu-app.ejemplo.com`, exacto, sin ruta. Para probar puedes usar `http://localhost:<puerto>`, pero no se publica con él.
- **Ruta de inicio** (por omisión `/`) y la **URL de tu aviso de privacidad**, siempre `https://`. Para publicar tiene que responder 200; mientras pruebas puede ser una página sencilla que diga qué guarda tu app.
- **Nivel de integración** ([niveles.md](niveles.md)).
- **Qué datos pides**, cada uno con su para qué (de 10 a 200 caracteres). Los ven los administradores al instalarla y la persona al autorizarlos. Pide solo lo que de verdad usas.

Al registrarla recibes el **`clientId`** y el **secreto**. **El secreto se enseña una sola vez**: guárdalo en las variables de tu servidor. Si lo pierdes, el dueño de la app puede generar otro desde el portal.

Hay un límite de 3 apps sin publicar por persona.

### 2. Pruébala en modo desarrollo

No necesitas que nadie la instale. Tu equipo la abre en cualquier comunidad de la que sea integrante, con la franja "En desarrollo": en la página de tu app, en **Pruebas**, tienes un enlace por comunidad. Solo la ve tu equipo.

Si no eres de ninguna comunidad, pide al equipo de Axonodo el enlace de la comunidad de pruebas. Las comunidades las abre el equipo de Axonodo; no se crean por tu cuenta.

### 3. Conéctala

Lo que toca depende del nivel; la página de tu app, en **Conexión**, enseña solo los pasos de tu nivel:

1. **Deja que Axonodo la muestre:** manda `Content-Security-Policy: frame-ancestors <origen de Axonodo>` ([navegadores.md](navegadores.md)).
2. **Prueba que el origen es tuyo:** sirve `/.well-known/miniapp.json` con tu `clientId` ([comprobaciones.md](comprobaciones.md)).
3. **Carga el SDK y crea el cliente** ([sdk.md](sdk.md)).
4. **Identifica a la persona:** `login()` en el navegador y el canje en tu servidor ([servidor.md](servidor.md)).

### 4. Publícala

En la página de tu app, **Publicar la versión 1**. Axonodo corre las comprobaciones; si alguna que bloquea falla, la versión sigue en borrador y te dice qué arreglar. Publicada, aparece en el directorio y cada comunidad puede instalarla.

### 5. Cámbiala

- **La descripción, la ruta de inicio y el aviso de privacidad** se editan en la versión publicada y cambian al momento en todas las comunidades.
- **Lo sensible** (origen, nombre, icono, datos y su para qué, nivel, permisos del navegador) va en una versión nueva: **Empezar la versión N**, cambias lo que quieras, la pruebas en modo desarrollo y la publicas. Cada comunidad que tiene tu app la recibe "por aprobar" y sigue usando la anterior hasta que su administración la apruebe. Puede rechazarla con una nota, que tú lees en **Dónde la tienen**.
- **Tu app tiene que funcionar con cualquier versión que alguna comunidad siga usando.** `inicio.version` te dice cuál se cargó.
- Si dejas de sostener una versión vieja, el dueño puede **retirarla**: al instante si nadie la usa, o con un plazo de al menos 14 días. Pasada la fecha, en esas comunidades la app espera a que aprueben la nueva.

### 6. Que la gente la use

Publicarla no la pone frente a nadie: la pone en el directorio. La administración de cada comunidad decide si la instala; desde ese momento sale en su catálogo. Si tu app es para una comunidad en particular, habla con su administración (o con el equipo de Axonodo) para que la instale.

### 7. Tu equipo

El dueño invita por correo desde **Integrantes**. No sale ningún correo: copia el enlace y mándalo tú. Quien acepta entra como desarrollador: edita, publica y prueba, pero no borra la app, no genera otro secreto, no retira versiones ni toca el equipo. La propiedad se puede transferir a alguien del equipo.

## Lo que no hay que hacer

- **No pidas contraseñas dentro de la mini app.** Axonodo le dice a la gente que nunca se le pide una ahí.
- **No confíes en lo que dice el navegador.** El código de `login()` se canjea en tu servidor; nunca decidas quién es la persona con lo que te llega en el navegador.
- **No metas el secreto en el navegador** ni en el repositorio.
- **No crees dos clientes del SDK en la misma página** ([sdk.md](sdk.md)).
- **No guardes la sesión en una cookie** dentro del iframe ([navegadores.md](navegadores.md)).

## De pruebas a producción

Cuando tu app ya funciona en pruebas, repites el proceso en producción. Nada se copia solo: son dos Axonodo separados.

1. **Regístrala otra vez** en `https://axonodo.vercel.app`, con el mismo slug si está libre. Recibes otro `clientId` y otro secreto.
2. **Si tu app sirve a los dos entornos desde el mismo origen**, deja los dos orígenes de Axonodo en `frame-ancestors` y pon los dos `clientId` en `/.well-known/miniapp.json` con `{ "clientIds": [...] }` ([comprobaciones.md](comprobaciones.md)). Lo más simple es desplegar tu app dos veces (una por entorno), cada una con sus variables.
3. **Cambia las variables de tu app de producción:** el origen de Axonodo que usa el SDK y el canje, y las credenciales nuevas. El secreto de pruebas no sirve en producción, ni al revés.
4. **Publica la versión 1** en producción y pide a la comunidad que la instale.

Las personas también son otras: el `openid` que recibes en producción no es el de pruebas. No mezcles los datos de los dos entornos.
