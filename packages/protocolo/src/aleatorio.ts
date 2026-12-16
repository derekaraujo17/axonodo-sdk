/**
 * 16 bytes aleatorios en base64url: 22 caracteres, sin relleno. La anfitriona
 * los usa como nonce y el SDK como id de su carga.
 */
export function generarIdAleatorio(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
