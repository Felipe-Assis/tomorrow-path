import { execFileSync } from "node:child_process";
import path from "node:path";
import { test, expect } from "./fixtures";

test.use({ serviceWorkers: "allow" });

test("manifesto instalável e worker ativo guardam só estáticos", async ({ page, request, baseURL }) => {
  await page.goto("/hoje");
  const link = page.locator('link[rel="manifest"]');
  await expect(link).toHaveAttribute("href", "/manifest.webmanifest");
  const response = await request.get("/manifest.webmanifest");
  expect(response.headers()["content-type"]).toContain("manifest+json");
  const manifest = await response.json();
  expect(manifest).toMatchObject({ name: "TomorrowPath", short_name: "TomorrowPath", display: "standalone", start_url: "/m/hoje", scope: "/" });
  for (const size of ["192x192", "512x512"]) {
    const icon = manifest.icons.find((item: { sizes: string; purpose: string }) => item.sizes === size && item.purpose === "any");
    expect(icon).toBeTruthy();
    const dimensions = await page.evaluate(async (src: string) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return `${img.naturalWidth}x${img.naturalHeight}`;
    }, icon.src);
    expect(dimensions).toBe(size);
  }
  expect(manifest.icons.some((item: { purpose: string }) => item.purpose === "maskable")).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(`${baseURL}/sw.js`);
  const results = await page.evaluate(async () => {
    const paths = ["/api/money/accounts", "/api/imports", "/api/rituals/today"];
    return Promise.all(paths.map(async (url) => (await fetch(url)).status));
  });
  expect(results).toEqual([200, 200, 200]);
  await expect.poll(async () => page.evaluate(async () => {
    const names = await caches.keys();
    const keys = await Promise.all(names.map(async name => (await caches.open(name)).keys()));
    return keys.flat().map(request => new URL(request.url).pathname);
  })).toContain("/icons/app-icon-192.png");
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const keys = await Promise.all(names.map(async name => (await caches.open(name)).keys()));
    return keys.flat().map(request => new URL(request.url).pathname);
  });
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.every(url => /^\/(icons|fonts|assets)\//.test(url) || ["/preferencias.js", "/m/hoje", "/ilustracoes/01-hoje-dia-livre.png"].includes(url))).toBe(true);
  expect(cached.some(url => url.startsWith("/api/"))).toBe(false);
  expect(await page.evaluate(() => indexedDB.databases())).toEqual([]);
});

test("PDF sintético enviado em 390 px chega à prévia real", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const pdfPath = testInfo.outputPath("drivewealth-sintetico.pdf");
  const root = path.resolve(import.meta.dirname, "../..");
  const python = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  execFileSync(python, ["-c", "from pathlib import Path; import sys; from tests.fixtures.pdf.gerador import gerar_pdf; from tests.test_drivewealth_pdf import TEXT; gerar_pdf(TEXT.splitlines(), Path(sys.argv[1]))", pdfPath], { cwd: root, windowsHide: true });
  const account = await request.post("/api/money/accounts", {
    headers: { "X-TomorrowPath": "1" },
    data: { name: `Conta PWA ${testInfo.project.name}`, kind: "investimento", custodian: "DriveWealth", currency: "USD", opening_date: "2025-01-01" },
  });
  expect(account.status()).toBe(201);
  await page.goto("/dinheiro/importar?origem=drivewealth");
  await page.getByLabel("Conta", { exact: true }).selectOption(String((await account.json()).id));
  await page.getByLabel("Arquivo PDF").setInputFiles(pdfPath);
  const preview = page.waitForResponse(response => response.url().includes("/api/investments/imports/drivewealth/preview?") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Ver a prévia", exact: true }).click();
  const result = await preview;
  expect(result.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confira o extrato de setembro de 2026 da DriveWealth.");
  await expect(page.getByRole("table", { name: "Posições em dólar" }).locator("tbody tr")).toHaveCount(7);
  await expect(page.getByText("Dividendos líquidos: US$ 8,61, já sem o imposto retido.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await page.evaluate(async () => {
    const stores = await Promise.all((await caches.keys()).map(name => caches.open(name)));
    const keys = (await Promise.all(stores.map(cache => cache.keys()))).flat();
    return keys.some(key => new URL(key.url).pathname.startsWith("/api/"));
  })).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("previa-390.png"), fullPage: true });
});
