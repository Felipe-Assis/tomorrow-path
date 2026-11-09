import { test, expect } from "@playwright/test";
import { settings as initial } from "../tests/settings-data";
import type { Settings } from "../src/api/settings";

test.beforeEach(async ({ context, baseURL }) => {
  await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
});

test("rascunho da reserva mantém sua revisão após atualização em outra aba", async ({ page, context }) => {
  let stored: Settings = { ...initial, reserve_target_cents: 6000000 };
  const writes: { expected_revision: number; reserve_target_cents: number }[] = [];
  await context.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      writes.push({ expected_revision, ...changes });
      if (expected_revision !== stored.revision) {
        await route.fulfill({ status: 409, json: { code: "revision_conflict", message: "Os ajustes mudaram." } });
        return;
      }
      stored = { ...stored, ...changes, revision: stored.revision + 1 };
    }
    await route.fulfill({ json: stored });
  });
  await page.goto("/ajustes/aparencia");
  await page.getByLabel("Valor alvo em reais").fill("65.000,00");
  const other = await context.newPage();
  await other.goto("/ajustes/aparencia");
  await other.getByLabel("Valor alvo em reais").fill("70.000,00");
  await other.getByRole("button", { name: "Salvar valor alvo" }).click();
  await expect(other.getByRole("status").filter({ hasText: "Valor alvo salvo." })).toBeVisible();
  await page.getByRole("button", { name: "Atualizar ajustes" }).click();
  await expect(page.getByRole("button", { name: "Atualizar ajustes" })).toBeEnabled();
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("65.000,00");
  await page.getByRole("button", { name: "Salvar valor alvo" }).click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1].expected_revision).toBe(1);
  expect(stored.reserve_target_cents).toBe(7000000);
  await expect(page.getByRole("alert")).toContainText("outra aba");
  await page.getByRole("button", { name: "Recarregar valor salvo" }).click();
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("70.000,00");
  await page.getByLabel("Valor alvo em reais").fill("75.000,00");
  await page.getByRole("button", { name: "Salvar valor alvo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Valor alvo salvo." })).toBeVisible();
  expect(writes[2].expected_revision).toBe(2);
  expect(stored.reserve_target_cents).toBe(7500000);
});

test("reserva sem edição acompanha a atualização do valor salvo", async ({ page }) => {
  let stored = { ...initial, reserve_target_cents: 6000000 };
  await page.route("**/api/settings", route => route.fulfill({ json: stored }));
  await page.goto("/ajustes/aparencia");
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("60.000,00");
  stored = { ...stored, reserve_target_cents: 7000000, revision: 2 };
  await page.getByRole("button", { name: "Atualizar ajustes" }).click();
  await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("70.000,00");
});

for (const preference of [
  { name: "tema", group: "Tema", control: "Noite", attribute: "data-theme", value: "dark", key: "tp.theme" },
  { name: "barra", group: "Barra lateral", control: "Trilho", attribute: "data-nav", value: "rail", key: "tp.nav" },
  { name: "atalhos", group: null, control: "Atalho de uma tecla", attribute: "data-keys", value: "off", key: "tp.keys" },
]) {
  test(`GET atrasado preserva preferência confirmada: ${preference.name}`, async ({ page }) => {
    let stored = { ...initial };
    let hold = false;
    let release!: () => void;
    let started!: () => void;
    let refreshWeather!: () => void;
    const pending = new Promise<void>(resolve => { started = resolve; });
    const barrier = new Promise<void>(resolve => { release = resolve; });
    const weatherBarrier = new Promise<void>(resolve => { refreshWeather = resolve; });
    await page.route("**/api/weather/refresh", async route => {
      await weatherBarrier;
      await route.continue();
    });
    await page.route("**/api/settings", async route => {
      if (route.request().method() === "PATCH") {
        const { expected_revision, ...changes } = route.request().postDataJSON();
        void expected_revision;
        stored = { ...stored, ...changes, revision: stored.revision + 1 };
        await route.fulfill({ json: stored });
      } else {
        const snapshot = { ...stored };
        if (hold) { started(); await barrier; }
        await route.fulfill({ json: snapshot });
      }
    });
    await page.goto("/ajustes/aparencia");
    await expect(page.getByLabel("Valor alvo em reais")).toBeVisible();
    hold = true;
    // O clima dispara o GET retido; clicar em Atualizar ajustes disputaria com esse GET.
    refreshWeather();
    await pending;
    const group = preference.group ? page.getByRole("group", { name: preference.group, exact: true }) : page;
    const control = group.getByRole("button", { name: preference.control, exact: preference.group !== null });
    await control.click();
    await expect(page.locator("html")).toHaveAttribute(preference.attribute, preference.value);
    const delivered = page.waitForResponse(r => r.url().endsWith("/api/settings") && r.request().method() === "GET");
    release();
    await (await delivered).finished();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.locator("html")).toHaveAttribute(preference.attribute, preference.value);
    expect(await page.evaluate(key => localStorage.getItem(key), preference.key)).toBe(preference.value);
    // Uma nova ação aguarda o processamento da resposta antiga e lê a revisão do cache.
    const patch = page.waitForRequest(r => r.url().endsWith("/api/settings") && r.method() === "PATCH");
    await page.getByRole("button", { name: "Direita", exact: true }).click();
    expect((await patch).postDataJSON().expected_revision).toBe(2);
    await expect(page.locator("html")).toHaveAttribute(preference.attribute, preference.value);
    expect(await page.evaluate(key => localStorage.getItem(key), preference.key)).toBe(preference.value);
  });
}
