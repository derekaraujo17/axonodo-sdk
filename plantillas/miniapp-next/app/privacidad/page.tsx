import type { Metadata } from "next";

export const metadata: Metadata = { title: "Aviso de privacidad · Plantilla de mini app" };

/**
 * Cada mini app registra la URL de su aviso, y la anfitriona la enlaza en el
 * diálogo de consentimiento. Si copias la plantilla, cambia este texto por el
 * de tu app: aquí solo se describe lo que hace la plantilla tal cual.
 */
export default function Privacidad() {
  return (
    <main>
      <h1>Aviso de privacidad</h1>
      <p className="apagado">Plantilla de mini app: una app de ejemplo para probar la plataforma.</p>

      <h2>Qué recibe</h2>
      <p>
        Solo lo que autorizas en el diálogo de la plataforma: tu nombre, tu correo, tu tipo de integrante y tu grupo, y un
        identificador que es distinto en cada comunidad. Si no autorizas un dato, la app no lo recibe.
      </p>

      <h2>Para qué</h2>
      <p>
        Para enseñártelo en pantalla. La plantilla existe para que se vea qué datos llegan a una mini app y cómo cambia el
        identificador de una comunidad a otra.
      </p>

      <h2>Dónde queda</h2>
      <p>
        En ningún lado del servidor: la plantilla no tiene base de datos. Tu sesión es un token firmado que dura una hora y
        se guarda en la pestaña de tu navegador; se borra al cerrarla.
      </p>

      <h2>Cómo dejar de compartir</h2>
      <p>
        Cierra la pestaña. Desde la configuración de tu cuenta en la plataforma podrás revocar el permiso que le diste.
      </p>
    </main>
  );
}
