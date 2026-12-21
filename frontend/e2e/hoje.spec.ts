// Hoje, Encerramento e volta (WP 2.5) com os dados fictícios de dados-do-dia.md (24/10/2026).
// A agenda do Google chega na 2.1: a agenda simulada do apêndice entra por page.route.
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page, Route } from "@playwright/test";
import { test, expect } from "./fixtures";

const AT = (hm: string) => `2026-10-24T${hm}:00-03:00`;
const task = (id: number, title: string, estimate_min: number | null, extra: Record<string, unknown> = {}) => ({
  id, title, estimate_min, area_id: null, area_name: null, planned_on: "2026-10-24", due_on: null,
  state: "aberta", done_at: null, revision: 1, ...extra,
});
const APPENDIX = {
  date: "2026-10-24", window: { wake: "08:00", bed: "18:00" }, sleep_enabled: false, night: null,
  margin_pct: 30, margin_offer: false, calendar_coverage: true, calendar_connected: true,
  capacity: { livre_min: 405, capacidade_min: 283, planejado_min: 85, saldo_min: 198, margem_pct: 30, cobertura_completa: true, eventos_sem_fim: 0, tarefas_sem_estimativa: 0 },
  events: [
    { title: "Caminhada", start: AT("09:00"), end: AT("09:45"), transparent: false },
    { title: "Almoço com a família", start: AT("11:00"), end: AT("12:00"), transparent: false },
    { title: "Conserto do carro", start: AT("15:00"), end: AT("16:30"), transparent: false },
    { title: "Jogo do campeonato (TV)", start: AT("20:00"), end: AT("22:00"), transparent: false },
  ],
  tasks: [
    task(1, "Pagar a conta de luz", 20, { due_on: "2026-10-30", area_id: 1, area_name: "Dinheiro" }),
    task(2, "Responder orçamento do eletricista", 25, { area_id: 2, area_name: "Casa" }),
    task(3, "Separar livros para doar", 40, { area_id: 3, area_name: "Pessoal" }),
  ],
  carried: [] as ReturnType<typeof task>[],
  invoices: [{ id: 1, account_name: "Nubank", currency: "BRL", closes_on: "2026-10-24", due_on: "2026-11-01", total_cents: 431280, payment_status: "desconhecido" }],
  previous_open_on: "2026-10-23", close_state: null as string | null,
};
const HABITS = {
  date: "2026-10-24",
  habits: [
    { id: 1, name: "Caminhada", archived: false, paused: false, strength: 0.72, days: [{ date: "2026-10-24", result: null, paused: false }] },
    { id: 2, name: "Leitura antes de dormir", archived: false, paused: false, strength: 0.58, days: [{ date: "2026-10-24", result: null, paused: false }] },
    { id: 3, name: "Violão 3× por semana", archived: false, paused: true, strength: 0.4, days: [{ date: "2026-10-24", result: null, paused: true }] },
  ],
};
const weather = (hm: string, temperature: number, isDay: boolean) => ({
  enabled: true, city: "Rio de Janeiro", provider: "open_meteo", attribution: "Open-Meteo", fetched_at: AT(hm), stale: false,
  data: { at: AT(hm), temperature_c: temperature, cloud_cover: 0, precipitation_mm: 0, is_day: isDay, sky: "limpo" },
  integration: { name: "weather", status: "ok" },
});

async function mockDay(page: Page, today: typeof APPENDIX, time: string) {
  await page.clock.setFixedTime(new Date(AT(time)));
  await page.route("**/api/rituals/today", (route) => route.fulfill({ json: today }));
  await page.route("**/api/rituals/today/visit", (route) => route.fulfill({ json: { previous_open_on: today.previous_open_on } }));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: HABITS }));
  await page.route("**/api/weather?*", (route) => route.fulfill({ json: weather("22:00", 22, false) }));
  await page.route("**/api/weather", (route) => route.fulfill({ json: weather("08:00", 24, true) }));
  await page.route("**/api/weather/refresh", (route) => route.fulfill({ json: weather("08:00", 24, true) }));
}

async function audit(page: Page, label: string, mobile: boolean) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ["serious", "critical"].includes(item.impact ?? "")).map((item) => item.id), `${label} ${theme}`).toEqual([]);
    await page.screenshot({ path: test.info().outputPath(`${label}-${mobile ? "390" : "1440"}-${theme}.png`), fullPage: true });
  }
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0], `${label}: rolagem horizontal`).toBeLessThanOrEqual(width[1]);
  if (!mobile) return;
  const small = await page.locator("main").evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")]
      .filter((element) => element.checkVisibility() && element.getClientRects().length > 0)
      .map((element) => ({ text: element.textContent?.trim(), box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text));
  expect(small, `${label}: alvo menor que 44 × 44`).toEqual([]);
}

