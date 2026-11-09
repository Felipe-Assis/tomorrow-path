import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test("Google Tasks explica a permissão antes de abrir o Google", async ({ page }) => {
  let connectedCalls = 0;
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: {
    configured: true, connected: true, status: "ok", last_success_at: null,
    list_allowed: true, calendars: [],
  } }));
  await page.route("**/api/time/google-tasks/status", route => route.fulfill({ json: {
    connected: true, enabled: false, last_success_at: null, last_error_code: null,
    new_count: 0, existing_count: 0,
  } }));
  await page.route("**/api/time/google-tasks/connect", route => {
    connectedCalls++;
    return route.fulfill({ json: { authorization_url: new URL("/ajustes#google", page.url()).href } });
  });
  await page.goto("/ajustes/google");
  const opener = page.getByRole("button", { name: "Ligar importação do Google Tasks", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Ligar importação do Google Tasks", exact: true });
  await expect(dialog).toContainText("ler suas listas e tarefas");
  await expect(dialog).toContainText("Nada muda no Google");
  expect(connectedCalls).toBe(0);
  await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("button", { name: "Continuar no Google" }).click();
  await expect.poll(() => connectedCalls).toBe(1);
});

test("Google Tasks importa, preserva a última data no erro e desliga sem apagar tarefas", async ({ page }, info) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      return response.headers.get("x-mock-status") === "503"
        ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
        : response;
    };
  });
  let state = { connected: true, enabled: true, last_success_at: null as string | null,
    last_error_code: null as string | null, new_count: 0, existing_count: 0 };
  let imports = 0;
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: {
    configured: true, connected: true, status: "ok", last_success_at: null,
    list_allowed: true, calendars: [],
  } }));
  await page.route("**/api/time/google-tasks/status", route => route.fulfill({ json: state }));
  await page.route("**/api/time/google-tasks/import", async route => {
    imports++;
    if (imports === 2) {
      state = { ...state, last_error_code: "unavailable" };
      return route.fulfill({ headers: { "x-mock-status": "503" }, json: {
        code: "google_unavailable", message: "Não foi possível importar as tarefas. As tarefas de antes continuam aqui. Tente de novo.",
      } });
    }
    state = { ...state, last_success_at: "2026-10-29T12:00:00Z", last_error_code: null, new_count: 2, existing_count: 1 };
    await route.fulfill({ json: state });
  });
  await page.route("**/api/time/google-tasks/connection", async route => {
    expect(route.request().method()).toBe("DELETE");
    state = { ...state, enabled: false };
    await route.fulfill({ json: state });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Google Agenda", exact: true }).click();
  const section = page.getByRole("region", { name: "Google Tasks", exact: true });
  await expect(section).toContainText("Nenhuma importação ainda");
  await section.getByRole("button", { name: "Importar agora", exact: true }).click();
  await expect(section).toContainText("Última importação em 29/10/2026");
  await expect(section).toContainText("2 novas, 1 já estava aqui");
  await section.getByRole("button", { name: "Importar agora", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("As tarefas de antes continuam aqui");
  await expect(section).toContainText("Última importação em 29/10/2026");
  for (const [label, theme] of [["Dia", "light"], ["Noite", "dark"]]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    expect((await new AxeBuilder({ page }).include("#google-tasks").analyze()).violations).toEqual([]);
    await section.screenshot({ path: info.outputPath(`google-tasks-${label}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") for (const button of await section.getByRole("button").all()) {
        const bounds = (await button.boundingBox())!;
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        expect(bounds.width).toBeGreaterThanOrEqual(44);
      }
  }
  await section.getByRole("button", { name: "Desligar importação", exact: true }).click();
  await expect(section.getByRole("button", { name: "Ligar importação do Google Tasks", exact: true })).toBeVisible();
});

test("Google Tasks orienta reconectar e permitir a lista de agendas após erro de identidade", async ({ page }) => {
  await page.route("**/api/time/google-tasks/status", route => route.fulfill({ json: {
    connected: true, enabled: true, last_success_at: "2026-10-29T12:00:00Z",
    last_error_code: "tasks_identity", new_count: 2, existing_count: 1,
  } }));
  await page.goto("/ajustes/google");
  const section = page.getByRole("region", { name: "Google Tasks", exact: true });
  await expect(section.getByRole("alert")).toContainText("Reconecte o Google e permita ver a lista de agendas");
  await expect(section).toContainText("Última importação em 29/10/2026");
  await expect(section).toContainText("2 novas, 1 já estava aqui");
  await expect(section.getByRole("button", { name: "Ligar importação do Google Tasks", exact: true })).toBeVisible();
});

test("Tarefa importada mostra a origem Google Tasks na lista", async ({ page, request }, testInfo) => {
  const created = await request.post("/api/time/tasks", { headers: { "X-TomorrowPath": "1" }, data: { title: "Tarefa importada sintética" } });
  expect(created.ok()).toBe(true);
  const task = await created.json();
  await page.route("**/api/time/tasks?**", route => route.fulfill({ json: {
    items: [{ ...task, source: "google_tasks" }], total: 1, limit: 50, offset: 0,
  } }));
  await page.goto("/tempo/tarefas");
  const item = page.getByRole("listitem").filter({ hasText: "Tarefa importada sintética" });
  const origin = item.locator(".tasks__facts > div").filter({ has: page.locator("dt", { hasText: /^Origem$/ }) });
  for (const [label, theme] of [["Dia", "light"], ["Noite", "dark"]]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    await expect(origin.locator("dt")).toHaveText("Origem");
    await expect(origin.locator("dd")).toHaveText("Google Tasks");
    expect((await new AxeBuilder({ page }).include(`#${await item.getAttribute("id")}`).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const itemBox = (await item.boundingBox())!;
    const originBox = (await origin.boundingBox())!;
    expect(originBox.x).toBeGreaterThanOrEqual(itemBox.x);
    expect(originBox.x + originBox.width).toBeLessThanOrEqual(itemBox.x + itemBox.width);
    expect(await origin.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await item.screenshot({ path: testInfo.outputPath(`google-tasks-origem-${label}.png`) });
  }
});
