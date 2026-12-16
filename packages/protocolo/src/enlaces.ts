/**
 * Enlaces externos de `abrirEnlace`: la anfitriona muestra el dominio
 * de destino y pide confirmar antes de abrir una pestaña nueva.
 *
 * Solo `https:`: `javascript:` y `data:` ejecutarían código, y `http:` dejaría
 * que alguien en la red cambie el destino después de que el usuario lo aprobó.
 * Tampoco se aceptan usuario y contraseña en la URL: en
 * `https://cucei.udg.mx@otro.com` el destino real es `otro.com`, y aunque el
 * diálogo muestra el host bien leído, no hay ningún caso legítimo que lo use.
 */

export const LARGO_MAXIMO_URL = 2048;

export function esUrlExternaSegura(texto: string): boolean {
  if (texto.length === 0 || texto.length > LARGO_MAXIMO_URL) return false;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" && url.hostname !== "" && url.username === "" && url.password === ""
  );
}
