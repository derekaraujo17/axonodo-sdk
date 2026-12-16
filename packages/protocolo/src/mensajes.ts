import * as z from "zod/mini";
import {
  EVENTOS,
  MODOS,
  TEMAS,
  VERSION_PROTOCOLO,
  type CodigoError,
  type DatosEvento,
  type Evento,
  type Hola,
  type Inicio,
  type InfoInicio,
  type Listo,
  type MensajeDeAnfitriona,
  type MensajeDelSdk,
  type Metodo,
  type NombreEvento,
  type ParamsDe,
  type Peticion,
  type RespuestaError,
  type RespuestaOk,
} from "./tipos";

/**
 * Los sobres de del protocolo Cualquier mensaje que no pase su esquema se descarta
 * sin responder, en los dos lados: puede venir de otra cosa que escucha
 * `message` en la misma ventana (extensiones, otras librerías), y contestarle
 * le diría a quien pregunta que aquí hay alguien.
 *
 * Los objetos no son estrictos: una clave de más se ignora, para que una
 * versión nueva del SDK pueda agregar campos sin que la anfitriona vieja la
 * rechace.
 */

const v = z.literal(VERSION_PROTOCOLO);
/** Nonces e ids de carga son de 16 bytes (`generarIdAleatorio`); el margen es por si crecen. */
const aleatorio = z.string().check(z.minLength(16), z.maxLength(128));
const nonce = aleatorio;
const id = z.int().check(z.positive());

export const holaSchema = z.object({
  v,
  tipo: z.literal("hola"),
  sdk: z.string().check(z.minLength(1), z.maxLength(32)),
  carga: aleatorio,
});

export const listoSchema = z.object({ v, tipo: z.literal("listo"), nonce });

export const peticionSchema = z.object({
  v,
  tipo: z.literal("peticion"),
  id,
  nonce,
  metodo: z.string().check(z.minLength(1), z.maxLength(64)),
  params: z.optional(z.unknown()),
});

export const mensajeDelSdkSchema = z.discriminatedUnion("tipo", [
  holaSchema,
  listoSchema,
  peticionSchema,
]);

const comunidadSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(64)),
  slug: z.string().check(z.minLength(1), z.maxLength(64)),
  nombre: z.string().check(z.minLength(1), z.maxLength(120)),
  verificada: z.boolean(),
});

const subcomunidadSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(64)),
  slug: z.string().check(z.minLength(1), z.maxLength(64)),
  nombre: z.string().check(z.minLength(1), z.maxLength(120)),
});

export const inicioSchema = z.object({
  v,
  tipo: z.literal("inicio"),
  nonce,
  miniAppId: z.string().check(z.minLength(1), z.maxLength(64)),
  comunidad: comunidadSchema,
  abiertaDesde: z.optional(z.nullable(subcomunidadSchema)),
  tema: z.enum(TEMAS),
  version: z.int().check(z.positive()),
  modo: z.enum(MODOS),
});

const respuestaOkSchema = z.object({
  v,
  tipo: z.literal("respuesta"),
  id,
  ok: z.literal(true),
  // Obligatorio aunque sea `null`: en Zod 4 una clave `unknown` que falta no pasa.
  resultado: z.unknown(),
});

const respuestaErrorSchema = z.object({
  v,
  tipo: z.literal("respuesta"),
  id,
  ok: z.literal(false),
  error: z.object({ codigo: z.string().check(z.maxLength(64)), mensaje: z.string() }),
});

export const respuestaSchema = z.discriminatedUnion("ok", [
  respuestaOkSchema,
  respuestaErrorSchema,
]);

export const eventoSchema = z.object({
  v,
  tipo: z.literal("evento"),
  nombre: z.enum(EVENTOS),
  datos: z.optional(z.unknown()),
});

export const mensajeDeAnfitrionaSchema = z.union([inicioSchema, respuestaSchema, eventoSchema]);

/** Los datos de cada evento; el sobre solo garantiza que el nombre es conocido. */
export const datosEventoSchema = {
  visible: z.undefined(),
  oculta: z.undefined(),
  tema: z.object({ tema: z.enum(TEMAS) }),
} satisfies { [E in NombreEvento]: z.ZodMiniType<DatosEvento[E]> };

export function leerMensajeDelSdk(datos: unknown): MensajeDelSdk | null {
  const r = mensajeDelSdkSchema.safeParse(datos);
  return r.success ? r.data : null;
}

export function leerMensajeDeAnfitriona(datos: unknown): MensajeDeAnfitriona | null {
  const r = mensajeDeAnfitrionaSchema.safeParse(datos);
  return r.success ? r.data : null;
}

export function leerDatosEvento<E extends NombreEvento>(
  nombre: E,
  datos: unknown,
): { ok: true; datos: DatosEvento[E] } | { ok: false } {
  const r = datosEventoSchema[nombre].safeParse(datos);
  // El `satisfies` de arriba garantiza que el esquema de E produce DatosEvento[E];
  // TypeScript no lo sigue a través del índice genérico.
  return r.success ? { ok: true, datos: r.data as DatosEvento[E] } : { ok: false };
}

// ── Constructores: así nadie arma un sobre a mano con un campo de menos ─────

export function crearHola(sdk: string, carga: string): Hola {
  return { v: VERSION_PROTOCOLO, tipo: "hola", sdk, carga };
}

export function crearListo(n: string): Listo {
  return { v: VERSION_PROTOCOLO, tipo: "listo", nonce: n };
}

export function crearPeticion<M extends Metodo>(
  idPeticion: number,
  n: string,
  metodo: M,
  params: ParamsDe<M>,
): Peticion {
  const peticion: Peticion = { v: VERSION_PROTOCOLO, tipo: "peticion", id: idPeticion, nonce: n, metodo };
  // Sin la clave cuando no hay params, en vez de `params: undefined`.
  if (params !== undefined) peticion.params = params;
  return peticion;
}

export function crearInicio(n: string, info: InfoInicio): Inicio {
  return {
    v: VERSION_PROTOCOLO,
    tipo: "inicio",
    nonce: n,
    miniAppId: info.miniAppId,
    // Copia y no la misma referencia: el sobre se clona al enviarse, pero
    // quien arma el inicio no tiene por qué saberlo.
    comunidad: { ...info.comunidad },
    // Sin la clave si quien arma el inicio no la conoce.
    ...(info.abiertaDesde !== undefined
      ? { abiertaDesde: info.abiertaDesde === null ? null : { ...info.abiertaDesde } }
      : {}),
    tema: info.tema,
    version: info.version,
    modo: info.modo,
  };
}

export function crearRespuestaOk(idPeticion: number, resultado: unknown): RespuestaOk {
  return { v: VERSION_PROTOCOLO, tipo: "respuesta", id: idPeticion, ok: true, resultado };
}

export function crearRespuestaError(
  idPeticion: number,
  codigo: CodigoError,
  mensaje: string,
): RespuestaError {
  return {
    v: VERSION_PROTOCOLO,
    tipo: "respuesta",
    id: idPeticion,
    ok: false,
    error: { codigo, mensaje },
  };
}

export function crearEvento<E extends NombreEvento>(nombre: E, datos: DatosEvento[E]): Evento {
  const evento: Evento = { v: VERSION_PROTOCOLO, tipo: "evento", nombre };
  if (datos !== undefined) evento.datos = datos;
  return evento;
}
