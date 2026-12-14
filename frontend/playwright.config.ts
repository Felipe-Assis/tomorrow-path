// Origem: gaming-room@07eab5c, frontend/playwright.config.ts, 2026-10-26; desktop, porta própria, sem rebuild.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

delete process.env.NO_COLOR;
const port = Number(process.env.TOMORROW_PATH_E2E_PORT ?? 18793);
const tempRoot = process.env.TOMORROW_PATH_E2E_TEMP_ROOT ?? path.resolve(import.meta.dirname, "../tmp");
process.env.TOMORROW_PATH_E2E_DATA_DIR ??= path.join(tempRoot, `e2e-${randomUUID()}`);
const python = process.env.TOMORROW_PATH_E2E_PYTHON;
if (python && (!path.isAbsolute(python) || python.includes('"'))) throw new Error("Python do e2e inválido.");
const workers = Number(process.env.TOMORROW_PATH_E2E_WORKERS ?? 2);
if (!Number.isSafeInteger(workers) || workers < 1) throw new Error("Número de workers do e2e inválido.");

export default defineConfig({
  testDir: "./e2e", outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? "./test-results", workers, retries: 0, forbidOnly: !!process.env.CI,
  reporter: "list", globalTeardown: "./e2e/cleanup.ts",
  use: {
    baseURL: `http://127.0.0.1:${port}`, reducedMotion: "reduce",
    trace: "retain-on-failure", screenshot: "only-on-failure", serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
    // Etapa 12 do gate (08 §2, §3), criada na 0.3: 390 px com toque.
    { name: "celular", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: python ? `"${python}" -m tests.e2e_server` : "uv run python -m tests.e2e_server", cwd: "..",
    url: `http://127.0.0.1:${port}/api/health`, reuseExistingServer: false,
    env: { TOMORROW_PATH_E2E_PORT: String(port), TOMORROW_PATH_E2E_DATA_DIR: process.env.TOMORROW_PATH_E2E_DATA_DIR },
  },
});
