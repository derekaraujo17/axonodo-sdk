import { crearInicio, crearRespuestaOk, generarIdAleatorio } from "@axonodo/protocolo";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  crearCliente,
  INTERVALO_HOLA_MS,
  LIMITE_CON_USUARIO_MS,
  LIMITE_PETICION_MS,
  LIMITE_SALUDO_MS,
  type Cliente,
  type OpcionesCliente,
} from "./cliente";
import { ErrorAxonodo, esErrorAxonodo } from "./errores";
import {
  AnfitrionaSimulada,
  FalloSimulado,
  ORIGEN_ANFITRIONA,
  SILENCIO,
} from "./pruebas/anfitriona-simulada";
import { VERSION_SDK } from "./version";

let anfitriona: AnfitrionaSimulada;
const clientes: Cliente[] = [];

function conectar(opciones: Partial<OpcionesCliente> = {}): Cliente {
  const cliente = crearCliente({
    origenAnfitriona: ORIGEN_ANFITRIONA,
    ventana: anfitriona.ventanaApp,
    ...opciones,
  });
  clientes.push(cliente);
  return cliente;
}

/** El error con que falla la promesa. Se engancha al llamarla, antes de mover el reloj. */
async function fallo(promesa: Promise<unknown>): Promise<ErrorAxonodo> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof ErrorAxonodo) return error;
    throw error;
  }
  throw new Error("La promesa se cumplió y se esperaba que fallara");
}

/** Para saber si una promesa sigue pendiente sin esperarla. */
function seguir(promesa: Promise<unknown>) {
  const estado = { valor: "pendiente" as "pendiente" | "cumplida" | "rechazada" };
  promesa.then(
    () => (estado.valor = "cumplida"),
    () => (estado.valor = "rechazada"),
  );
  return estado;
}

const peticiones = () => anfitriona.recibidosDeTipo("peticion");

beforeEach(() => {
  vi.useFakeTimers();
  anfitriona = new AnfitrionaSimulada();
});

afterEach(() => {
  for (const cliente of clientes.splice(0)) cliente.desconectar();
  anfitriona.desmontar();
  vi.useRealTimers();
});

