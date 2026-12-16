import { describe, expect, it } from "vitest";
import { esSlug, esSlugReservado, SLUGS_RESERVADOS } from "./slug";

describe("esSlug", () => {
  it.each(["abc", "horarios", "mapa-cucei", "app-2", "x1y", "a".repeat(40)])("acepta %s", (slug) => {
    expect(esSlug(slug)).toBe(true);
  });

  it.each([
    ["corto", "ab"],
    ["largo", "a".repeat(41)],
    ["con mayúsculas", "Horarios"],
    ["con guion al inicio", "-mapa"],
    ["con guion al final", "mapa-"],
    ["con guiones seguidos", "mapa--cucei"],
    ["con guion bajo", "mapa_cucei"],
    ["con acento", "menú"],
    ["con /", "a/b"],
    ["con punto", "a.b.c"],
    ["vacío", ""],
  ])("rechaza uno %s", (_caso, slug) => {
    expect(esSlug(slug)).toBe(false);
  });
});

describe("esSlugReservado", () => {
  it("aparta las rutas de la plataforma y lo que parecería oficial", () => {
    for (const slug of ["admin", "api", "plataforma", "nexo", "soporte"]) {
      expect(esSlugReservado(slug), slug).toBe(true);
    }
  });

  it("deja libres los nombres comunes", () => {
    expect(esSlugReservado("cucei")).toBe(false);
    expect(esSlugReservado("prepa-12")).toBe(false);
  });

  it("todos los reservados tienen la forma de un slug (o nunca se compararían)", () => {
    for (const slug of SLUGS_RESERVADOS) expect(esSlug(slug), slug).toBe(true);
  });
});
