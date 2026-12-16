/**
 * Rutas dentro de una mini app: deep links, `compartir`,
 * `abrirMiniApp` y la `ruta` de las notificaciones.
 *
 * Una ruta es lo que va después del origen registrado, y el riesgo es que deje
 * de serlo: `//otro.com` es una URL relativa al esquema y saca al iframe del
 * origen. Por eso aquí se exige una sola `/` al inicio, y la anfitriona además
 * resuelve con `resolverRuta`, que compara el origen del resultado.
 */

export const LARGO_MAXIMO_RUTA = 2048;

export function esRutaRelativaSegura(ruta: string): boolean {
  if (ruta.length === 0 || ruta.length > LARGO_MAXIMO_RUTA) return false;
  if (!ruta.startsWith("/") || ruta.startsWith("//")) return false;
  // El parser de URL lee `\` como `/` en http(s): `/\otro.com` es `//otro.com`.
  if (ruta.includes("\\")) return false;
  // Y antes de leer quita tabuladores y saltos de línea: `/\t/otro.com` también
  // acaba en `//otro.com`. Ningún carácter de control tiene por qué estar aquí.
  for (let i = 0; i < ruta.length; i++) {
    const c = ruta.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return true;
}

/**
 * La URL final de una ruta dentro de `origen`, o `null` si la ruta no es
 * segura o si al resolverla terminaría en otro origen. `origen` es el de la
 * versión cargada, exacto y sin `/` final.
 */
export function resolverRuta(origen: string, ruta: string): URL | null {
  if (!esRutaRelativaSegura(ruta)) return null;
  let url: URL;
  try {
    url = new URL(ruta, origen);
  } catch {
    return null;
  }
  return url.origin === origen ? url : null;
}
