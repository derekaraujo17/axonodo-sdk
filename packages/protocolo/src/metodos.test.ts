import { describe, expect, it } from "vitest";
import {
  alcanceRequerido,
  esMetodo,
  esperaAlUsuario,
  METODOS,
  validarParams,
  validarResultado,
} from "./metodos";

describe("la tabla de métodos", () => {
  it("tiene exactamente los métodos del MVP", () => {
    expect([...METODOS].sort()).toEqual(
      [
        "abrirEnlace",
        "abrirMiniApp",
        "cerrar",
        "compartir",
        "escanearQR",
        "establecerTitulo",
        "login",
        "obtenerAlcances",
        "permitirNotificaciones",
        "solicitarAlcances",
        "vincular",
      ].sort(),
    );
  });

  it("pide alcance solo para la cámara y las notificaciones", () => {
    expect(alcanceRequerido("escanearQR")).toBe("CAMARA_QR");
    expect(alcanceRequerido("permitirNotificaciones")).toBe("NOTIFICACIONES");
    const resto = METODOS.filter((m) => m !== "escanearQR" && m !== "permitirNotificaciones");
    for (const m of resto) expect(alcanceRequerido(m), m).toBeNull();
  });

  it("marca como de espera los que abren un diálogo", () => {
    expect(METODOS.filter(esperaAlUsuario).sort()).toEqual(
      [
        "abrirEnlace",
        "compartir",
        "escanearQR",
        "login",
        "permitirNotificaciones",
        "solicitarAlcances",
        "vincular",
      ].sort(),
    );
  });
});

describe("esMetodo", () => {
  it("reconoce los métodos", () => {
    expect(esMetodo("login")).toBe(true);
  });

  it.each(["", "Login", "otro", "constructor", "__proto__", "toString", "hasOwnProperty"])(
    "no confunde %s con un método",
    (nombre) => expect(esMetodo(nombre)).toBe(false),
  );
});

