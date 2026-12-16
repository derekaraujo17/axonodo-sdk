import { describe, expectTypeOf, it } from "vitest";
import type * as z from "zod/mini";
import {
  eventoSchema,
  holaSchema,
  inicioSchema,
  listoSchema,
  peticionSchema,
  respuestaSchema,
} from "./mensajes";
import { DEFINICION_METODOS } from "./metodos";
import type {
  Evento,
  Hola,
  Inicio,
  Listo,
  Metodo,
  ParamsDe,
  Peticion,
  Respuesta,
  ResultadoDe,
} from "./tipos";

/**
 * Los tipos de `tipos.ts` están escritos a mano para que el `.d.ts` del SDK no
 * arrastre a Zod. Estas comprobaciones las hace `tsc` (`pnpm typecheck`): si
 * un esquema y su tipo se separan, el typecheck falla.
 */
describe("los tipos escritos a mano coinciden con los esquemas", () => {
  it("en los sobres", () => {
    expectTypeOf<z.output<typeof holaSchema>>().toEqualTypeOf<Hola>();
    expectTypeOf<z.output<typeof listoSchema>>().toEqualTypeOf<Listo>();
    expectTypeOf<z.output<typeof peticionSchema>>().toEqualTypeOf<Peticion>();
    expectTypeOf<z.output<typeof inicioSchema>>().toEqualTypeOf<Inicio>();
    expectTypeOf<z.output<typeof respuestaSchema>>().toEqualTypeOf<Respuesta>();
    expectTypeOf<z.output<typeof eventoSchema>>().toEqualTypeOf<Evento>();
  });

  it("en los params y resultados de cada método", () => {
    type D = typeof DEFINICION_METODOS;
    type ParamsDeEsquema = { [M in Metodo]: z.output<D[M]["params"]> };
    type ResultadosDeEsquema = { [M in Metodo]: z.output<D[M]["resultado"]> };
    expectTypeOf<ParamsDeEsquema>().toEqualTypeOf<{ [M in Metodo]: ParamsDe<M> }>();
    expectTypeOf<ResultadosDeEsquema>().toEqualTypeOf<{ [M in Metodo]: ResultadoDe<M> }>();
  });
});
