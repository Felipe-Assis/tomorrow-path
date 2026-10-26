// Origem: gaming-room@07eab5c, frontend/vite.config.ts, 2026-10-26; portas locais do TomorrowPath.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5175, strictPort: true, proxy: { "/api": "http://127.0.0.1:8792" } },
  test: { include: ["tests/**/*.test.ts"], maxWorkers: Number(process.env.VITEST_MAX_WORKERS ?? 2) },
});
