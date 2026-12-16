# Tu servidor

Lo que hace tu servidor con Axonodo, de servidor a servidor: canjear el código de `login()` o `vincular()` y mandar avisos.

## El `clientId` y el secreto

Al registrar tu app recibes dos valores. Juntos son el usuario y la contraseña **de tu app** ante Axonodo (no de una persona):

| | Qué es | Dónde va | ¿Es secreto? |
|---|---|---|---|
| **`clientId`** (`ci_…`) | El nombre de tu app para Axonodo. Dice *quién* llama | En tu servidor, y también en tu `/.well-known/miniapp.json` | No. Cualquiera puede verlo |
| **Secreto** (`cs_…`) | La prueba de que quien llama es de verdad tu app | Solo en las variables de entorno de tu servidor | Sí. Nunca en el navegador, el repositorio ni el `miniapp.json` |

**Para qué sirven:**

- **El canje.** El código que da `login()` pasa por el navegador, donde cualquiera puede verlo. Por sí solo no sirve de nada: Axonodo solo entrega los datos de la persona a quien presenta, junto con el código, el `clientId` y el secreto de la app a la que se le dio. Así, aunque alguien robe un código, no puede leer el nombre ni el correo de nadie, y un código de otra app no sirve en la tuya.
- **Los avisos.** Solo tu servidor, con tu secreto, puede mandarle avisos a la gente en nombre de tu app.
- **Probar que el origen es tuyo.** El `clientId` en tu `miniapp.json` le dice a Axonodo que quien controla ese dominio es quien registró la app.

**Cómo se mandan:** en cada llamada, con la cabecera `Authorization: Basic` y el texto `<clientId>:<secreto>` en base64 (lo que hace cualquier cliente HTTP con "usuario y contraseña").

**Si el secreto se filtra**, cualquiera podría canjear códigos robados o mandar avisos a nombre de tu app. El dueño genera otro desde **Credenciales**; el anterior deja de servir en ese momento, así que actualiza tus variables en seguida. Axonodo solo guarda una huella del secreto: si lo pierdes no se puede recuperar, solo reemplazar.

**Cada entorno de Axonodo** (pruebas y producción) tiene sus propias credenciales; las de uno no sirven en el otro.

## Canjear el código

```http
POST https://<origen de Axonodo>/api/v1/auth/canjear
Authorization: Basic base64(<clientId>:<secreto>)
Content-Type: application/json

{ "codigo": "<el que te dio login()>" }
```

Respuesta (200):

```json
{
  "openid": "…",
  "alcances": ["PERFIL_NOMBRE", "PERFIL_CORREO"],
  "comunidad": { "id": "…", "slug": "cucei", "nombre": "CUCEI", "verificada": true },
  "perfil": {
    "nombre": "Ana López",
    "correo": "ana@ejemplo.edu",
    "tipo": { "clave": "alumno", "nombre": "Alumno" },
    "grupo": { "clave": "computacion", "nombre": "Ingeniería en Computación", "etiqueta": "Carrera", "autodeclarado": true }
  },
  "subcomunidades": [{ "id": "…", "slug": "quimica", "nombre": "Departamento de Química", "administra": false }],
  "abiertaDesde": null,
  "vinculado": false,
  "roles": []
}
```