test("Hoje mostra só os atalhos fixados e consulta as portas sob demanda", async ({ page }, info) => {
  await mockDay(page, APPENDIX, "08:40");
  let doorReads = 0;
  await page.route("**/api/rooms", route => {
    doorReads++;
    return route.fulfill({ json: [
      { room: "finance", url: "http://127.0.0.1:8796/", state: "open" },
      { room: "watch", url: "http://127.0.0.1:8791/", state: "closed" },
    ] });
  });
  await page.goto("/hoje");
  const shortcuts = page.getByRole("region", { name: "Salas fixadas" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje sobram 3 h 18.");
  await expect(shortcuts).toHaveCount(0);
  expect(doorReads).toBe(0);

  await page.goto("/salas");
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Fixar Watch Room em Hoje" }).check();
  await page.getByRole("button", { name: "Descer Watch Room" }).click();
  await page.getByRole("button", { name: "Subir Finance Room" }).click();
  await page.getByRole("button", { name: "Subir Finance Room" }).click();
  await page.getByRole("checkbox", { name: "Fixar Finance Room em Hoje" }).check();
  await page.goto("/hoje");
  await expect(shortcuts.getByRole("link").first()).toHaveAttribute("href", "http://127.0.0.1:8796/");
  await expect(shortcuts.getByRole("link").first()).toContainText("Abrir");
  const watchDoor = shortcuts.getByRole("link", { name: /^Watch Room/ });
  await expect(watchDoor).toHaveAttribute("href", "/salas#sala-watch");
  await expect(watchDoor).toContainText("Fechada");
  await expect(shortcuts.getByRole("link", { name: "Consultar resumo com código do Watch Room" })).toHaveAttribute("href", "/salas#consultar-resumo-watch");
  await expect(shortcuts.getByRole("link", { name: /Consultar resumo com código do Finance Room/ })).toHaveCount(0);
  await expect(shortcuts.getByRole("link")).toHaveCount(3);
  await expect(shortcuts).not.toContainText("R$");
  await audit(page, "salas-fixadas", info.project.name === "celular");
  // O atalho da sala fechada chega no cartão dela, com o foco no nome.
  await watchDoor.click();
  await expect(page.getByRole("heading", { level: 3, name: "Watch Room" })).toBeFocused();
  await expect(page.getByRole("article", { name: "Watch Room" })).toBeInViewport({ ratio: 1 });

  await page.goto("/salas");
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Mostrar Finance Room" }).uncheck();
  await page.getByRole("checkbox", { name: "Mostrar Watch Room" }).uncheck();
  await page.goto("/hoje");
  await expect(shortcuts).toHaveCount(0);
});

test("atalho para consultar resumo abre um formulário vazio e exige leitura autorizada", async ({ page }, info) => {
  await mockDay(page, APPENDIX, "08:40");
  await mockRooms(page, summary("reading", "closed", null), summary("gaming", "closed", null));
  const code = "watch:2026:sessao-teste";
  const created = "2026-10-24T11:39:00Z";
  const calls: object[] = [];
  let state = "ok";
  await page.context().route("**/api/rooms/local/read", route => {
    calls.push(route.request().postDataJSON());
    return route.fulfill({ json: state === "ok" ? { status: state, summary: {
      room: "watch", generated_at: created, timezone: "America/Sao_Paulo", now_total: 0,
      year: { year: 2026, measures: [
        { key: "films", value: 0, unit: "count", quality: "measured" },
        { key: "measured_minutes", value: null, unit: "minutes", quality: "unknown" },
      ] },
    } } : { status: state } });
  });
  await page.route("**/api/rooms", route => route.fulfill({ json: [
    { room: "watch", url: "http://127.0.0.1:8791/", state: "closed", checked_at: "2026-10-24T11:35:00Z" },
    { room: "social", url: "http://127.0.0.1:8795/", state: "open", checked_at: "2026-10-24T11:35:00Z" },
  ] }));
  const storage = "tomorrowpath:outros-atalhos:1";
  await page.goto("/salas");
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Fixar Watch Room em Hoje" }).check();
  await page.getByRole("checkbox", { name: "Fixar Social Room em Hoje" }).check();
  const prefs = await page.evaluate(key => localStorage.getItem(key), storage);
  await page.goto("/hoje");

  const shortcuts = page.getByRole("region", { name: "Salas fixadas" });
  const watch = shortcuts.getByRole("link", { name: "Consultar resumo com código do Watch Room" });
  if (info.project.name === "celular") await watch.tap();
  else {
    await shortcuts.getByRole("link", { name: /^Watch Room/ }).focus();
    await page.keyboard.press("Tab");
    await expect(watch).toBeFocused();
    await page.keyboard.press("Enter");
  }
  const field = page.getByLabel("Código do resumo");
  const read = page.getByRole("button", { name: "Consultar resumo" });
  const result = page.getByRole("region", { name: "Watch Room · 2026" });
  await expect(page).toHaveURL(/\/salas#consultar-resumo-watch$/);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(result).toHaveCount(0);
  expect(calls).toEqual([]);
  expect(page.context().pages()).toHaveLength(1);

  await field.fill(code);
  await read.click();
  await expect(result.locator("time")).toHaveAttribute("datetime", created);
  await expect(result.getByRole("definition")).toHaveText(["0", "Sem informação", "0"]);
  expect(calls).toEqual([{ code }]);
  const persisted = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state]));
  expect(persisted).not.toContain(code);
  expect(persisted).not.toContain(created);
  expect(await page.evaluate(key => localStorage.getItem(key), storage)).toBe(prefs);

  await page.evaluate(key => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) throw new DOMException("Gravação bloqueada no teste", "QuotaExceededError");
      setItem.call(this, name, value);
    };
  }, storage);
  await page.getByText("Personalizar atalhos", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Mostrar Content Room" }).uncheck();
  await expect(page.getByText("As mudanças valem enquanto esta tela estiver aberta.")).toBeVisible();
  const content = page.getByRole("article", { name: "Content Room" });
  await expect(content).toHaveCount(0);

  // Voltar ao formulário descarta a leitura e conserva a preferência em memória.
  await page.getByRole("link", { name: "Ver resumo de 2026 do Watch Room" }).click();
  await expect(result.getByRole("heading")).toBeFocused();
  await page.goBack();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(result).toHaveCount(0);
  await expect(content).toHaveCount(0);
  expect(calls).toHaveLength(1);

  await field.fill(code);
  await read.click();
  await expect(result).toBeVisible();
  state = "revoked";
  await read.click();
  await expect(page.getByText(/A sala não autorizou esta leitura/)).toBeVisible();
  await expect(field).toHaveValue("");
  await expect(result).toHaveCount(0);

  await page.goBack();
  await shortcuts.getByRole("link", { name: "Consultar resumo com código do Social Room" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await field.fill(code);
  await read.click();
  await expect(page.getByText("Use o código do Social Room.")).toBeVisible();
  expect(calls).toEqual([{ code }, { code }, { code }]);
  await page.reload();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(result).toHaveCount(0);
  expect(calls).toHaveLength(3);

  const watchForm = "/salas#consultar-resumo-watch";
  await page.goto(watchForm);
  state = "ok";
  await field.fill(code);
  await read.click();
  await expect(result).toBeVisible();
  const context = page.context();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(watchForm);
  const newField = reopened.getByLabel("Código do resumo");
  const newRead = reopened.getByRole("button", { name: "Consultar resumo" });
  const newResult = reopened.getByRole("region", { name: "Watch Room · 2026" });
  await expect(newField).toBeFocused();
  await expect(newField).toHaveValue("");
  await expect(newResult).toHaveCount(0);
  expect(calls).toHaveLength(4);

  await newField.fill(code);
  await newRead.click();
  await expect(newResult).toBeVisible();
  state = "mismatch";
  await newRead.click();
  await expect(reopened.getByText(/A sala respondeu para outra origem/)).toBeVisible();
  await expect(newField).toHaveValue("");
  await expect(newResult).toHaveCount(0);
  expect(calls).toHaveLength(6);
});

test("sair da volta sem decidir preserva as tarefas", async ({ page }) => {
  const carried = [task(8, "Marcar dentista", 15, { planned_on: "2026-10-19" })];
  await mockDay(page, { ...APPENDIX, carried, previous_open_on: "2026-10-18" }, "08:40");
  const changes: unknown[] = [];
  await page.route("**/api/rituals/today/tasks", (route) => {
    changes.push(route.request().postDataJSON());
    return route.fulfill({ json: [] });
  });
  await page.goto("/hoje");
  await page.getByRole("button", { name: "Ir para o Hoje", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje sobram 3 h 18.");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(changes).toEqual([]);
});

test("a ausência tem bloco próprio antes de Dinheiro", async ({ page }, info) => {
  await mockDay(page, { ...APPENDIX, carried: [task(8, "Marcar dentista", 15)], previous_open_on: "2026-10-18" }, "08:40");
  await page.goto("/hoje");
  const block = page.getByRole("region", { name: "Enquanto o app ficou fechado" });
  await expect(block).toBeVisible();
  await expect(block).toContainText("de 18 a 23/10");
  await expect(page.locator(".hoje-support > :first-child")).toContainText("Enquanto o app ficou fechado");
  await audit(page, "volta-ausencia", info.project.name === "celular");
});

test("o Hoje à noite mostra as tarefas para decidir", async ({ page }) => {
  await mockDay(page, { ...APPENDIX, sleep_enabled: true, window: { wake: "07:30", bed: "23:30" } }, "23:50");
  await page.goto("/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficaram 3 tarefas para decidir.");
  await expect(page.locator(".headline__sub")).toHaveText("Livre 4 h 43 · Planejado 1 h 25");
});

for (const choice of ["sem-edicao", "nova", "minha"]) {
  test(`diário concorrente ${choice}`, async ({ page }, info) => {
    // Conflito no limite de fetch, sem o console.error de recurso do Chromium (tasks.spec.ts).
    await page.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        return response.headers.get("x-test-conflict") === "1"
          ? new Response(await response.text(), { status: 409, headers: { "Content-Type": "application/json" } })
          : response;
      };
    });
    await mockDay(page, APPENDIX, "22:10");
    await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 1, offset: 0 } }));
    let stored = { date: APPENDIX.date, state: "rascunho", decisions: [], diary: "Original", closed_at: null as string | null, revision: 1, open_tasks: [], done_tasks: [], moved: [] };
    const puts: { diary: string | null; expected_revision: number; close: boolean }[] = [];
    await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
      if (route.request().method() === "PUT") {
        const body = route.request().postDataJSON();
        puts.push(body);
        if (body.expected_revision !== stored.revision) {
          await route.fulfill({ headers: { "x-test-conflict": "1" }, json: { code: "revision_conflict", message: "O encerramento mudou." } });
          return;
        }
        stored = { ...stored, diary: body.diary, revision: stored.revision + 1,
          state: body.close ? "encerrado" : "rascunho", closed_at: body.close ? AT("22:10") : null };
      }
      await route.fulfill({ json: stored });
    });
    await page.goto("/hoje/encerrar");
    const diary = page.getByLabel("Opcional. Fica guardada com o dia.");
    await expect(diary).toHaveValue("Original");
    stored = { ...stored, diary: "Alterada em outra aba", revision: 2 };
    const finish = page.getByRole("button", { name: "Encerrar o dia", exact: true });
    if (choice === "sem-edicao") {
      await finish.click();
      await expect(diary).toHaveValue("Alterada em outra aba");
    } else {
      await diary.fill("Meu rascunho");
      await diary.press("Tab");
      await expect(page.getByText("Esta anotação mudou em outro aparelho.")).toBeVisible();
      await expect(diary).toHaveValue("Meu rascunho");
      await expect(finish).toBeDisabled();
      await expect(page.getByRole("button", { name: "Deixar para depois", exact: true })).toBeDisabled();
      if (choice === "minha") await audit(page, "diario-conflito", info.project.name === "celular");
      await page.getByRole("button", { name: choice === "nova" ? "Usar a versão nova" : "Manter a minha" }).click();
      await expect(diary).toBeFocused();
    }
    await finish.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dia encerrado às 22:10.");
    expect(stored.diary).toBe(choice === "minha" ? "Meu rascunho" : "Alterada em outra aba");
    expect(puts).toHaveLength(2);
    expect(puts[1].expected_revision).toBe(2);
  });
}

