import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test("Google abre pelos Ajustes, guarda credenciais sem mostrá-las e explica a permissão", async ({ page }, info) => {
  let configured = false;
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] } }));
  await page.route("**/api/time/calendar/credentials", async route => {
    expect(route.request().postDataJSON()).toEqual({ client_id: "fake-client", client_secret: "fake-secret" });
    configured = true;
    await route.fulfill({ json: { configured, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] } });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Google", exact: true }).click();
  const section = page.getByRole("region", { name: "Google Agenda", exact: true });
  await expect(section.getByText(/Crie o projeto/)).toBeVisible();
  await section.getByLabel("Client ID", { exact: true }).fill("fake-client");
  await section.getByLabel("Client Secret", { exact: true }).fill("fake-secret");
  await section.getByRole("button", { name: "Salvar dados do Google" }).click();
  await expect(section.getByLabel("Client Secret", { exact: true })).toHaveValue("");
  await section.getByRole("button", { name: "Conectar o Google Agenda", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Conectar o Google Agenda", exact: true });
  await expect(dialog.getByText("Não cria, não muda e não apaga eventos.")).toBeVisible();
  await expect(dialog.getByText("Não lê e-mails.")).toBeVisible();
  await dialog.getByRole("button", { name: "Deixar para depois" }).click();
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("fake-secret");
  for (const theme of ["Dia", "Noite"]) {
    await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
    const violations = (await new AxeBuilder({ page }).include("#google").analyze()).violations;
    expect(violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await section.screenshot({ path: info.outputPath(`google-${theme}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Agenda preserva evento e data da última sincronização sem conexão", async ({ page }, info) => {
  await page.route("**/api/time/calendar?**", route => route.fulfill({ json: {
    connected: true, status: "atrasada", last_success_at: "2026-10-29T12:00:00+00:00",
    events: [{ external_id: "a", calendar_id: "primary", calendar_name: "Principal", title: "Reunião sintética", start: "2026-10-29T09:00:00-03:00", end: "2026-10-29T10:00:00-03:00", start_date: null, end_date: null, busy: true, recurring: true, response: "tentative", event_type: "default", timezone: "America/Sao_Paulo" }],
  } }));
  await page.goto("/tempo/agenda?data=2026-10-29");
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  await expect(page.getByText("Reunião sintética", { exact: true })).toBeVisible();
  await expect(page.getByText(/Sem conexão com o Google/)).toBeVisible();
  await expect(page.getByText(/Última sincronização.*29\/10\/2026/)).toBeVisible();
  await expect(page.getByText(/09:00.*10:00/)).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await page.screenshot({ path: info.outputPath(`agenda-${theme}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