- **`openid`** identifica a la persona en tu app dentro de esta comunidad. Es distinto en cada comunidad: no sirve para saber que alguien de una comunidad es la misma persona en otra. Es lo que guardas como llave de tu usuario.
- **`comunidad`** es la institución. **Separa tus datos por `comunidad.id`**: una consulta de una comunidad nunca debe enseñar datos de otra.
- **`perfil`** trae solo lo que la persona autorizó. Si autorizó un dato que no tiene (no eligió grupo, por ejemplo), viene como `null`; si no lo autorizó, la clave no viene.
- **`grupo` lo eligió la persona** (`autodeclarado: true`) y lo puede cambiar. No lo uses para dar permisos.
- **`subcomunidades`**: las áreas de la institución de las que la persona es integrante, y si administra cada una. **`abiertaDesde`**: el área desde la que abrió tu app, o `null`. Sirven para repartir por área: a quien administra Química, lo de Química.
- **`vinculado`**: si la persona tiene vinculada una cuenta tuya ([sdk.md](sdk.md#vincular)).
- **`roles`** llega vacío. Lo que cada quien puede hacer en tu app lo decides tú.

El código es de un solo uso y vence en 60 s. Si dos canjes llegan a la vez, solo uno lo gasta.

Ejemplo mínimo en Node (18 o más nuevo), sin dependencias:

```js
const AXONODO = process.env.ORIGEN_AXONODO; // el mismo origen que usa el SDK
const basic = Buffer.from(`${process.env.AXONODO_CLIENT_ID}:${process.env.AXONODO_CLIENT_SECRET}`).toString("base64");

export async function canjear(codigo) {
  const r = await fetch(`${AXONODO}/api/v1/auth/canjear`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
    body: JSON.stringify({ codigo }),
  });
  const datos = await r.json();
  if (!r.ok) throw new Error(`${datos.error.codigo}: ${datos.error.mensaje}`);
  return datos; // { openid, comunidad, perfil, ... }
}
```

Con `curl`, para probar a mano (el código vence en 60 s):

```sh
curl -X POST "$ORIGEN_AXONODO/api/v1/auth/canjear" \
  -u "$AXONODO_CLIENT_ID:$AXONODO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"codigo":"<el código>"}'
```

Errores (`{ "error": { "codigo", "mensaje" } }`):

| HTTP | Código | Qué hacer |
|---|---|---|
| 400 | `CODIGO_INVALIDO` | El código no existe, ya se usó, venció o es de otra app. Pide otro con `login()` |
| 400 | `PARAMS_INVALIDOS` | El cuerpo no es `{ "codigo": "…" }` |
| 401 | `CREDENCIALES` | El `clientId` o el secreto están mal (¿son de otro entorno?) |
| 403 | `NO_INTEGRANTE` | La persona ya no es integrante de la comunidad |
| 403 | `NO_AUTORIZADA` | La app o la comunidad están suspendidas, tu app ya no está disponible ahí, la cuenta está suspendida o la persona quitó su autorización |
| 403 | `REQUISITO_PENDIENTE` | La persona no cumple un requisito de la comunidad |
| 429 | `LIMITE` | Demasiados canjes (600 por minuto por app). Espera lo que diga `Retry-After` |

## Tu sesión

Después del canje, tu app lleva **su propia sesión**. Recomendación:

- **Un token firmado por tu servidor**, no una cookie. El navegador lo guarda en memoria o en `sessionStorage` y lo manda en `Authorization: Bearer …`. Dentro del iframe, tus cookies son de terceros y Safari las bloquea ([navegadores.md](navegadores.md#cookies)).
- **Que dure poco: una hora.** Si la persona quita su autorización desde Axonodo, Axonodo no le avisa a tu servidor; tu sesión sigue viva hasta que vence. Al vencer, vuelve a llamar a `login()`: no enseña nada si la persona sigue autorizando, y si quitó la autorización verá otra vez el diálogo.
- **Una sesión por comunidad.** Guarda en la sesión el `openid` y la `comunidad.id`, y revisa en cada petición que los datos que tocas sean de esa comunidad.

La plantilla lo hace así en `lib/axonodo.ts` (canje, token HMAC de una hora) y `app/api/sesion/route.ts`.

## Avisos {#avisos}

Si la persona te dio permiso con `permitirNotificaciones()`, tu servidor le puede mandar avisos:

```http
POST https://<origen de Axonodo>/api/v1/notificaciones
Authorization: Basic base64(<clientId>:<secreto>)
Content-Type: application/json

{ "openid": "…", "titulo": "Tu reporte avanzó", "cuerpo": "Servicios Generales ya lo está atendiendo.", "ruta": "/reportes/38" }
```

- El `openid` dice a quién y en qué comunidad. Usa el que guardaste del canje.
- `titulo`: una línea, hasta 80 caracteres. `cuerpo`: hasta 300. `ruta` (opcional): una ruta de tu app que empieza con una sola `/`; al tocar el aviso se abre tu app ahí, en esa comunidad.
- El aviso queda en la campana de Axonodo (30 días) con el nombre de tu app adelante, y si la persona activó las notificaciones en su navegador, le llega también ahí.
- Responde **202** `{ "enviada": true }`.
- **403 `SIN_PERMISO`** si la persona no te dio permiso, ya no puede abrir tu app, o el `openid` no existe: la respuesta es la misma para no revelar cuál.
- **429 `LIMITE`**: hasta 10 avisos por día por persona y comunidad, y 600 por minuto por app.
- **400 `PARAMS_INVALIDOS`**, **401 `CREDENCIALES`**, como en el canje.
