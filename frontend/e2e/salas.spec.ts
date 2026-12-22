// Salas (WP 3.7; casos da 3.3 migrados de rooms.spec.ts). As salas nunca são chamadas: as portas
// (/api/rooms) e o resumo em cache da 3.5 (/api/rooms/{sala}/refresh) são simulados.
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { settings } from "../tests/settings-data";

const doors = [
  { room: "reading", url: "http://127.0.0.1:8788/", state: "open", checked_at: "2026-10-24T11:40:00Z" },
  { room: "gaming", url: "http://127.0.0.1:8790/", state: "closed", checked_at: "2026-10-24T11:40:00Z" },
];
const example = (room: string) => JSON.parse(readFileSync(`../docs/contracts/examples/${room}.json`, "utf8"));
const cached = (room: "reading" | "gaming", state = room === "reading" ? "open" : "closed") => ({
  room, reader_id: room === "reading" ? 1 : null, year: 2026, state,
  title: state === "closed" ? "Sala fechada" : null,
  message: state === "closed" ? "O Gaming Room não está rodando. Estes dados são da última consulta, ontem às 22:10." : null,
  last_consultation: state === "closed" ? "última consulta ontem às 22:10" : "última consulta às 08:12",
  fetched_at: state === "closed" ? "2026-10-24T01:10:00Z" : "2026-10-24T11:12:00Z", last_attempt_at: "2026-10-24T11:40:00Z",
  error_code: state === "closed" ? "room_unavailable" : null, stale: state === "closed", payload: example(room),
});
const empty = (room: string) => ({
  room, reader_id: room === "reading" ? 1 : null, year: 2026, state: "unknown", title: null, message: null, last_consultation: null,
  fetched_at: null, last_attempt_at: null, error_code: null, stale: true, payload: null,
});

async function mockRooms(page: Page, summaries: "draft" | "empty" = "empty", theme: "light" | "dark" = "light") {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", (route) => route.fulfill({ json: { ...settings, theme } }));
  await page.route("**/api/rooms/*/refresh*", (route) => {
    const room = new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming";
    return route.fulfill({ json: summaries === "draft" ? cached(room) : empty(room) });
  });
}

test("oferece abertura apenas para salas locais identificadas", async ({ page }) => {
  await mockRooms(page);
  let social = "closed";
  await page.route("**/api/rooms", (route) => route.fulfill({ json: [
    ...doors,
    { room: "watch", url: "http://127.0.0.1:8791/", state: "open", checked_at: doors[0].checked_at },
    { room: "social", url: "http://127.0.0.1:8795/", state: social, checked_at: doors[0].checked_at },
    { room: "content", url: "http://127.0.0.1:8793/", state: "open", checked_at: doors[0].checked_at },
    { room: "finance", url: "http://127.0.0.1:8796/", state: "open", checked_at: doors[0].checked_at },
  ] }));
  await page.goto("/salas");
  const section = page.getByRole("region", { name: "Outras salas" });
  await expect(section.getByRole("link", { name: /Abrir o Watch Room/ })).toHaveAttribute("href", "http://127.0.0.1:8791/");
  await expect(section.getByRole("link", { name: /Abrir o Content Room/ })).toHaveAttribute("href", "http://127.0.0.1:8793/");
  await expect(section.getByRole("link", { name: /Abrir o Finance Room/ })).toHaveAttribute("href", "http://127.0.0.1:8796/");
  await expect(section.getByRole("link", { name: /Abrir o Social Room/ })).toHaveCount(0);
  social = "open";
  await section.getByRole("button", { name: "Verificar outras salas" }).click();
  await expect(section.getByRole("link", { name: /Abrir o Social Room/ })).toHaveAttribute("href", "http://127.0.0.1:8795/");
});

test("oculta e reordena atalhos, preserva após recarregar e restaura o padrão", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", route => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Mostrar Watch Room" }).uncheck();
  await page.getByRole("button", { name: "Subir Content Room" }).click();
  const section = page.getByRole("region", { name: "Outras salas" });
  const cards = section.getByRole("article").getByRole("heading", { level: 3 });
  await expect(cards).toHaveText(["Content Room", "Social Room", "Finance Room"]);
  await page.reload();
  await expect(cards).toHaveText(["Content Room", "Social Room", "Finance Room"]);
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("button", { name: "Restaurar ordem e atalhos" }).click();
  await expect(cards).toHaveText(["Watch Room", "Social Room", "Content Room", "Finance Room"]);
});

test("resumo local distingue zero, ausência, desconexão e revogação", async ({ page }) => {
  await mockRooms(page);
  let state = "ok";
  let snapshot = { at: "2026-10-24T11:12:00.000002Z", films: 0 };
  await page.route("**/api/rooms/local/read", (route) => route.fulfill({ json: {
    status: state,
    summary: state === "ok" ? {
      room: "watch", generated_at: snapshot.at, timezone: "UTC", now_total: 0,
      year: { year: 2026, measures: [
        { key: "films", value: snapshot.films, unit: "count", quality: "measured", source: "diary" },
        { key: "measured_minutes", value: null, unit: "minutes", quality: "unknown", source: "diary" },
      ] },
    } : null,
  } }));
  await page.goto("/salas");
  await page.getByText("Conectar resumo de outra sala", { exact: true }).click();
  await page.getByLabel("Código do resumo").fill("watch:2026:exemplo");
  const read = page.getByRole("button", { name: "Consultar resumo" });
  await read.click();
  await expect(page.getByText("Sem informação", { exact: true })).toBeVisible();
  await expect(page.getByText("Filmes distintos")).toBeVisible();
  snapshot = { at: "2026-10-24T11:12:00.000001Z", films: 23 };
  await read.click();
  await expect(page.getByText("A sala respondeu com um resumo mais antigo.")).toBeVisible();
  await expect(page.getByText("23", { exact: true })).toHaveCount(0);
  state = "closed";
  await read.click();
  await expect(page.getByText("A sala está indisponível no PC.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Watch Room · 2026" })).toBeVisible();
  state = "incompatible";
  await read.click();
  await expect(page.getByText("A sala enviou um resumo incompatível.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Watch Room · 2026" })).toBeVisible();
  state = "revoked";
  await read.click();
  await expect(page.getByText("A sala não autorizou esta leitura. O resumo anterior foi apagado.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Watch Room · 2026" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);
});

