import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // jsdom da ventanas reales con `parent`: la mini app corre en un iframe y
    // la anfitriona simulada es la ventana de arriba.
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
  },
});
