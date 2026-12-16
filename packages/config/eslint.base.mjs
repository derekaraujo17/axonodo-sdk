import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * ESLint para los paquetes de TypeScript que no son Next: `config`,
 * `protocolo` y `sdk`. La app anfitriona usa las reglas de
 * Next (`eslint-config-next`), que ya traen estas y las de React.
 */
const base = [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { ignores: ["dist/**", "node_modules/**"] },
];

export default base;