const optional = (state: "open" | "closed", at = "2026-10-24T11:40:00Z") => [
  ...doors,
  ...([["watch", 8791], ["social", 8795], ["content", 8793], ["finance", 8796]] as const)
    .map(([room, port]) => ({ room, url: `http://127.0.0.1:${port}/`, state, checked_at: at })),
];
const films = (at: string) => ({ status: "ok", summary: {
  room: "watch", generated_at: at, timezone: "UTC", now_total: 0,
  year: { year: 2026, measures: [
    { key: "films", value: 0, unit: "count", quality: "measured", source: "diary" },
    { key: "measured_minutes", value: null, unit: "minutes", quality: "unknown", source: "diary" },
  ] },
} });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const theme of ["light", "dark"] as const) {
  test(`cartão da sala autorizada leva ao resumo com data, validade e aviso de conteúdo anterior (${theme})`, async ({ page }, info) => {
    await mockRooms(page, "empty", theme);
    let state: "open" | "closed" = "open";
    let response: unknown = films("2026-10-24T11:39:00Z");
    // A porta foi verificada às 08:38, antes da leitura.
    await page.route("**/api/rooms", (route) => route.fulfill({ json: optional(state, state === "open" ? "2026-10-24T11:38:00Z" : undefined) }));
    await page.route("**/api/rooms/local/read", (route) => route.fulfill({ json: response }));
    await page.goto("/salas");
    const section = page.getByRole("region", { name: "Outras salas" });
    const watch = section.getByRole("article", { name: "Watch Room" });
    const link = watch.getByRole("link", { name: "Ver resumo de 2026 do Watch Room" });
    // Sem autorização, nenhum cartão fala de resumo.
    await expect(section.getByRole("article")).toHaveCount(4);
    await expect(section.getByRole("article").getByText(/resumo|consulta/i)).toHaveCount(0);
    const fold = section.getByText("Conectar resumo de outra sala", { exact: true });
    await fold.click();
    await section.getByLabel("Código do resumo").fill("watch:2026:exemplo");
    await page.keyboard.press("Enter");
    await expect(watch.getByText("Última consulta hoje às 08:39")).toBeVisible();
    await expect(watch).toContainText("Some ao sair de Salas ou recarregar.");
    await expect(watch.getByText("Resumo anterior")).toHaveCount(0);
    await expect(section.getByRole("article").getByRole("link", { name: /Ver resumo/ })).toHaveCount(1);

    // O link reabre o painel e leva o foco ao resumo, também pelo teclado.
    await fold.click();
    const detail = section.getByRole("region", { name: "Watch Room · 2026" });
    await expect(detail).toBeHidden();
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(detail.getByRole("heading", { name: "Watch Room · 2026" })).toBeFocused();
    await expect(detail).toContainText("A sala conta o ano no fuso UTC.");
    await expect(detail.getByText("0", { exact: true })).toHaveCount(2);
    await expect(detail.getByText("Sem informação", { exact: true })).toHaveCount(1);

    // A sala fecha depois da leitura: o conteúdo continua, agora marcado como anterior.
    state = "closed";
    await section.getByRole("button", { name: "Verificar outras salas" }).click();
    await expect(watch.getByText("Resumo anterior", { exact: true })).toBeVisible();
    await expect(watch.getByText("Sala fechada", { exact: true })).toBeVisible();
    await expect(watch).toContainText("pode não estar instalada neste PC");
    await expect(detail).toContainText("A sala não confirmou estes números depois dessa consulta.");
    await expect(watch.locator("time")).toHaveAttribute("datetime", "2026-10-24T11:39:00Z");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    for (const width of info.project.name === "celular" ? [320, 390] : [1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await fits(page), `${width}px`).toBe(true);
      await section.screenshot({ path: info.outputPath(`outras-salas-${width}-${theme}.png`) });
    }

    // Revogação apaga o cartão e o detalhe, e o teclado continua no formulário.
    response = { status: "revoked" };
    await section.getByRole("button", { name: "Consultar resumo" }).click();
    await expect(link).toHaveCount(0);
    await expect(detail).toHaveCount(0);
    await expect(section.getByRole("button", { name: "Consultar resumo" })).toBeFocused();
  });
}

test("leitura que falha mantém o resumo como anterior e trocar o código apaga", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: optional("open", "2026-10-24T11:38:00Z") }));
  let response: unknown = films("2026-10-23T11:39:00Z");
  await page.route("**/api/rooms/local/read", (route) => route.fulfill({ json: response }));
  await page.goto("/salas");
  const watch = page.getByRole("article", { name: "Watch Room" });
  await page.getByText("Conectar resumo de outra sala", { exact: true }).click();
  const field = page.getByLabel("Código do resumo");
  const read = page.getByRole("button", { name: "Consultar resumo" });
  await read.click();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("watch:2026:exemplo");
  await read.click();
  await expect(watch).toContainText("Última consulta ontem às 08:39");
  await expect(watch.getByText("Resumo anterior")).toHaveCount(0);
  response = null;
  await read.click();
  await expect(page.getByText("Não foi possível consultar o resumo.")).toBeVisible();
  await expect(watch.getByText("Resumo anterior", { exact: true })).toBeVisible();
  // Outro perfil: o resumo do perfil anterior sai antes de qualquer consulta.
  await field.fill("watch:2026:outro");
  await expect(watch.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Watch Room · 2026" })).toHaveCount(0);

  response = films("2026-10-24T11:39:00Z");
  await read.click();
  await page.getByRole("button", { name: "Esquecer resumo" }).click();
  await expect(field).toBeFocused();
  await expect(watch.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);

  // Sair de Salas e voltar não traz o resumo, como a tela avisa.
  await field.fill("watch:2026:exemplo");
  await read.click();
  await watch.getByRole("link", { name: /Ver resumo/ }).click();
  await page.locator('a[href="/metas"]:visible').first().click();
  await page.goBack();
  await expect(page).toHaveURL(/\/salas#resumo-watch$/);
  await expect(watch).toBeVisible();
  await expect(watch.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);
  await expect(field).toHaveValue("");
  await expect(page.locator("#resumo-watch")).toHaveCount(0);
  await expect(watch.getByRole("heading", { name: "Watch Room" })).toBeFocused();
});