describe("el saludo", () => {
  it("saluda de inmediato y reintenta cada 250 ms hasta recibir inicio", async () => {
    anfitriona.holasPorIgnorar = 3;
    const cliente = conectar();
    expect(anfitriona.recibidosDeTipo("hola")).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS * 3);
    await expect(cliente.listo).resolves.toEqual(anfitriona.info);

    const holas = anfitriona.recibidosDeTipo("hola");
    expect(holas).toHaveLength(4);
    expect(holas[0]).toMatchObject({ v: 1, sdk: VERSION_SDK });
    expect(new Set(holas.map((h) => h.carga)).size).toBe(1);

    // Ya no saluda, y confirmó con el nonce que recibió.
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS * 10);
    expect(anfitriona.recibidosDeTipo("hola")).toHaveLength(4);
    expect(anfitriona.recibidosDeTipo("listo")).toEqual([
      { v: 1, tipo: "listo", nonce: anfitriona.carga.nonce },
    ]);
    expect(anfitriona.listos).toBe(1);
  });

  it("funciona con una anfitriona lenta cuyos inicio se cruzan con los reintentos", async () => {
    // Tres hola salen antes de que llegue el primer inicio. Con un nonce nuevo
    // por hola, el SDK se quedaría con el primero y la anfitriona solo
    // aceptaría el tercero.
    anfitriona.retrasoMs = INTERVALO_HOLA_MS * 2 + 100;
    anfitriona.responder("cerrar", () => null);
    const cliente = conectar();

    await vi.advanceTimersByTimeAsync(anfitriona.retrasoMs);
    await cliente.listo;
    expect(anfitriona.recibidosDeTipo("hola").length).toBeGreaterThanOrEqual(3);

    const cierre = cliente.cerrar();
    await vi.advanceTimersByTimeAsync(anfitriona.retrasoMs);
    await expect(cierre).resolves.toBeUndefined();
    expect(anfitriona.descartados).toEqual([]);
  });

  it("se rinde a los 10 s con TIEMPO_AGOTADO y deja de saludar", async () => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const error = fallo(cliente.listo);

    await vi.advanceTimersByTimeAsync(LIMITE_SALUDO_MS);
    expect((await error).codigo).toBe("TIEMPO_AGOTADO");
    const holas = anfitriona.recibidosDeTipo("hola").length;
    expect(holas).toBeGreaterThanOrEqual(LIMITE_SALUDO_MS / INTERVALO_HOLA_MS);

    await vi.advanceTimersByTimeAsync(LIMITE_SALUDO_MS);
    expect(anfitriona.recibidosDeTipo("hola")).toHaveLength(holas);
    // Y los métodos fallan igual, sin mandar nada.
    expect((await fallo(cliente.cerrar())).codigo).toBe("TIEMPO_AGOTADO");
    expect(peticiones()).toHaveLength(0);
  });

  it("ignora un inicio que no viene de la anfitriona", async () => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const listo = seguir(cliente.listo);
    const falso = crearInicio(generarIdAleatorio(), {
      miniAppId: "intrusa",
      comunidad: { id: "otra", slug: "otra", nombre: "Otra", verificada: true },
      tema: "oscuro",
      version: 9,
      modo: "publicada",
    });

    anfitriona.enviarAlApp(falso, { origen: "https://intruso.example" });
    anfitriona.enviarAlApp(falso, { fuente: anfitriona.ventanaApp });
    anfitriona.enviarAlApp(falso, { fuente: null });
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS * 2);
    expect(listo.valor).toBe("pendiente");

    anfitriona.contestaHola = true;
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS);
    await expect(cliente.listo).resolves.toEqual(anfitriona.info);
  });

  it("ignora lo que no pasa el esquema", async () => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const listo = seguir(cliente.listo);
    for (const basura of [
      "inicio",
      null,
      42,
      { v: 2, tipo: "inicio" },
      { ...crearInicio(generarIdAleatorio(), anfitriona.info), tema: "sistema" },
    ]) {
      anfitriona.enviarAlApp(basura);
    }
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS);
    expect(listo.valor).toBe("pendiente");
  });

  it("manda siempre al origen de la anfitriona, nunca a '*'", async () => {
    anfitriona.responder("cerrar", () => null);
    const cliente = conectar();
    await cliente.cerrar();
    const destinos = vi.mocked(anfitriona.ventanaApp.parent.postMessage).mock.calls.map((c) => c[1]);
    expect(destinos.length).toBeGreaterThanOrEqual(3);
    expect(new Set(destinos)).toEqual(new Set([ORIGEN_ANFITRIONA]));
  });

  it("fuera de un iframe falla de inmediato con NO_SOPORTADO, sin saludar", async () => {
    const cliente = conectar({ ventana: anfitriona.ventanaAnfitriona });
    expect((await fallo(cliente.listo)).codigo).toBe("NO_SOPORTADO");
    expect((await fallo(cliente.login())).codigo).toBe("NO_SOPORTADO");
    expect(anfitriona.recibidos).toHaveLength(0);
  });
});