test("diário preserva edição feita durante a gravação", async ({ page }) => {
  await mockDay(page, APPENDIX, "22:10");
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 1, offset: 0 } }));
  let stored = { date: APPENDIX.date, state: "rascunho", decisions: [], diary: "Original", closed_at: null, revision: 1, open_tasks: [], done_tasks: [], moved: [] };
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  let writes = 0;
  await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      writes += 1;
      await pending;
      stored = { ...stored, diary: body.diary, revision: stored.revision + 1 };
    }
    await route.fulfill({ json: stored });
  });
  await page.goto("/hoje/encerrar");
  const diary = page.getByLabel("Opcional. Fica guardada com o dia.");
  await diary.fill("Primeira edição");
  await diary.press("Tab");
  await expect.poll(() => writes).toBe(1);
  const finish = page.getByRole("button", { name: "Encerrar o dia", exact: true });
  await expect(finish).toBeDisabled();
  try {
    await diary.fill("Original");
  } finally {
    release();
  }
  await expect(finish).toBeEnabled();
  await expect(diary).toHaveValue("Original");
  await expect(page.getByText(/Guardada às/)).toHaveCount(0);
  await diary.press("Tab");
  await expect.poll(() => stored.diary).toBe("Original");
});

test("Hoje com a agenda simulada: manchete, próximo passo, linha do dia e fatura", async ({ page }, info) => {
  const mobile = info.project.name === "celular";
  await mockDay(page, APPENDIX, "08:40");
  await page.goto("/hoje");
  const main = page.locator("main");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje sobram 3 h 18.");
  await expect(main.locator(".headline__sub")).toHaveText("Livre 4 h 43 · Planejado 1 h 25");
  await expect(main.locator(".headline__kicker")).toContainText("08:40");
  await expect(main.locator(".weather-chip")).toContainText(mobile ? "24°" : "Céu limpo · 24°");
  const next = page.getByRole("heading", { level: 2, name: "Caminhada às 09:00, em 20 min" });
  await expect(next).toBeVisible();
  await expect(main.locator(".next-step__meta").first()).toHaveText("Depois ficam 1 h 15 livres para pagar a conta de luz e responder orçamento do eletricista.");
  // A linha do dia vai das 05:00 à 01:00 (decisão 12), com texto equivalente.
  await expect(main.locator(".day-line__scale li").first()).toHaveText("05");
  await expect(main.locator(".day-line__scale li").last()).toHaveText("01");
  await expect(main.getByRole("img", { name: /Linha do dia, das 05:00 à 01:00\. Agora 08:40\./ })).toBeVisible();
  // O céu da 2.10 é calculado, sem imagem fixa (R10 §4).
  await expect(main.getByRole("img", { name: /^Céu às 08:40 no Rio de Janeiro/ })).toBeVisible();
  await expect(main.locator(".day-line img")).toHaveCount(0);
  await expect(main.getByText("Planejado 1 h 25 de 4 h 43 livres.")).toBeVisible();
  await expect(main.getByText("fecha hoje · vence 01/11")).toBeVisible();
  await expect(main.getByText("R$ 4.312,80")).toBeVisible();
  const order = await main.evaluate((root) => {
    const top = (selector: string) => root.querySelector(selector)!.getBoundingClientRect().top;
    return { headline: top("h1"), step: top(".next-step"), line: top(".day-line") };
  });
  // No celular, o próximo passo vem logo depois da manchete (decisão 15); no desktop, depois do palco.
  if (mobile) expect(order.step).toBeLessThan(order.line);
  else expect(order.line).toBeLessThan(order.step);
  await main.getByText("Agenda em lista").click();
  await expect(main.getByText("Jogo do campeonato (TV)", { exact: false }).last()).toBeVisible();
  await audit(page, "hoje", mobile);
});

