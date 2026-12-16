import { NextResponse } from "next/server";
import { variable } from "@/lib/axonodo";

/**
 * Lo que prueba que este origen es de la app: Axonodo lo pide al
 * publicar una versión y no la publica si no trae su clientId. El clientId no
 * es secreto; el secreto nunca va aquí.
 *
 * Si el mismo origen sirviera a develop y a producción, que tienen clientId
 * distinto, iría `{ "clientIds": ["ci_…", "ci_…"] }`.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ clientId: variable("AXONODO_CLIENT_ID") }, { headers: { "Cache-Control": "no-store" } });
}