describe("las peticiones", () => {
  it("van con el nonce vigente y se cumplen con el resultado", async () => {
    anfitriona.responder("login", () => ({ codigo: "codigo-de-prueba" }));
    const cliente = conectar();

    await expect(cliente.login()).resolves.toEqual({ codigo: "codigo-de-prueba" });
    const [peticion] = peticiones();
    expect(peticion).toEqual({ v: 1, tipo: "peticion", id: 1, nonce: anfitriona.carga.nonce, metodo: "login" });
  });

  it("no hace falta esperar listo: lo pedido antes sale después del saludo", async () => {
    anfitriona.holasPorIgnorar = 2;
    anfitriona.responder("establecerTitulo", () => null);
    const cliente = conectar();

    const titulo = cliente.establecerTitulo("Horarios");
    await Promise.resolve();
    expect(peticiones()).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS * 2);
    await expect(titulo).resolves.toBeUndefined();
    expect(peticiones()).toEqual([
      expect.objectContaining({ metodo: "establecerTitulo", params: { texto: "Horarios" } }),
    ]);
  });

  it("correlaciona por id aunque las respuestas lleguen en otro orden", async () => {
    anfitriona.responder("obtenerAlcances", () => SILENCIO).responder("login", () => SILENCIO);
    const cliente = conectar();
    const alcances = cliente.obtenerAlcances();
    const login = cliente.login();
    await vi.advanceTimersByTimeAsync(0);
    const [primera, segunda] = peticiones();

    anfitriona.enviarAlApp(crearRespuestaOk(Number(segunda?.id), { codigo: "del-login" }));
    anfitriona.enviarAlApp(crearRespuestaOk(Number(primera?.id), { alcances: ["PERFIL_NOMBRE"] }));
    await expect(alcances).resolves.toEqual({ alcances: ["PERFIL_NOMBRE"] });
    await expect(login).resolves.toEqual({ codigo: "del-login" });
  });

  it("ignora respuestas de otro origen, de otra ventana o con un id ajeno", async () => {
    anfitriona.responder("login", () => SILENCIO);
    const cliente = conectar();
    const login = cliente.login();
    const estado = seguir(login);
    await vi.advanceTimersByTimeAsync(0);
    const id = Number(peticiones()[0]?.id);

    anfitriona.enviarAlApp(crearRespuestaOk(id, { codigo: "falso" }), { origen: "https://intruso.example" });
    anfitriona.enviarAlApp(crearRespuestaOk(id, { codigo: "falso" }), { fuente: anfitriona.ventanaApp });
    anfitriona.enviarAlApp(crearRespuestaOk(id + 99, { codigo: "ajeno" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(estado.valor).toBe("pendiente");

    anfitriona.enviarAlApp(crearRespuestaOk(id, { codigo: "bueno" }));
    await expect(login).resolves.toEqual({ codigo: "bueno" });
  });

  it("falla con el error tipado que manda la anfitriona", async () => {
    anfitriona.responder("login", () => new FalloSimulado("REQUISITO_PENDIENTE", "Verifica tu credencial."));
    const cliente = conectar();

    const error = await fallo(cliente.login());
    expect(esErrorAxonodo(error)).toBe(true);
    expect(error.name).toBe("ErrorAxonodo");
    expect(error.codigo).toBe("REQUISITO_PENDIENTE");
    expect(error.message).toBe("Verifica tu credencial.");
  });

  it("trata como INTERNO un código de error que no conoce", async () => {
    anfitriona.responder("cerrar", () => new FalloSimulado("CODIGO_DEL_FUTURO", "Algo nuevo."));
    const cliente = conectar();
    const error = await fallo(cliente.cerrar());
    expect(error.codigo).toBe("INTERNO");
    expect(error.message).toBe("Algo nuevo.");
  });

  it("falla con INTERNO si el resultado no tiene la forma del método", async () => {
    anfitriona.responder("login", () => ({ token: "otra-forma" }) as never);
    const cliente = conectar();
    const error = await fallo(cliente.login());
    expect(error.codigo).toBe("INTERNO");
    expect(error.message).toContain("login");
  });

  it.each<[string, (c: Cliente) => Promise<unknown>, string]>([
    ["un título largo", (c) => c.establecerTitulo("x".repeat(41)), "texto admite hasta 40 caracteres"],
    ["un enlace http", (c) => c.abrirEnlace({ url: "http://cucei.udg.mx" }), "url debe ser una URL https://"],
    [
      "una ruta que sale del origen",
      (c) => c.compartir({ titulo: "Mira", texto: "esto", ruta: "//otro.com" }),
      "ruta debe empezar con una sola /",
    ],
    ["un slug inválido", (c) => c.abrirMiniApp({ slug: "Con Espacios" }), "slug debe tener"],
    ["una lista de alcances vacía", (c) => c.solicitarAlcances([]), "pide al menos un alcance"],
  ])("rechaza %s con PARAMS_INVALIDOS sin mandarlo ni esperar el saludo", async (_caso, llamar, texto) => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const error = await fallo(llamar(cliente));
    expect(error.codigo).toBe("PARAMS_INVALIDOS");
    expect(error.message).toContain(texto);
    expect(peticiones()).toHaveLength(0);
  });
});

describe("los tiempos límite", () => {
  it("una petición sin respuesta falla a los 10 s", async () => {
    const cliente = conectar();
    await cliente.listo;
    const promesa = cliente.obtenerAlcances();
    const estado = seguir(promesa);
    const error = fallo(promesa);

    await vi.advanceTimersByTimeAsync(LIMITE_PETICION_MS - 1);
    expect(estado.valor).toBe("pendiente");
    await vi.advanceTimersByTimeAsync(1);
    expect((await error).codigo).toBe("TIEMPO_AGOTADO");
  });

  it.each<[string, (c: Cliente) => Promise<unknown>]>([
    ["login", (c) => c.login()],
    ["vincular", (c) => c.vincular({ cuenta: "ana@empresa.com" })],
    ["solicitarAlcances", (c) => c.solicitarAlcances(["PERFIL_CORREO"])],
    ["escanearQR", (c) => c.escanearQR()],
    ["permitirNotificaciones", (c) => c.permitirNotificaciones()],
    ["compartir", (c) => c.compartir({ titulo: "Hola", texto: "Mira" })],
    ["abrirEnlace", (c) => c.abrirEnlace({ url: "https://cucei.udg.mx" })],
  ])("%s espera al usuario hasta 60 s", async (_metodo, llamar) => {
    const cliente = conectar();
    await cliente.listo;
    const promesa = llamar(cliente);
    const estado = seguir(promesa);
    const error = fallo(promesa);

    await vi.advanceTimersByTimeAsync(LIMITE_PETICION_MS);
    expect(estado.valor).toBe("pendiente");
    await vi.advanceTimersByTimeAsync(LIMITE_CON_USUARIO_MS - LIMITE_PETICION_MS);
    expect((await error).codigo).toBe("TIEMPO_AGOTADO");
  });

  it("ignora la respuesta que llega después del límite", async () => {
    const cliente = conectar();
    await cliente.listo;
    const error = fallo(cliente.cerrar());
    await vi.advanceTimersByTimeAsync(LIMITE_PETICION_MS);
    expect((await error).codigo).toBe("TIEMPO_AGOTADO");

    anfitriona.enviarAlApp(crearRespuestaOk(Number(peticiones()[0]?.id), null));
    anfitriona.responder("cerrar", () => null);
    await expect(cliente.cerrar()).resolves.toBeUndefined();
  });
});

describe("el nonce por carga", () => {
  it("deja fuera a una carga anterior: sus peticiones se descartan", async () => {
    anfitriona.responder("cerrar", () => null);
    // El mismo iframe con dos documentos seguidos (una app multipágina que
    // navegó): el segundo saluda y la anfitriona le da otro nonce.
    const anterior = conectar();
    await anterior.listo;
    const nonceAnterior = anfitriona.carga.nonce;
    const actual = conectar();
    await actual.listo;
    expect(anfitriona.carga.nonce).not.toBe(nonceAnterior);

    await expect(actual.cerrar()).resolves.toBeUndefined();

    const error = fallo(anterior.cerrar());
    await vi.advanceTimersByTimeAsync(LIMITE_PETICION_MS);
    expect((await error).codigo).toBe("TIEMPO_AGOTADO");
    expect(anfitriona.descartados).toEqual(["NONCE"]);
  });
});

describe("los eventos", () => {
  it("llegan con sus datos y dejan de llegar al darse de baja", async () => {
    const cliente = conectar();
    await cliente.listo;
    const temas: string[] = [];
    let visibles = 0;
    const baja = cliente.escuchar("tema", ({ tema }) => temas.push(tema));
    cliente.escuchar("visible", () => visibles++);

    anfitriona.emitir("tema", { tema: "oscuro" });
    anfitriona.emitir("visible", undefined);
    baja();
    anfitriona.emitir("tema", { tema: "claro" });

    expect(temas).toEqual(["oscuro"]);
    expect(visibles).toBe(1);
  });

  it("no llegan antes del saludo ni con datos inválidos", async () => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const temas: string[] = [];
    cliente.escuchar("tema", ({ tema }) => temas.push(tema));
    anfitriona.emitir("tema", { tema: "oscuro" });

    anfitriona.contestaHola = true;
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS);
    await cliente.listo;
    anfitriona.enviarAlApp({ v: 1, tipo: "evento", nombre: "tema", datos: { tema: "rosa" } });
    anfitriona.emitir("tema", { tema: "claro" });

    expect(temas).toEqual(["claro"]);
  });

  it("un oyente que falla no le quita el evento a los demás, y su error no se pierde", async () => {
    const cliente = conectar();
    await cliente.listo;
    let recibidos = 0;
    cliente.escuchar("oculta", () => {
      throw new Error("oyente roto");
    });
    cliente.escuchar("oculta", () => recibidos++);

    anfitriona.emitir("oculta", undefined);
    expect(recibidos).toBe(1);
    expect(() => vi.runOnlyPendingTimers()).toThrow("oyente roto");
  });

  it("escuchar un evento que no existe es un error de programación", () => {
    const cliente = conectar();
    expect(() => cliente.escuchar("vibrar" as never, () => {})).toThrow(TypeError);
  });
});

