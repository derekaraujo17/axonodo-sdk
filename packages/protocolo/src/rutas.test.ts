import { describe, expect, it } from "vitest";
import { esRutaRelativaSegura, LARGO_MAXIMO_RUTA, resolverRuta } from "./rutas";

const ORIGEN = "https://equipo-x.vercel.app";

describe("esRutaRelativaSegura", () => {
  it.each(["/", "/tareas", "/tareas/3?orden=fecha#arriba", "/%2F%2Fotro.com", "/a/b/../c", "/ñandú"])(
    "acepta %s",
    (ruta) => expect(esRutaRelativaSegura(ruta)).toBe(true),
  );

  it.each([
    ["vacía", ""],
    ["sin / inicial", "tareas"],
    ["relativa al esquema", "//otro.com"],
    ["con varias /", "///otro.com"],
    ["con \\ que el parser lee como /", "/\\otro.com"],
    ["con \\ al inicio", "\\\\otro.com"],
    ["con tabulador que el parser quita", "/\t/otro.com"],
    ["con salto de línea que el parser quita", "/\n/otro.com"],
    ["con retorno de carro", "/\r/otro.com"],
    ["con NUL", "/a\u0000b"],
    ["con DEL", "/a\u007fb"],
    ["absoluta", "https://otro.com/"],
    ["javascript:", "javascript:alert(1)"],
  ])("rechaza una ruta %s", (_caso, ruta) => {
    expect(esRutaRelativaSegura(ruta)).toBe(false);
  });

  it("pone un límite de largo", () => {
    expect(esRutaRelativaSegura("/" + "a".repeat(LARGO_MAXIMO_RUTA - 1))).toBe(true);
    expect(esRutaRelativaSegura("/" + "a".repeat(LARGO_MAXIMO_RUTA))).toBe(false);
  });
});

describe("resolverRuta", () => {
  it("arma la URL dentro del origen", () => {
    expect(resolverRuta(ORIGEN, "/tareas?x=1")?.href).toBe(`${ORIGEN}/tareas?x=1`);
  });

  it("deja dentro del origen lo que solo parece salir", () => {
    // `..` no sube por encima de la raíz y lo codificado no se decodifica.
    expect(resolverRuta(ORIGEN, "/../../otro")?.origin).toBe(ORIGEN);
    expect(resolverRuta(ORIGEN, "/%2F%2Fotro.com")?.origin).toBe(ORIGEN);
  });

  it("rechaza las rutas que sacarían al iframe del origen", () => {
    expect(resolverRuta(ORIGEN, "//otro.com")).toBeNull();
    expect(resolverRuta(ORIGEN, "/\\otro.com")).toBeNull();
    expect(resolverRuta(ORIGEN, "/\t/otro.com")).toBeNull();
  });

  it("rechaza si el origen no es válido", () => {
    expect(resolverRuta("no es un origen", "/")).toBeNull();
  });

  it("rechaza si el origen trae algo más que el origen", () => {
    // El origen registrado se guarda sin `/` final; uno con ruta no coincide consigo mismo.
    expect(resolverRuta(`${ORIGEN}/app`, "/x")).toBeNull();
  });
});