async function openWatchSummary(page: Page) {
  await mockRooms(page);
  await page.route("**/api/rooms", route => route.fulfill({ json: doors }));
  await page.route("**/api/rooms/local/read", route => route.fulfill({ json: films("2026-10-24T11:39:00Z") }));
  await page.goto("/salas");
  const watch = page.getByRole("article", { name: "Watch Room" });
  await page.getByText("Conectar resumo de outra sala", { exact: true }).click();
  const field = page.getByLabel("Código do resumo");
  await field.fill("watch:2026:exemplo");
  await page.getByRole("button", { name: "Consultar resumo" }).click();
  await watch.getByRole("link", { name: /Ver resumo/ }).click();
  await expect(page.locator("#resumo-watch")).toBeFocused();
  await expect(page).toHaveURL(/\/salas#resumo-watch$/);
  return { watch, field };
}

test("voltar da Semana ao resumo pede confirmação antes de perder o rascunho", async ({ page }) => {
  const { field } = await openWatchSummary(page);
  const path = "/api/rituals/weeks/2026-10-19";
  const week = await (await page.request.get(path)).json();
  const review = { revision: 1, mode: "completa", step: "rever", answers: {}, finished_at: null };
  await page.route(path, route => route.fulfill({ json: { ...week, review } }));
  await page.locator('a[href="/semana"]:visible').first().click();
  const draft = page.getByLabel("O que fica desta semana (opcional)");
  await draft.fill("Resposta em edição");
  await page.goBack();
  const dialog = page.getByRole("dialog", { name: "Sair com texto por salvar?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Continuar escrevendo" }).click();
  await expect(draft).toHaveValue("Resposta em edição");
  await page.goBack();
  await dialog.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page).toHaveURL(/\/salas#resumo-watch$/);
  await expect(field).toHaveValue("");
});

test("sair de Salas apaga o resumo mesmo antes de a próxima tela abrir", async ({ page }) => {
  const asset = /\/assets\/Ajustes-[\w-]+\.js$/;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(asset, async route => {
    await pending;
    await route.continue();
  });
  try {
    const { watch, field } = await openWatchSummary(page);

    const request = page.waitForRequest(asset);
    await page.locator('a[href="/ajustes"]:visible').first().click();
    await request;
    await expect(page).toHaveURL(/\/ajustes$/);
    await expect(page.locator("#resumo-watch")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/salas#resumo-watch$/);
    await expect(watch.getByRole("heading", { name: "Watch Room" })).toBeFocused();
    await expect(watch.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);
    await expect(field).toHaveValue("");
  } finally { release(); }
});

test("primeiro resumo que chega após fechar e reabrir Watch mantém o aviso", async ({ page }) => {
  await mockRooms(page);
  let observed = optional("open", "2026-10-24T11:38:00Z");
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/rooms", (route) => route.fulfill({ json: observed }));
  await page.route("**/api/rooms/local/read", async (route) => {
    await pending;
    await route.fulfill({ json: films("2026-10-24T11:39:00Z") });
  });
  await page.goto("/salas");
  const watch = page.getByRole("article", { name: "Watch Room" });
  const probe = page.getByRole("button", { name: "Verificar outras salas" });
  try {
    await page.getByText("Conectar resumo de outra sala", { exact: true }).click();
    await page.getByLabel("Código do resumo").fill("watch:2026:exemplo");
    const started = page.waitForRequest("**/api/rooms/local/read");
    await page.getByRole("button", { name: "Consultar resumo" }).click();
    await started;
    observed = optional("closed", "2026-10-24T11:40:00Z");
    await probe.click();
    await expect(watch.getByText("Sala fechada")).toBeVisible();
    observed = optional("open", "2026-10-24T11:41:00Z");
    await probe.click();
    await expect(watch.getByText("Sala aberta")).toBeVisible();
  } finally { release(); }
  await expect(watch.getByRole("link", { name: /Ver resumo/ })).toBeVisible();
  await expect(watch.getByText("Resumo anterior", { exact: true })).toBeVisible();
});

test("reabrir a sala sem nova leitura conserva o aviso de resumo anterior", async ({ page }) => {
  await mockRooms(page);
  let observed = optional("open", "2026-10-24T11:38:00Z");
  let response = films("2026-10-24T11:39:00Z");
  await page.route("**/api/rooms", (route) => route.fulfill({ json: observed }));
  await page.route("**/api/rooms/local/read", (route) => route.fulfill({ json: response }));
  await page.goto("/salas");
  const watch = page.getByRole("article", { name: "Watch Room" });
  const previous = watch.getByText("Resumo anterior", { exact: true });
  const probe = page.getByRole("button", { name: "Verificar outras salas" });
  const read = page.getByRole("button", { name: "Consultar resumo" });
  await page.getByText("Conectar resumo de outra sala", { exact: true }).click();
  await page.getByLabel("Código do resumo").fill("watch:2026:exemplo");
  await read.click();
  await expect(watch.getByRole("link", { name: /Ver resumo/ })).toBeVisible();
  observed = optional("closed", "2026-10-24T11:40:00Z");
  await probe.click();
  await expect(previous).toBeVisible();
  observed = optional("open", "2026-10-24T11:41:00Z");
  await probe.click();
  await expect(watch.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(previous).toBeVisible();
  response = films("2026-10-24T11:42:00Z");
  await read.click();
  await expect(watch.locator("time")).toHaveAttribute("datetime", "2026-10-24T11:42:00Z");
  await expect(previous).toHaveCount(0);
});

test("verificar as outras salas avisa a falha e conserva o estado com a hora", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: optional("closed") }));
  await page.goto("/salas");
  const section = page.getByRole("region", { name: "Outras salas" });
  await expect(section.getByText("Verificadas hoje às 08:40.")).toBeVisible();
  await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
  const check = section.getByRole("button", { name: "Verificar outras salas" });
  await check.click();
  await expect(section.getByText("Não foi possível verificar as outras salas. Este é o estado de hoje às 08:40.")).toBeVisible();
  await expect(check).toBeFocused();
  await expect(section.getByText("Sala fechada", { exact: true })).toHaveCount(4);
});

test("reordenar atalhos pelo teclado mantém o foco no botão", async ({ page }, info) => {
  await mockRooms(page);
  await page.goto("/salas");
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  const down = page.getByRole("button", { name: "Descer Watch Room" });
  await down.focus();
  for (let step = 0; step < 4; step++) await page.keyboard.press("Enter");
  await expect(down).toBeFocused();
  await expect(page.getByRole("region", { name: "Outras salas" }).getByRole("article").getByRole("heading", { level: 3 }))
    .toHaveText(["Social Room", "Content Room", "Finance Room", "Watch Room"]);
  if (info.project.name !== "celular") return;
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await fits(page)).toBe(true);
  const order = page.locator(".local-order");
  for (const target of await order.locator("label, button").all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await order.screenshot({ path: info.outputPath("personalizar-320.png") });
});

