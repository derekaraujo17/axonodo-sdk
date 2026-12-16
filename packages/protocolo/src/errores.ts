import { CODIGOS_ERROR, type CodigoError } from "./tipos";

/**
 * Si un texto es uno de los códigos de del protocolo El SDK lo usa para las respuestas
 * de error: una anfitriona más nueva puede mandar un código que este SDK no
 * conoce, y en vez de descartar la respuesta (y dejar a la mini app esperando
 * hasta el tiempo límite) lo trata como INTERNO.
 */
export function esCodigoError(texto: string): texto is CodigoError {
  return (CODIGOS_ERROR as readonly string[]).includes(texto);
}
