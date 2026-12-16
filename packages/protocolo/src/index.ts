/**
 * El protocolo postMessage entre la anfitriona y las mini apps, que
 * comparten el SDK y la anfitriona. Lo exclusivo de la anfitriona está en
 * `@axonodo/protocolo/anfitriona`.
 */
export * from "./tipos";
export * from "./mensajes";
export * from "./metodos";
export { esRutaRelativaSegura, resolverRuta, LARGO_MAXIMO_RUTA } from "./rutas";
export { esSlug, esSlugReservado, SLUGS_RESERVADOS, LARGO_MINIMO_SLUG, LARGO_MAXIMO_SLUG } from "./slug";
export { esUrlExternaSegura, LARGO_MAXIMO_URL } from "./enlaces";
export { esCodigoError } from "./errores";
export { generarIdAleatorio } from "./aleatorio";