test("Hoje sem agenda conectada funciona só com as tarefas", async ({ page, request }, info) => {
  const today = (await (await request.get("/api/rituals/today")).json()).date as string;
  const title = `Hoje sem agenda ${info.project.name} ${Date.now()}`;
  const created = await request.post("/api/time/tasks", { headers: { "X-TomorrowPath": "1" }, data: { title, planned_on: today, estimate_min: 30 } });
  expect(created.status()).toBe(201);
  await page.goto("/hoje");
  const main = page.locator("main");
  await expect(main.getByRole("link", { name: "Conectar o Google Agenda" })).toHaveAttribute("href", "/ajustes/google");
  const row = main.getByRole("button", { name: new RegExp(title) });
  await expect(row).toHaveAttribute("aria-pressed", "false");
  await row.click();
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(row).toBeFocused();
  await expect(page.locator(".hoje-toast")).toHaveText(`${title} marcada como feita.`);
  await row.click();
  await expect(row).toHaveAttribute("aria-pressed", "false");
});

test("o Anotar mora na linha da data e a confirmação não segue para outra página", async ({ page }, info) => {
  await page.goto("/hoje");
  const kicker = page.locator("main .headline__kicker");
  const trigger = page.getByRole("button", { name: "Anotar", exact: true });
  await expect(trigger).toHaveCount(1);
  await expect(kicker.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await dialog.getByLabel("Tarefa", { exact: true }).fill(`Anúncio ${info.project.name}`);
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  const announce = page.locator(".quick-capture__bar [role=status]");
  await expect(announce).toHaveText("Tarefa guardada.");
  await page.getByRole("link", { name: "Salas", exact: true }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/salas$/);
  await expect(announce).toHaveText("");
  await page.getByRole("link", { name: "Hoje", exact: true }).filter({ visible: true }).first().click();
  await expect(trigger).toBeVisible();
  // Esc e "Fechar sem guardar" descartam o rascunho do mesmo jeito (B10, B11); o foco volta a quem abriu.
  await trigger.focus();
  await page.keyboard.press("n");
  await dialog.getByLabel("Tarefa", { exact: true }).fill("Rascunho que some");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog.getByLabel("Tarefa", { exact: true })).toHaveValue("");
  await page.keyboard.press("Escape");
});

test("falhas ao alterar e desfazer tarefas na Volta distinguem rede de conflito", async ({ page }) => {
  const carried = task(7, "Marcar dentista", 15, { planned_on: "2026-10-19" });
  await mockDay(page, { ...APPENDIX, carried: [carried], previous_open_on: "2026-10-18" }, "08:40");
  await page.addInitScript((updated) => {
    const fetch = window.fetch.bind(window);
    const outcomes = ["network", "conflict", "ok", "network", "conflict"];
    window.fetch = (input, init) => {
      if (input !== "/api/rituals/today/tasks") return fetch(input, init);
      const outcome = outcomes.shift();
      if (outcome === "network") return Promise.reject(new TypeError("Failed to fetch"));
      return Promise.resolve(outcome === "ok" ? Response.json([updated]) : Response.json({}, { status: 409 }));
    };
  }, { ...carried, state: "largada", revision: 2 });
  await page.goto("/hoje");
  const drop = page.getByRole("button", { name: "Começar só com hoje" });
  await drop.click();
  await expect(page.getByRole("alert")).toContainText("Não foi possível confirmar a alteração");
  await drop.click();
  await expect(page.getByRole("alert")).toContainText("Uma tarefa mudou em outro lugar");
  await drop.click();
  const toast = page.locator(".hoje-toast");
  const undo = toast.getByRole("button", { name: "Desfazer" });
  await undo.click();
  await expect(toast).toContainText("Não foi possível confirmar se a ação foi desfeita");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await undo.click();
  await expect(toast).toContainText("Uma tarefa mudou em outro lugar");
  await expect(undo).toHaveCount(0);
});

