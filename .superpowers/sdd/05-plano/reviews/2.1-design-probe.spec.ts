import { test, expect } from "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/node_modules/@playwright/test/index";
import AxeBuilder from "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/node_modules/@axe-core/playwright/dist/index";

const state = { configured: true, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] };
test.beforeEach(async ({ context, baseURL }) => {
  await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
});
test("WP 2.1 permission keyboard and mobile composition", async ({ page }, info) => {
  await page.route("**/api/time/calendar/status", r => r.fulfill({ json: state }));
  await page.goto("/ajustes#google");
  const opener = page.locator("#google").getByRole("button", { name: "Conectar o Google Agenda", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Conectar o Google Agenda", exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Continuar no Google" })).toBeFocused();
  await page.keyboard.press("Tab");
  await info.attach("focus-after-last-action", { body: await page.evaluate(() => document.activeElement?.tagName ?? "none"), contentType: "text/plain" });
  await dialog.getByRole("button", { name: "Deixar para depois" }).focus();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    await page.screenshot({ path: info.outputPath(`permission-${theme}.png`) });
    const axe = (await new AxeBuilder({ page }).analyze()).violations;
    await info.attach(`axe-${theme}`, { body: JSON.stringify(axe), contentType: "application/json" });
    expect(axe.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  }
  await info.attach("dialog-measurements", { body: JSON.stringify(await dialog.evaluate(el => ({ rect: el.getBoundingClientRect().toJSON(), viewport: { width: innerWidth, height: innerHeight }, buttons: [...el.querySelectorAll("button")].map(b => ({ name: b.textContent, rect: b.getBoundingClientRect().toJSON() })) }))), contentType: "application/json" });
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("WP 2.1 failed save retains input evidence", async ({ page }, info) => {
  await page.route("**/api/time/calendar/status", r => r.fulfill({ json: { ...state, configured: false } }));
  await page.route("**/api/time/calendar/credentials", r => r.fulfill({ status: 503, json: { code: "vault_unavailable", message: "Não foi possível acessar o cofre. Tente de novo." } }));
  await page.goto("/ajustes#google");
  const region = page.locator("#google");
  await region.getByLabel("Client ID", { exact: true }).fill("synthetic-client");
  await region.getByLabel("Client Secret", { exact: true }).fill("synthetic-secret");
  await region.getByRole("button", { name: "Salvar dados do Google" }).click();
  await expect(region.getByRole("alert")).toHaveText("Não foi possível acessar o cofre. Tente de novo.");
  // Characterize the observed behavior; this is evidence, not an acceptance regression.
  await expect(region.getByLabel("Client ID", { exact: true })).toHaveValue("");
  await expect(region.getByLabel("Client Secret", { exact: true })).toHaveValue("");
  await region.screenshot({ path: info.outputPath("failed-save-clears-input.png") });
});

test("WP 2.1 connected calendars and disconnect dialog", async ({ page }, info) => {
  await page.route("**/api/time/calendar/status", r => r.fulfill({ json: { ...state, connected: true, list_allowed: true, status: "precisa_entrar", last_success_at: "2026-10-29T12:00:00Z", calendars: [ { calendar_id: "primary", name: "Agenda principal sintética", timezone: "America/Sao_Paulo", selected: true, status: "precisa_entrar", last_success_at: "2026-10-29T12:00:00Z" } ] } }));
  await page.goto("/ajustes#google");
  const region = page.locator("#google");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    await region.screenshot({ path: info.outputPath(`connected-${theme}.png`) });
    const axe = (await new AxeBuilder({ page }).include("#google").analyze()).violations;
    expect(axe.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  }
  await region.getByRole("button", { name: "Desconectar o Google", exact: true }).click();
  await page.screenshot({ path: info.outputPath("disconnect-dark.png") });
  await page.keyboard.press("Escape");
  await expect(region.getByRole("button", { name: "Desconectar o Google", exact: true })).toBeFocused();
  await page.evaluate(() => document.documentElement.style.zoom = "2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
