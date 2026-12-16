import type { MensajeDelSdk } from "@axonodo/protocolo";

/**
 * Por dónde viajan los mensajes. Es el único archivo que sabe que hoy
 * la anfitriona es la ventana de arriba: ningún método lo conoce.
 *
 * Una app nativa (fuera del MVP) cargaría la mini app en un WebView y los
 * mensajes irían por `window.ReactNativeWebView.postMessage`. Para soportarla
 * basta con detectarlo aquí y devolver otro `Canal`.
 */
export interface Canal {
  enviar(mensaje: MensajeDelSdk): void;
  /** Llama a `alRecibir` con cada mensaje de la anfitriona; devuelve cómo dejar de escuchar. */
  escuchar(alRecibir: (datos: unknown) => void): () => void;
}

/** `null` si la página no está dentro de un iframe: ahí no hay anfitriona con quién hablar. */
export function crearCanal(origenAnfitriona: string, ventana: Window): Canal | null {
  const anfitriona = ventana.parent;
  if (anfitriona === ventana) return null;

  return {
    enviar(mensaje) {
      // Origen explícito, nunca "*": si alguien más enmarcó la mini app,
      // el navegador no le entrega el mensaje.
      anfitriona.postMessage(mensaje, origenAnfitriona);
    },
    escuchar(alRecibir) {
      const oyente = (evento: MessageEvent) => {
        // Las dos cosas. El origen solo no basta: cualquier ventana con el origen
        // de la anfitriona y una referencia a esta (otra pestaña suya, por
        // ejemplo) podría escribirnos. La fuente sola tampoco: la ventana de
        // arriba pudo navegar a otro sitio.
        if (evento.source !== anfitriona || evento.origin !== origenAnfitriona) return;
        alRecibir(evento.data);
      };
      ventana.addEventListener("message", oyente);
      return () => ventana.removeEventListener("message", oyente);
    },
  };
}
