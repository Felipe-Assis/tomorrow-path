// Origem: gaming-room@07eab5c, frontend/vite.config.ts, 2026-10-26; portas locais do TomorrowPath.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      input: { app: path.resolve(import.meta.dirname, "index.html"), sw: path.resolve(import.meta.dirname, "src/sw.ts") },
      output: {
        entryFileNames: chunk => chunk.name === "sw" ? "sw.js" : "assets/[name]-[hash].js",
        // Agrupa o que as telas já compartilham sem antecipar telas nem levar React ao serviço offline.
        codeSplitting: {
          groups: [{ name: "ui", test: /[\\/]src[\\/]components[\\/]|[\\/]@tanstack[\\/]/, minShareCount: 2 }],
        },
      },
    },
  },
  server: { host: "127.0.0.1", port: 5175, strictPort: true, proxy: { "/api": "http://127.0.0.1:8792" } },
  test: { include: ["tests/**/*.test.ts"], maxWorkers: Number(process.env.VITEST_MAX_WORKERS ?? 2) },
});
