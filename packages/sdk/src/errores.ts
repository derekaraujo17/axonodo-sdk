import type { CodigoError } from "@axonodo/protocolo";

/**
 * El error de cualquier método del SDK. `codigo` es uno de los del protocolo, así
 * que la mini app decide con un `switch` y no leyendo el texto:
 *
 * ```ts
 * try { await axonodo.login(); }
 * catch (e) { if (esErrorAxonodo(e) && e.codigo === "REQUISITO_PENDIENTE") … }
 * ```
 */
export class ErrorAxonodo extends Error {
  readonly codigo: CodigoError;

  constructor(codigo: CodigoError, mensaje: string) {
    super(mensaje);
    this.name = "ErrorAxonodo";
    this.codigo = codigo;
  }
}

export function esErrorAxonodo(error: unknown): error is ErrorAxonodo {
  return error instanceof ErrorAxonodo;
}
