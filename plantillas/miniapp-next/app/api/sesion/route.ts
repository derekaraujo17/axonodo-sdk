import { NextResponse } from "next/server";
import { canjear, crearToken, DURACION_SESION_MS, ErrorCanje } from "@/lib/axonodo";

/**
 * El frontend manda el código que le dio `login()`; aquí se canjea y se abre
 * la sesión de la app. El código no sirve para nada más: es de un solo uso y
 * vence en 60 s.
 */
export async function POST(peticion: Request) {
  const cuerpo = (await peticion.json().catch(() => null)) as { codigo?: unknown } | null;
  if (typeof cuerpo?.codigo !== "string") {
    return NextResponse.json({ error: "Falta el código." }, { status: 400 });
  }
  try {
    const canje = await canjear(cuerpo.codigo);
    const sesion = { ...canje, vence: Date.now() + DURACION_SESION_MS };
    return NextResponse.json({ token: crearToken(sesion), sesion }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ErrorCanje) {
      return NextResponse.json({ error: `${error.codigo}: ${error.message}` }, { status: error.estado >= 500 ? 502 : 401 });
    }
    throw error;
  }
}
