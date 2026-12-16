import { describe, expect, it } from "vitest";
import {
  crearEvento,
  crearHola,
  crearInicio,
  crearListo,
  crearPeticion,
  crearRespuestaError,
  crearRespuestaOk,
  leerDatosEvento,
  leerMensajeDeAnfitriona,
  leerMensajeDelSdk,
} from "./mensajes";

const NONCE = "n".repeat(22);
const CARGA = "c".repeat(22);
const INFO = {
  miniAppId: "app1",
  comunidad: { id: "com1", slug: "cucei", nombre: "CUCEI", verificada: false },
  tema: "claro",
  version: 3,
  modo: "publicada",
} as const;

describe("mensajes del SDK", () => {
  it("lee lo que arman los constructores", () => {
    for (const m of [
      crearHola("0.1.0", CARGA),
      crearListo(NONCE),
      crearPeticion(1, NONCE, "login", undefined),
      crearPeticion(2, NONCE, "establecerTitulo", { texto: "Hola" }),
    ]) {
      expect(leerMensajeDelSdk(m)).toEqual(m);
    }
  });

  it("no pone la clave params cuando no hay", () => {
    expect("params" in crearPeticion(1, NONCE, "cerrar", undefined)).toBe(false);
  });

  it("acepta un método desconocido en el sobre (se contesta NO_SOPORTADO)", () => {
    expect(leerMensajeDelSdk({ v: 1, tipo: "peticion", id: 1, nonce: NONCE, metodo: "futuro" })).not.toBeNull();
  });

  it.each([
    ["que no es objeto", "hola"],
    ["nulo", null],
    ["de otra versión", { v: 2, tipo: "hola", sdk: "9.0.0", carga: CARGA }],
    ["sin versión", { tipo: "hola", sdk: "0.1.0", carga: CARGA }],
    ["hola sin carga", { v: 1, tipo: "hola", sdk: "0.1.0" }],
    ["hola con carga corta", { v: 1, tipo: "hola", sdk: "0.1.0", carga: "corta" }],
    ["de tipo desconocido", { v: 1, tipo: "adios" }],
    ["de la anfitriona", crearInicio(NONCE, INFO)],
    ["con nonce corto", { v: 1, tipo: "listo", nonce: "corto" }],
    ["con id decimal", { v: 1, tipo: "peticion", id: 1.5, nonce: NONCE, metodo: "login" }],
    ["con id negativo", { v: 1, tipo: "peticion", id: -1, nonce: NONCE, metodo: "login" }],
    ["con id cero", { v: 1, tipo: "peticion", id: 0, nonce: NONCE, metodo: "login" }],
    ["sin método", { v: 1, tipo: "peticion", id: 1, nonce: NONCE }],
    ["con versión de SDK vacía", { v: 1, tipo: "hola", sdk: "", carga: CARGA }],
  ])("descarta un mensaje %s", (_caso, datos) => {
    expect(leerMensajeDelSdk(datos)).toBeNull();
  });
});

describe("mensajes de la anfitriona", () => {
  it("lee lo que arman los constructores", () => {
    for (const m of [
      crearInicio(NONCE, INFO),
      crearInicio(NONCE, { ...INFO, abiertaDesde: null }),
      crearInicio(NONCE, { ...INFO, abiertaDesde: { id: "s1", slug: "quimica", nombre: "Química" } }),
      crearRespuestaOk(1, { codigo: "abc" }),
      crearRespuestaOk(2, null),
      crearRespuestaError(3, "REQUISITO_PENDIENTE", "Verifica tu credencial"),
      crearEvento("tema", { tema: "oscuro" }),
      crearEvento("visible", undefined),
    ]) {
      expect(leerMensajeDeAnfitriona(m)).toEqual(m);
    }
  });

  it("no pone abiertaDesde si quien arma el inicio no la conoce", () => {
    expect("abiertaDesde" in crearInicio(NONCE, INFO)).toBe(false);
  });

  it("acepta un código de error que no conoce (el SDK lo trata como INTERNO)", () => {
    expect(
      leerMensajeDeAnfitriona({ v: 1, tipo: "respuesta", id: 1, ok: false, error: { codigo: "NUEVO", mensaje: "x" } }),
    ).not.toBeNull();
  });

  it.each([
    ["respuesta sin resultado", { v: 1, tipo: "respuesta", id: 1, ok: true }],
    ["respuesta de error sin error", { v: 1, tipo: "respuesta", id: 1, ok: false }],
    ["inicio con tema sistema", { ...crearInicio(NONCE, INFO), tema: "sistema" }],
    ["inicio con modo desconocido", { ...crearInicio(NONCE, INFO), modo: "beta" }],
    ["inicio sin nonce", { ...crearInicio(NONCE, INFO), nonce: undefined }],
    ["inicio con versión cero", { ...crearInicio(NONCE, INFO), version: 0 }],
    ["inicio sin comunidad", { ...crearInicio(NONCE, INFO), comunidad: undefined }],
    ["inicio con comunidad sin verificada", { ...crearInicio(NONCE, INFO), comunidad: { id: "c", slug: "c", nombre: "C" } }],
    ["inicio con subcomunidad sin slug", { ...crearInicio(NONCE, INFO), abiertaDesde: { id: "s", nombre: "S" } }],
    ["evento desconocido", { v: 1, tipo: "evento", nombre: "vibrar" }],
    ["mensaje del SDK", crearHola("0.1.0", CARGA)],
  ])("descarta %s", (_caso, datos) => {
    expect(leerMensajeDeAnfitriona(datos)).toBeNull();
  });
});

describe("leerDatosEvento", () => {
  it("valida los datos de cada evento", () => {
    expect(leerDatosEvento("tema", { tema: "oscuro" })).toEqual({ ok: true, datos: { tema: "oscuro" } });
    expect(leerDatosEvento("tema", { tema: "rosa" }).ok).toBe(false);
    expect(leerDatosEvento("tema", undefined).ok).toBe(false);
    expect(leerDatosEvento("visible", undefined).ok).toBe(true);
    expect(leerDatosEvento("oculta", { algo: 1 }).ok).toBe(false);
  });
});
