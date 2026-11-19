import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

/**
 * Builds the simulation CLI for Node (SSR build) so it runs the real game
 * code with the same `@/` alias as the app. Output stays out of the app bundle.
 */
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  resolve: {
    alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) },
  },
  logLevel: "warn",
  build: {
    ssr: true,
    outDir: fileURLToPath(new URL("./.out", import.meta.url)),
    emptyOutDir: true,
    target: "node22",
    rollupOptions: {
      input: {
        cli: fileURLToPath(new URL("./cli.ts", import.meta.url)),
        audit: fileURLToPath(new URL("./experiments/audit.ts", import.meta.url)),
      },
      output: { entryFileNames: "[name].mjs" },
    },
  },
});
