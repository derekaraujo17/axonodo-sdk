import * as z from "zod/mini";
import { esUrlExternaSegura, LARGO_MAXIMO_URL } from "./enlaces";
import { esRutaRelativaSegura } from "./rutas";
import { esSlug } from "./slug";
import {
  ALCANCES,
  type Alcance,
  type Metodo,
  type ParamsDe,
  type ResultadoDe,
} from "./tipos";

/**
 * Los métodos del SDK: qué parámetros llevan, qué devuelven, qué
 * alcance exigen y si esperan al usuario. Es la única tabla: el SDK valida
 * con ella antes de mandar y la anfitriona vuelve a validar al recibir.
 *
 * Los esquemas usan `zod/mini` porque el SDK los empaqueta y cada kilobyte lo
 * paga el tercero. Los mensajes de error van escritos aquí porque `zod/mini`
 * no trae textos (dice "Invalid input" para todo).
 */

const SIN_CONTROL = "no puede llevar saltos de línea ni caracteres de control";

function sinCaracteresDeControl(texto: string): boolean {
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return true;
}

/** Texto de una línea para la interfaz de la anfitriona (títulos). */
function linea(minimo: number, maximo: number) {
  return z.string().check(
    z.minLength(minimo, { error: "no puede ir vacío" }),
    z.maxLength(maximo, { error: `admite hasta ${maximo} caracteres` }),
    z.refine(sinCaracteresDeControl, { error: SIN_CONTROL }),
  );
}

/**
 * Las marcas de dirección (U+202E y compañía) voltean el texto en pantalla:
 * "moc.liamg@ana" se vería como otra cuenta. La anfitriona enseña la cuenta
 * que manda la app, así que no se aceptan.
 */
function sinMarcasDeDireccion(texto: string): boolean {
  return !/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(texto);
}

const ruta = z.string().check(
  z.refine(esRutaRelativaSegura, {
    error: "debe empezar con una sola / y no llevar \\ ni caracteres de control",
  }),
);

const alcances = z.array(z.enum(ALCANCES)).check(
  z.minLength(1, { error: "pide al menos un alcance" }),
  z.refine((lista) => new Set(lista).size === lista.length, { error: "repite alcances" }),
);

const sinParams = z.undefined();
const sinResultado = z.null();
const resultadoAlcances = z.object({ alcances: z.array(z.enum(ALCANCES)) });

interface Definicion<M extends Metodo> {
  params: z.ZodMiniType<ParamsDe<M>>;
  resultado: z.ZodMiniType<ResultadoDe<M>>;
  /** El alcance que la versión debe declarar y el usuario consentir. */
  alcance: Alcance | null;
  /** Abre un diálogo de la anfitriona: el SDK le da 60 s en vez de 10. */
  esperaAlUsuario: boolean;
}

