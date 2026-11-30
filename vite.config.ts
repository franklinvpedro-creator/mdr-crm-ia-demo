import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: "./",
  server: { hmr: false },
  build: { target: "es2022", assetsInlineLimit: 10000000 },
  test: { include: ["src/test/**/*.test.ts"] },
});
