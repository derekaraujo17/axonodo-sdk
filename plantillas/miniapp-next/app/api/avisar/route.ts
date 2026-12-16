import { NextResponse } from "next/server";
import { avisar, ErrorCanje, leerToken } from "@/lib/axonodo";

/**
 * Un ejemplo de aviso: la persona con sesión se manda uno a sí misma. En una
 * app de verdad lo manda el servidor cuando pasa algo (tu reporte avanzó), con
 * el `openid` que guardó del canje.
 */
export async function POST(peticion: Request) {
  const sesion = leerToken(peticion.headers.get("authorization"));
  if (!sesion) return NextResponse.json({ error: "Sin sesión o vencida." }, { status: 401 });
  try {
    await avisar(sesion.openid, {
      titulo: "Aviso de prueba",
      cuerpo: `Hola${sesion.perfil.nombre ? `, ${sesion.perfil.nombre}` : ""}: así se ve un aviso de la plantilla.`,
      ruta: "/",
    });
    return NextResponse.json({ enviado: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const estado = e instanceof ErrorCanje ? e.estado : 500;
    const codigo = e instanceof ErrorCanje ? e.codigo : "INTERNO";
    return NextResponse.json({ error: codigo }, { status: estado, headers: { "Cache-Control": "no-store" } });
  }
}