test("com as duas salas fechadas, a manchete situa o dado na última consulta", async ({ page }, info) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors.map((door) => ({ ...door, state: "closed" })) }));
  await page.route("**/api/rooms/*/refresh*", (route) => route.fulfill({
    json: cached(new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming", "closed") }));
  await page.goto("/salas");
  await expect(page.getByRole("heading", { level: 1 }))
    .toHaveText("Na última consulta, você estava lendo Grande Sertão: Veredas e jogando Hollow Knight: Silksong.");
  await expect(page.getByRole("article", { name: "Gaming Room" })).toContainText("Inicie o Gaming Room antes de abrir pelo navegador.");
  await expect(page.getByText("Na última consulta", { exact: true })).toHaveCount(2);
  await expect(page.getByText(/^(Lendo agora|Jogando)$/)).toHaveCount(0);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await fits(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("salas-fechadas.png"), fullPage: true });
});

test("manchete com uma sala fechada continua igual ao voltar, sem consultar de novo", async ({ page }, info) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  let reads = 0;
  await page.route("**/api/rooms/*/refresh*", (route) => {
    reads++;
    return route.fulfill({ json: cached(new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming") });
  });
  await page.goto("/salas");
  const headline = page.getByRole("heading", { level: 1 });
  const text = "Você está lendo Grande Sertão: Veredas. Na última consulta, estava jogando Hollow Knight: Silksong.";
  await expect(headline).toHaveText(text);
  await expect(page.getByRole("article", { name: "Reading Room" }).getByText("Lendo agora", { exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Gaming Room" }).getByText("Na última consulta", { exact: true })).toBeVisible();
  await page.locator('a[href="/metas"]:visible').first().click();
  await expect(page).toHaveURL(/\/metas$/);
  await page.goBack();
  await expect(headline).toHaveText(text);
  await expect(page).toHaveTitle(`${text} · TomorrowPath`);
  expect(reads).toBe(2);
  if (info.project.name === "celular") await page.setViewportSize({ width: 320, height: 844 });
  expect(await fits(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("manchete-mista.png") });
});

test("no celular, fora do PC, nenhuma sala tem link local nem promessa de acesso", async ({ page, baseURL }, info) => {
  const phone = "http://celular.exemplo.test";
  // O endereço do celular é simulado: a página vem do servidor do teste com outro hostname.
  await page.route(`${phone}/**`, async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({
      url: baseURL + url.pathname + url.search, headers: { ...route.request().headers(), origin: baseURL! },
    }) });
  });
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: optional("open") }));
  await page.goto(`${phone}/salas`);
  const section = page.getByRole("region", { name: "Outras salas" });
  await expect(section).toContainText("Estas salas abrem só no PC em que estão instaladas.");
  await expect(section.getByRole("listitem")).toHaveText(["Watch Room", "Social Room", "Content Room", "Finance Room"]);
  await expect(section.getByRole("link")).toHaveCount(0);
  await expect(section.getByRole("button")).toHaveCount(0);
  await expect(page.getByText(/Preparar lista/)).toHaveCount(0);
  await expect(page.locator('a[href*="127.0.0.1"], a[href*="localhost"]')).toHaveCount(0);
  await expect(page.getByText("A sala abre no PC.", { exact: true })).toHaveCount(2);
  for (const width of info.project.name === "celular" ? [320, 390] : [1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await fits(page), `${width}px`).toBe(true);
    await section.screenshot({ path: info.outputPath(`fora-do-pc-${width}.png`) });
  }
});

/** Área de transferência simulada: guarda o texto copiado e denuncia qualquer leitura. */
async function mockClipboard(page: Page, fails = false) {
  await page.evaluate((fails) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
    writeText: async (text: string) => {
      if (fails) throw new DOMException("bloqueado", "NotAllowedError");
      document.documentElement.dataset.copied = text;
    },
    readText: async () => { document.documentElement.dataset.clipboardRead = "sim"; return ""; },
  } }), fails);
}

