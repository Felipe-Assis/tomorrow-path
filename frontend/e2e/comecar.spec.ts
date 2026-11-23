// Começar (R-2, W-2): primeiro uso pela raiz, os seis passos e a carga de rotina por planilha.
// Só dados sintéticos no banco descartável do Playwright; títulos com sufixo aleatório porque
// os outros testes usam o mesmo banco ao mesmo tempo.
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import type { Page, Route, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";

// O servidor do e2e está parado em 26/10/2026; a página e os mocks usam a mesma data.
const today = "2026-10-26";
const brDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const page0 = { items: [], total: 0, limit: 1, offset: 0, oldest_competence_month: null };

const WEEK_8_18 = Object.fromEntries(Array.from({ length: 7 }, (_, day) => [String(day), { wake: "08:00", bed: "18:00" }]));

type Json = Record<string, unknown>;

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`));
});

/** Altera a resposta real. A navigação seguinte ou o fim do teste podem descartá-la no meio do caminho. */
async function changeJson(route: Route, change: (body: Json) => Json) {
  try {
    const response = await route.fetch();
    await route.fulfill({ response, json: change(await response.json()) });
  } catch {
    // Ninguém mais espera esta resposta.
  }
}

/** Banco vazio para o primeiro uso e os passos; `tasks` simula uma tarefa já criada, `dayWindow` a janela do dia já definida. */
async function empty(page: Page, { tasks = 0, dayWindow = {} as Record<string, unknown> } = {}) {
  // O banco do e2e é dividido: outro teste pode ter gravado a janela em Ajustes › Horários.
  await page.route((url) => url.pathname === "/api/settings", (route) => changeJson(route, (body) => ({ ...body, day_window: dayWindow })));
  await page.route((url) => url.pathname === "/api/money/accounts", (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname === "/api/money/transactions", (route) => route.fulfill({ json: page0 }));
  await page.route((url) => url.pathname === "/api/time/tasks" && url.searchParams.get("limit") === "1",
    (route) => route.fulfill({ json: { ...page0, total: tasks } }));
  await page.route((url) => url.pathname === "/api/time/habits", (route) => route.fulfill({ json: { date: today, habits: [] } }));
  await page.route((url) => url.pathname === "/api/goals", (route) => route.fulfill({ json: [] }));
  await page.route((url) => /^\/api\/rituals\/months\/\d{4}-\d{2}$/.test(url.pathname),
    (route) => changeJson(route, (body) => ({ ...body, state: "importado", closed_at: null })));
}

async function graves(page: Page) {
  return (await new AxeBuilder({ page }).analyze()).violations.filter((item) => item.impact === "serious" || item.impact === "critical");
}

async function layoutChecks(page: Page, info: TestInfo, name: string) {
  // As capturas do relatório pedem 390 e 1280 px; o projeto desktop abre em 1440.
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 900 });
  expect(await graves(page), name).toEqual([]);
  await page.evaluate(() => document.documentElement.dataset.theme = "dark");
  expect(await graves(page), `${name} (Noite)`).toEqual([]);
  await page.screenshot({ path: info.outputPath(`${name}-noite.png`), fullPage: true });
  await page.evaluate(() => document.documentElement.dataset.theme = "light");
  await page.screenshot({ path: info.outputPath(`${name}-dia.png`), fullPage: true });
  if (info.project.name !== "celular") return;
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0], `${name}: rolagem horizontal`).toBeLessThanOrEqual(width[1]);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")]
      .filter((el) => el.checkVisibility() && el.getClientRects().length > 0 && !el.closest(".app-nav"))
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );
  expect(small, `${name}: alvo menor que 44 × 44`).toEqual([]);
}

function csv(lines: string[]) {
  return { name: "rotina.csv", mimeType: "text/csv", buffer: Buffer.from(lines.join("\n"), "utf-8") };
}

/** Carrega a prévia já aberta e devolve o id do lote, para achar a carga certa no banco compartilhado. */
async function load(page: Page): Promise<number> {
  const response = page.waitForResponse((item) => new URL(item.url()).pathname === "/api/routine-import/commit");
  await page.getByRole("button", { name: "Carregar a planilha" }).click();
  return (await (await response).json()).batch_id;
}

async function preview(page: Page, lines: string[]) {
  await page.goto("/comecar/rotina");
  await page.getByLabel("Arquivo da planilha").setInputFiles(csv(lines));
  await page.getByRole("button", { name: "Ver a prévia" }).click();
}

test("banco vazio abre em /comecar com os seis passos por fazer", async ({ page }, info) => {
  await empty(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/comecar$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Comece pelo seu dia.");
  await expect(page.getByRole("img", { name: "Uma estrada entre colinas segue até o sol nascendo." })).toBeVisible();
  const steps = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });
  await expect(steps).toHaveCount(6);
  await expect(steps.getByText("Ainda não", { exact: true })).toHaveCount(6);
  await expect(page.getByRole("button", { name: "7–17" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Outro horário" })).toHaveAttribute("href", "/ajustes/horarios");
  await expect(page.getByText("%")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cadastrar as contas" })).toHaveAttribute("href", "/dinheiro/contas");
  await expect(page.getByRole("link", { name: "Ir para o fechamento" })).toHaveAttribute("href", /\/mes\/\d{4}-\d{2}\/fechamento$/);
  await expect(page).toHaveTitle("Comece pelo seu dia. · TomorrowPath");
  await layoutChecks(page, info, "comecar");
  await page.getByRole("button", { name: "Colar uma lista de tarefas" }).click();
  await expect(page.getByRole("dialog", { name: "Anotar tarefa" })).toBeVisible();
});

test("definir o dia em um toque grava os sete dias, não tira do Começar e avança a manchete", async ({ page }) => {
  await empty(page);
  let saved: Record<string, { wake: string; bed: string }> | null = null;
  let base: Json = {};
  await page.route((url) => url.pathname === "/api/settings", async (route) => {
    // A gravação fica na página: o banco do e2e é dividido com os outros testes.
    if (route.request().method() === "PATCH") {
      saved = route.request().postDataJSON().day_window;
      return route.fulfill({ json: { ...base, day_window: saved } });
    }
    await changeJson(route, (body) => {
      base = body;
      return { ...body, day_window: saved ?? {} };
    });
  });
  await page.goto("/");
  await expect(page).toHaveURL(/\/comecar$/);
  await page.getByRole("button", { name: "8–18" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O próximo passo é cadastrar as contas.");
  await expect(page).toHaveURL(/\/comecar$/);
  expect(Object.keys(saved!)).toHaveLength(7);
  expect(saved!["0"]).toEqual({ wake: "08:00", bed: "18:00" });
  const dia = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Seu dia" }) });
  await expect(dia.getByText("Feito", { exact: true })).toBeVisible();
  await expect(dia.getByText("08:00–18:00")).toBeVisible();
  // A janela sozinha não é "dado": quem abre o app pela raiz continua indo ao Começar.
  await page.goto("/");
  await expect(page).toHaveURL(/\/comecar$/);
});

/** Hoje sem janela do dia e /api/settings sob controle do teste (`state.fail`, `state.hold`). */
async function failingSettings(page: Page) {
  // Sem janela do dia, o Hoje mostra os horários em um toque; o Começar inteiro espera os ajustes.
  await page.route((url) => url.pathname === "/api/rituals/today", (route) => changeJson(route, (body) => ({ ...body, window: null })));
  // Como em ano.spec: o status chega ao fetch sem virar "Failed to load resource" no console.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
  const state = { fail: false, hold: null as Promise<void> | null };
  await page.route((url) => url.pathname === "/api/settings", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    if (state.hold) await state.hold;
    return state.fail
      ? route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível." } })
      : route.fallback();
  });
  return state;
}

test("no Hoje, ajustes que não carregam mostram o erro e deixam tentar de novo (N-2)", async ({ page }, info) => {
  const state = await failingSettings(page);
  state.fail = true;
  await page.goto("/hoje");
  const picker = page.locator(".day-window");
  await expect(picker.getByRole("alert")).toContainText("Não foi possível ler os ajustes de horário.");
  await layoutChecks(page, info, "hoje-ajustes-erro");
  let release!: () => void;
  state.hold = new Promise((resolve) => { release = resolve; });
  state.fail = false;
  const retry = picker.getByRole("button", { name: /Tent/ });
  await retry.click();
  await expect(retry).toHaveText("Tentando de novo…");
  await expect(retry).toHaveAttribute("aria-disabled", "true");
  release();
  await expect(picker.getByRole("alert")).toHaveCount(0);
  await expect(picker.locator(".day-window__choices button").first()).toBeFocused();
  await expect(picker.getByRole("button", { name: "8–18" })).not.toHaveAttribute("aria-disabled", "true");
});

test("no Hoje, uma releitura dos ajustes que falha com os dados já na tela não mostra o erro (N-2)", async ({ page }) => {
  const state = await failingSettings(page);
  await page.goto("/hoje");
  const picker = page.locator(".day-window");
  await expect(picker.getByRole("button", { name: "8–18" })).not.toHaveAttribute("aria-disabled", "true");
  state.fail = true;
  const failed = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/settings");
  // Voltar para a aba relê as consultas (refetchOnWindowFocus do TanStack Query).
  await page.evaluate(() => {
    for (const value of ["hidden", "visible"]) {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }
  });
  await failed;
  // A resposta chega antes do React renderizar o estado de erro; meio segundo cobre essa volta.
  await page.waitForTimeout(500);
  await expect(picker.getByRole("alert")).toHaveCount(0);
  await expect(picker.getByRole("button", { name: "8–18" })).not.toHaveAttribute("aria-disabled", "true");
});

test("quem sai por um passo tem o caminho de volta na tela de destino", async ({ page }) => {
  await empty(page);
  await page.goto("/comecar");
  await page.getByRole("link", { name: "Cadastrar as contas" }).click();
  await expect(page).toHaveURL(/\/dinheiro\/contas$/);
  await expect(page.locator(".empty-state").getByRole("link", { name: "Voltar aos passos" })).toHaveAttribute("href", "/comecar");
  await expect(page.getByRole("link", { name: "Ver como começar" })).toHaveCount(0);
  await page.getByRole("link", { name: "Voltar aos passos" }).click();
  await expect(page).toHaveURL(/\/comecar$/);
  // Voltou aos passos: a marca da sessão sai, e chegar pelo menu não é mais "vim do Começar".
  // Ela sai num efeito do Começar, depois da troca de URL; abrir a outra tela antes ainda a encontraria.
  await expect.poll(() => page.evaluate(() => window.sessionStorage.getItem("tp-comecar-veio"))).toBeNull();
  await page.goto("/dinheiro/contas");
  await expect(page.locator(".empty-state").getByRole("link", { name: "Ver como começar" })).toBeVisible();
});

test("com histórico e o mês atual vazio, a manchete diz o próximo passo e o fechamento é o do mês anterior", async ({ page }, info) => {
  await empty(page, { dayWindow: WEEK_8_18 });
  const month = today.slice(0, 7);
  const [year, number] = month.split("-").map(Number);
  const previous = number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, "0")}`;
  // Uma conta e lançamentos só no mês anterior: o começo de mês típico.
  await page.route((url) => url.pathname === "/api/money/accounts", (route) => route.fulfill({ json: [{ id: 1, archived_at: null }] }));
  await page.route((url) => url.pathname === "/api/money/transactions", (route) => {
    const asked = new URL(route.request().url()).searchParams.get("month");
    const total = asked === month ? 0 : 12;
    const items = asked ? [] : [{ id: 1, posted_on: `${previous}-03`, competence_month: previous }];
    return route.fulfill({ json: { ...page0, items, total, oldest_competence_month: total ? previous : null } });
  });
  await page.goto("/comecar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O próximo passo é importar o mês atual.");
  const historico = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Trazer o histórico" }) });
  await expect(historico.getByText("Feito", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir para o fechamento" })).toHaveAttribute("href", `/mes/${previous}/fechamento`);
  await layoutChecks(page, info, "comecar-avanco");
});

test("o cartão lançado antes não esconde o histórico de uma competência anterior", async ({ page }) => {
  await empty(page);
  const month = today.slice(0, 7);
  await page.route((url) => url.pathname === "/api/money/transactions", (route) => {
    const asked = new URL(route.request().url()).searchParams.get("month");
    const card = { id: 1, posted_on: "2024-01-05", competence_month: month };
    const total = asked === month ? 1 : asked ? 0 : 2;
    return route.fulfill({ json: {
      ...page0, total, items: total ? [card] : [], oldest_competence_month: asked ? (total ? month : null) : "2024-02",
    } });
  });
  await page.goto("/comecar");
  const step = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Trazer o histórico" }) });
  await expect(step.getByText("Feito", { exact: true })).toBeVisible();
  await expect(step).toContainText("Lançamentos desde fevereiro de 2024.");
});

test("a data dos mocks e da página é a do servidor do e2e", async ({ page, request }) => {
  const server: { date: string } = await (await request.get("/api/time/habits")).json();
  expect(today).toBe(server.date);
  await page.goto("/comecar");
  expect(await page.evaluate(() => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()))).toBe(server.date);
});

