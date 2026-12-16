import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lo que el servidor de una mini app hace con la anfitriona: canjear el
 * código de `login()` y llevar su propia sesión.
 *
 * Solo corre en el servidor: aquí viven el secreto de la app y la llave de
 * las sesiones, que nunca llegan al navegador.
 */

export function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta ${nombre} (ver .env.example).`);
  return valor;
}

/** Lo que responde `POST /api/v1/auth/canjear`. */
export interface Canje {
  /** Distinto en cada comunidad: no sirve para cruzar a la persona entre dos. */
  openid: string;
  alcances: string[];
  comunidad: { id: string; slug: string; nombre: string; verificada: boolean };
  perfil: {
    nombre?: string;
    correo?: string;
    tipo?: { clave: string; nombre: string } | null;
    /** Lo eligió la persona: no lo trates como un dato verificado. */
    grupo?: { clave: string; nombre: string; etiqueta: string; autodeclarado: true } | null;
  };
  /**
   * Las claves de los roles que la persona tiene en tu app en esa comunidad
   * (los declaras en el portal; la comunidad decide quién los tiene). Decide
   * con ellos qué enseñar, siempre aquí en el servidor. Se revisan de nuevo
   * en cada canje: por eso la sesión dura una hora.
   */
  roles: string[];
  /** Solo en modo desarrollo, si el equipo eligió "Probar como" en la anfitriona. */
  rolesSimulados?: true;
  /**
   * Las subcomunidades (departamentos, áreas) de la comunidad de las que la
   * persona es integrante, y si administra cada una. Úsalas para repartir por
   * área: a quien administra Química, lo de Química. `comunidad` y el `openid`
   * siguen siendo de la comunidad entera.
   */
  subcomunidades?: { id: string; slug: string; nombre: string; administra: boolean }[];
  /** La subcomunidad desde la que se abrió la app, o `null` si fue desde la comunidad. */
  abiertaDesde?: { id: string; slug: string; nombre: string } | null;
  /**
   * Si la persona tiene vinculada aquí una cuenta propia de tu app
   * (`vincular()`). Llega `false` si la deshizo en "Apps con acceso": vuelve a
   * pedir tu propio login antes de reconocerla como esa cuenta.
   */
  vinculado: boolean;
}

export class ErrorCanje extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/** Canjea el código con el clientId y el secreto. De servidor a servidor. */
export async function canjear(codigo: string): Promise<Canje> {
  const credenciales = Buffer.from(`${variable("AXONODO_CLIENT_ID")}:${variable("AXONODO_CLIENT_SECRET")}`).toString("base64");
  const respuesta = await fetch(`${variable("NEXT_PUBLIC_ORIGEN_ANFITRIONA")}/api/v1/auth/canjear`, {
    method: "POST",
    headers: { Authorization: `Basic ${credenciales}`, "Content-Type": "application/json" },
    body: JSON.stringify({ codigo }),
    cache: "no-store",
  });
  const datos = (await respuesta.json().catch(() => null)) as (Canje & { error?: { codigo: string; mensaje: string } }) | null;
  if (!respuesta.ok || !datos || datos.error) {
    throw new ErrorCanje(respuesta.status, datos?.error?.codigo ?? "INTERNO", datos?.error?.mensaje ?? "La anfitriona no contestó bien.");
  }
  return datos;
}

/**
 * La sesión propia de la app. Va en un token y no en una cookie: dentro del
 * iframe, las cookies de la app son de terceros y Safari las bloquea.
 * El navegador lo guarda en `sessionStorage` y lo manda en `Authorization`.
 *
 * Dura una hora. Al vencer, la app vuelve a llamar a `login()`, que no
 * muestra nada si la persona sigue autorizando.
 */
export const DURACION_SESION_MS = 60 * 60 * 1000;

export interface Sesion {
  openid: string;
  comunidad: Canje["comunidad"];
  perfil: Canje["perfil"];
  alcances: string[];
  roles: string[];
  rolesSimulados?: true;
  subcomunidades?: Canje["subcomunidades"];
  abiertaDesde?: Canje["abiertaDesde"];
  vinculado: boolean;
  /** Milisegundos desde 1970. */
  vence: number;
}

function firma(datos: string): string {
  return createHmac("sha256", variable("SESION_SECRET")).update(datos).digest("base64url");
}

export function crearToken(sesion: Sesion): string {
  const datos = Buffer.from(JSON.stringify(sesion)).toString("base64url");
  return `${datos}.${firma(datos)}`;
}

export function leerToken(cabecera: string | null): Sesion | null {
  const token = cabecera?.match(/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
  if (!token) return null;
  const [datos, recibida] = token.split(".") as [string, string];
  const esperada = Buffer.from(firma(datos));
  const dada = Buffer.from(recibida);
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  try {
    const sesion = JSON.parse(Buffer.from(datos, "base64url").toString("utf8")) as Sesion;
    return sesion.vence > Date.now() ? sesion : null;
  } catch {
    return null;
  }
}

/**
 * Le manda un aviso a la persona (`POST /api/v1/notificaciones`): queda en su
 * campana de la anfitriona y, si tiene el teléfono suscrito, le llega como
 * notificación. Solo sale si antes le dio permiso a la app con
 * `permitirNotificaciones()`; si no, la anfitriona contesta 403.
 */
export async function avisar(openid: string, aviso: { titulo: string; cuerpo: string; ruta?: string }): Promise<void> {
  const credenciales = Buffer.from(`${variable("AXONODO_CLIENT_ID")}:${variable("AXONODO_CLIENT_SECRET")}`).toString("base64");
  const respuesta = await fetch(`${variable("NEXT_PUBLIC_ORIGEN_ANFITRIONA")}/api/v1/notificaciones`, {
    method: "POST",
    headers: { Authorization: `Basic ${credenciales}`, "Content-Type": "application/json" },
    body: JSON.stringify({ openid, ...aviso }),
    cache: "no-store",
  });
  if (!respuesta.ok) {
    const datos = (await respuesta.json().catch(() => null)) as { error?: { codigo: string; mensaje: string } } | null;
    throw new ErrorCanje(respuesta.status, datos?.error?.codigo ?? "INTERNO", datos?.error?.mensaje ?? "La anfitriona no contestó bien.");
  }
}