async function openListPrep(page: Page, theme: "light" | "dark" = "light") {
  await mockRooms(page, "empty", theme);
  await page.route("**/api/rooms", route => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await page.getByText("Preparar lista de jogos ou livros", { exact: true }).click();
  return {
    source: page.getByLabel("Texto copiado"), result: page.getByLabel("Lista pronta, pode editar"),
    prepare: page.getByRole("button", { name: "Preparar lista", exact: true }), copy: page.getByRole("button", { name: "Copiar lista" }),
  };
}

for (const theme of ["light", "dark"] as const) {
  test(`preparar lista limpa, deixa editar e copia sem nenhuma requisição (${theme})`, async ({ page }, info) => {
    const { source, result, prepare, copy } = await openListPrep(page, theme);
    await mockClipboard(page);
    await page.waitForLoadState("networkidle");
    const requests: string[] = [];
    // Mudar a largura pode carregar fontes e imagens da casca; dados e navegação, não.
    page.on("request", request => { if (!["font", "image", "stylesheet"].includes(request.resourceType())) requests.push(request.url()); });
    const stored = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    const before = await stored();

    // Só marcadores: avisa e não abre uma lista vazia.
    await source.fill("-\n[ ]\n");
    await prepare.click();
    await expect(page.getByRole("alert")).toHaveText("Cole pelo menos um título.");
    await expect(source).toBeFocused();
    await expect(result).toHaveCount(0);

    const pasted = "1. Hades\n\n2. 1984;George Orwell\n- [x] Hades\n☐ 7 Days to Die\n";
    await source.fill(pasted);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await prepare.focus();
    await page.keyboard.press("Enter");
    await expect(result).toBeFocused();
    await expect(result).toHaveValue("Hades\n1984;George Orwell\nHades\n7 Days to Die");
    await expect(source).toHaveValue(pasted);
    const section = page.locator("details", { has: result });
    await expect(section.getByText("4 títulos.", { exact: true })).toBeVisible();
    await expect(section.getByRole("listitem")).toHaveText([/Adicionar jogo.*Vários de uma vez.*200/, /Aquisições.*Revisão em lote.*Título;Autor/]);

    const edited = "Hades\n1984;George Orwell\nCeleste";
    await result.fill(edited);
    await expect(section.getByText("3 títulos.", { exact: true })).toBeVisible();
    await copy.click();
    await expect(section.getByRole("status")).toHaveText("Lista copiada. Agora cole na sala.");
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toMatchObject({ copied: edited });
    await expect(page.locator("html")).not.toHaveAttribute("data-clipboard-read");

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    for (const width of info.project.name === "celular" ? [320, 390] : [768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await fits(page), `${width}px`).toBe(true);
      const [left, right] = [(await source.boundingBox())!, (await result.boundingBox())!];
      if (width !== 768) expect(right.y > left.y, `${width}px, um campo sob o outro`).toBe(width < 720);
      if (info.project.name === "celular") for (const target of await section.locator("summary, textarea, button").all()) {
        expect((await target.boundingBox())!.height, `${width}px`).toBeGreaterThanOrEqual(44);
      }
      const folder = process.env.TOMORROW_PATH_E2E_SHOTS;
      if (folder) await section.screenshot({ path: path.join(folder, `preparar-lista-${width}-${theme}.png`) });
    }

    // Editar depois de copiar retira o aviso, que valia para o texto anterior.
    await result.fill(Array.from({ length: 201 }, (_, i) => `Jogo ${i + 1}`).join("\n"));
    await expect(section.getByRole("status")).toBeEmpty();
    await expect(section.getByText("201 títulos. O Gaming Room aceita até 200 por vez, então leve em partes.")).toBeVisible();
    await section.getByRole("button", { name: "Limpar e começar outra" }).click();
    await expect(source).toBeFocused();
    await expect(source).toHaveValue("");
    await expect(result).toHaveCount(0);

    expect(await stored()).toBe(before);
    expect(requests).toEqual([]);
  });
}

test("preparar lista separa jogos e livros do mesmo texto sem perder a lista revisada", async ({ page }, info) => {
  const { source, result, prepare, copy } = await openListPrep(page);
  await mockClipboard(page);
  const section = page.locator("details", { has: source });
  const another = section.getByRole("button", { name: "Outra lista do mesmo texto" });
  const back = section.getByRole("button", { name: "Voltar à lista anterior" });
  const copied = () => page.evaluate(() => document.documentElement.dataset.copied);
  await expect(section.getByText("Antes de copiar, deixe na lista só jogos ou só livros.")).toBeVisible();

  const pasted = "1. Hades\n2. Duna;Frank Herbert\n3. Celeste\n4. 1984;George Orwell";
  const [mixed, games, books] = ["Hades\nDuna;Frank Herbert\nCeleste\n1984;George Orwell", "Hades\nCeleste", "Duna;Frank Herbert\n1984;George Orwell"];
  await source.fill(pasted);
  await prepare.click();
  await expect(result).toHaveValue(mixed);
  // Sem edição, a lista já é a do texto: não há outra a preparar.
  await expect(another).toHaveCount(0);

  await result.fill(games);
  await copy.click();
  await expect.poll(copied).toBe(games);
  await another.focus();
  await page.keyboard.press("Enter");
  await expect(result).toBeFocused();
  await expect(result).toHaveValue(mixed);
  await expect(source).toHaveValue(pasted);
  await expect(section.getByRole("status")).toHaveText("A lista anterior fica guardada só nesta visita.");

  await result.fill(books);
  await expect(section.getByRole("status")).toBeEmpty();
  await copy.click();
  await expect.poll(copied).toBe(books);

  // As duas listas revisadas se alternam, sem perder nenhuma.
  await back.click();
  await expect(result).toHaveValue(games);
  await back.click();
  await expect(result).toHaveValue(books);

  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const last = section.getByRole("button", { name: "Limpar e começar outra" });
  for (const width of info.project.name === "celular" ? [320, 390] : [768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await fits(page), `${width}px`).toBe(true);
    // A última ação aparece inteira, sem ficar sob a barra de navegação, e o último item da barra também.
    const ends = [last, ...(info.project.name === "celular" ? [page.locator("nav.bottom-nav a, nav.bottom-nav button").last()] : [])];
    for (const end of ends) {
      const whole = await end.evaluate(el => {
        if (!el.closest("nav")) el.scrollIntoView({ block: "center", behavior: "instant" });
        const { left, right, top, bottom } = el.getBoundingClientRect();
        const middle = (top + bottom) / 2;
        return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight && el.scrollWidth <= el.clientWidth
          && [left + 4, right - 4].every(x => el.contains(document.elementFromPoint(x, middle)));
      });
      expect(whole, `${width}px, ${await end.textContent()}`).toBe(true);
    }
    if (info.project.name === "celular") for (const target of await section.locator("button").all()) {
      expect((await target.boundingBox())!.height, `${width}px`).toBeGreaterThanOrEqual(44);
    }
    const folder = process.env.TOMORROW_PATH_E2E_SHOTS;
    if (folder) await section.screenshot({ path: path.join(folder, `preparar-lista-mista-${width}.png`) });
  }

  // Esvaziada, a lista não é guardada: o texto original volta a ficar disponível.
  await result.fill("");
  await back.click();
  await expect(result).toHaveValue(games);
  await another.click();
  await expect(result).toHaveValue(mixed);

  await last.click();
  await expect(source).toBeFocused();
  await source.fill("- Tunic");
  await prepare.click();
  await expect(result).toHaveValue("Tunic");
  await expect(back).toHaveCount(0);
});

test("preparar lista conserva o texto selecionado quando a cópia falha", async ({ page }) => {
  const { source, result, prepare, copy } = await openListPrep(page);
  await mockClipboard(page, true);
  await source.fill("- Hades");
  await prepare.click();
  await expect(page.getByText("1 título.", { exact: true })).toBeVisible();
  await result.fill("Hades II");
  await copy.click();
  await expect(page.getByRole("alert")).toHaveText("Não foi possível copiar. A lista está selecionada, use Ctrl+C.");
  await expect(result).toHaveValue("Hades II");
  await expect(source).toHaveValue("- Hades");
  await expect(result).toBeFocused();
  expect(await result.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe("Hades II");
  await mockClipboard(page);
  await copy.click();
  await expect(page.getByText("Lista copiada. Agora cole na sala.", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("sair de Salas e voltar, ou recarregar, apaga a lista preparada", async ({ page }) => {
  const { source, result, prepare } = await openListPrep(page);
  const fold = page.getByText("Preparar lista de jogos ou livros", { exact: true });
  const fill = async () => {
    await source.fill("- Hades\n- Celeste");
    await prepare.click();
    await expect(result).toHaveValue("Hades\nCeleste");
  };
  const expectEmpty = async () => {
    await expect(source).toBeHidden();
    await fold.click();
    await expect(source).toHaveValue("");
    await expect(result).toHaveCount(0);
  };
  await fill();
  await page.locator('a[href="/ajustes"]:visible').first().click();
  await expect(page).toHaveURL(/\/ajustes$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/salas$/);
  await expectEmpty();
  await fill();
  await page.reload();
  await expectEmpty();
});

test("revisão: erro no detalhe da lista permite repetir e conserva o percentual em cache", async ({ page }) => {
  await mockRooms(page);
  const list = { id: 71, title: "Filmes de teste", domain: "filme", area_id: null, archived: false, revision: 1 };
  await page.route("**/api/lists", route => route.fulfill({ json: [list] }));
  let broken = true;
  await page.route("**/api/lists/71", route => broken ? route.fulfill({ body: "invalid json" }) : route.fulfill({ json: { ...list, items: [], progress: { completed: 1, total: 4, abandoned: 0, percent: "25" } } }));
  await page.goto("/salas");
  const card = page.getByRole("article", { name: "Filmes de teste" });
  await expect(card.getByRole("alert")).toContainText("Não foi possível carregar o progresso", { timeout: 10000 });
  broken = false;
  await card.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(card).toContainText("25%");
  broken = true;
  await page.locator('a[href="/metas"]:visible').first().click();
  await page.locator('a[href="/salas"]:visible').first().click();
  await expect(card.getByRole("alert")).toContainText("Mostrando a última leitura", { timeout: 10000 });
  await expect(card).toContainText("25%");
});

for (const theme of ["light", "dark"] as const) {
  test(`salas iguais ao draft, sem botão primário (${theme})`, async ({ page }, info) => {
    await mockRooms(page, "draft", theme);
    await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
    await page.goto("/salas");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Você está lendo Grande Sertão: Veredas. Na última consulta, estava jogando Hollow Knight: Silksong.");
    // O estado fica na pílula de cada porta, com a hora da última consulta; a manchete não repete.
    await expect(page.locator(".headline__sub")).toHaveCount(0);
    const reading = page.getByRole("article", { name: "Reading Room" });
    const gaming = page.getByRole("article", { name: "Gaming Room" });
    await expect(reading).toContainText("62% lido");
    await expect(reading).toContainText("Livros em 2026");
    await expect(gaming).toContainText("18 h · 41% das conquistas");
    await expect(gaming).toContainText("Jogos zerados em 2026");
    await expect(gaming).toContainText("última consulta ontem às 22:10");
    await expect(gaming).not.toContainText("não está rodando");
    // Decisão 19: as portas são o próximo passo; nenhum primário na tela.
    await expect(page.locator("main .button--primary:visible")).toHaveCount(0);
    // reading_minutes é unknown no contrato: some, nunca vira "0 h".
    await expect(reading).not.toContainText("Horas de leitura");
    await expect(page.locator("main")).not.toContainText(/\b0 livros|\b0 h\b/);
    await page.screenshot({ path: info.outputPath(`salas-${theme}.png`), fullPage: true });
  });
}

test("listas com porcentagem, nova lista e página da lista", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  const lists = [{ id: 41, title: "Clássicos do Kurosawa", domain: "filme", description: null, archived: false, revision: 1 }];
  const items = ["Rashomon", "Os Sete Samurais", "Yojimbo", "Viver", "Ran", "Kagemusha", "Dersu Uzala", "Céu e Inferno", "Barba Ruiva", "Trono Manchado de Sangue"]
    .map((title, index) => ({ id: index + 1, list_id: 41, title, position: index, state: index < 4 ? "concluido" : "quero", progress: null, total: null, unit: null, completed_at: index < 4 ? "2026-01-31T12:00:00Z" : null, revision: 1 }));
  const detail = () => {
    const done = items.filter((item) => item.state === "concluido").length;
    return { ...lists[0], items, progress: { completed: done, total: items.length, abandoned: 0, percent: items.length ? String(done * 100 / items.length) : null } };
  };
  let created: unknown = null;
  await page.route("**/api/lists", (route) => {
    if (route.request().method() === "POST") { created = route.request().postDataJSON(); return route.fulfill({ status: 201, json: { ...lists[0], id: 42 } }); }
    return route.fulfill({ json: lists });
  });
  await page.route("**/api/lists/41", (route) => route.fulfill({ json: detail() }));
  await page.route("**/api/lists/41/items/*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").at(-1));
    items.splice(items.findIndex((item) => item.id === id), 1);
    return route.fulfill({ status: 204 });
  });
  await page.goto("/salas");
  const list = page.getByRole("article", { name: "Clássicos do Kurosawa" });
  await expect(list).toContainText("4 de 10 vistos · 40%");
  await expect(list.getByRole("link", { name: "Ver os 10 filmes" })).toBeVisible();
  const opener = page.getByRole("button", { name: "Nova lista" });
  await opener.click();
  await expect(page.getByRole("heading", { name: "Nova lista" })).toBeFocused();
  await page.getByLabel("Nome da lista").fill("Séries para terminar");
  await page.getByLabel("Tipo").selectOption("serie");
  await page.getByRole("button", { name: "Criar a lista" }).click();
  await expect.poll(() => created).toEqual({ title: "Séries para terminar", domain: "serie" });
  await expect(opener).toBeFocused();
  await list.getByRole("link", { name: "Clássicos do Kurosawa" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Você viu 4 de 10 filmes.");
  await expect(page.locator(".headline__sub")).toContainText("40%");
  await page.getByRole("button", { name: "Tirar Rashomon da lista" }).click();
  // Tirar um item avisa que o denominador muda (03 §4.3).
  await expect(page.getByText("A lista passa de 10 para 9 itens, e o percentual muda junto.")).toBeVisible();
  await page.getByRole("button", { name: "Tirar da lista", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Você viu 3 de 9 filmes.");
  await expect(page.getByLabel("Estado de Os Sete Samurais")).toBeFocused();
});

async function mockImportList(page: Page, preview: object | { status: number; json: object }) {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  const lists = [{ id: 51, title: "Para ver", domain: "filme", description: null, archived: false, revision: 1 }];
  const detail = { ...lists[0], items: [], progress: { completed: 0, total: 0, abandoned: 0, percent: null } };
  await page.route("**/api/lists", (route) => route.fulfill({ json: lists }));
  await page.route("**/api/lists/51", (route) => route.fulfill({ json: detail }));
  const calls: { method: string; path: string; search: string; body: string | null }[] = [];
  await page.route("**/api/lists/51/import**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push({ method: request.method(), path: url.pathname, search: url.search, body: request.postData() });
    if (url.pathname.endsWith("/preview")) return "status" in preview ? route.fulfill(preview) : route.fulfill({ json: preview });
    if (request.method() === "DELETE") return route.fulfill({ json: { removed: 3 } });
    return route.fulfill({ json: { source: "letterboxd", created: 3, existing: 2, ignored: 0, batch: "lote1" } });
  });
  return calls;
}
const csv = { name: "watchlist.csv", mimeType: "text/csv", buffer: Buffer.from("Date,Name,Year,Letterboxd URI" + String.fromCharCode(10)) };

test("importar CSV mostra a prévia antes de gravar, e a importação pode ser desfeita", async ({ page }) => {
  const calls = await mockImportList(page, { source: "letterboxd", new: 3, existing: 2, ignored: 0 });
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Filmes sem data de visto entram como").selectOption("concluido");
  await section.getByLabel("Arquivo CSV").setInputFiles(csv);
  await expect(section.getByRole("status")).toContainText("watchlist.csv · 3 filmes novos do Letterboxd. 2 já estavam na lista.");
  // Escolher o arquivo só lê: nada foi gravado.
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual(["POST /api/lists/51/import/preview"]);
  expect(calls[0].body).toContain("Letterboxd URI");
  await section.getByRole("button", { name: "Importar" }).click();
  await expect(section.getByRole("status")).toContainText("3 filmes importados do Letterboxd.");
  const write = calls[1];
  expect(`${write.method} ${write.path}`).toBe("POST /api/lists/51/import");
  expect(new URLSearchParams(write.search).get("state")).toBe("concluido");
  await section.getByRole("button", { name: "Desfazer importação" }).click();
  await expect(section.getByRole("status")).toContainText("Importação desfeita.");
  expect(`${calls[2].method} ${calls[2].path}`).toBe("DELETE /api/lists/51/import/lote1");
  await expect(section.getByRole("button", { name: "Desfazer importação" })).toHaveCount(0);
});

test("importar CSV: cancelar a prévia não grava nada", async ({ page }) => {
  const calls = await mockImportList(page, { source: "letterboxd", new: 1, existing: 0, ignored: 0 });
  await page.goto("/listas/51");
  const section = page.getByRole("region", { name: "Importar de um arquivo" });
  await section.getByLabel("Arquivo CSV").setInputFiles(csv);
  await expect(section.getByRole("status")).toContainText("1 filme novo do Letterboxd.");
  await section.getByRole("button", { name: "Cancelar" }).click();
  await expect(section.getByRole("button", { name: "Importar" })).toHaveCount(0);
  await expect(section.getByRole("status")).not.toContainText("Letterboxd");
  expect(calls).toHaveLength(1);
});

test("nova tentativa mantém o foco durante e depois da consulta", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  let requests = 0;
  await page.route("**/api/rooms", async (route) => {
    requests++;
    await pending;
    await route.fulfill({ json: doors });
  });
  const retry = page.getByRole("article", { name: "Gaming Room" }).getByRole("button", { name: "Tentar de novo" });
  try {
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toContainText("Consultando as salas");
    await expect(retry).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(retry).toBeFocused();
  } finally { release(); }
  await expect(page.getByRole("status", { includeHidden: true }).and(page.locator(".salas__notice"))).not.toContainText("Consultando as salas");
  await expect(retry).toBeFocused();
  expect(requests).toBe(1);
});

for (const previous of [false, true]) {
  test(`nova tentativa anuncia consulta após erro (consulta anterior: ${previous})`, async ({ page }) => {
    await mockRooms(page);
    await page.route("**/api/rooms", (route) => route.fulfill({ json: previous ? doors : null }));
    await page.goto("/salas");
    const retry = page.getByRole("button", { name: "Tentar de novo" }).first();
    if (previous) {
      await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
      await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
      await retry.click();
    }
    await expect(page.getByRole("alert")).toBeVisible();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/rooms", async (route) => {
      await pending;
      await route.fulfill({ json: doors });
    });
    try {
      await retry.click();
      await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toHaveText("Consultando as salas…");
    } finally { release(); }
    await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("status", { includeHidden: true }).and(page.locator(".salas__notice"))).not.toContainText("Consultando as salas");
  });
}

test("última consulta vem do resumo em cache, com a data e a hora da consulta", async ({ page }) => {
  // As faixas hoje, ontem e dd/mm (no fuso de São Paulo) são testadas no backend (test_relative_moment_ranges).
  for (const [label, at] of [["última consulta às 23:00", "2026-03-01T02:00:00Z"], ["última consulta ontem às 23:00", "2026-02-28T02:00:00Z"], ["última consulta em 20/12/2025", "2025-12-20T12:30:00Z"]]) {
    await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
    await page.route("**/api/rooms/*/refresh*", (route) => route.fulfill({ json: { ...cached("reading"), last_consultation: label, fetched_at: at } }));
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    await expect(reading.locator("time")).toHaveText(label);
    await expect(reading.locator("time")).toHaveAttribute("datetime", at);
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`portas abertas e fechadas mantêm links, ícones e acessibilidade (${theme})`, async ({ page }, info) => {
    await mockRooms(page, "empty", theme);
    await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    const gaming = page.getByRole("article", { name: "Gaming Room" });
    await expect(reading.getByText("Sala aberta", { exact: true })).toBeVisible();
    await expect(gaming.getByText("Sala fechada", { exact: true })).toBeVisible();
    await expect(reading.getByRole("link", { name: "Abrir o Reading Room" })).toHaveAttribute("href", doors[0].url);
    await expect(gaming.getByRole("link", { name: "Abrir o Gaming Room" })).toHaveAttribute("href", doors[1].url);
    // No navegador abre outra aba; no aplicativo do Windows, a janela da sala. O aviso serve aos dois.
    await expect(reading.getByRole("link", { name: "Abrir o Reading Room (abre em outra janela)", exact: true })).toBeVisible();
    // Mesmo vazia ou fechada, cada porta mostra o ícone da sua sala, o mesmo do atalho do Windows.
    await expect(reading.locator(".room-door__mark")).toBeVisible();
    await expect(reading.locator(".room-door__mark use")).toHaveAttribute("href", "#rr-simbolo");
    await expect(gaming.locator(".room-door__mark")).toBeVisible();
    await expect(gaming.locator(".room-door__mark use")).toHaveAttribute("href", "#gr-simbolo");
    await page.screenshot({ path: info.outputPath(`salas-vazias-${theme}.png`), fullPage: true });
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    )).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const link of await page.locator("main a:visible, main button:visible").all()) {
        const box = await link.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
    }
    // A ordem do Tab segue a ordem da tela: o link da primeira porta, depois os controles da segunda.
    await page.getByRole("link", { name: "Abrir o Reading Room" }).focus();
    await page.keyboard.press("Tab");
    await expect(gaming.getByRole("button", { name: "Tentar de novo" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeFocused();
    await expect(page.locator("main")).not.toContainText(/0 livros|0 h|Silksong|Grande Sertão/);
  });
}

test("durante a consulta os links já estão disponíveis, sem inventar estado", async ({ page }) => {
  await mockRooms(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/rooms", async (route) => {
    await pending;
    await route.fulfill({ json: doors });
  });
  try {
    await page.goto("/salas");
    await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toContainText("Consultando as salas");
    await expect(page.getByRole("link", { name: "Abrir o Reading Room" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
    await expect(page.getByText("Sala fechada", { exact: true })).toHaveCount(0);
  } finally { release(); }
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
});

for (const result of ["consulta com falha", "sem consulta anterior"] as const) {
  test(`Sala aberta permite recuperar o resumo (${result})`, async ({ page }) => {
    await mockRooms(page);
    await page.route("**/api/rooms", route => route.fulfill({ json: doors }));
    const initial = result === "consulta com falha"
      ? null
      : { ...empty("reading"), last_attempt_at: doors[0].checked_at };
    await page.route("**/api/rooms/reading/refresh*", route => {
      const forced = new URL(route.request().url()).searchParams.get("force") === "true";
      return route.fulfill({ json: forced ? cached("reading") : initial });
    });
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    await expect(reading.getByText("Sala aberta", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resumo das salas indisponível.");
    if (initial === null) {
      await expect(reading.getByText("Não foi possível consultar o resumo agora.")).toBeVisible();
    }
    await reading.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(reading.getByText("Grande Sertão: Veredas")).toBeVisible();
  });
}

test("Salas distingue erro sem resumo de duas consultas vazias", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", route => route.fulfill({ json: [doors[0], { ...doors[1], state: "open" }] }));
  let failed = true;
  let gamingTotal = 1;
  await page.route("**/api/rooms/*/refresh*", route => {
    const room = new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming";
    const valid = cached(room, "open");
    return route.fulfill({ json: failed
      ? { ...empty(room), state: "error", message: "Erro na consulta." }
      : { ...valid, payload: { ...valid.payload, now: [], now_total: room === "gaming" ? gamingTotal : 0 } } });
  });
  await page.goto("/salas");
  await expect(page.getByText("Erro na consulta.")).toHaveCount(2);
  const headline = page.getByRole("heading", { level: 1 });
  await expect(headline).toHaveText("Resumo das salas indisponível.");
  failed = false;
  await page.getByRole("article", { name: "Reading Room" }).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(headline).toHaveText("Resumo de uma sala indisponível.");
  const gaming = page.getByRole("article", { name: "Gaming Room" });
  const retryGaming = gaming.getByRole("button", { name: "Tentar de novo" });
  await retryGaming.click();
  await expect(gaming.getByText("Jogos zerados em 2026")).toBeVisible();
  await expect(gaming.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(headline).toHaveText("Resumo de uma sala indisponível.");
  gamingTotal = 0;
  await retryGaming.click();
  await expect(headline).toHaveText("Nada em andamento nas salas.");
  await expect(retryGaming).toHaveCount(0);
});

test("sem consulta anterior não mostra zero e permite tentar de novo", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: [] }));
  await page.goto("/salas");
  await expect(page.getByText("Sem consulta", { exact: true })).toHaveCount(2);
  await expect(page.locator(".room-door__mark")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/0 livros|0 h/);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.getByRole("button", { name: "Tentar de novo" }).first().click();
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
});

test("falha inicial mantém as portas e tentar de novo recupera a consulta", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
  await page.goto("/salas");
  await expect(page.getByRole("alert")).toContainText("Não foi possível consultar as salas");
  await expect(page.getByRole("link", { name: "Abrir o Reading Room" })).toBeVisible();
  await expect(page.getByText("Sala fechada", { exact: true })).toHaveCount(0);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.getByRole("button", { name: "Tentar de novo" }).first().click();
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("falha ao atualizar mantém a última consulta marcada como desatualizada", async ({ page }) => {
  await mockRooms(page, "draft");
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("alert")).toContainText("Estado desatualizado");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Reading Room" }).locator("time")).toHaveAttribute("datetime", "2026-10-24T11:12:00Z");
  await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
});

test("leitor inexistente oferece voltar ao leitor principal", async ({ page }) => {
  await mockRooms(page);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  let reader: unknown = null;
  await page.route("**/api/rooms/reading/reader", (route) => { reader = route.request().postDataJSON(); return route.fulfill({ json: reader }); });
  await page.addInitScript(() => {
    const send = window.fetch;
    let failOnce = true;
    window.fetch = (input, init) => {
      if (failOnce && String(input) === "/api/rooms/reading/reader" && init?.method === "PUT") {
        failOnce = false;
        return Promise.resolve(new Response(null, { status: 503 }));
      }
      return send(input, init);
    };
  });
  await page.route("**/api/rooms/reading/refresh*", (route) => route.fulfill({ json: {
    ...empty("reading"), state: "reader_not_found", title: "Leitor não encontrado", error_code: "reader_not_found",
    message: "O Reading Room não tem o leitor escolhido. Volte ao leitor principal.",
  } }));
  await page.goto("/salas");
  const reading = page.getByRole("article", { name: "Reading Room" });
  await expect(reading).toContainText("Leitor não encontrado · O Reading Room não tem o leitor escolhido.");
  await reading.getByRole("button", { name: "Usar o leitor principal" }).click();
  await expect(reading.getByRole("alert")).toHaveText("Não foi possível trocar o leitor. Tente de novo.");
  await reading.getByRole("button", { name: "Usar o leitor principal" }).click();
  await expect.poll(() => reader).toEqual({ reader_id: 1 });
  await expect(reading.getByRole("alert")).toHaveCount(0);
});

for (const outcome of ["falha", "interrupção", "resposta do perfil anterior", "resposta tardia do leitor principal"] as const) {
  test(`trocar para o leitor principal protege Salas e Hoje (${outcome})`, async ({ page }) => {
    await mockRooms(page);
    await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
    const old = cached("reading", "reader_not_found");
    const previous = { ...old, reader_id: 2, payload: {
      ...old.payload, reader: { id: 2 }, now: [{ ...old.payload.now[0], title: "Livro do perfil dois" }],
    }, title: "Leitor não encontrado", message: "Volte ao leitor principal." };
    const principal = cached("reading");
    await page.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        if (response.headers.has("x-test-interrupt")) throw new DOMException("Consulta interrompida", "AbortError");
        return response;
      };
    });
    let confirmed = false;
    await page.route("**/api/rooms/reading/reader", (route) => {
      expect(route.request().postDataJSON()).toEqual({ reader_id: 1 });
      confirmed = true;
      return route.fulfill({ json: { reader_id: 1 } });
    });
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let started = 0;
    let completed = 0;
    await page.route("**/api/rooms/reading/refresh*", async (route) => {
      if (!confirmed) return route.fulfill({ json: previous });
      started++;
      await pending;
      if (outcome === "interrupção") {
        await route.fulfill({ headers: { "x-test-interrupt": "1" }, json: principal });
      } else {
        await route.fulfill({ json: outcome === "falha" ? null : outcome === "resposta do perfil anterior" ? previous : principal });
      }
      completed++;
    });
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    const oldBook = page.getByText("Livro do perfil dois", { exact: true });
    try {
      await expect(oldBook).toBeVisible();
      await reading.getByRole("button", { name: "Usar o leitor principal" }).click();
      await expect.poll(() => started).toBe(1);
      if (outcome === "interrupção") {
        await page.locator('a[href="/hoje"]:visible').first().click();
        await expect(page).toHaveURL(/\/hoje$/);
        await expect(page.getByRole("link", { name: "Ver as salas" })).toBeVisible();
      }
      await expect(oldBook).toHaveCount(0);
    } finally { release(); }
    await expect.poll(() => completed).toBe(1);
    if (outcome !== "interrupção") {
      const notice = outcome === "resposta tardia do leitor principal" ? "Grande Sertão: Veredas" : "Não foi possível consultar o resumo agora.";
      await expect(reading.getByText(notice)).toBeVisible();
      await page.locator('a[href="/hoje"]:visible').first().click();
      await expect(page).toHaveURL(/\/hoje$/);
    }
    if (outcome === "resposta tardia do leitor principal") {
      await expect(page.getByRole("link", { name: /Grande Sertão: Veredas/ })).toBeVisible();
      expect(started).toBe(1);
    } else {
      await expect(page.getByText("Não foi possível conferir o Reading Room.")).toBeVisible();
    }
    await expect(oldBook).toHaveCount(0);
  });
}