test("a volta usa a frase de dias anteriores, sem lista vermelha, e desfaz pelo aviso", async ({ page }, info) => {
  const mobile = info.project.name === "celular";
  const carried = [
    task(7, "Marcar dentista", 15, { planned_on: "2026-10-19", area_id: 4, area_name: "Saúde" }),
    task(8, "Revisar a proposta", 60, { planned_on: "2026-10-20", area_id: 5, area_name: "Trabalho" }),
    task(9, "Ligar para a tia", 10, { planned_on: "2026-10-21", area_id: 6, area_name: "Família" }),
  ];
  let state = { ...APPENDIX, carried, previous_open_on: "2026-10-18" };
  const bodies: unknown[] = [];
  await mockDay(page, state, "08:40");
  await page.route("**/api/rituals/today", (route) => route.fulfill({ json: state }));
  await page.route("**/api/rituals/today/tasks", async (route: Route) => {
    const { changes } = route.request().postDataJSON() as { changes: { task_id: number; expected_revision: number; state?: string }[] };
    bodies.push(changes);
    const updated = changes.map((change) => ({ ...carried.find((item) => item.id === change.task_id)!, state: change.state ?? "aberta", revision: change.expected_revision + 1 }));
    state = { ...state, carried: updated.filter((item) => item.state === "aberta") };
    await route.fulfill({ json: updated });
  });
  await page.goto("/hoje");
  const main = page.locator("main");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficaram 3 tarefas de dias anteriores. Nada se perdeu.");
  await expect(main.locator(".headline__sub")).toHaveText("Marcar dentista · Revisar a proposta · Ligar para a tia");
  await expect(main.locator(".headline__kicker")).toContainText("última abertura em 18/10");
  await expect(main).not.toContainText("modo");
  // Nunca lista vermelha (Princípio 4): nada na cor de erro nem pílula de atenção.
  const danger = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--danger").trim());
  const reds = await main.evaluate((root, value) => [...root.querySelectorAll<HTMLElement>("*")].filter((element) => {
    const style = getComputedStyle(element);
    const probe = document.createElement("i"); probe.style.color = value; document.body.append(probe);
    const red = getComputedStyle(probe).color; probe.remove();
    return [style.color, style.borderLeftColor, style.backgroundColor].includes(red);
  }).length, danger);
  expect(reds).toBe(0);
  await expect(main.locator(".status-pill--attention")).toHaveCount(0);
  await audit(page, "volta", mobile);
  await main.getByRole("button", { name: "Começar só com hoje" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Pronto, o dia começa só com hoje." })).toBeFocused();
  expect(bodies[0]).toEqual(carried.map((item) => ({ task_id: item.id, expected_revision: 1, state: "largada" })));
  const toast = page.locator(".hoje-toast");
  await expect(toast).toContainText("3 tarefas deixadas de lado, com a data. O dia começa só com hoje.");
  await toast.getByRole("button", { name: "Desfazer" }).click();
  expect(bodies[1]).toEqual(carried.map((item) => ({ task_id: item.id, expected_revision: 2, state: "aberta" })));
  await expect(toast).toContainText("As 3 tarefas voltaram.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficaram 3 tarefas de dias anteriores. Nada se perdeu.");
});

test("encerramento aplica amanhã, outro dia e deixar de lado de uma vez e reabre avisando", async ({ page }, info) => {
  const mobile = info.project.name === "celular";
  const open = [APPENDIX.tasks[1], { ...APPENDIX.tasks[2] }, task(4, "Trocar a lâmpada", 15)];
  const done = [{ ...APPENDIX.tasks[0], state: "feita", done_at: "2026-10-24T13:02:00Z" }];
  let close = { date: "2026-10-24", state: "aberto", decisions: [], diary: null, closed_at: null as string | null, revision: 0, open_tasks: open, done_tasks: done, moved: [] as unknown[] };
  const puts: Record<string, unknown>[] = [];
  const weatherAt: string[] = [];
  await mockDay(page, APPENDIX, "22:10");
  await page.route("**/api/weather?*", (route) => { weatherAt.push(new URL(route.request().url()).searchParams.get("at")!); return route.fulfill({ json: weather("22:00", 22, false) }); });
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 1, limit: 1, offset: 0 } }));
  await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      puts.push(body);
      if (body.close) {
        close = { ...close, state: "encerrado", closed_at: "2026-10-25T01:10:00Z", revision: 1, open_tasks: [], moved: [
          { task_id: 2, title: "Responder orçamento do eletricista", action: "amanha", planned_on: "2026-10-25" },
          { task_id: 3, title: "Separar livros para doar", action: "outro", planned_on: "2026-10-31" },
          { task_id: 4, title: "Trocar a lâmpada", action: "largar", planned_on: "2026-10-24" },
        ] };
      }
    }
    await route.fulfill({ json: close });
  });
  await page.route("**/api/rituals/days/2026-10-24/reopen", async (route) => {
    close = { ...close, state: "rascunho", closed_at: null, revision: 2, open_tasks: open.slice(1), moved: [] };
    await route.fulfill({ json: { close, restored: ["Separar livros para doar", "Trocar a lâmpada"], kept: ["Responder orçamento do eletricista"] } });
  });
  await page.goto("/hoje/encerrar");
  const main = page.locator("main");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficaram 3 tarefas.");
  await expect(main.locator(".headline__kicker")).toContainText("Encerramento do dia");
  // Leitura das 22:00, com ícone de noite (decisão 13).
  await expect(main.locator(".weather-chip")).toContainText("22°");
  await expect(main.locator(".weather-chip")).toContainText("leitura das 22:00");
  expect(weatherAt).toContain("2026-10-24T22:00:00-03:00");
  await expect(main.getByText("Pagar a conta de luz foi marcada como feita às 10:02.")).toBeVisible();
  await main.getByRole("group", { name: "Destino de “Separar livros para doar”" }).getByRole("button", { name: "Outro dia" }).click();
  await main.getByLabel("Em que dia").fill("2026-10-31");
  await main.getByRole("group", { name: "Destino de “Trocar a lâmpada”" }).getByRole("button", { name: "Deixar de lado" }).click();
  await audit(page, "encerramento", mobile);
  await main.getByRole("button", { name: "Encerrar o dia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dia encerrado às 22:10.");
  const closing = puts.filter((body) => body.close);
  expect(closing).toHaveLength(1);
  expect(closing[0].decisions).toEqual([
    { task_id: 2, expected_revision: 1, action: "amanha", planned_on: null },
    { task_id: 3, expected_revision: 1, action: "outro", planned_on: "2026-10-31" },
    { task_id: 4, expected_revision: 1, action: "largar", planned_on: null },
  ]);
  await expect(page.getByRole("heading", { level: 2, name: "Dia encerrado" })).toBeFocused();
  await expect(main.getByText("Responder orçamento do eletricista vai para amanhã.", { exact: false })).toBeVisible();
  await expect(page.locator(".hoje-toast")).toContainText("Dia encerrado. 1 tarefa para amanhã, 1 para 31/10, 1 de lado.");
  await audit(page, "encerrado", mobile);
  await main.getByRole("button", { name: "Desfazer: encerrar o dia" }).click();
  // Reabrir não desfaz tarefa sem avisar (03 §6): diz o que voltou e o que ficou.
  await expect(page.locator(".hoje-toast")).toContainText("Dia reaberto. As 2 tarefas voltaram para hoje. Responder orçamento do eletricista mudou depois do encerramento e ficou como está.");
  await expect(main.getByRole("button", { name: "Encerrar o dia" })).toBeFocused();
});

test("humor do dia: um toque grava, outro toque apaga, sem cobrar nada (X-10)", async ({ page }, info) => {
  const mobile = info.project.name === "celular";
  let close = { date: "2026-10-24", state: "encerrado", decisions: [], diary: null, mood: null as string | null, closed_at: "2026-10-25T01:10:00Z", revision: 1, open_tasks: [], done_tasks: [], moved: [] };
  const puts: Record<string, unknown>[] = [];
  await mockDay(page, APPENDIX, "22:10");
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 1, offset: 0 } }));
  await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      puts.push(body);
      close = { ...close, mood: body.mood, revision: close.revision + 1 };
    }
    await route.fulfill({ json: close });
  });
  await page.goto("/hoje/encerrar");
  const main = page.locator("main");
  const mood = main.getByRole("group", { name: "Como foi o dia, opcional" });
  await expect(main.getByRole("heading", { level: 2, name: "Como foi o dia" })).toBeVisible();
  await expect(mood.getByRole("button")).toHaveText(["Leve", "Normal", "Pesado"]);
  await expect(mood.getByRole("button", { pressed: true })).toHaveCount(0);
  await mood.getByRole("button", { name: "Pesado" }).click();
  await expect(mood.getByRole("button", { name: "Pesado" })).toHaveAttribute("aria-pressed", "true");
  expect(puts).toEqual([{ expected_revision: 1, decisions: [], diary: null, mood: "pesado", close: false }]);
  await audit(page, "humor", mobile);
  await mood.getByRole("button", { name: "Pesado" }).click();
  await expect(mood.getByRole("button", { pressed: true })).toHaveCount(0);
  expect(puts[1]).toMatchObject({ expected_revision: 2, mood: null });
  // Sem nota nem média na tela do dia.
  expect(await main.innerText()).not.toMatch(/média|nota do dia/i);
});

