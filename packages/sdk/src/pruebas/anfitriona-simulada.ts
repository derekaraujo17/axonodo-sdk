import {
  crearEvento,
  crearInicio,
  crearRespuestaError,
  crearRespuestaOk,
  type CodigoError,
  type DatosEvento,
  type InfoInicio,
  type Metodo,
  type NombreEvento,
  type ParamsDe,
  type ResultadoDe,
} from "@axonodo/protocolo";
import {
  atenderHola,
  cargaInicial,
  clasificarMensaje,
  validarPeticion,
  type EstadoCarga,
  type MotivoDescarte,
} from "@axonodo/protocolo/anfitriona";
import { vi } from "vitest";

/**
 * Una anfitriona de mentira para probar el SDK, hecha con las mismas piezas
 * puras que usará el contenedor de verdad (`@axonodo/protocolo/anfitriona`).
 *
 * La mini app corre en un iframe de jsdom y la anfitriona es la ventana de
 * arriba. jsdom no llena `origin` ni `source` en `postMessage`, así que el
 * envío se intercepta: lo que el SDK manda llega a `recibir`, y lo que la
 * anfitriona contesta se despacha en el iframe como un `MessageEvent` con el
 * origen y la fuente que pondría un navegador.
 *
 * Contesta en una microtarea, como un navegador (que nunca entrega un
 * `postMessage` en la misma pila), sin depender de los temporizadores falsos;
 * con `retrasoMs`, más tarde.
 */

export const ORIGEN_ANFITRIONA = "https://anfitriona.example";
export const ORIGEN_APP = "https://equipo-x.vercel.app";

/** Lo que devuelve un manejador para contestar con error. */
export class FalloSimulado {
  constructor(
    readonly codigo: CodigoError | string,
    readonly mensaje: string,
  ) {}
}

/** Lo que devuelve un manejador para no contestar nunca. */
export const SILENCIO = Symbol("silencio");

type Manejador<M extends Metodo> = (
  params: ParamsDe<M>,
) => ResultadoDe<M> | FalloSimulado | typeof SILENCIO | { crudo: unknown };

export class AnfitrionaSimulada {
  readonly iframe: HTMLIFrameElement;
  readonly ventanaApp: Window;
  /** Todo lo que el SDK mandó con el origen correcto, en orden. */
  readonly recibidos: unknown[] = [];
  /** Lo que el SDK mandó a otro origen: un navegador no lo entregaría. */
  readonly perdidos: unknown[] = [];
  readonly descartados: MotivoDescarte[] = [];
  carga: EstadoCarga = cargaInicial(ORIGEN_APP);
  info: InfoInicio = {
    miniAppId: "app-prueba",
    comunidad: { id: "comunidad-prueba", slug: "prueba", nombre: "Comunidad de prueba", verificada: false },
    abiertaDesde: null,
    tema: "claro",
    version: 1,
    modo: "desarrollo",
  };
  /** `false` simula una anfitriona que nunca contesta el saludo. */
  contestaHola = true;
  /** Cuántos `hola` ignora antes de contestar: una anfitriona que tarda en montar el contenedor. */
  holasPorIgnorar = 0;
  /**
   * Con más de 0, contesta tarde (con temporizador) en vez de en una
   * microtarea: más de 250 ms hace que los reintentos del `hola` se crucen.
   */
  retrasoMs = 0;
  listos = 0;
  private manejadores: { [M in Metodo]?: Manejador<M> } = {};

  constructor() {
    this.iframe = document.createElement("iframe");
    document.body.append(this.iframe);
    const ventanaApp = this.iframe.contentWindow;
    if (!ventanaApp) throw new Error("jsdom no creó la ventana del iframe");
    this.ventanaApp = ventanaApp;
    vi.spyOn(ventanaApp.parent, "postMessage").mockImplementation(((datos: unknown, destino: unknown) => {
      this.recibir(datos, destino);
    }) as Window["postMessage"]);
  }

