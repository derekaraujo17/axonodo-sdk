import { describe, expect, it } from "vitest";
import {
  atenderHola,
  cargaInicial,
  clasificarMensaje,
  generarNonce,
  validarPeticion,
  type EstadoCarga,
} from "./anfitriona";
import { generarIdAleatorio } from "./aleatorio";
import { crearHola, crearInicio, crearListo, crearPeticion } from "./mensajes";
import type { Peticion } from "./tipos";

const ORIGEN = "https://equipo-x.vercel.app";
const NONCE = generarNonce();
const ID_CARGA = generarIdAleatorio();
const CARGA: EstadoCarga = { origen: ORIGEN, carga: ID_CARGA, nonce: NONCE };

function desdeElIframe(datos: unknown, origen = ORIGEN) {
  return { origen, vieneDelIframe: true, datos };
}

describe("clasificarMensaje", () => {
  it("acepta el hola del origen cargado, haya nonce o no", () => {
    const hola = crearHola("0.1.0", ID_CARGA);
    expect(clasificarMensaje(desdeElIframe(hola), cargaInicial(ORIGEN))).toEqual({
      aceptado: true,
      mensaje: hola,
    });
    expect(clasificarMensaje(desdeElIframe(hola), CARGA).aceptado).toBe(true);
  });

  it("acepta listo y peticiones con el nonce vigente", () => {
    expect(clasificarMensaje(desdeElIframe(crearListo(NONCE)), CARGA).aceptado).toBe(true);
    expect(clasificarMensaje(desdeElIframe(crearPeticion(1, NONCE, "cerrar", undefined)), CARGA).aceptado).toBe(
      true,
    );
  });

  it("descarta lo que no viene del iframe, aunque traiga el origen y el nonce correctos", () => {
    expect(
      clasificarMensaje({ origen: ORIGEN, vieneDelIframe: false, datos: crearListo(NONCE) }, CARGA),
    ).toEqual({ aceptado: false, motivo: "FUENTE" });
  });

  it("descarta lo que viene de otro origen", () => {
    expect(clasificarMensaje(desdeElIframe(crearHola("0.1.0", ID_CARGA), "https://otro.vercel.app"), CARGA)).toEqual({
      aceptado: false,
      motivo: "ORIGEN",
    });
    // Ni siquiera tolera el `/` final: el origen se compara exacto.
    expect(clasificarMensaje(desdeElIframe(crearHola("0.1.0", ID_CARGA), `${ORIGEN}/`), CARGA).aceptado).toBe(false);
  });

  it("descarta lo que no pasa el esquema", () => {
    for (const datos of ["hola", null, { v: 2, tipo: "hola", sdk: "x", carga: ID_CARGA }, crearInicio(NONCE, {
      miniAppId: "a",
      comunidad: { id: "c", slug: "c", nombre: "C", verificada: true },
      tema: "claro",
      version: 1,
      modo: "publicada",
    })]) {
      expect(clasificarMensaje(desdeElIframe(datos), CARGA)).toEqual({ aceptado: false, motivo: "FORMATO" });
    }
  });

  it("descarta un nonce inventado", () => {
    const otro = generarNonce();
    expect(clasificarMensaje(desdeElIframe(crearPeticion(1, otro, "cerrar", undefined)), CARGA)).toEqual({
      aceptado: false,
      motivo: "NONCE",
    });
  });

  it("descarta el nonce de una carga anterior en cuanto llega otro hola", () => {
    const viejo = generarNonce();
    // El documento nuevo saludó y la anfitriona le dio otro nonce.
    const cargaNueva: EstadoCarga = { origen: ORIGEN, carga: generarIdAleatorio(), nonce: generarNonce() };
    expect(clasificarMensaje(desdeElIframe(crearPeticion(7, viejo, "login", undefined)), cargaNueva)).toEqual({
      aceptado: false,
      motivo: "NONCE",
    });
    expect(clasificarMensaje(desdeElIframe(crearListo(viejo)), cargaNueva).aceptado).toBe(false);
  });

  it("descarta peticiones antes del primer hola", () => {
    expect(
      clasificarMensaje(desdeElIframe(crearPeticion(1, NONCE, "login", undefined)), cargaInicial(ORIGEN)),
    ).toEqual({ aceptado: false, motivo: "NONCE" });
  });
});

