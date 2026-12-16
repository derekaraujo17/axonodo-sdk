/**
 * El slug de una mini app: minúsculas, números y guiones, de 3 a 40
 * caracteres. Los guiones van solo entre letras o números: ni al principio, ni
 * al final, ni dos seguidos, para que `/c/<comunidad>/a/<slug>` se lea bien y no haya dos
 * slugs que solo se distingan por un guion de más.
 *
 * La misma forma vale para el slug de una comunidad (`/c/<slug>`), y las dos
 * comparten la lista de reservados. `abrirMiniApp` solo
 * necesita la forma; la lista la aplican la anfitriona al crear una comunidad
 * y el portal al registrar una app.
 */

export const LARGO_MINIMO_SLUG = 3;
export const LARGO_MAXIMO_SLUG = 40;
const PATRON_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function esSlug(slug: string): boolean {
  return (
    slug.length >= LARGO_MINIMO_SLUG &&
    slug.length <= LARGO_MAXIMO_SLUG &&
    PATRON_SLUG.test(slug)
  );
}

/**
 * Slugs que nadie puede tomar: rutas de la plataforma, palabras que se leerían
 * como oficiales y el nombre de la plataforma. Se comparan después de validar
 * la forma, así que todos están en minúsculas.
 */
export const SLUGS_RESERVADOS: ReadonlySet<string> = new Set([
  // Rutas y piezas de la plataforma
  "admin", "api", "app", "apps", "auth", "bienvenida", "comunidad", "comunidades",
  "configuracion", "cuenta", "desarrolladores", "entrar", "invitacion", "login", "logout",
  "nueva", "nuevo", "plataforma", "privacidad", "salir", "sdk", "static", "terminos", "unirse",
  // Se leerían como de la plataforma
  "axonodo", "ayuda", "nexo", "oficial", "root", "seguridad", "sistema", "soporte", "verificada", "www",
]);

export function esSlugReservado(slug: string): boolean {
  return SLUGS_RESERVADOS.has(slug);
}
