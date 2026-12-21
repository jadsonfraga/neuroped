import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  root: fileURLToPath(new URL(".", import.meta.url)),
  build: { outDir: process.env.BRINCAMENTE_BUILD_DIR || "/tmp/brincamente-preview" },
});