describe("validarParams", () => {
  it("acepta sin params a los que no llevan", () => {
    expect(validarParams("login", undefined)).toEqual({ ok: true, valor: undefined });
    expect(validarParams("cerrar", undefined).ok).toBe(true);
  });

  it("rechaza params en los que no llevan", () => {
    expect(validarParams("login", {}).ok).toBe(false);
    expect(validarParams("cerrar", null).ok).toBe(false);
  });

  it("escanearQR acepta sin params o con título", () => {
    expect(validarParams("escanearQR", undefined).ok).toBe(true);
    expect(validarParams("escanearQR", {}).ok).toBe(true);
    expect(validarParams("escanearQR", { titulo: "Escanea el QR del salón" }).ok).toBe(true);
    expect(validarParams("escanearQR", { titulo: "" }).ok).toBe(false);
    expect(validarParams("escanearQR", { titulo: "a".repeat(61) }).ok).toBe(false);
  });

  it("vincular acepta sin params o con una cuenta de una línea", () => {
    expect(validarParams("vincular", undefined).ok).toBe(true);
    expect(validarParams("vincular", {}).ok).toBe(true);
    expect(validarParams("vincular", { cuenta: "ana@empresa.com" }).ok).toBe(true);
    expect(validarParams("vincular", { cuenta: "" }).ok).toBe(false);
    expect(validarParams("vincular", { cuenta: "a".repeat(81) }).ok).toBe(false);
    expect(validarParams("vincular", { cuenta: "dos\nlíneas" }).ok).toBe(false);
  });

  it("vincular no acepta marcas de dirección en la cuenta", () => {
    const r = validarParams("vincular", { cuenta: "ana\u202emoc.liamg" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensaje).toContain("marcas de dirección");
  });

  it("solicitarAlcances exige una lista sin repetidos de alcances conocidos", () => {
    expect(validarParams("solicitarAlcances", { alcances: ["PERFIL_NOMBRE"] }).ok).toBe(true);
    expect(validarParams("solicitarAlcances", { alcances: [] }).ok).toBe(false);
    expect(validarParams("solicitarAlcances", { alcances: ["PERFIL_NOMBRE", "PERFIL_NOMBRE"] })).toEqual({
      ok: false,
      mensaje: "Parámetros inválidos en solicitarAlcances: alcances repite alcances",
    });
    expect(validarParams("solicitarAlcances", { alcances: ["MATRICULA"] }).ok).toBe(false);
  });

  it("establecerTitulo admite hasta 40 caracteres de una línea, y vacío para quitarlo", () => {
    expect(validarParams("establecerTitulo", { texto: "" }).ok).toBe(true);
    expect(validarParams("establecerTitulo", { texto: "a".repeat(40) }).ok).toBe(true);
    expect(validarParams("establecerTitulo", { texto: "a".repeat(41) })).toEqual({
      ok: false,
      mensaje: "Parámetros inválidos en establecerTitulo: texto admite hasta 40 caracteres",
    });
    expect(validarParams("establecerTitulo", { texto: "dos\nlíneas" }).ok).toBe(false);
  });

  it("compartir valida la ruta como un deep link", () => {
    const base = { titulo: "Mi horario", texto: "Míralo" };
    expect(validarParams("compartir", base).ok).toBe(true);
    expect(validarParams("compartir", { ...base, ruta: "/horario/3" }).ok).toBe(true);
    const r = validarParams("compartir", { ...base, ruta: "//otro.com" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensaje).toContain("ruta debe empezar con una sola /");
  });

  it("compartir permite saltos de línea en el texto pero no en el título", () => {
    expect(validarParams("compartir", { titulo: "Hola", texto: "uno\ndos" }).ok).toBe(true);
    expect(validarParams("compartir", { titulo: "uno\ndos", texto: "x" }).ok).toBe(false);
  });

  it("abrirMiniApp valida el slug y la ruta", () => {
    expect(validarParams("abrirMiniApp", { slug: "mapa-cucei" }).ok).toBe(true);
    expect(validarParams("abrirMiniApp", { slug: "mapa-cucei", ruta: "/edificio/x" }).ok).toBe(true);
    expect(validarParams("abrirMiniApp", { slug: "Mapa" }).ok).toBe(false);
    expect(validarParams("abrirMiniApp", { slug: "mapa-cucei", ruta: "//otro.com" }).ok).toBe(false);
  });

  it("abrirEnlace solo acepta https", () => {
    expect(validarParams("abrirEnlace", { url: "https://cucei.udg.mx" }).ok).toBe(true);
    expect(validarParams("abrirEnlace", { url: "http://cucei.udg.mx" }).ok).toBe(false);
    expect(validarParams("abrirEnlace", { url: "javascript:alert(1)" }).ok).toBe(false);
  });

  it("explica en español cuando falta algo o tiene otro tipo", () => {
    expect(validarParams("abrirEnlace", undefined)).toEqual({
      ok: false,
      mensaje: "Parámetros inválidos en abrirEnlace: params falta o tiene otro tipo",
    });
    expect(validarParams("compartir", { titulo: "x", texto: 3 })).toEqual({
      ok: false,
      mensaje: "Parámetros inválidos en compartir: texto falta o tiene otro tipo",
    });
  });

  it("descarta las claves de más", () => {
    expect(validarParams("abrirEnlace", { url: "https://a.com", extra: 1 })).toEqual({
      ok: true,
      valor: { url: "https://a.com" },
    });
  });
});

describe("validarResultado", () => {
  it("acepta la forma de cada método", () => {
    expect(validarResultado("login", { codigo: "abc" }).ok).toBe(true);
    expect(validarResultado("cerrar", null).ok).toBe(true);
    expect(validarResultado("compartir", { via: "portapapeles" }).ok).toBe(true);
    expect(validarResultado("obtenerAlcances", { alcances: [] }).ok).toBe(true);
  });

  it("rechaza otra forma", () => {
    expect(validarResultado("login", {}).ok).toBe(false);
    expect(validarResultado("login", { codigo: "" }).ok).toBe(false);
    expect(validarResultado("cerrar", undefined).ok).toBe(false);
    expect(validarResultado("compartir", { via: "correo" }).ok).toBe(false);
  });
});
