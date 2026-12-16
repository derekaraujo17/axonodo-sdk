/**
 * Los tipos del protocolo, escritos a mano y no inferidos de los esquemas.
 *
 * El SDK publica un solo `axonodo.d.ts`. Si estos tipos salieran de
 * `z.output<…>`, ese archivo tendría que arrastrar los tipos de Zod enteros,
 * y el tercero ni siquiera instala Zod. `tipos.test.ts` comprueba que cada
 * esquema produce exactamente el tipo de aquí, así que no se pueden separar.
 */

export const VERSION_PROTOCOLO = 1;

export const ALCANCES = [
  "PERFIL_NOMBRE",
  "PERFIL_TIPO",
  "PERFIL_GRUPO",
  "PERFIL_CORREO",
  "NOTIFICACIONES",
  "CAMARA_QR",
] as const;
/** Lo que una mini app puede pedir. Igual que el enum `Alcance` de Prisma. */
export type Alcance = (typeof ALCANCES)[number];

export const CODIGOS_ERROR = [
  "PERMISO_DENEGADO",
  "USUARIO_CANCELO",
  "NO_AUTORIZADA",
  "NO_INTEGRANTE",
  "REQUISITO_PENDIENTE",
  "LIMITE",
  "PARAMS_INVALIDOS",
  "NO_SOPORTADO",
  "TIEMPO_AGOTADO",
  "INTERNO",
] as const;
export type CodigoError = (typeof CODIGOS_ERROR)[number];

export const TEMAS = ["claro", "oscuro"] as const;
/** El tema ya resuelto: la anfitriona traduce "sistema" antes de mandarlo. */
export type Tema = (typeof TEMAS)[number];

export const MODOS = ["publicada", "desarrollo", "revision"] as const;
export type Modo = (typeof MODOS)[number];

export const EVENTOS = ["visible", "oculta", "tema"] as const;
export type NombreEvento = (typeof EVENTOS)[number];

export interface DatosEvento {
  visible: undefined;
  oculta: undefined;
  tema: { tema: Tema };
}

/**
 * La comunidad desde la que se abrió la mini app. La app separa sus datos
 * por `id`: la misma persona tiene otro `openid` en otra comunidad.
 */
export interface ComunidadInicio {
  id: string;
  slug: string;
  nombre: string;
  /** Si la comunidad verificó algún dominio. Una sin verificar puede fingirse otra. */
  verificada: boolean;
}

/**
 * Una subcomunidad (un departamento dentro de la comunidad). La identidad no
 * cambia por ella: el `openid` y `comunidad` siempre son de la comunidad raíz.
 */
export interface SubcomunidadInicio {
  id: string;
  slug: string;
  nombre: string;
}

/** Lo que la mini app sabe de sí misma al arrancar. */
export interface InfoInicio {
  miniAppId: string;
  /** La comunidad raíz: la institución. La app separa sus datos por su `id`. */
  comunidad: ComunidadInicio;
  /**
   * La subcomunidad desde la que se abrió la app, o `null` si se abrió desde la
   * raíz. Falta con una anfitriona anterior a las subcomunidades.
   */
  abiertaDesde?: SubcomunidadInicio | null;
  tema: Tema;
  /** El número de la `VersionMiniApp` cargada. */
  version: number;
  modo: Modo;
}

// ── Sobres ────────────────────────────────────────────────────────────

export interface Hola {
  v: 1;
  tipo: "hola";
  /** Versión del SDK que saluda. */
  sdk: string;
  /**
   * Id aleatorio del documento que saluda; el mismo en todos sus reintentos.
   * Así la anfitriona distingue un reintento (mismo nonce) de una carga nueva
   * (nonce nuevo). Sin él, dos `hola` que se cruzan con una anfitriona lenta
   * dejaban al SDK con un nonce que la anfitriona ya había invalidado.
   */
  carga: string;
}

export interface Inicio extends InfoInicio {
  v: 1;
  tipo: "inicio";
  nonce: string;
}

export interface Listo {
  v: 1;
  tipo: "listo";
  nonce: string;
}

export interface Peticion {
  v: 1;
  tipo: "peticion";
  id: number;
  nonce: string;
  /** Texto y no `Metodo`: un método desconocido se contesta con NO_SOPORTADO, no se descarta. */
  metodo: string;
  params?: unknown;
}

export interface RespuestaOk {
  v: 1;
  tipo: "respuesta";
  id: number;
  ok: true;
  resultado: unknown;
}

export interface RespuestaError {
  v: 1;
  tipo: "respuesta";
  id: number;
  ok: false;
  /** `codigo` es texto: un SDK viejo que recibe un código nuevo lo trata como INTERNO. */
  error: { codigo: string; mensaje: string };
}

export type Respuesta = RespuestaOk | RespuestaError;

export interface Evento {
  v: 1;
  tipo: "evento";
  nombre: NombreEvento;
  datos?: unknown;
}

export type MensajeDelSdk = Hola | Listo | Peticion;
export type MensajeDeAnfitriona = Inicio | Respuesta | Evento;

// ── Métodos ───────────────────────────────────────────────────────────

export interface ResultadoLogin {
  /** De un solo uso y válido 60 s. El backend del tercero lo canjea. */
  codigo: string;
}

export interface ResultadoAlcances {
  alcances: Alcance[];
}

export interface ParamsVincular {
  /**
   * Cómo se llama la cuenta de la persona en tu app ("ana@empresa.com"), para
   * que el diálogo de la anfitriona lo enseñe. Una línea, hasta 80. Opcional.
   */
  cuenta?: string;
}

export interface ParamsSolicitarAlcances {
  alcances: Alcance[];
}

export interface ParamsEscanearQR {
  titulo?: string;
}

export interface ResultadoEscanearQR {
  texto: string;
}

export interface ParamsCompartir {
  titulo: string;
  texto: string;
  /** Ruta dentro de la mini app; el enlace queda como `/c/<comunidad>/a/<slug><ruta>`. */
  ruta?: string;
}

export interface ResultadoCompartir {
  /** "nativo" si salió el menú de compartir; "portapapeles" si se copió el enlace. */
  via: "nativo" | "portapapeles";
}

export interface ParamsAbrirMiniApp {
  slug: string;
  ruta?: string;
}

export interface ParamsAbrirEnlace {
  url: string;
}

export interface ParamsEstablecerTitulo {
  texto: string;
}

/**
 * Cada método con sus parámetros y su resultado. `undefined` en params: no
 * lleva. `null` en resultado: no devuelve nada (el SDK lo expone como `void`).
 */
export interface Metodos {
  login: { params: undefined; resultado: ResultadoLogin };
  vincular: { params: ParamsVincular | undefined; resultado: ResultadoLogin };
  obtenerAlcances: { params: undefined; resultado: ResultadoAlcances };
  solicitarAlcances: { params: ParamsSolicitarAlcances; resultado: ResultadoAlcances };
  escanearQR: { params: ParamsEscanearQR | undefined; resultado: ResultadoEscanearQR };
  permitirNotificaciones: { params: undefined; resultado: null };
  compartir: { params: ParamsCompartir; resultado: ResultadoCompartir };
  abrirMiniApp: { params: ParamsAbrirMiniApp; resultado: null };
  abrirEnlace: { params: ParamsAbrirEnlace; resultado: null };
  cerrar: { params: undefined; resultado: null };
  establecerTitulo: { params: ParamsEstablecerTitulo; resultado: null };
}

export type Metodo = keyof Metodos;
export type ParamsDe<M extends Metodo> = Metodos[M]["params"];
export type ResultadoDe<M extends Metodo> = Metodos[M]["resultado"];
