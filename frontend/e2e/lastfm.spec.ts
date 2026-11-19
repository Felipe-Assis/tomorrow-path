// Last.fm (WP X-9): a seção abre pelo sumário de Ajustes, guarda a chave sem deixar rastro no navegador
// e o bloco do Ano mostra o último resumo com a data. A API entra simulada por page.route.
import AxeBuilder from "@axe-core/playwright";
import { ANO } from "./ano-data";
import { test, expect } from "./fixtures";

const mcpCommand = 'claude mcp add --transport stdio --scope user tomorrowpath -- uv --directory "C:\\Projetos\\TomorrowPath" run tomorrowpath-mcp';
const summary = {
  scrobbles: 4321,
  artists: [{ name: "Artista Um", plays: 120 }, { name: "Artista Dois", plays: 80 }],
  tracks: [{ name: "Faixa A", artist: "Artista Um", plays: 30 }, { name: "Faixa B", artist: "Artista Dois", plays: 25 }],
  fetched_at: "2026-10-20T15:00:00+00:00",
  stale: true,
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  const settings = {
    reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light", mcp_enabled: false, mcp_command: mcpCommand,
    keyboard_shortcuts: true, sidebar_state: "full", sidebar_side: "left", reserve_target_cents: null, integrations: [],
  };
  await page.route("**/api/settings", (route) => route.fulfill({ json: settings }));
});