test("com uma tarefa a raiz não redireciona", async ({ page }) => {
  await empty(page, { tasks: 1 });
  await page.goto("/");
  await expect(page).toHaveURL(/\/hoje$/);
});

test("estados vazios e Ajustes levam a /comecar", async ({ page }) => {
  await empty(page);
  await page.goto("/dinheiro/contas");
  await expect(page.locator(".empty-state").getByRole("link", { name: "Ver como começar" })).toHaveAttribute("href", "/comecar");
  await page.goto("/ajustes");
  await expect(page.getByRole("link", { name: "Ver como começar" })).toHaveAttribute("href", "/comecar");
});

test("no Hoje, o link do Começar some quando a primeira tarefa entra, sem recarregar", async ({ page }) => {
  await empty(page);
  // O dia e a criação ficam na página: o banco do e2e é dividido com os outros testes.
  const tasks: Record<string, unknown>[] = [];
  await page.route((url) => url.pathname === "/api/rituals/today", async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, events: [], tasks, carried: [], close_state: null, margin_offer: false } });
  });
  await page.route((url) => url.pathname === "/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    const created = {
      id: 9001, title: body.title, estimate_min: body.estimate_min, area_id: null, area_name: null, planned_on: today, due_on: null,
      state: "aberta", done_at: null, revision: 1, client_id: body.client_id,
    };
    tasks.push(created);
    await route.fulfill({ status: 201, json: { ...created, actual_min: null, created_at: `${today}T12:00:00Z`, updated_at: `${today}T12:00:00Z`, source: "local" } });
  });
  await page.goto("/hoje");
  const main = page.locator("main");
  await expect(main.getByRole("link", { name: "Ver como começar" })).toHaveAttribute("href", "/comecar");
  const title = `Comprar pão ${randomUUID().slice(0, 8)}`;
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("tp:anotar")));
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  await dialog.getByLabel("Tarefa", { exact: true }).fill(title);
  await dialog.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(main.getByRole("link", { name: "Ver como começar" })).toHaveCount(0);
});