export const DEFINICION_METODOS = {
  login: {
    params: sinParams,
    resultado: z.object({ codigo: z.string().check(z.minLength(1)) }),
    alcance: null,
    esperaAlUsuario: true,
  },
  // Para apps con usuarios propios: después de su login,
  // enlaza esa cuenta con la persona en esta comunidad. Siempre pregunta.
  vincular: {
    params: z.optional(
      z.object({
        cuenta: z.optional(
          linea(1, 80).check(z.refine(sinMarcasDeDireccion, { error: "no puede llevar marcas de dirección" })),
        ),
      }),
    ),
    resultado: z.object({ codigo: z.string().check(z.minLength(1)) }),
    alcance: null,
    esperaAlUsuario: true,
  },
  obtenerAlcances: {
    params: sinParams,
    resultado: resultadoAlcances,
    alcance: null,
    esperaAlUsuario: false,
  },
  // El plan original no la ponía entre las de 60 s, pero muestra el mismo diálogo de
  // consentimiento que `login`: con 10 s fallaría mientras el usuario lee.
  solicitarAlcances: {
    params: z.object({ alcances }),
    resultado: resultadoAlcances,
    alcance: null,
    esperaAlUsuario: true,
  },
  escanearQR: {
    params: z.optional(z.object({ titulo: z.optional(linea(1, 60)) })),
    resultado: z.object({ texto: z.string() }),
    alcance: "CAMARA_QR",
    esperaAlUsuario: true,
  },
  permitirNotificaciones: {
    params: sinParams,
    resultado: sinResultado,
    alcance: "NOTIFICACIONES",
    esperaAlUsuario: true,
  },
  compartir: {
    params: z.object({
      titulo: linea(1, 100),
      texto: z.string().check(
        z.minLength(1, { error: "no puede ir vacío" }),
        z.maxLength(500, { error: "admite hasta 500 caracteres" }),
      ),
      ruta: z.optional(ruta),
    }),
    resultado: z.object({ via: z.enum(["nativo", "portapapeles"]) }),
    alcance: null,
    esperaAlUsuario: true,
  },
  abrirMiniApp: {
    params: z.object({
      slug: z.string().check(
        z.refine(esSlug, {
          error: "debe tener de 3 a 40 minúsculas, números y guiones entre ellos",
        }),
      ),
      ruta: z.optional(ruta),
    }),
    resultado: sinResultado,
    alcance: null,
    esperaAlUsuario: false,
  },
  abrirEnlace: {
    params: z.object({
      url: z.string().check(
        z.refine(esUrlExternaSegura, {
          error: `debe ser una URL https:// sin usuario ni contraseña, de hasta ${LARGO_MAXIMO_URL} caracteres`,
        }),
      ),
    }),
    resultado: sinResultado,
    alcance: null,
    esperaAlUsuario: true,
  },
  cerrar: {
    params: sinParams,
    resultado: sinResultado,
    alcance: null,
    esperaAlUsuario: false,
  },
  establecerTitulo: {
    // Vacío vale: así la mini app quita el subtítulo que puso.
    params: z.object({ texto: linea(0, 40) }),
    resultado: sinResultado,
    alcance: null,
    esperaAlUsuario: false,
  },
} satisfies { [M in Metodo]: Definicion<M> };

export const METODOS = Object.keys(DEFINICION_METODOS) as Metodo[];

export function esMetodo(nombre: string): nombre is Metodo {
  // `hasOwn` y no `in`: "constructor" o "__proto__" no son métodos del SDK.
  return Object.hasOwn(DEFINICION_METODOS, nombre);
}

export function alcanceRequerido(metodo: Metodo): Alcance | null {
  return DEFINICION_METODOS[metodo].alcance;
}

export function esperaAlUsuario(metodo: Metodo): boolean {
  return DEFINICION_METODOS[metodo].esperaAlUsuario;
}

export type Validacion<T> = { ok: true; valor: T } | { ok: false; mensaje: string };

export function validarParams<M extends Metodo>(metodo: M, params: unknown): Validacion<ParamsDe<M>> {
  const esquema: z.ZodMiniType<ParamsDe<M>> = DEFINICION_METODOS[metodo].params;
  const r = esquema.safeParse(params);
  return r.success
    ? { ok: true, valor: r.data }
    : { ok: false, mensaje: `Parámetros inválidos en ${metodo}: ${describir(r.error)}` };
}

export function validarResultado<M extends Metodo>(
  metodo: M,
  resultado: unknown,
): Validacion<ResultadoDe<M>> {
  const esquema: z.ZodMiniType<ResultadoDe<M>> = DEFINICION_METODOS[metodo].resultado;
  const r = esquema.safeParse(resultado);
  return r.success
    ? { ok: true, valor: r.data }
    : { ok: false, mensaje: `La anfitriona respondió ${metodo} con otra forma: ${describir(r.error)}` };
}

const POR_CODIGO: Partial<Record<string, string>> = {
  invalid_type: "falta o tiene otro tipo",
  invalid_value: "no es un valor permitido",
  invalid_union: "no es un valor permitido",
};

interface ErrorDeEsquema {
  issues: ReadonlyArray<{ code: string; path: PropertyKey[]; message: string }>;
}

/** El primer problema, en español. Basta uno: quien llama corrige y vuelve a intentar. */
function describir(error: ErrorDeEsquema): string {
  const issue = error.issues[0];
  if (!issue) return "no son válidos";
  const donde = issue.path.length > 0 ? issue.path.map(String).join(".") : "params";
  // Los checks con texto propio son los de longitud y los `refine` de arriba.
  const propio = issue.code === "too_big" || issue.code === "too_small" || issue.code === "custom";
  const que = propio ? issue.message : (POR_CODIGO[issue.code] ?? "no es válido");
  return `${donde} ${que}`;
}