test("Last.fm abre pelo sumário e guarda a chave sem deixá-la no navegador", async ({ page }, info) => {
  let state: object = { enabled: false, username: null, status: null, error_code: null, last_success_at: null };
  await page.route("**/api/lastfm", (route) => route.fulfill({ json: state }));
  const deletes: string[] = [];
  await page.route("**/api/lastfm/credentials", async (route) => {
    if (route.request().method() === "DELETE") {
      deletes.push("delete");
      state = { enabled: false, username: null, status: null, error_code: null, last_success_at: null };
      return route.fulfill({ json: state });
    }
    const body = route.request().postDataJSON();
    expect(body).toEqual({ username: "usuario-teste", api_key: "fake-browser-key" });
    state = { enabled: true, username: body.username, status: "atrasada", error_code: null, last_success_at: null };
    await route.fulfill({ json: state });
  });
  await page.route("**/api/lastfm/sync", (route) => route.fulfill({ status: 202, json: { job_id: 7 } }));
  await page.route("**/api/jobs/7", (route) => {
    state = { enabled: true, username: "usuario-teste", status: "ok", error_code: null, last_success_at: "2026-10-24T11:40:00Z" };
    return route.fulfill({ json: { id: 7, kind: "lastfm_sync", status: "succeeded", stage: null, error_code: null, result_id: null } });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Last.fm", exact: true }).click();
  const section = page.getByRole("region", { name: "Last.fm", exact: true });
  await expect(section).toBeVisible();
  await expect(section.getByText("Last.fm desconectado")).toBeVisible();
  await section.getByLabel("Usuário do Last.fm").fill("usuario-teste");
  await section.getByLabel("Chave da API do Last.fm").fill("fake-browser-key");
  await section.getByRole("button", { name: "Conectar o Last.fm" }).click();
  await expect(section.getByText("Conectado como usuario-teste", { exact: true })).toBeVisible();
  await expect(section.getByText("Última leitura em 24/10 às 08:40")).toBeVisible();
  const refresh = section.getByRole("button", { name: "Atualizar agora" });
  await expect(refresh).toBeFocused();
  const disconnect = section.getByRole("button", { name: "Desconectar o Last.fm", exact: true }).first();
  await expect(disconnect).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("fake-browser-key");
  expect((await new AxeBuilder({ page }).include("#lastfm").analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (info.project.name === "celular") {
    expect(await section.locator("input, select, button, a").evaluateAll((elements) => elements.filter((el) => {
      const box = el.getBoundingClientRect();
      return el.checkVisibility() && (box.width < 44 || box.height < 44);
    }).map((el) => el.textContent))).toEqual([]);
  }
  await page.screenshot({ path: info.outputPath("lastfm-ajustes.png") });
  // Desconectar pede confirmação; manter conectado devolve o foco ao botão e nada é apagado.
  await disconnect.click();
  const dialog = page.getByRole("dialog", { name: "Desconectar o Last.fm?" });
  await expect(dialog).toContainText("Os resumos guardados saem deste PC.");
  await expect(dialog.getByRole("heading", { name: "Desconectar o Last.fm?" })).toBeFocused();
  await dialog.getByRole("button", { name: "Manter conectado" }).click();
  await expect(dialog).toBeHidden();
  await expect(disconnect).toBeFocused();
  expect(deletes).toEqual([]);
  await disconnect.click();
  await dialog.getByRole("button", { name: "Desconectar o Last.fm" }).click();
  await expect(section.getByText("Last.fm desconectado")).toBeVisible();
  await expect(section.getByLabel("Usuário do Last.fm")).toBeFocused();
  expect(deletes).toEqual(["delete"]);
});

test("Usuário inválido é explicado em português, junto do campo", async ({ page }) => {
  let sent = 0;
  const disconnected = { enabled: false, username: null, status: null, error_code: null, last_success_at: null };
  const connected = { enabled: true, username: "usuario-teste", status: "atrasada", error_code: null, last_success_at: null };
  await page.route("**/api/lastfm", (route) => route.fulfill({ json: sent ? connected : disconnected }));
  await page.route("**/api/lastfm/credentials", (route) => { sent += 1; return route.fulfill({ json: connected }); });
  await page.route("**/api/lastfm/sync", (route) => route.fulfill({ status: 202, json: { job_id: 7 } }));
  await page.route("**/api/jobs/7", (route) => route.fulfill({ json: { id: 7, kind: "lastfm_sync", status: "succeeded", stage: null, error_code: null, result_id: null } }));
  await page.goto("/ajustes/lastfm");
  const section = page.getByRole("region", { name: "Last.fm", exact: true });
  const user = section.getByLabel("Usuário do Last.fm");
  await user.fill("a b");
  await section.getByLabel("Chave da API do Last.fm").fill("fake-browser-key");
  await section.getByRole("button", { name: "Conectar o Last.fm" }).click();
  await expect(user).toHaveAttribute("aria-invalid", "true");
  await expect(user).toBeFocused();
  await expect(section.getByRole("alert")).toContainText("Use de 2 a 15 caracteres: letras, números, _ ou -.");
  expect(await user.evaluate((el: HTMLInputElement) => el.validationMessage)).toBe("");
  const described = await user.getAttribute("aria-describedby");
  expect(described).toContain("lastfm-username-error");
  expect(sent).toBe(0);
  await user.fill("usuario-teste");
  const refreshed = page.waitForResponse((response) => sent > 0 && new URL(response.url()).pathname === "/api/lastfm");
  await section.getByRole("button", { name: "Conectar o Last.fm" }).click();
  await refreshed;
  await expect(section.getByText("Conectado como usuario-teste")).toBeVisible();
  expect(sent).toBe(1);
});

test("Se o acompanhamento da leitura falha, Ajustes oferece tentar de novo", async ({ page }) => {
  await page.route("**/api/lastfm", (route) => route.fulfill({ json: { enabled: true, username: "usuario-teste", status: "ok", error_code: null, last_success_at: "2026-10-24T11:40:00Z" } }));
  await page.route("**/api/lastfm/sync", (route) => route.fulfill({ status: 202, json: { job_id: 9 } }));
  await page.route("**/api/jobs/9", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "não é json" }));
  await page.goto("/ajustes/lastfm");
  const section = page.getByRole("region", { name: "Last.fm", exact: true });
  await section.getByRole("button", { name: "Atualizar agora" }).click();
  // O react-query tenta três vezes antes de marcar o erro.
  await expect(section.getByRole("alert")).toContainText("Não foi possível acompanhar a atualização.", { timeout: 15_000 });
  await expect(section.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("A lista de integrações não mostra o Last.fm como indisponível", async ({ page }) => {
  await page.route("**/api/settings", (route) => route.fulfill({ json: {
    reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light", mcp_enabled: false, mcp_command: mcpCommand,
    keyboard_shortcuts: true, sidebar_state: "full", sidebar_side: "left", reserve_target_cents: null,
    integrations: [{ name: "lastfm", status: "desligada", last_success_at: null, last_error_code: null, detail: null, position_as_of: null }],
  } }));
  await page.route("**/api/lastfm", (route) => route.fulfill({ json: { enabled: false, username: null, status: null, error_code: null, last_success_at: null } }));
  await page.goto("/ajustes/lastfm");
  await expect(page.getByRole("region", { name: "Last.fm", exact: true })).toBeVisible();
  await page.goto("/ajustes/integracoes");
  await expect(page.locator("#integracoes")).toBeVisible();
  await expect(page.locator("#integration-lastfm")).toHaveCount(0);
});

test("Sem rede, Ajustes mostra a data da última leitura", async ({ page }) => {
  await page.route("**/api/lastfm", (route) => route.fulfill({ json: { enabled: true, username: "usuario-teste", status: "atrasada", error_code: "unavailable", last_success_at: "2026-10-20T15:00:00+00:00" } }));
  await page.goto("/ajustes/lastfm");
  const section = page.getByRole("region", { name: "Last.fm", exact: true });
  await expect(section.getByText("Sem atualização desde 20/10 às 12:00.")).toBeVisible();
  await expect(section.getByText("O último resumo continua guardado.", { exact: false })).toBeVisible();
});

test("O Ano mostra o resumo de música com a data da leitura", async ({ page }, info) => {
  await page.route(/\/api\/rituals\/years\/\d+$/, (route) => route.fulfill({ json: { ...ANO, blocks: [{ key: "lastfm", data: summary }, { key: "desconhecido", data: {} }] } }));
  await page.route("**/api/goals", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: "2026-10-24", habits: [] } }));
  await page.goto("/ano/2026");
  const block = page.locator("section[aria-labelledby=ano-lastfm-title]");
  await expect(block.getByRole("heading", { name: "Música em 2026" })).toBeVisible();
  await expect(block).toContainText("4.321 execuções no Last.fm");
  await expect(block.getByRole("listitem").first()).toContainText("Artista Um");
  await expect(block).toContainText("Faixa A, de Artista Um");
  await expect(block).toContainText("Sem atualização desde 20/10");
  await expect(block.locator(".ano-section-head")).toContainText("Música em 2026");
  await expect(block.getByRole("listitem").first()).toContainText("Artista Um · 120 execuções");
  expect((await new AxeBuilder({ page }).include("section[aria-labelledby=ano-lastfm-title]").analyze()).violations).toEqual([]);
  await block.screenshot({ path: info.outputPath("lastfm-ano.png") });
});