test("baixar o modelo da planilha", async ({ page }, info) => {
  await page.goto("/comecar/rotina");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefas, hábitos e metas entram por planilha.");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar o modelo" }).click();
  expect((await download).suggestedFilename()).toBe("modelo-rotina.xlsx");
  await layoutChecks(page, info, "rotina");
});

test("carga com erro mostra o campo e não deixa carregar", async ({ page }, info) => {
  const tag = randomUUID().slice(0, 8);
  await preview(page, ["Hábito*;Vezes;A cada (dias)", `Ler ${tag};5;2`, `Alongar ${tag};1;1`]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 linha da planilha tem erro.");
  const row = page.getByRole("listitem").filter({ hasText: `Ler ${tag}` });
  await expect(row).toContainText("Com erro");
  await expect(row).toContainText("Vezes não pode passar de A cada (dias).");
  await expect(row).not.toContainText("Vezes: Vezes");
  await expect(page.getByRole("button", { name: "Carregar a planilha" })).toHaveCount(0);
  await expect(page.getByText("Corrija as linhas com erro na planilha e envie de novo. Nada foi gravado.")).toBeVisible();
  await layoutChecks(page, info, "rotina-erro");
});

test("carga válida cria, mostra as contagens, aparece em Tarefas e no Hoje e pode ser desfeita", async ({ page }, info) => {
  const tag = randomUUID().slice(0, 8);
  const title = `Pagar a conta de luz ${tag}`;
  await preview(page, ["Tarefa*;Para quando;Área da vida", `${title};${brDate(today)};`, `Ligar para a tia ${tag};;Família ${tag}`]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 linhas prontas para carregar.");
  await expect(page.getByText(`Família ${tag}`)).toBeVisible();
  const batchId = await load(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 itens carregados da planilha.");
  await expect(page.getByText("2 tarefas · 1 área nova").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver as tarefas" })).toHaveAttribute("href", "/tempo/tarefas");
  await expect(page.getByRole("link", { name: "Ver os hábitos" })).toHaveAttribute("href", "/tempo/habitos");
  await expect(page.getByRole("link", { name: "Ver as metas" })).toHaveAttribute("href", "/metas");
  await layoutChecks(page, info, "rotina-carregada");

  await page.getByRole("link", { name: "Ver as tarefas" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.goto("/hoje");
  await expect(page.getByText(title).first()).toBeVisible();

  await page.goto("/comecar/rotina");
  const batch = page.locator(`#carga-${batchId}`);
  // Pelo teclado (revisão M1): o botão sai do DOM ao desfazer; o foco fica na própria carga, nunca no body.
  await batch.getByRole("button", { name: "Desfazer carga" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Carga desfeita." })).toBeVisible();
  await expect(batch.getByText(/^Desfeita em/)).toBeVisible();
  await expect(batch).toBeFocused();
  const tasks: { items: { title: string }[] } = await (await page.request.get(`/api/time/tasks?planned_on=${today}&limit=100`)).json();
  expect(tasks.items.map((item) => item.title)).not.toContain(title);
});

test("desfazer depois de editar mostra quantos itens mudaram", async ({ page, baseURL }) => {
  // Como em dinheiro.spec: o 409 real do backend chega ao fetch da página sem virar "Failed to load
  // resource" no console do Chromium, que o guard das fixtures reprova.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
  await page.route((url) => url.pathname.startsWith("/api/routine-import/batches/"), async (route) => {
    const response = await route.fetch();
    await route.fulfill({ status: 200, headers: { "content-type": "application/json", "x-mock-status": String(response.status()) }, body: await response.text() });
  });
  const tag = randomUUID().slice(0, 8);
  const title = `Revisar o seguro ${tag}`;
  await preview(page, ["Tarefa*", title]);
  const batchId = await load(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 item carregado da planilha.");
  const list: { items: { id: number; title: string; revision: number }[] } = await (await page.request.get("/api/time/tasks?unscheduled=true&limit=100")).json();
  const task = list.items.find((item) => item.title === title)!;
  const edited = await page.request.patch(`/api/time/tasks/${task.id}`, {
    headers: { "X-TomorrowPath": "1", Origin: new URL(baseURL!).origin },
    data: { expected_revision: task.revision, estimate_min: 20 },
  });
  expect(edited.status()).toBe(200);
  await page.reload();
  const batch = page.locator(`#carga-${batchId}`);
  await batch.getByRole("button", { name: "Desfazer carga" }).click();
  await expect(page.getByRole("alert")).toContainText("1 item mudou depois da carga. Nada foi apagado.");
  await expect(page.getByRole("alert")).toContainText("Editar, concluir ou marcar um item conta como mudança.");
});
