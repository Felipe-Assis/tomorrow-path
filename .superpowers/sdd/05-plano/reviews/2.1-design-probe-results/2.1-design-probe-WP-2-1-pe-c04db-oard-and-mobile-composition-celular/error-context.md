# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 2.1-design-probe.spec.ts >> WP 2.1 permission keyboard and mobile composition
- Location: ..\..\..\tomorrow-path\.superpowers\sdd\05-plano\reviews\2.1-design-probe.spec.ts:8:5

# Error details

```
Error: expect(locator).toBeFocused() failed

Locator:  getByRole('dialog', { name: 'Conectar o Google Agenda', exact: true }).getByRole('button', { name: 'Deixar para depois' })
Expected: focused
Received: inactive
Timeout:  5000ms

Call log:
  - Expect "toBeFocused" getByRole('dialog', { name: 'Conectar o Google Agenda', exact: true }).getByRole('button', { name: 'Deixar para depois' }) with timeout 5000ms
  - waiting for getByRole('dialog', { name: 'Conectar o Google Agenda', exact: true }).getByRole('button', { name: 'Deixar para depois' })
    14 × locator resolved to <button type="button" class="button button--secondary">Deixar para depois</button>
       - unexpected value "inactive"

```

```yaml
- button "Deixar para depois"
```

# Test source

```ts
  1  | import { test, expect } from "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/node_modules/@playwright/test/index";
  2  | import AxeBuilder from "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/node_modules/@axe-core/playwright/dist/index";
  3  | 
  4  | const state = { configured: true, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] };
  5  | test.beforeEach(async ({ context, baseURL }) => {
  6  |   await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
  7  | });
  8  | test("WP 2.1 permission keyboard and mobile composition", async ({ page }, info) => {
  9  |   await page.route("**/api/time/calendar/status", r => r.fulfill({ json: state }));
  10 |   await page.goto("/ajustes#google");
  11 |   const opener = page.locator("#google").getByRole("button", { name: "Conectar o Google Agenda", exact: true });
  12 |   await opener.click();
  13 |   const dialog = page.getByRole("dialog", { name: "Conectar o Google Agenda", exact: true });
  14 |   await expect(dialog).toBeVisible();
  15 |   await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
  16 |   await page.keyboard.press("Tab");
  17 |   await expect(dialog.getByRole("button", { name: "Continuar no Google" })).toBeFocused();
  18 |   await page.keyboard.press("Tab");
> 19 |   await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
     |                                                                            ^ Error: expect(locator).toBeFocused() failed
  20 |   for (const theme of ["light", "dark"]) {
  21 |     await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
  22 |     await page.screenshot({ path: info.outputPath(`permission-${theme}.png`) });
  23 |     const axe = (await new AxeBuilder({ page }).analyze()).violations;
  24 |     await info.attach(`axe-${theme}`, { body: JSON.stringify(axe), contentType: "application/json" });
  25 |     expect(axe.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  26 |   }
  27 |   await info.attach("dialog-measurements", { body: JSON.stringify(await dialog.evaluate(el => ({ rect: el.getBoundingClientRect().toJSON(), viewport: { width: innerWidth, height: innerHeight }, buttons: [...el.querySelectorAll("button")].map(b => ({ name: b.textContent, rect: b.getBoundingClientRect().toJSON() })) }))), contentType: "application/json" });
  28 |   await page.keyboard.press("Escape");
  29 |   await expect(opener).toBeFocused();
  30 | });
  31 | 
  32 | test("WP 2.1 failed save retains input evidence", async ({ page }, info) => {
  33 |   await page.route("**/api/time/calendar/status", r => r.fulfill({ json: { ...state, configured: false } }));
  34 |   await page.route("**/api/time/calendar/credentials", r => r.fulfill({ status: 503, json: { code: "vault_unavailable", message: "Não foi possível acessar o cofre. Tente de novo." } }));
  35 |   await page.goto("/ajustes#google");
  36 |   const region = page.locator("#google");
  37 |   await region.getByLabel("Client ID", { exact: true }).fill("synthetic-client");
  38 |   await region.getByLabel("Client Secret", { exact: true }).fill("synthetic-secret");
  39 |   await region.getByRole("button", { name: "Salvar dados do Google" }).click();
  40 |   await expect(region.getByRole("alert")).toHaveText("Não foi possível acessar o cofre. Tente de novo.");
  41 |   // Characterize the observed behavior; this is evidence, not an acceptance regression.
  42 |   await expect(region.getByLabel("Client ID", { exact: true })).toHaveValue("");
  43 |   await expect(region.getByLabel("Client Secret", { exact: true })).toHaveValue("");
  44 |   await region.screenshot({ path: info.outputPath("failed-save-clears-input.png") });
  45 | });
  46 | 
  47 | test("WP 2.1 connected calendars and disconnect dialog", async ({ page }, info) => {
  48 |   await page.route("**/api/time/calendar/status", r => r.fulfill({ json: { ...state, connected: true, list_allowed: true, status: "precisa_entrar", last_success_at: "2026-10-29T12:00:00Z", calendars: [ { calendar_id: "primary", name: "Agenda principal sintética", timezone: "America/Sao_Paulo", selected: true, status: "precisa_entrar", last_success_at: "2026-10-29T12:00:00Z" } ] } }));
  49 |   await page.goto("/ajustes#google");
  50 |   const region = page.locator("#google");
  51 |   for (const theme of ["light", "dark"]) {
  52 |     await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
  53 |     await region.screenshot({ path: info.outputPath(`connected-${theme}.png`) });
  54 |     const axe = (await new AxeBuilder({ page }).include("#google").analyze()).violations;
  55 |     expect(axe.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  56 |   }
  57 |   await region.getByRole("button", { name: "Desconectar o Google", exact: true }).click();
  58 |   await page.screenshot({ path: info.outputPath("disconnect-dark.png") });
  59 |   await page.keyboard.press("Escape");
  60 |   await expect(region.getByRole("button", { name: "Desconectar o Google", exact: true })).toBeFocused();
  61 |   await page.evaluate(() => document.documentElement.style.zoom = "2");
  62 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  63 | });
  64 | 
```