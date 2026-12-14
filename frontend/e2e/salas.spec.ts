// Salas (WP 3.7; casos da 3.3 migrados de rooms.spec.ts). As salas nunca são chamadas: as portas
// (/api/rooms) e o resumo em cache da 3.5 (/api/rooms/{sala}/refresh) são simulados.
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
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
  await expect(page.getByText(/Última leitura disponível/)).toBeVisible();
  state = "incompatible";
  await read.click();
  await expect(page.getByText("A sala enviou um resumo incompatível.")).toBeVisible();
  await expect(page.getByText(/Última leitura disponível/)).toBeVisible();
  state = "revoked";
  await read.click();
  await expect(page.getByText("A sala não autorizou esta leitura. O resumo anterior foi apagado.")).toBeVisible();
  await expect(page.getByText(/Última leitura disponível/)).toHaveCount(0);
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Você está lendo Grande Sertão: Veredas e jogando Hollow Knight: Silksong.");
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