// Use o Chromium completo. O Playwright desativa por padrão o cache de ida e volta.
const withCache = test.extend({ launchOptions: { channel: "chromium", ignoreDefaultArgs: ["--disable-back-forward-cache"] } });
withCache("navegação cancelada antes de sair do documento mantém a leitura em Salas", async ({ page }) => {
  const { field } = await openWatchSummary(page);
  // Simule um beforeunload cancelado, sem depender do diálogo nativo no modo headless.
  await page.evaluate(() => {
    window.addEventListener("beforeunload", event => event.preventDefault(), { once: true });
    window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  });
  await expect(page).toHaveURL(/\/salas#resumo-watch$/);
  await expect(field).toHaveValue("watch:2026:exemplo");
  await expect(page.locator("#resumo-watch")).toBeVisible();
});

for (const direction of ["Voltar", "Avançar"]) {
  withCache(`restaurar Salas pelo cache do navegador não recupera o resumo nem o código (${direction})`, async ({ page }) => {
    const other = "/rooms/watch.svg";
    if (direction === "Avançar") await page.goto(other);
    const { watch, field } = await openWatchSummary(page);
    await page.evaluate(() => window.addEventListener("pageshow", event => {
      if (event.persisted) document.documentElement.dataset.restored = "true";
    }));
    if (direction === "Avançar") {
      await page.goBack(); // Só o fragmento mudou. A leitura continua na mesma visita.
      await expect(page).toHaveURL(/\/salas$/);
      await expect(field).toHaveValue("watch:2026:exemplo");
      await expect(page.locator("#resumo-watch")).toBeVisible();
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL(other);
      await page.evaluate(() => history.forward());
    } else {
      await page.goto(other);
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL(/\/salas#resumo-watch$/);
      await expect(watch.getByRole("heading", { name: "Watch Room" })).toBeFocused();
    }
    await expect(page.locator("html")).toHaveAttribute("data-restored", "true");
    await expect(field).toHaveValue("");
    await expect(page.locator("#resumo-watch")).toHaveCount(0);
    await expect(watch.getByRole("link", { name: /Ver resumo/ })).toHaveCount(0);
  });
}