// Revisão do X-10: o toque vale de primeira mesmo saindo do diário, o foco fica no botão e o erro
// aparece junto da escolha, com texto que serve para o dia já encerrado.
async function mockMood(page: Page, state: string, answer: (body: Record<string, unknown>) => number) {
  let close = { date: "2026-10-24", state, decisions: [], diary: null as string | null, mood: null as string | null, closed_at: state === "encerrado" ? "2026-10-25T01:10:00Z" : null, revision: 1, open_tasks: [], done_tasks: [], moved: [] };
  const puts: Record<string, unknown>[] = [];
  // Falhas criadas no fetch, sem o console.error de recurso do Chromium (como no diário concorrente).
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      const fail = response.headers.get("x-test-fail");
      if (fail === "rede") throw new TypeError("Failed to fetch");
      return fail ? new Response(await response.text(), { status: Number(fail), headers: { "Content-Type": "application/json" } }) : response;
    };
  });
  await mockDay(page, APPENDIX, "22:10");
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 1, offset: 0 } }));
  await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
    if (route.request().method() !== "PUT") return route.fulfill({ json: close });
    const body = route.request().postDataJSON();
    puts.push(body);
    await new Promise((done) => setTimeout(done, 300));
    const status = answer(body);
    if (status !== 200) return route.fulfill({ headers: { "x-test-fail": status === 0 ? "rede" : String(status) }, json: { code: "revision_conflict", message: "O dia mudou." } });
    close = { ...close, diary: body.diary, mood: "mood" in body ? body.mood : close.mood, revision: close.revision + 1 };
    return route.fulfill({ json: close });
  });
  await page.goto("/hoje/encerrar");
  return { puts, mood: page.locator("main").getByRole("group", { name: "Como foi o dia, opcional" }) };
}

test("humor: um toque saindo do diário grava os dois de primeira (X-10)", async ({ page }) => {
  const { puts, mood } = await mockMood(page, "rascunho", () => 200);
  const main = page.locator("main");
  await main.getByText("Escrever uma linha").click();
  await main.getByLabel("Opcional. Fica guardada com o dia.").fill("Linha sintética.");
  await mood.getByRole("button", { name: "Pesado" }).click();
  await expect(mood.getByRole("button", { name: "Pesado" })).toHaveAttribute("aria-pressed", "true");
  expect(puts).toEqual([{ expected_revision: 1, decisions: [], diary: "Linha sintética.", mood: "pesado", close: false }]);
});

test("humor: pelo teclado o foco fica no botão tocado (X-10)", async ({ page }) => {
  const { puts, mood } = await mockMood(page, "encerrado", () => 200);
  const normal = mood.getByRole("button", { name: "Normal" });
  await normal.focus();
  await page.keyboard.press("Enter");
  await expect(normal).toHaveAttribute("aria-disabled", "true");
  // Enquanto grava, outro toque não manda um segundo pedido.
  await page.keyboard.press("Enter");
  await expect(normal).toHaveAttribute("aria-pressed", "true");
  await expect(normal).toBeFocused();
  expect(puts).toHaveLength(1);
});

test("humor: erro ao gravar aparece na própria seção (X-10)", async ({ page }) => {
  let status = 409;
  const { mood } = await mockMood(page, "encerrado", () => status);
  const section = page.locator("main").getByRole("region", { name: "Como foi o dia" });
  await mood.getByRole("button", { name: "Leve" }).click();
  await expect(section.getByRole("alert")).toHaveText("O dia mudou em outro aparelho. A tela foi atualizada; toque de novo.");
  await expect(page.locator("main").getByRole("region", { name: "Dia encerrado" }).getByRole("alert")).toHaveCount(0);
  status = 0;
  await mood.getByRole("button", { name: "Leve" }).click();
  await expect(section.getByRole("alert")).toHaveText("Não foi possível falar com o servidor local. Nada foi mudado.");
  await expect(mood.getByRole("button", { pressed: true })).toHaveCount(0);
});

// Salas no Hoje (WP 3.6): o resumo em cache da 3.5 é simulado; as salas nunca são chamadas.
const example = (room: string) => JSON.parse(readFileSync(`../docs/contracts/examples/${room}.json`, "utf8"));
const summary = (room: "reading" | "gaming", state: string, payload: unknown) => ({
  room, reader_id: room === "reading" ? 1 : null, year: 2026, state,
  title: state === "closed" ? "Sala fechada" : null,
  message: state === "closed" ? "O Gaming Room não está rodando." : null,
  last_consultation: payload ? "última consulta ontem às 22:10" : null, fetched_at: payload ? "2026-10-24T01:10:00Z" : null,
  last_attempt_at: "2026-10-24T11:40:00Z", error_code: state === "closed" ? "room_unavailable" : null, stale: state !== "open", payload,
});
const READING_GOAL = {
  id: 77, area_id: 1, title: "Ler 24 livros", reason: null, unit: "livro", target: "24", initial_value: "0", start_date: "2026-01-01",
  pace: null, period_days: null, tolerance: "1", due_date: "2026-12-31", remaining_minutes: null, remaining_cents: null,
  effort_minutes: 240, contribution_cents: null, progress_source: "sala", state: "ativa", revision: 3,
};

async function mockRooms(page: Page, reading: unknown, gaming: unknown) {
  await page.route("**/api/rooms/*/refresh*", (route) => {
    const room = new URL(route.request().url()).pathname.split("/")[3];
    const body = room === "reading" ? reading : gaming;
    return typeof body === "string" ? route.fulfill({ body }) : route.fulfill({ json: body });
  });
}

test("salas no Hoje: refresh tardio atualiza a contagem da meta", async ({ page }) => {
  await mockDay(page, APPENDIX, "08:40");
  await mockRooms(page, summary("reading", "open", example("reading")), summary("gaming", "open", example("gaming")));
  let current = "19";
  let release!: () => void;
  const pendingRefresh = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/rooms/reading/refresh*", async (route) => {
    await pendingRefresh;
    current = "20";
    const payload = example("reading");
    payload.generated_at = "2026-10-24T12:00:00Z";
    payload.year.measures.find((measure: { key: string }) => measure.key === "books_finished").value = 20;
    await route.fulfill({ json: summary("reading", "open", payload) });
  });
  await page.route("**/api/goals", (route) => route.fulfill({ json: [READING_GOAL] }));
  await page.route("**/api/goals/77/fit*", (route) => route.fulfill({ json: { goal_id: 77, pace: { status: "no_ritmo", current, expected: "19.5", recalculation_required: false } } }));
  await page.goto("/hoje");
  try {
    await expect(page.locator(".hoje-goal__num")).toHaveText("19 de 24");
  } finally {
    release();
  }
  await expect(page.locator(".hoje-goal__num")).toHaveText("20 de 24");
});

