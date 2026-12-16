import { describe, expect, it } from "vitest";
import { esUrlExternaSegura, LARGO_MAXIMO_URL } from "./enlaces";

describe("esUrlExternaSegura", () => {
  it.each([
    "https://www.cucei.udg.mx/",
    "https://siiauescolar.siiau.udg.mx/wus/gupprincipal.inicio",
    "https://ejemplo.com/archivo.pdf?descarga=1#p2",
    "https://[::1]/",
  ])("acepta %s", (url) => expect(esUrlExternaSegura(url)).toBe(true));

  it.each([
    ["http", "http://cucei.udg.mx"],
    ["javascript", "javascript:alert(1)"],
    ["data", "data:text/html,<script>alert(1)</script>"],
    ["blob", "blob:https://cucei.udg.mx/123"],
    ["relativa", "/archivo.pdf"],
    ["sin esquema", "cucei.udg.mx"],
    ["con usuario", "https://cucei.udg.mx@otro.com/"],
    ["con usuario y contraseña", "https://a:b@otro.com/"],
    ["vacía", ""],
    ["basura", "no es una url"],
  ])("rechaza una URL %s", (_caso, url) => {
    expect(esUrlExternaSegura(url)).toBe(false);
  });

  it("pone un límite de largo", () => {
    const base = "https://a.com/";
    expect(esUrlExternaSegura(base + "a".repeat(LARGO_MAXIMO_URL - base.length))).toBe(true);
    expect(esUrlExternaSegura(base + "a".repeat(LARGO_MAXIMO_URL - base.length + 1))).toBe(false);
  });
});
