import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test("Blocos pedem consentimento próprio e desligam com nova entrada só de leitura", async ({ page }, info) => {
  let blocks = { enabled: false, needs_read_consent: false, revocation_pending: false };
  let enabledCalls = 0;
  let disabledCalls = 0;
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured: true, connected: true, status: "ok", last_success_at: null, list_allowed: true, calendars: [] } }));
  await page.route("**/api/time/blocks/status", route => route.fulfill({ json: blocks }));
  await page.route("**/api/time/blocks/enable", route => {
    enabledCalls++;
    blocks = { ...blocks, enabled: true };
    return route.fulfill({ json: { authorization_url: "/ajustes?blocos=ligados#google" } });
  });
  await page.route("**/api/time/blocks/disable", route => {
    disabledCalls++;
    blocks = { enabled: false, needs_read_consent: true, revocation_pending: false };
    return route.fulfill({ json: { authorization_url: "/ajustes?blocos=desligados#google" } });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Google Agenda", exact: true }).click();
  const section = page.locator("#google-blocks");
  await expect(section.getByRole("heading", { name: "Blocos de tempo", exact: true })).toBeVisible();
  const enable = section.getByRole("button", { name: "Ligar blocos de tempo", exact: true });
  await enable.click();
  const dialog = page.getByRole("dialog", { name: "Ligar blocos de tempo", exact: true });
  await expect(dialog).toContainText("Nenhuma outra agenda muda.");
  await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(enable).toBeFocused();
  expect(enabledCalls).toBe(0);
  await enable.click();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await dialog.screenshot({ path: info.outputPath(`blocks-consent-${theme}.png`) });
  }
  await dialog.getByRole("button", { name: "Continuar no Google" }).click();
  await expect(section.getByRole("button", { name: "Desligar blocos de tempo", exact: true })).toBeVisible();
  expect(enabledCalls).toBe(1);
  await section.getByRole("button", { name: "Desligar blocos de tempo", exact: true }).click();
  const removal = page.getByRole("dialog", { name: "Desligar blocos de tempo", exact: true });
  await expect(removal).toContainText("Os blocos que já estão no Google continuam lá.");
  await expect(removal.getByRole("button", { name: "Manter ligado" })).toBeFocused();
  await removal.getByRole("button", { name: "Desligar blocos de tempo", exact: true }).click();
  await expect(section.getByRole("button", { name: "Continuar só com leitura", exact: true })).toBeVisible();
  expect(disabledCalls).toBe(1);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    expect((await new AxeBuilder({ page }).include("#google-blocks").analyze()).violations).toEqual([]);
    await section.screenshot({ path: info.outputPath(`blocks-disabled-${theme}.png`) });
  }
  if (info.project.name === "celular") {
    expect(await section.locator("button").evaluateAll(elements => elements.filter(el => {
      const box = el.getBoundingClientRect();
      return el.checkVisibility() && (box.width < 44 || box.height < 44);
    }).map(el => el.textContent))).toEqual([]);
  }
});

test("Blocos desconectados explicam o próximo passo sem pedir escrita", async ({ page }) => {
  await page.goto("/ajustes/google");
  const section = page.locator("#google-blocks");
  await expect(section).toContainText("Conecte o Google Agenda para ligar os blocos de tempo.");
  await expect(section.getByRole("button", { name: "Ligar blocos de tempo", exact: true })).toHaveCount(0);
});

test("Falha ao revogar mantém blocos desligados e oferece nova tentativa", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      return response.headers.get("x-mock-status") === "503"
        ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } }) : response;
    };
  });
  let blocks = { enabled: true, needs_read_consent: false, revocation_pending: false };
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured: true, connected: true, status: "ok", last_success_at: null, list_allowed: true, calendars: [] } }));
  await page.route("**/api/time/blocks/status", route => route.fulfill({ json: blocks }));
  await page.route("**/api/time/blocks/disable", route => {
    blocks = { enabled: false, needs_read_consent: true, revocation_pending: true };
    return route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "google_unavailable", message: "Não foi possível atualizar o Google. Confira os dados em Ajustes e tente de novo." } });
  });
  await page.goto("/ajustes/google");
  const section = page.locator("#google-blocks");
  await section.getByRole("button", { name: "Desligar blocos de tempo", exact: true }).click();
  await page.getByRole("dialog", { name: "Desligar blocos de tempo", exact: true }).getByRole("button", { name: "Desligar blocos de tempo", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Não foi possível atualizar o Google");
  await expect(section).toContainText("Blocos de tempo desligados.");
  await expect(section.getByRole("button", { name: "Tentar de novo", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Desligar blocos de tempo", exact: true })).not.toBeVisible();
});

test("Reconexão informa a escrita quando os blocos já estão ligados", async ({ page }) => {
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured: true, connected: true, status: "precisa_entrar", last_success_at: null, list_allowed: true, calendars: [] } }));
  await page.route("**/api/time/blocks/status", route => route.fulfill({ json: { enabled: true, needs_read_consent: false, revocation_pending: false } }));
  await page.goto("/ajustes/google");
  await page.getByRole("button", { name: "Entrar no Google", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Conectar o Google Agenda", exact: true });
  await expect(dialog).toContainText("Cria e edita eventos só na agenda TomorrowPath");
  await expect(dialog).not.toContainText("Não cria, não muda e não apaga eventos.");
});