test("salas no Hoje: relê metas uma vez ao concluir os resumos iniciados em Salas", async ({ page }) => {
  await mockDay(page, APPENDIX, "08:40");
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  let refreshes = 0;
  let goals = 0;
  let fits = 0;
  let current = "19";
  await page.route("**/api/rooms/*/refresh*", async (route) => {
    refreshes++;
    await pending;
    current = "20";
    const room = new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming";
    await route.fulfill({ json: summary(room, "open", example(room)) });
  });
  await page.route("**/api/goals", (route) => { goals++; return route.fulfill({ json: [READING_GOAL] }); });
  await page.route("**/api/goals/77/fit*", (route) => {
    fits++;
    return route.fulfill({ json: { goal_id: 77, pace: { status: "no_ritmo", current } } });
  });
  const number = page.locator(".hoje-goal__num");
  try {
    await page.goto("/salas");
    await expect.poll(() => refreshes).toBe(2);
    await page.locator('a[href="/hoje"]:visible').first().click();
    await expect(number).toHaveText("19 de 24");
  } finally { release(); }
  await expect(page.locator("#h-salas + ul").getByRole("link")).toHaveCount(2);
  await expect(number).toHaveText("20 de 24");
  expect([refreshes, goals, fits]).toEqual([2, 2, 2]);
});

for (const delayed of ["lista", "ritmo"] as const) {
  test(`salas no Hoje: primeiro GET de ${delayed} atrasado não prevalece após os refreshes`, async ({ page }) => {
    await mockDay(page, APPENDIX, "08:40");
    let finishRooms!: () => void;
    const pendingRooms = new Promise<void>((resolve) => { finishRooms = resolve; });
    let finishGet!: () => void;
    const pendingGet = new Promise<void>((resolve) => { finishGet = resolve; });
    const path = delayed === "lista" ? "/api/goals" : "/api/goals/77/fit";
    let aborted = false;
    page.on("requestfailed", (request) => {
      if (new URL(request.url()).pathname === path && request.failure()?.errorText.includes("ABORTED")) aborted = true;
    });
    let goals = 0;
    let fits = 0;
    await page.route("**/api/rooms/*/refresh*", async (route) => {
      await pendingRooms;
      const room = new URL(route.request().url()).pathname.split("/")[3] as "reading" | "gaming";
      await route.fulfill({ json: summary(room, "open", example(room)) });
    });
    await page.route("**/api/goals", async (route) => {
      const first = ++goals === 1 && delayed === "lista";
      if (first) await pendingGet;
      await route.fulfill({ json: first ? [] : [READING_GOAL] });
    });
    await page.route("**/api/goals/77/fit*", async (route) => {
      const first = ++fits === 1 && delayed === "ritmo";
      if (first) await pendingGet;
      await route.fulfill({ json: { goal_id: 77, pace: { status: "no_ritmo", current: first ? "19" : "20", expected: "19.5", recalculation_required: false } } });
    });
    try {
      await page.goto("/hoje");
      await expect.poll(() => delayed === "lista" ? goals : fits).toBe(1);
      finishRooms();
      await expect(page.locator("#h-salas + ul").getByRole("link")).toHaveCount(2);
      await expect.poll(() => goals).toBe(2);
      await expect.poll(() => aborted).toBe(true);
      finishGet();
      await expect(page.locator(".hoje-goal__num")).toHaveText("20 de 24");
      expect([goals, fits]).toEqual(delayed === "lista" ? [2, 1] : [2, 2]);
    } finally { finishRooms(); finishGet(); }
  });
}

for (const scenario of ["ambas respondem", "uma falha", "uma demora"] as const) {
  test(`salas no Hoje: metas relidas sem repetição (${scenario})`, async ({ page }) => {
    await mockDay(page, APPENDIX, "08:40");
    await mockRooms(page, summary("reading", "open", example("reading")), scenario === "uma falha" ? "invalid json" : summary("gaming", "open", example("gaming")));
    let current = "19";
    let goals = 0;
    let fits = 0;
    let release!: () => void;
    const initial = new Promise<void>((resolve) => { release = resolve; });
    let finish!: () => void;
    const slow = new Promise<void>((resolve) => { finish = resolve; });
    await page.route("**/api/rooms/reading/refresh*", async (route) => {
      await initial;
      current = "20";
      await route.fulfill({ json: summary("reading", "open", example("reading")) });
    });
    if (scenario !== "uma falha") await page.route("**/api/rooms/gaming/refresh*", async (route) => {
      await (scenario === "uma demora" ? slow : initial);
      await route.fulfill({ json: summary("gaming", "open", example("gaming")) });
    });
    await page.route("**/api/goals", (route) => { goals++; return route.fulfill({ json: [READING_GOAL] }); });
    await page.route("**/api/goals/77/fit*", (route) => { fits++; return route.fulfill({ json: { goal_id: 77, pace: { status: "no_ritmo", current, expected: "19.5", recalculation_required: false } } }); });
    const number = page.locator(".hoje-goal__num");
    try {
      await page.goto("/hoje");
      await expect(number).toHaveText("19 de 24");
      expect([goals, fits]).toEqual([1, 1]);
      release();
      // Com a outra sala ainda em consulta, a contagem nova aparece depois da espera curta.
      await expect(number).toHaveText("20 de 24");
      expect([goals, fits]).toEqual([2, 2]);
      if (scenario === "uma demora") {
        finish();
        await expect.poll(() => [goals, fits]).toEqual([3, 3]);
      }
    } finally { release(); finish(); }
    await page.waitForTimeout(700);
    expect([goals, fits]).toEqual(scenario === "uma demora" ? [3, 3] : [2, 2]);
  });
}

