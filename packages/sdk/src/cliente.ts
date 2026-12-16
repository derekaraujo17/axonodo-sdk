import {
  crearHola,
  crearListo,
  crearPeticion,
  esCodigoError,
  esperaAlUsuario,
  EVENTOS,
  generarIdAleatorio,
  leerDatosEvento,
  leerMensajeDeAnfitriona,
  validarParams,
  validarResultado,
  type Alcance,
  type DatosEvento,
  type InfoInicio,
  type Metodo,
  type NombreEvento,
  type ParamsAbrirEnlace,
  type ParamsAbrirMiniApp,
  type ParamsCompartir,
  type ParamsDe,
  type ParamsEscanearQR,
  type ResultadoAlcances,
  type ResultadoCompartir,
  type ResultadoDe,
  type ResultadoEscanearQR,
  type ParamsVincular,
  type ResultadoLogin,
} from "@axonodo/protocolo";
import { crearCanal } from "./canal";
import { ErrorAxonodo } from "./errores";
import { VERSION_SDK } from "./version";

/** Cada cuánto se repite el `hola` mientras la anfitriona no contesta. */
export const INTERVALO_HOLA_MS = 250;
/** Cuánto se espera el `inicio` antes de rendirse. */
export const LIMITE_SALUDO_MS = 10_000;
/** Cuánto se espera una respuesta… */
export const LIMITE_PETICION_MS = 10_000;
/** …y cuánto si el método abre un diálogo y espera al usuario. */
export const LIMITE_CON_USUARIO_MS = 60_000;

export interface OpcionesCliente {
  /**
   * El origen de la anfitriona, sin ruta: `https://…` (o `http://localhost:<puerto>`
   * para una anfitriona local). Obligatorio: todavía no hay un dominio
   * definitivo que poner por omisión, y una app que se prueba en develop y en
   * producción crea un cliente por entorno.
   */
  origenAnfitriona: string;
  /** La ventana de la mini app. Por omisión, `window`; existe para las pruebas. */
  ventana?: Window;
}

export interface Cliente {
  /**
   * Se cumple cuando la anfitriona contestó el saludo, con lo que la mini app
   * sabe de sí misma. Se rechaza con TIEMPO_AGOTADO si no contesta en 10 s, y
   * con NO_SOPORTADO si la página no está dentro de la anfitriona. No hace
   * falta esperarla antes de llamar a un método: cada uno la espera.
   */
  readonly listo: Promise<InfoInicio>;
  /** El código para que tu backend lo canjee. Muestra el consentimiento si falta. */
  login(): Promise<ResultadoLogin>;
  /**
   * Para apps con usuarios propios: después de tu login, enlaza esa cuenta con
   * la persona en esta comunidad. La anfitriona siempre pregunta; el código se
   * canjea igual que el de `login()` y el canje dice `vinculado: true`.
   */
  vincular(opciones?: ParamsVincular): Promise<ResultadoLogin>;
  obtenerAlcances(): Promise<ResultadoAlcances>;
  /** Solo alcances que declara la versión cargada. Devuelve todos los otorgados después. */
  solicitarAlcances(alcances: Alcance[]): Promise<ResultadoAlcances>;
  escanearQR(opciones?: ParamsEscanearQR): Promise<ResultadoEscanearQR>;
  permitirNotificaciones(): Promise<void>;
  compartir(datos: ParamsCompartir): Promise<ResultadoCompartir>;
  abrirMiniApp(destino: ParamsAbrirMiniApp): Promise<void>;
  abrirEnlace(destino: ParamsAbrirEnlace): Promise<void>;
  cerrar(): Promise<void>;
  /** Hasta 40 caracteres de texto plano; vacío lo quita. */
  establecerTitulo(texto: string): Promise<void>;
  /** Escucha un evento de la anfitriona; devuelve cómo dejar de escucharlo. */
  escuchar<E extends NombreEvento>(nombre: E, oyente: (datos: DatosEvento[E]) => void): () => void;
  /** Deja de escuchar y rechaza lo pendiente. Para desmontar la app sin recargar. */
  desconectar(): void;
}

interface Pendiente {
  metodo: Metodo;
  resolver: (resultado: unknown) => void;
  rechazar: (error: ErrorAxonodo) => void;
  temporizador: ReturnType<typeof setTimeout>;
}

/**
 * Crea el cliente y saluda de inmediato. Una mini app crea uno solo al
 * arrancar: cada cliente es una carga para la anfitriona, y un segundo
 * invalidaría el nonce del primero.
 */
