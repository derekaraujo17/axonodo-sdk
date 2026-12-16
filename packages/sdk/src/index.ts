/**
 * @axonodo/miniapp-sdk: lo que una mini app usa para hablar con la anfitriona.
 *
 * ```ts
 * const axonodo = crearCliente({ origenAnfitriona: "https://…" });
 * const { codigo } = await axonodo.login();
 * ```
 *
 * En la versión IIFE (`/sdk/v1/axonodo.js`) todo esto vive en `window.axonodo`.
 */
export {
  crearCliente,
  type Cliente,
  type OpcionesCliente,
} from "./cliente";
export { ErrorAxonodo, esErrorAxonodo } from "./errores";
export { VERSION_SDK } from "./version";
export { ALCANCES, CODIGOS_ERROR } from "@axonodo/protocolo";
export type {
  Alcance,
  CodigoError,
  ComunidadInicio,
  SubcomunidadInicio,
  DatosEvento,
  InfoInicio,
  Modo,
  NombreEvento,
  ParamsAbrirEnlace,
  ParamsAbrirMiniApp,
  ParamsCompartir,
  ParamsEscanearQR,
  ParamsVincular,
  ResultadoAlcances,
  ResultadoCompartir,
  ResultadoEscanearQR,
  ResultadoLogin,
  Tema,
} from "@axonodo/protocolo";
