import { generarIdAleatorio } from "./aleatorio";
import { leerMensajeDelSdk } from "./mensajes";
import { esMetodo, validarParams } from "./metodos";
import type { CodigoError, Hola, Listo, Metodo, ParamsDe, Peticion } from "./tipos";

/**
 * El lado de la anfitriona del protocolo, sin DOM: decide qué mensaje del
 * iframe se atiende. El contenedor le pasa lo que lee del
 * `MessageEvent` y guarda el estado de la carga actual.
 *
 * Vive en `@axonodo/protocolo/anfitriona` y no en la raíz para que el SDK no lo
 * empaquete: el tercero no tiene por qué cargar la lógica del otro lado.
 */

/** Lo que la anfitriona sabe de la carga del iframe que tiene enfrente. */
export interface EstadoCarga {
  /** El origen de la versión cargada, exacto. */
  origen: string;
  /** El id de carga del último documento que saludó (`Hola.carga`). */
  carga: string | null;
  /** El nonce que se le dio; `null` mientras ningún documento ha saludado. */
  nonce: string | null;
}

/** El estado de un iframe recién montado: nadie ha saludado. */
export function cargaInicial(origen: string): EstadoCarga {
  return { origen, carga: null, nonce: null };
}

/**
 * Qué nonce recibe un `hola` aceptado. Un reintento del mismo documento
 * conserva el suyo; un documento nuevo (otra carga, una navegación dentro de
 * una app multipágina) recibe uno nuevo, y con eso el anterior deja de valer.
 * Quien llama contesta con `crearInicio(estado.nonce, …)` en los dos casos.
 */
export function atenderHola(
  estado: EstadoCarga,
  hola: Hola,
  nuevoNonce: () => string = generarNonce,
): EstadoCarga & { nonce: string } {
  if (estado.nonce !== null && estado.carga === hola.carga) {
    return { ...estado, nonce: estado.nonce };
  }
  return { origen: estado.origen, carga: hola.carga, nonce: nuevoNonce() };
}

/** Lo que importa de un `MessageEvent`, ya resuelto por quien lo recibió. */
export interface MensajeRecibido {
  /** `event.origin`. */
  origen: string;
  /** `event.source === iframe.contentWindow`. */
  vieneDelIframe: boolean;
  /** `event.data`. */
  datos: unknown;
}

export type MotivoDescarte = "FUENTE" | "ORIGEN" | "FORMATO" | "NONCE";

export type Clasificacion =
  | { aceptado: true; mensaje: Hola | Listo | Peticion }
  | { aceptado: false; motivo: MotivoDescarte };

/**
 * Si un mensaje del iframe se atiende. Lo descartado no se contesta.
 *
 * El orden importa poco para la seguridad, porque todo lo que no pasa se
 * descarta, pero sí para depurar: el motivo dice la primera barrera que falló.
 */
export function clasificarMensaje(recibido: MensajeRecibido, carga: EstadoCarga): Clasificacion {
  // Otra ventana (una pestaña que abrió la mini app, otro iframe) puede tener
  // el mismo origen; por eso la fuente se comprueba aparte y primero.
  if (!recibido.vieneDelIframe) return { aceptado: false, motivo: "FUENTE" };
  if (recibido.origen !== carga.origen) return { aceptado: false, motivo: "ORIGEN" };

  const mensaje = leerMensajeDelSdk(recibido.datos);
  if (!mensaje) return { aceptado: false, motivo: "FORMATO" };

  // `hola` no lleva nonce: es justo lo que pide uno (ver `atenderHola`).
  if (mensaje.tipo === "hola") return { aceptado: true, mensaje };

  // Un nonce de una carga anterior queda inválido en cuanto llega el siguiente
  // `hola`: el documento viejo ya no existe y lo que llegue con su nonce es una
  // repetición o un intento de colarse.
  if (carga.nonce === null || mensaje.nonce !== carga.nonce) {
    return { aceptado: false, motivo: "NONCE" };
  }
  return { aceptado: true, mensaje };
}

/** Una petición ya validada, con params del tipo de su método. */
export type PeticionValida = {
  [M in Metodo]: { id: number; metodo: M; params: ParamsDe<M> };
}[Metodo];

export type ResultadoPeticion =
  | { ok: true; peticion: PeticionValida }
  | { ok: false; id: number; codigo: Extract<CodigoError, "NO_SOPORTADO" | "PARAMS_INVALIDOS">; mensaje: string };

/**
 * Si el método existe y sus params son válidos. A diferencia de un sobre roto,
 * esto sí se contesta: el `id` ya se conoce y la mini app merece saber qué
 * falló, sobre todo un SDK más nuevo que llama a un método que esta anfitriona
 * no conoce todavía.
 *
 * No decide permisos: el alcance (`alcanceRequerido`) y la regla de acceso
 * los aplica el despachador con datos de la base.
 */
export function validarPeticion(peticion: Peticion): ResultadoPeticion {
  if (!esMetodo(peticion.metodo)) {
    return {
      ok: false,
      id: peticion.id,
      codigo: "NO_SOPORTADO",
      mensaje: `Esta anfitriona no conoce el método ${peticion.metodo}.`,
    };
  }
  const metodo = peticion.metodo;
  const params = validarParams(metodo, peticion.params);
  if (!params.ok) {
    return { ok: false, id: peticion.id, codigo: "PARAMS_INVALIDOS", mensaje: params.mensaje };
  }
  return {
    ok: true,
    peticion: { id: peticion.id, metodo, params: params.valor } as PeticionValida,
  };
}

/** El nonce de una carga: 16 bytes aleatorios en base64url. */
export function generarNonce(): string {
  return generarIdAleatorio();
}