test("salas no Hoje: Grande Sertão 62%, Silksong 18 h com a sala fechada e a meta de leitura", async ({ page }, info) => {
  await mockDay(page, APPENDIX, "08:40");
  await mockRooms(page, summary("reading", "open", example("reading")), summary("gaming", "closed", example("gaming")));
  await page.route("**/api/goals", (route) => route.fulfill({ json: [READING_GOAL, { ...READING_GOAL, id: 78, title: "Meta manual", progress_source: "manual" }] }));
  await page.route("**/api/goals/77/fit*", (route) => route.fulfill({ json: { goal_id: 77, pace: { status: "no_ritmo", current: "19", expected: "19.5", recalculation_required: false } } }));
  await page.goto("/hoje");
  const block = page.locator("section[aria-labelledby=h-salas]");
  const reading = block.getByRole("link", { name: /^Grande Sertão: Veredas\s*, 62% lido\s*, Reading Room\s*\. Abrir Salas$/ });
  await expect(reading).toContainText("Grande Sertão: Veredas");
  await expect(reading).toContainText("62%");
  const gaming = block.getByRole("link", { name: /^Hollow Knight: Silksong\s*, 18 horas\s*, Gaming Room\s*, Sala fechada\s*\. Abrir Salas$/ });
  await expect(gaming).toContainText("18 h");
  await expect(gaming.locator(".status-pill")).toHaveText(/^,?\s*Sala fechada$/);
  // Horas de leitura e de jogo não se somam: só o número de cada sala, com o nome da sala.
  await expect(block).not.toContainText("Horas");
  const goal = page.locator("section[aria-labelledby=h-habitos]").getByRole("link", { name: /Ler 24 livros/ });
  await expect(goal).toContainText("19 de 24");
  await expect(goal.locator(".status-pill")).toHaveText("No ritmo");
  await expect(goal.locator(".hoje-goal__marks i")).toHaveCount(24);
  await expect(goal.locator(".hoje-goal__marks i.hoje-goal__ahead")).toHaveCount(5);
  await expect(page.getByText("Meta manual")).toHaveCount(0);
  await audit(page, "salas", info.project.name === "celular");
  await reading.click();
  await expect(page).toHaveURL(/\/salas$/);
});

test("sala indisponível não quebra o Hoje", async ({ page }, info) => {
  await mockDay(page, APPENDIX, "08:40");
  await mockRooms(page, summary("reading", "closed", null), summary("gaming", "incompatible", null));
  await page.goto("/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje sobram 3 h 18.");
  const block = page.locator("section[aria-labelledby=h-salas]");
  // Sem livro nem jogo em andamento, sobra só o caminho para Salas.
  await expect(block.getByRole("link", { name: "Ver as salas" })).toHaveAttribute("href", "/salas");
  await expect(block).not.toContainText(/0 ?(h|%)/);
  await audit(page, "salas-fechadas", info.project.name === "celular");
  // Resposta inválida da própria API (sem status de erro, para o console ficar limpo): o resto continua.
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await mockDay(page, APPENDIX, "08:40");
  await mockRooms(page, "invalid json", summary("gaming", "closed", example("gaming")));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje sobram 3 h 18.");
  await expect(block.getByText("Não foi possível conferir o Reading Room.")).toBeVisible();
  await expect(block.getByRole("link", { name: /Hollow Knight: Silksong/ })).toBeVisible();
  await mockRooms(page, "invalid json", "invalid json");
  await page.reload();
  await expect(block.getByText("Não foi possível conferir as salas agora.")).toBeVisible();
  await expect(page.locator("section[aria-labelledby=h-tarefas]")).toContainText("Pagar a conta de luz");
});

test("anotar com N no encerramento e encerrar o dia sem 409 (C-1)", async ({ page }) => {
  const open = [APPENDIX.tasks[1]];
  let close = { date: "2026-10-24", state: "aberto", decisions: [], diary: null, mood: null, closed_at: null as string | null, revision: 0, open_tasks: open, done_tasks: [], moved: [] as unknown[] };
  const statuses: number[] = [];
  await mockDay(page, APPENDIX, "22:10");
  await page.route("**/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON();
    const created = task(50, body.title, body.estimate_min, { client_id: body.client_id, planned_on: body.planned_on });
    if (body.planned_on === "2026-10-24") open.push(created);
    return route.fulfill({ status: 201, json: { ...created, actual_min: null, created_at: "2026-10-25T01:10:00Z", updated_at: "2026-10-25T01:10:00Z", source: "local" } });
  });
  await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 1, offset: 0 } }));
  await page.route("**/api/rituals/days/2026-10-24/close", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      // Como o servidor: as decisões precisam cobrir exatamente as tarefas abertas do dia.
      const ids = body.decisions.map((d: { task_id: number }) => d.task_id).sort().join();
      if (ids !== open.map((t) => t.id).sort().join()) {
        statuses.push(409);
        return route.fulfill({ status: 409, json: { code: "task_moved", message: "As tarefas do dia mudaram. Atualize e tente de novo." } });
      }
      statuses.push(200);
      if (body.close) close = { ...close, state: "encerrado", closed_at: "2026-10-25T01:10:00Z", revision: 1, open_tasks: [], moved: [] };
      return route.fulfill({ json: close });
    }
    await route.fulfill({ json: { ...close, open_tasks: close.state === "encerrado" ? [] : [...open] } });
  });
  await page.goto("/hoje/encerrar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficou 1 tarefa.");
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await dialog.getByLabel("Tarefa", { exact: true }).fill("Tarefa anotada no encerramento");
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ficaram 2 tarefas.");
  await page.locator("main").getByRole("button", { name: "Encerrar o dia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dia encerrado às 22:10.");
  expect(statuses).not.toContain(409);
});

test("tarefa do Google com prazo hoje aparece no Hoje (C-1)", async ({ page }) => {
  const google = task(70, "Renovar documento do Google", null, { source: "google_tasks", due_on: "2026-10-24" });
  await mockDay(page, { ...APPENDIX, tasks: [...APPENDIX.tasks, google] }, "09:30");
  await page.goto("/hoje");
  await expect(page.getByText("Renovar documento do Google")).toBeVisible();
});

test("os botões que abrem a captura dizem que abrem uma janela e o atalho só quando ligado (C-1)", async ({ page }) => {
  await mockDay(page, { ...APPENDIX, tasks: [], events: [] }, "09:30");
  await page.goto("/hoje");
  const date = page.locator(".headline__action");
  // No dia vazio o Anotar da linha da data é o único e vira a ação principal.
  await expect(date).toHaveClass(/button--primary/);
  await expect(page.getByRole("button", { name: "Anotar tarefa", exact: true })).toHaveCount(0);
  await expect(date).toHaveAttribute("aria-haspopup", "dialog");
  await expect(date).toHaveAttribute("aria-controls", "quick-capture");
  await expect(date).toHaveAttribute("aria-keyshortcuts", "N");
  await page.goto("/semana");
  const shell = page.getByRole("button", { name: "Anotar", exact: true });
  await expect(shell).toHaveAttribute("aria-haspopup", "dialog");
  await expect(shell).toHaveAttribute("aria-controls", "quick-capture");
  await expect(shell).toHaveAttribute("aria-keyshortcuts", "N");
  await page.route("**/api/settings", async (route) => {
    const response = await route.fetch();
    const json = { ...(await response.json()), keyboard_shortcuts: false };
    return route.fulfill({ response, json });
  });
  await page.goto("/hoje");
  await expect(page.locator(".headline__action")).not.toHaveAttribute("aria-keyshortcuts", /.*/);
  await page.goto("/semana");
  await expect(page.getByRole("button", { name: "Anotar", exact: true })).not.toHaveAttribute("aria-keyshortcuts", /.*/);
  // Um pedido de Ajustes ainda em voo no fim do teste não pode ler a resposta já descartada.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
