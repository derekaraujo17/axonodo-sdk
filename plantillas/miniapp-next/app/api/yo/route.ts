import { NextResponse } from "next/server";
import { leerToken } from "@/lib/axonodo";

/**
 * Una ruta protegida de la app: quién es la persona según su token. Así se
 * vería cualquier otra (sus tareas, sus reportes), siempre separando los
 * datos por `comunidad.id`.
 */
export function GET(peticion: Request) {
  const sesion = leerToken(peticion.headers.get("authorization"));
  if (!sesion) return NextResponse.json({ error: "Sin sesión o vencida." }, { status: 401 });
  return NextResponse.json(
    { openid: sesion.openid, comunidad: sesion.comunidad.id, vence: new Date(sesion.vence).toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