  /** Qué contesta a cada método. Sin manejador, no contesta (el SDK verá TIEMPO_AGOTADO). */
  responder<M extends Metodo>(metodo: M, manejador: Manejador<M>): this {
    (this.manejadores as Record<Metodo, unknown>)[metodo] = manejador;
    return this;
  }

  /** Los mensajes recibidos de un tipo. */
  recibidosDeTipo(tipo: string): Array<Record<string, unknown>> {
    return this.recibidos.filter(
      (m): m is Record<string, unknown> =>
        typeof m === "object" && m !== null && (m as { tipo?: unknown }).tipo === tipo,
    );
  }

  /**
   * La ventana de arriba, que hace de anfitriona. Ojo: no es el `window`
   * global de Vitest, que en jsdom es otro objeto que el `parent` del iframe.
   */
  get ventanaAnfitriona(): Window {
    return this.ventanaApp.parent;
  }

  /** Despacha un mensaje en el iframe como lo haría el navegador. */
  enviarAlApp(
    datos: unknown,
    { origen = ORIGEN_ANFITRIONA, fuente }: { origen?: string; fuente?: Window | null } = {},
  ): void {
    // El `MessageEvent` del iframe y no el global: jsdom exige que el evento
    // sea de la misma ventana donde se despacha.
    const { MessageEvent: EventoDelIframe } = this.ventanaApp as Window & typeof globalThis;
    this.ventanaApp.dispatchEvent(
      new EventoDelIframe("message", {
        data: datos,
        origin: origen,
        source: fuente === undefined ? this.ventanaAnfitriona : fuente,
      }),
    );
  }

  emitir<E extends NombreEvento>(nombre: E, datos: DatosEvento[E]): void {
    this.enviarAlApp(crearEvento(nombre, datos));
  }

  desmontar(): void {
    this.iframe.remove();
    vi.restoreAllMocks();
  }

  private contestar(datos: unknown): void {
    if (this.retrasoMs > 0) setTimeout(() => this.enviarAlApp(datos), this.retrasoMs);
    else queueMicrotask(() => this.enviarAlApp(datos));
  }

  private recibir(datos: unknown, destino: unknown): void {
    if (destino !== ORIGEN_ANFITRIONA) {
      this.perdidos.push(datos);
      return;
    }
    this.recibidos.push(datos);

    const clasificacion = clasificarMensaje(
      { origen: ORIGEN_APP, vieneDelIframe: true, datos },
      this.carga,
    );
    if (!clasificacion.aceptado) {
      this.descartados.push(clasificacion.motivo);
      return;
    }
    const mensaje = clasificacion.mensaje;

    if (mensaje.tipo === "hola") {
      if (!this.contestaHola) return;
      if (this.holasPorIgnorar > 0) {
        this.holasPorIgnorar--;
        return;
      }
      const carga = atenderHola(this.carga, mensaje);
      this.carga = carga;
      this.contestar(crearInicio(carga.nonce, this.info));
      return;
    }

    if (mensaje.tipo === "listo") {
      this.listos++;
      return;
    }

    const validada = validarPeticion(mensaje);
    if (!validada.ok) {
      this.contestar(crearRespuestaError(validada.id, validada.codigo, validada.mensaje));
      return;
    }
    const { id, metodo, params } = validada.peticion;
    const manejador = this.manejadores[metodo] as Manejador<typeof metodo> | undefined;
    if (!manejador) return;
    const salida = manejador(params as never);
    if (salida === SILENCIO) return;
    if (salida instanceof FalloSimulado) {
      this.contestar({
        v: 1,
        tipo: "respuesta",
        id,
        ok: false,
        error: { codigo: salida.codigo, mensaje: salida.mensaje },
      });
      return;
    }
    if (salida !== null && typeof salida === "object" && "crudo" in salida) {
      this.contestar(salida.crudo);
      return;
    }
    this.contestar(crearRespuestaOk(id, salida));
  }
}