export function crearCliente(opciones: OpcionesCliente): Cliente {
  // Comprobado en ejecución también: desde la versión IIFE se llama sin tipos.
  if (typeof opciones?.origenAnfitriona !== "string") {
    throw new TypeError("Falta origenAnfitriona: el origen de la anfitriona donde corre la app.");
  }
  const origen = leerOrigen(opciones.origenAnfitriona);
  const ventana = opciones.ventana ?? window;
  const canal = crearCanal(origen, ventana);

  let estado: "saludando" | "conectado" | "fallido" | "desconectado" = "saludando";
  let nonce: string | null = null;
  let siguienteId = 1;
  const pendientes = new Map<number, Pendiente>();
  const oyentes: { [E in NombreEvento]: Set<(datos: DatosEvento[E]) => void> } = {
    visible: new Set(),
    oculta: new Set(),
    tema: new Set(),
  };

  let cumplirListo!: (info: InfoInicio) => void;
  let fallarListo!: (error: ErrorAxonodo) => void;
  const listo = new Promise<InfoInicio>((cumplir, fallar) => {
    cumplirListo = cumplir;
    fallarListo = fallar;
  });
  // Marcada como atendida: una app que nunca espera `listo` no debe ver un
  // "unhandled rejection" en consola. Quien sí la espera recibe el error igual.
  listo.catch(() => {});

  let reintentos: ReturnType<typeof setInterval> | undefined;
  let limiteSaludo: ReturnType<typeof setTimeout> | undefined;
  let dejarDeEscuchar = () => {};

  const terminarSaludo = () => {
    clearInterval(reintentos);
    clearTimeout(limiteSaludo);
  };

  const alRecibir = (datos: unknown) => {
    const mensaje = leerMensajeDeAnfitriona(datos);
    if (!mensaje) return;

    if (mensaje.tipo === "inicio") {
      // Los reintentos del hola reciben más de un inicio, todos con el mismo
      // nonce (`atenderHola`): basta el primero.
      if (estado !== "saludando") return;
      terminarSaludo();
      estado = "conectado";
      nonce = mensaje.nonce;
      canal?.enviar(crearListo(mensaje.nonce));
      cumplirListo({
        miniAppId: mensaje.miniAppId,
        comunidad: mensaje.comunidad,
        abiertaDesde: mensaje.abiertaDesde ?? null,
        tema: mensaje.tema,
        version: mensaje.version,
        modo: mensaje.modo,
      });
      return;
    }

    if (estado !== "conectado") return;

    if (mensaje.tipo === "respuesta") {
      const pendiente = pendientes.get(mensaje.id);
      // Sin pendiente: ya venció, o el id no es nuestro. Se ignora.
      if (!pendiente) return;
      pendientes.delete(mensaje.id);
      clearTimeout(pendiente.temporizador);
      if (mensaje.ok) {
        const resultado = validarResultado(pendiente.metodo, mensaje.resultado);
        if (resultado.ok) pendiente.resolver(resultado.valor);
        else pendiente.rechazar(new ErrorAxonodo("INTERNO", resultado.mensaje));
      } else {
        const { codigo, mensaje: texto } = mensaje.error;
        pendiente.rechazar(new ErrorAxonodo(esCodigoError(codigo) ? codigo : "INTERNO", texto));
      }
      return;
    }

    emitir(mensaje.nombre, mensaje.datos);
  };

  function emitir<E extends NombreEvento>(nombre: E, datos: unknown) {
    const leidos = leerDatosEvento(nombre, datos);
    if (!leidos.ok) return;
    // Copia: un oyente que se da de baja al recibir no salta al siguiente.
    for (const oyente of [...oyentes[nombre]]) {
      try {
        oyente(leidos.datos);
      } catch (error) {
        // Que el error de un oyente no le quite el evento a los demás, pero
        // que tampoco se pierda: sale como error sin atrapar, en consola.
        setTimeout(() => {
          throw error;
        });
      }
    }
  }

  if (!canal) {
    estado = "fallido";
    fallarListo(
      new ErrorAxonodo(
        "NO_SOPORTADO",
        "La mini app no está dentro de la anfitriona: ábrela desde su página en la plataforma.",
      ),
    );
  } else {
    dejarDeEscuchar = canal.escuchar(alRecibir);
    // El mismo id en todos los reintentos: así la anfitriona sabe que es el
    // mismo documento y no le cambia el nonce.
    const hola = crearHola(VERSION_SDK, generarIdAleatorio());
    const saludar = () => canal.enviar(hola);
    saludar();
    reintentos = setInterval(saludar, INTERVALO_HOLA_MS);
    limiteSaludo = setTimeout(() => {
      if (estado !== "saludando") return;
      terminarSaludo();
      dejarDeEscuchar();
      estado = "fallido";
      fallarListo(
        new ErrorAxonodo(
          "TIEMPO_AGOTADO",
          `La anfitriona (${origen}) no contestó el saludo en ${LIMITE_SALUDO_MS / 1000} s. ` +
            "Revisa que origenAnfitriona sea el del entorno donde abriste la app.",
        ),
      );
    }, LIMITE_SALUDO_MS);
  }

  async function llamar<M extends Metodo>(metodo: M, params: ParamsDe<M>): Promise<ResultadoDe<M>> {
    // Antes de esperar a la anfitriona: un error de quien llama se avisa ya,
    // aunque el saludo no haya terminado.
    const validos = validarParams(metodo, params);
    if (!validos.ok) throw new ErrorAxonodo("PARAMS_INVALIDOS", validos.mensaje);

    await listo;
    if (estado !== "conectado" || !canal || nonce === null) throw errorDesconectado();

    const id = siguienteId++;
    const limite = esperaAlUsuario(metodo) ? LIMITE_CON_USUARIO_MS : LIMITE_PETICION_MS;
    const vigente = nonce;
    return new Promise<ResultadoDe<M>>((resolver, rechazar) => {
      const temporizador = setTimeout(() => {
        pendientes.delete(id);
        rechazar(
          new ErrorAxonodo("TIEMPO_AGOTADO", `La anfitriona no respondió ${metodo} en ${limite / 1000} s.`),
        );
      }, limite);
      pendientes.set(id, {
        metodo,
        resolver: resolver as (resultado: unknown) => void,
        rechazar,
        temporizador,
      });
      canal.enviar(crearPeticion(id, vigente, metodo, validos.valor));
    });
  }

  return {
    listo,
    login: () => llamar("login", undefined),
    vincular: (opcionesVinculo) => llamar("vincular", opcionesVinculo),
    obtenerAlcances: () => llamar("obtenerAlcances", undefined),
    solicitarAlcances: (alcances) => llamar("solicitarAlcances", { alcances }),
    escanearQR: (opcionesQR) => llamar("escanearQR", opcionesQR),
    permitirNotificaciones: async () => {
      await llamar("permitirNotificaciones", undefined);
    },
    compartir: (datos) => llamar("compartir", datos),
    abrirMiniApp: async (destino) => {
      await llamar("abrirMiniApp", destino);
    },
    abrirEnlace: async (destino) => {
      await llamar("abrirEnlace", destino);
    },
    cerrar: async () => {
      await llamar("cerrar", undefined);
    },
    establecerTitulo: async (texto) => {
      await llamar("establecerTitulo", { texto });
    },
    escuchar(nombre, oyente) {
      if (!(EVENTOS as readonly string[]).includes(nombre)) {
        throw new TypeError(`No hay un evento llamado ${String(nombre)}.`);
      }
      const conjunto = oyentes[nombre] as Set<typeof oyente>;
      conjunto.add(oyente);
      return () => {
        conjunto.delete(oyente);
      };
    },
    desconectar() {
      if (estado === "desconectado") return;
      const antes = estado;
      estado = "desconectado";
      terminarSaludo();
      dejarDeEscuchar();
      const error = errorDesconectado();
      if (antes === "saludando") fallarListo(error);
      for (const pendiente of pendientes.values()) {
        clearTimeout(pendiente.temporizador);
        pendiente.rechazar(error);
      }
      pendientes.clear();
    },
  };
}

function errorDesconectado(): ErrorAxonodo {
  return new ErrorAxonodo("INTERNO", "El cliente está desconectado: crea otro con crearCliente().");
}

/**
 * El origen de la anfitriona, normalizado. Falla al crear el cliente, no diez
 * segundos después: con un origen mal escrito el navegador descarta los
 * mensajes en silencio y el único síntoma sería el TIEMPO_AGOTADO del saludo.
 */
function leerOrigen(texto: string): string {
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new TypeError(`origenAnfitriona no es una URL: ${texto}`);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new TypeError(
      `origenAnfitriona debe ser https:// (o http://localhost para una anfitriona local): ${texto}`,
    );
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    throw new TypeError(`origenAnfitriona es solo el origen, sin ruta: ${url.origin}`);
  }
  return url.origin;
}
