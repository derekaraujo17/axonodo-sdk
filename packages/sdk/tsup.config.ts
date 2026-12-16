import { defineConfig } from "tsup";
import paquete from "./package.json";

/**
 * Lo que la anfitriona servirá en `/sdk/v1/`: `axonodo.mjs` (ESM),
 * `axonodo.js` (IIFE, `window.axonodo`) y un solo `axonodo.d.ts`.
 *
 * Todo va empaquetado: `@axonodo/protocolo` y `zod/mini` son dependencias de
 * desarrollo justo para que tsup los meta en el archivo y el tercero no
 * instale nada. Los tipos de `@axonodo/protocolo` también se meten en el
 * `.d.ts`, porque el tercero no tiene ese paquete.
 *
 * Una sola configuración con los dos formatos, y no dos: tsup corre las
 * configuraciones en paralelo y el `clean` de una podía borrar lo de la otra.
 */
export default defineConfig({
  entry: { axonodo: "src/index.ts" },
  format: ["esm", "iife"],
  globalName: "axonodo",
  platform: "browser",
  target: "es2020",
  minify: true,
  // MIT pide que el aviso viaje con cada copia: el archivo minificado lo
  // lleva en la primera línea (los comentarios que empiezan con `/*!` sobreviven al minificar).
  banner: { js: `/*! @axonodo/miniapp-sdk ${paquete.version} · Licencia MIT */` },
  treeshake: true,
  sourcemap: false,
  clean: true,
  // Con `paths`, TypeScript ve `@axonodo/protocolo` como código propio y lo mete
  // en el `.d.ts`; como paquete (`dts.resolve`) dejaba fuera sus imports internos.
  tsconfig: "tsconfig.build.json",
  dts: true,
  outExtension: ({ format }) => ({ js: format === "esm" ? ".mjs" : ".js", dts: ".d.ts" }),
});
