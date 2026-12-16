import type { NextConfig } from "next";

/**
 * Lo que la anfitriona le exige a una mini app:
 * - `frame-ancestors` con el origen de la anfitriona. Sin esto, el navegador
 *   no la deja abrir dentro del iframe; con `*`, cualquier sitio la podría
 *   meter en el suyo y engañar a la persona.
 * - Las cabeceras básicas de seguridad, que revisan las comprobaciones
 *   automáticas al publicar.
 *
 * El origen va en el build: es el mismo con el que se crea el cliente del SDK.
 */
const origenAnfitriona = process.env.NEXT_PUBLIC_ORIGEN_ANFITRIONA;
if (!origenAnfitriona) {
  throw new Error("Falta NEXT_PUBLIC_ORIGEN_ANFITRIONA (copia .env.example a .env.local).");
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // El SDK se usa ya construido (`packages/sdk/dist`), como lo usaría un
  // equipo de fuera: `dev` y `build` lo construyen antes.

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: `frame-ancestors ${origenAnfitriona}` },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