describe("atenderHola", () => {
  let contador = 0;
  const nonceDePrueba = () => `nonce-de-prueba-${++contador}`.padEnd(22, "x");

  it("da un nonce al primer hola", () => {
    const estado = atenderHola(cargaInicial(ORIGEN), crearHola("0.1.0", ID_CARGA), nonceDePrueba);
    expect(estado).toMatchObject({ origen: ORIGEN, carga: ID_CARGA });
    expect(estado.nonce).toMatch(/^nonce-de-prueba-/);
  });

  it("conserva el nonce en los reintentos del mismo documento", () => {
    // La carrera que esto evita: el SDK reintenta cada 250 ms; si la anfitriona
    // contesta más lento, le llegan dos hola del mismo documento. Con un nonce
    // nuevo por hola, el SDK se quedaba con el primero y la anfitriona solo
    // aceptaba el segundo: todas sus peticiones se descartaban.
    const primero = atenderHola(cargaInicial(ORIGEN), crearHola("0.1.0", ID_CARGA), nonceDePrueba);
    const reintento = atenderHola(primero, crearHola("0.1.0", ID_CARGA), nonceDePrueba);
    expect(reintento.nonce).toBe(primero.nonce);
    expect(clasificarMensaje(desdeElIframe(crearListo(primero.nonce)), reintento).aceptado).toBe(true);
  });

  it("da otro nonce a un documento nuevo e invalida el anterior", () => {
    const viejo = atenderHola(cargaInicial(ORIGEN), crearHola("0.1.0", ID_CARGA), nonceDePrueba);
    const nuevo = atenderHola(viejo, crearHola("0.1.0", generarIdAleatorio()), nonceDePrueba);
    expect(nuevo.nonce).not.toBe(viejo.nonce);
    expect(clasificarMensaje(desdeElIframe(crearListo(viejo.nonce)), nuevo)).toEqual({
      aceptado: false,
      motivo: "NONCE",
    });
  });

  it("usa nonces aleatorios por omisión", () => {
    const a = atenderHola(cargaInicial(ORIGEN), crearHola("0.1.0", ID_CARGA));
    const b = atenderHola(cargaInicial(ORIGEN), crearHola("0.1.0", ID_CARGA));
    expect(a.nonce).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a.nonce).not.toBe(b.nonce);
  });
});

describe("validarPeticion", () => {
  const peticion = (metodo: string, params?: unknown): Peticion => ({
    v: 1,
    tipo: "peticion",
    id: 9,
    nonce: NONCE,
    metodo,
    ...(params === undefined ? {} : { params }),
  });

  it("devuelve el método y los params validados", () => {
    expect(validarPeticion(peticion("establecerTitulo", { texto: "Mapa", sobra: true }))).toEqual({
      ok: true,
      peticion: { id: 9, metodo: "establecerTitulo", params: { texto: "Mapa" } },
    });
  });

  it("contesta NO_SOPORTADO a un método que no conoce", () => {
    expect(validarPeticion(peticion("vibrar"))).toEqual({
      ok: false,
      id: 9,
      codigo: "NO_SOPORTADO",
      mensaje: "Esta anfitriona no conoce el método vibrar.",
    });
    expect(validarPeticion(peticion("constructor")).ok).toBe(false);
  });

  it("contesta PARAMS_INVALIDOS con el motivo", () => {
    expect(validarPeticion(peticion("abrirEnlace", { url: "http://a.com" }))).toMatchObject({
      ok: false,
      id: 9,
      codigo: "PARAMS_INVALIDOS",
    });
  });
});

describe("generarNonce", () => {
  it("da 22 caracteres base64url y no se repite", () => {
    const nonces = new Set(Array.from({ length: 200 }, generarNonce));
    expect(nonces.size).toBe(200);
    for (const n of nonces) expect(n).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});