describe("desconectar", () => {
  it("rechaza lo pendiente, deja de escuchar y no deja llamar más", async () => {
    anfitriona.responder("login", () => SILENCIO);
    const cliente = conectar();
    const error = fallo(cliente.login());
    await vi.advanceTimersByTimeAsync(0);
    const temas: string[] = [];
    cliente.escuchar("tema", ({ tema }) => temas.push(tema));

    cliente.desconectar();
    expect((await error).codigo).toBe("INTERNO");
    anfitriona.emitir("tema", { tema: "oscuro" });
    expect(temas).toEqual([]);
    expect((await fallo(cliente.cerrar())).codigo).toBe("INTERNO");
  });

  it("a media saludo, rechaza listo y deja de saludar", async () => {
    anfitriona.contestaHola = false;
    const cliente = conectar();
    const error = fallo(cliente.listo);
    cliente.desconectar();
    expect((await error).codigo).toBe("INTERNO");
    const holas = anfitriona.recibidosDeTipo("hola").length;
    await vi.advanceTimersByTimeAsync(INTERVALO_HOLA_MS * 4);
    expect(anfitriona.recibidosDeTipo("hola")).toHaveLength(holas);
  });
});

describe("origenAnfitriona", () => {
  it("es obligatorio: no hay una anfitriona por omisión", () => {
    // Desde la versión IIFE se puede llamar sin tipos, así que se comprueba en ejecución.
    const sinOrigen = crearCliente as (opciones: unknown) => Cliente;
    expect(() => sinOrigen({ ventana: anfitriona.ventanaApp })).toThrow(/origenAnfitriona/);
    expect(() => sinOrigen(undefined)).toThrow(/origenAnfitriona/);
    expect(anfitriona.recibidos).toHaveLength(0);
  });

  it("entrega la subcomunidad desde la que se abrió, y null con una anfitriona anterior", async () => {
    anfitriona.info = { ...anfitriona.info, abiertaDesde: { id: "s1", slug: "quimica", nombre: "Química" } };
    await expect(conectar().listo).resolves.toMatchObject({ abiertaDesde: { slug: "quimica" } });
  });

  it("da abiertaDesde null si la anfitriona no la manda", async () => {
    const vieja = { ...anfitriona.info };
    delete vieja.abiertaDesde;
    anfitriona.info = vieja;
    await expect(conectar().listo).resolves.toMatchObject({ abiertaDesde: null });
  });

  it("acepta la / final y una anfitriona local", async () => {
    const cliente = conectar({ origenAnfitriona: `${ORIGEN_ANFITRIONA}/` });
    await expect(cliente.listo).resolves.toEqual(anfitriona.info);
    expect(() => crearCliente({ origenAnfitriona: "http://localhost:3000", ventana: anfitriona.ventanaApp }).desconectar()).not.toThrow();
  });

  it.each([
    "no es una url",
    "http://anfitriona.example",
    "ftp://anfitriona.example",
    "https://anfitriona.example/a/app",
    "https://anfitriona.example?x=1",
  ])("rechaza %s al crear el cliente", (origen) => {
    expect(() => crearCliente({ origenAnfitriona: origen, ventana: anfitriona.ventanaApp })).toThrow(TypeError);
  });
});
