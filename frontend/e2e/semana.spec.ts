// Semana (WP 2.7) com os dados fictícios de dados-do-dia.md: semana de 19 a 25/10, sábado às 08:40.
// A API da Semana entra simulada por page.route, com a agenda do apêndice conectada no caso principal.
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";

const day = (date: string, state: string, planned: number, areas: [string, number][], done: number, spent: number) => ({
  date, state, planned_min: planned, agenda_min: 0, window_min: 600,
  planned_count: areas.length + done, unestimated_count: done, actual_min: 0, reported_count: 0,
  areas: areas.map(([name, minutes]) => ({ name, minutes })), done_count: done, spent_cents: spent, pending_cents: 0,
});
const next = (date: string, planned: number, dues: string[] = []) => ({ date, planned_min: planned, planned_count: 1, unestimated_count: 0, window_min: 600, dues });
const task = (id: number, title: string, planned_on: string) => ({
  id, title, area_id: null, area_name: null, planned_on, due_on: null, state: "aberta", estimate_min: 15, done_at: null, revision: 1,
});

// Horas por classe (Trabalho 16 h 45 … Dinheiro 20 min = 25 h 40), feitos e saídas até sexta.
const WEEK = {
  week_start: "2026-10-19", current_week: "2026-10-19", today: "2026-10-24",
  left_open: [] as ReturnType<typeof task>[],
  review: null as null | Record<string, unknown>,
  daily_metrics: null as null | Record<string, number | null>,
  sheet: {
    start: "2026-10-19", end: "2026-10-25", today: "2026-10-24",
    calendar_connected: true, sunday_without_agenda: true,
    planned_min: 1540, done_count: 13, spent_cents: 84223, pending_cents: 0,
    planned_count: 30, unestimated_count: 13, actual_min: 0, reported_count: 0,
    next_goal_minutes: null as number | null, next_goal_missing_count: 1,
    next_free_min: 1800 as number | null, next_window_missing_count: 0, next_coverage_complete: true, next_fit: null as string | null,
    days: [
      day("2026-10-19", "passado", 225, [["Trabalho", 195], ["Casa", 30]], 3, 24023),
      day("2026-10-20", "passado", 210, [["Trabalho", 165], ["Saúde", 45]], 3, 5999),
      day("2026-10-21", "passado", 395, [["Trabalho", 375], ["Casa", 20]], 2, 18030),
      day("2026-10-22", "passado", 225, [["Trabalho", 150], ["Saúde", 45], ["Família", 30]], 2, 11111),
      day("2026-10-23", "passado", 180, [["Trabalho", 120], ["Pessoal", 60]], 3, 25060),
      day("2026-10-24", "hoje", 280, [["Casa", 115], ["Família", 60], ["Saúde", 45], ["Pessoal", 40], ["Dinheiro", 20]], 0, 0),
      day("2026-10-25", "futuro", 25, [["Casa", 25]], 0, 0),
    ],
    areas: [
      { name: "Trabalho", minutes: 1005, days: 5 }, { name: "Casa", minutes: 190, days: 4 }, { name: "Saúde", minutes: 135, days: 3 },
      { name: "Pessoal", minutes: 100, days: 2 }, { name: "Família", minutes: 90, days: 2 }, { name: "Dinheiro", minutes: 20, days: 1 },
    ],
    over_limit: [{ category: "Restaurantes", limit_cents: 60000, spent_cents: 81240, exceeded_cents: 21240 }],
    habits: [
      { name: "Caminhada", strength: 0.72, paused: false },
      { name: "Leitura antes de dormir", strength: 0.58, paused: false },
      { name: "Violão", strength: 0.4, paused: true },
    ],
    goals: [{ title: "Ler 24 livros em 2026", status: "no_ritmo", difference: null }],
    upcoming: [
      { on: "2026-10-24", kind: "fatura_fecha", name: "Fatura do Nubank", amount_cents: 431280, month: "2026-10" },
      { on: "2026-11-01", kind: "fatura_vence", name: "Fatura do Nubank", amount_cents: 431280, month: "2026-10" },
    ],
    next_days: [
      next("2026-10-26", 210), next("2026-10-27", 240), next("2026-10-28", 180), next("2026-10-29", 210),
      next("2026-10-30", 180), next("2026-10-31", 60), next("2026-11-01", 90, ["fatura_vence"]),
    ],
  },
};
type Week = typeof WEEK;

test("Semana pede confirmação antes de perder o texto pelo menu", async ({ page }) => {
  const state = await mockWeek(page);
  await page.goto("/semana?etapa=rever");
  const field = page.getByRole("textbox");
  await field.fill("Texto ainda em edição");
  const previous = page.getByRole("button", { name: "Semana anterior", exact: true });
  await previous.click();
  const dialog = page.getByRole("dialog", { name: "Sair com texto por salvar?" });
  await dialog.getByRole("button", { name: "Continuar escrevendo" }).click();
  await expect(field).toHaveValue("Texto ainda em edição");
  // O link já presente no conteúdo usa o mesmo roteador da navegação principal.
  const goal = page.getByRole("link", { name: "Ver em Metas" });
  await goal.click();
  await dialog.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page).toHaveURL(/\/metas/);
  expect(state.puts).toHaveLength(0);
});

test("Rever guarda a resposta antes de abrir Limites", async ({ page }) => {
  const state = await mockWeek(page);
  await page.goto("/semana?etapa=rever");
  await page.getByRole("textbox").fill("Quero guardar esta resposta.");
  await page.getByRole("link", { name: "Rever restaurantes" }).click();
  await expect(page).toHaveURL(/\/dinheiro\/limites/);
  expect(state.week.review).toMatchObject({ answers: { rever: "Quero guardar esta resposta." } });
  await page.goBack();
  await expect(page.getByRole("textbox")).toHaveValue("Quero guardar esta resposta.");
  await page.reload();
  await expect(page.getByRole("textbox")).toHaveValue("Quero guardar esta resposta.");
});

test("Rever continua aberto se o rascunho não puder ser salvo", async ({ page }) => {
  await mockWeek(page);
  await page.route("**/api/rituals/weeks/*", (route) => route.request().method() === "PUT"
    ? route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível." } }) : route.fallback());
  await page.goto("/semana?etapa=rever");
  await page.getByRole("textbox").fill("Texto preservado.");
  await page.getByRole("link", { name: "Rever restaurantes" }).click();
  await expect(page.getByRole("alert")).toContainText("A revisão não foi gravada");
  await expect(page).toHaveURL(/etapa=rever/);
  await expect(page.getByRole("textbox")).toHaveValue("Texto preservado.");
});

for (const dirty of [false, true]) {
  test(`Gravação em voo respeita a saída escolhida, com texto pendente ${dirty}`, async ({ page }) => {
    const state = await mockWeek(page);
    let release!: () => void;
    const hold = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/rituals/weeks/*", async route => {
      if (route.request().method() === "PUT") await hold;
      await route.fallback();
    });
    await page.goto("/semana?etapa=rever");
    if (dirty) await page.getByRole("textbox").fill("Meu texto");
    const put = page.waitForRequest(request => request.method() === "PUT" && request.url().includes("/rituals/weeks/"));
    await page.getByRole("link", { name: "Rever restaurantes" }).click();
    await put;
    await page.getByRole("link", { name: "Ver em Metas" }).click();
    if (dirty) await expect(page.getByRole("dialog")).toBeVisible();
    else await expect(page).toHaveURL(/\/metas$/);
    release();
    await expect.poll(() => state.puts.length).toBe(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/metas$/);
  });
}

for (const choice of ["distintas", "minha", "nova"]) {
  test(`conflito entre abas preserva respostas ${choice}`, async ({ page }) => {
    const sameField = choice !== "distintas";
    const state = await mockWeek(page, { ...WEEK, review: {
      revision: 1, mode: "completa", step: "rever", answers: { rever: "Antiga" }, finished_at: null,
    } });
    const second = await page.context().newPage();
    await page.goto(`/semana?etapa=${sameField ? "rever" : "planejar"}`);
    await page.getByRole("textbox").fill("Minha resposta");
    await second.goto("/semana?inicio=2026-10-19&etapa=rever");
    await second.getByRole("textbox").fill("Resposta da outra aba");
    await second.getByRole("button", { name: "Seguir para planejar" }).click();
    await expect(second.getByRole("button", { name: "Concluir a revisão" })).toBeVisible();
    const action = page.getByRole("button", { name: sameField ? "Seguir para planejar" : "Concluir a revisão" });
    await action.click();
    await expect(page.getByRole("alert")).toContainText("A revisão mudou");
    if (sameField) {
      await expect(page.getByText("Resposta da outra aba", { exact: true })).toBeVisible();
      await action.click();
      expect(state.puts).toHaveLength(2);
      await page.getByRole("button", { name: choice === "nova" ? "Usar a versão nova" : "Manter a minha", exact: true }).click();
    }
    await action.click();
    await expect.poll(() => state.week.review?.answers).toMatchObject(sameField
      ? { rever: choice === "nova" ? "Resposta da outra aba" : "Minha resposta" }
      : { rever: "Resposta da outra aba", planejar: "Minha resposta" });
    await second.close();
  });
}

test("Planejar mantém fases na mesma linha e ações abaixo a 1440", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await mockWeek(page);
  await page.goto("/semana?etapa=planejar");
  const body = await page.locator(".semana-next .next-step__body").boundingBox();
  const actions = await page.locator(".semana-next .next-step__actions").boundingBox();
  expect(actions!.y).toBeGreaterThanOrEqual(body!.y + body!.height);
  const tops = await page.locator(".steps__item").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await audit(page, info, "planejar");
});

test("Limpar identifica cada tarefa e permite passar todas", async ({ page }, info) => {
  const state = await mockWeek(page, { ...WEEK, left_open: [task(8, "Marcar dentista", "2026-10-20"), task(9, "Ligar para a tia", "2026-10-23")] });
  await page.goto("/semana");
  await expect(page.getByRole("button", { name: "Passar Marcar dentista para a semana que vem", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Deixar de lado Ligar para a tia", exact: true })).toBeVisible();
  await audit(page, info, "limpar");
  await page.getByRole("button", { name: "Passar todas para a semana que vem", exact: true }).click();
  await expect.poll(() => state.changes).toEqual([{ changes: [
    { task_id: 8, expected_revision: 1, planned_on: "2026-10-26" },
    { task_id: 9, expected_revision: 1, planned_on: "2026-10-26" },
  ] }]);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect.poll(() => state.changes[1]).toEqual({ changes: [
    { task_id: 8, expected_revision: 2, planned_on: "2026-10-20" },
    { task_id: 9, expected_revision: 2, planned_on: "2026-10-23" },
  ] });
  await expect(page.getByRole("status").filter({ hasText: "As tarefas voltaram às datas anteriores." })).toBeVisible();
});

test("tarefa sem estimativa não aparece como semana vazia", async ({ page }) => {
  const week = structuredClone(WEEK);
  Object.assign(week.sheet, { planned_min: 0, planned_count: 1, unestimated_count: 1 });
  week.sheet.days.forEach((day) => { day.planned_min = 0; day.areas = []; });
  await mockWeek(page, week);
  await page.goto("/semana");
  await expect(page.getByText("Nenhuma tarefa planejada nesta semana.", { exact: true })).toHaveCount(0);
  await expect(page.getByText("1 tarefa planejada sem estimativa.", { exact: true })).toBeVisible();
});

test("Limpar conserva o limite de cem e protege o desfazer em caso de conflito", async ({ page }) => {
  const left = Array.from({ length: 101 }, (_, index) => task(index + 1, `Tarefa ${index + 1}`, "2026-10-20"));
  const state = await mockWeek(page, { ...WEEK, left_open: left });
  await page.goto("/semana");
  await page.getByRole("button", { name: "Passar as primeiras 100 para a semana que vem" }).click();
  await expect(page.getByRole("button", { name: "Passar Tarefa 101 para a semana que vem" })).toBeVisible();
  const undo = page.getByRole("button", { name: "Desfazer", exact: true });
  let status = "503";
  await page.route("**/api/rituals/today/tasks", route => route.fulfill({ headers: { "x-mock-status": status }, json: {} }));
  await undo.click();
  await expect(page.getByRole("status").filter({ hasText: "Confira em Tarefas antes de tentar de novo." })).toBeVisible();
  status = "409";
  await undo.click();
  await expect(page.getByRole("status").filter({ hasText: "Uma tarefa mudou em outra tela." })).toBeVisible();
  await expect(undo).toHaveCount(0);
  expect(state.week.left_open.map(item => item.id)).toEqual([101]);
});

test("autorrelato mostra minutos e cobertura", async ({ page }) => {
  const week = structuredClone(WEEK);
  Object.assign(week.sheet, { actual_min: 45, reported_count: 1, done_count: 3 });
  await mockWeek(page, week);
  await page.goto("/semana");
  const numbers = page.getByRole("region", { name: "Em números" });
  await expect(numbers).toContainText("Minutos informados por você");
  await expect(numbers).toContainText("45 min");
  await expect(numbers).toContainText("1 de 3 tarefas feitas");
});

test("semana que vem diz a sobra, o que as metas pedem e se cabe, com a ressalva", async ({ page }) => {
  const week = structuredClone(WEEK);
  Object.assign(week.sheet, { next_goal_minutes: 720, next_goal_missing_count: 0, next_free_min: 840, next_fit: "cabe", calendar_connected: false, next_coverage_complete: false });
  await mockWeek(page, week);
  await page.goto("/semana");
  const nextWeek = page.getByRole("region", { name: "Semana que vem" });
  await expect(nextWeek.locator(".support__verdict")).toHaveText("Sobram 14 h e as metas pedem 12 h. Cabe.");
  await expect(nextWeek.locator(".support__verdict svg")).toHaveCount(1);
  await expect(nextWeek).toContainText("Sem agenda conectada, só as janelas contam.");
  await expect(nextWeek.getByRole("link", { name: "Ver em Metas" })).toBeVisible();
});

test("sem a janela de um dia nem o tempo de uma meta, a Semana diz o que falta e leva aos dois lugares", async ({ page }) => {
  const week = structuredClone(WEEK);
  Object.assign(week.sheet, { next_goal_minutes: null, next_goal_missing_count: 1, next_free_min: null, next_window_missing_count: 2 });
  await mockWeek(page, week);
  await page.goto("/semana");
  const nextWeek = page.getByRole("region", { name: "Semana que vem" });
  await expect(nextWeek).toContainText("Falta o horário de 2 dias e o tempo de 1 meta para saber se cabe.");
  await expect(nextWeek).not.toContainText("Cabe");
  await expect(nextWeek.getByRole("link", { name: "Informar horários" })).toHaveAttribute("href", "/ajustes/horarios");
  await expect(nextWeek.getByRole("link", { name: "Ver em Metas" })).toHaveAttribute("href", "/metas");
});

async function mockWeek(page: Page, week: Week = WEEK) {
  // Mesmo limite de fetch usado em dinheiro.spec; os erros chegam ao cliente sem erro de recurso do Chromium.
  await page.context().addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
  await page.clock.setFixedTime(new Date("2026-10-24T08:40:00-03:00"));
  const state = { week: structuredClone(week), puts: [] as Record<string, unknown>[], changes: [] as unknown[] };
  await page.context().route("**/api/rituals/weeks/*", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: state.week });
    const body = route.request().postDataJSON() as Record<string, unknown>;
    state.puts.push(body);
    const previous = state.week.review as { revision: number; answers: object } | null;
    if (body.expected_revision !== (previous?.revision ?? 0)) {
      return route.fulfill({ headers: { "x-mock-status": "409" }, json: { code: "revision_conflict", message: "A revisão mudou." } });
    }
    const review = {
      week_start: "2026-10-19", mode: body.mode, step: body.step,
      answers: { ...previous?.answers, ...(body.answers as object) },
      finished_at: body.finish ? "2026-10-24T11:50:00Z" : null, revision: (previous?.revision ?? 0) + 1,
    };
    state.week.review = review;
    return route.fulfill({ json: review });
  });
  const tasks = structuredClone(state.week.left_open);
  await page.route("**/api/rituals/today/tasks", (route) => {
    const body = route.request().postDataJSON() as { changes: { task_id: number; expected_revision: number; planned_on?: string; state?: string }[] };
    state.changes.push(body);
    const changed = body.changes.map(change => {
      const current = tasks.find(item => item.id === change.task_id)!;
      Object.assign(current, { revision: current.revision + 1, planned_on: change.planned_on ?? current.planned_on, state: change.state ?? current.state });
      return current;
    });
    state.week.left_open = tasks.filter(item => item.state === "aberta" && item.planned_on <= "2026-10-25");
    return route.fulfill({ json: changed });
  });
  return state;
}

async function audit(page: Page, info: TestInfo, label: string) {
  const mobile = info.project.name === "celular";
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ["serious", "critical"].includes(item.impact ?? "")).map((item) => item.id), `${label} ${theme}`).toEqual([]);
    await page.screenshot({ path: info.outputPath(`semana-${label}-${theme}.png`), fullPage: true });
  }
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0], `${label}: rolagem horizontal`).toBeLessThanOrEqual(width[1]);
  if (!mobile) return;
  const small = await page.locator("main").evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")]
      .filter((element) => element.checkVisibility() && element.getClientRects().length > 0)
      .map((element) => ({ text: element.textContent?.trim() || element.getAttribute("aria-label"), box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text));
  expect(small, `${label}: alvo menor que 44 × 44`).toEqual([]);
}

test("manchete, subtítulo e sete janelas com os números do dia", async ({ page }, info) => {
  await mockWeek(page);
  await page.goto("/semana");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("13 tarefas feitas até agora. Restaurantes passou do limite.");
  const sub = page.locator(".headline__sub");
  await expect(sub).toContainText("25 h 40 planejadas");
  await expect(sub).toContainText("R$ 842,23 de saídas");
  await expect(sub).toContainText("domingo sem agenda");
  await expect(page.locator("main")).not.toContainText("domingo livre");
  await expect(page.locator(".sj .week__window")).toHaveCount(7);
  await expect(page.getByRole("button", { name: /^Quarta, 21: 66 % do dia, 6 h 35 planejadas/ })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Trabalho" }).first()).toContainText("16 h 45");
  await expect(page).toHaveTitle("13 tarefas feitas até agora. Restaurantes passou do limite. · TomorrowPath");
  await audit(page, info, "janelas");
});

test("passos e frequência de repouso entram como média, sem meta nem alerta, e só se ligados", async ({ page }) => {
  await mockWeek(page, { ...WEEK, daily_metrics: { steps_avg: 7900, steps_days: 5, resting_hr_avg: 58, resting_hr_days: 4 } });
  await page.goto("/semana");
  const numbers = page.locator("section[aria-labelledby=em-numeros]");
  // Mesma lista das outras linhas de "Em números", com o valor tabular e os dias em que a média se apoia.
  const steps = numbers.locator("ul.semana-rows li", { hasText: "Passos por dia, em média" });
  await expect(steps).toContainText("em 5 dias com medida");
  await expect(steps.locator(".semana-rows__val")).toHaveText("7.900");
  await expect(steps.locator(".semana-rows__val")).toHaveCSS("font-variant-numeric", "tabular-nums");
  const rest = numbers.locator("ul.semana-rows li", { hasText: "Frequência de repouso, em média" });
  await expect(rest).toContainText("em 4 dias com medida");
  await expect(rest.locator(".semana-rows__val")).toHaveText("58 bpm");
  await mockWeek(page, { ...WEEK, daily_metrics: { steps_avg: 12034, steps_days: 1, resting_hr_avg: null, resting_hr_days: 0 } });
  await page.goto("/semana");
  await expect(numbers).toContainText("em 1 dia com medida");
  await expect(numbers).not.toContainText("Frequência de repouso");
  await mockWeek(page);
  await page.goto("/semana");
  await expect(page.locator("section[aria-labelledby=em-numeros]")).not.toContainText("passos");
});

test("Logo ali abre o Calendário no dia 24 e com Vencimentos ligado", async ({ page }) => {
  await mockWeek(page);
  await page.goto("/semana");
  const closes = page.getByRole("link", { name: /Fatura fecha\s*hoje/ });
  await expect(closes).toBeVisible();
  await expect(page.getByRole("link", { name: /Fatura vence\s*01\/11/ })).toBeVisible();
  await closes.click();
  await expect(page).toHaveURL(/\/mes\/2026-10\?dia=2026-10-24$/);
  await page.goBack();
  await page.getByRole("link", { name: /Fatura vence/ }).click();
  await expect(page).toHaveURL(/\/mes\/2026-10#vencimentos$/);
  await expect(page.getByRole("button", { name: /Vencimentos/ })).toHaveAttribute("aria-pressed", "true");
});

test("três fases com tempo visível, rascunho retomado e versão curta que conta", async ({ page }, info) => {
  const state = await mockWeek(page);
  await page.goto("/semana");
  const steps = page.getByRole("list", { name: "Revisão da semana" });
  await expect(steps).toContainText("1 Limpar5 min");
  await expect(steps).toContainText("2 Rever5 a 10 min");
  await expect(steps).toContainText("3 Planejar5 a 10 min");
  await expect(page.getByText("15 a 25 min, sem pressa")).toBeVisible();
  await page.getByRole("button", { name: "Seguir para rever" }).click();
  await expect(page.getByRole("heading", { name: "Restaurantes passou do limite em R$ 212,40" })).toBeFocused();
  expect(state.puts.at(-1)).toMatchObject({ expected_revision: 0, mode: "completa", step: "rever", finish: false });
  // Retomar: sem a etapa na URL, a tela abre onde o rascunho parou.
  await page.goto("/semana");
  await expect(page.getByRole("listitem").filter({ hasText: "2 Rever" })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("link", { name: "Rever restaurantes" })).toHaveAttribute("href", "/dinheiro/limites");
  await audit(page, info, "rever");
  await page.getByRole("button", { name: "Versão de 5 min" }).click();
  await expect(page.getByRole("heading", { name: "A semana em 5 minutos" })).toBeFocused();
  await page.getByLabel("Uma linha sobre a semana (opcional)").fill("Semana cheia de trabalho.");
  await page.getByRole("button", { name: "Concluir a versão curta" }).click();
  expect(state.puts.at(-1)).toMatchObject({ expected_revision: 2, mode: "curta", finish: true, answers: { rever: "Semana cheia de trabalho." } });
  await expect(page.getByRole("heading", { name: "A versão curta da semana está feita." })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Revisão da semana concluída." })).toBeAttached();
});

test("falhas ao mover ou deixar tarefas na Semana distinguem conflito de indisponibilidade", async ({ page }) => {
  await mockWeek(page, { ...WEEK, left_open: [task(8, "Marcar dentista", "2026-10-20")] });
  let status = "503";
  await page.route("**/api/rituals/today/tasks", route => route.fulfill({
    headers: { "x-mock-status": status }, json: {},
  }));
  await page.goto("/semana");
  await page.getByRole("button", { name: "Passar Marcar dentista para a semana que vem" }).click();
  await expect(page.getByRole("alert")).toContainText("Não foi possível confirmar a alteração");
  status = "409";
  await page.getByRole("button", { name: "Deixar de lado Marcar dentista" }).click();
  await expect(page.getByRole("alert")).toContainText("A tarefa mudou em outra tela");
});

test("Limpar leva as tarefas que ficaram para a semana que vem", async ({ page }) => {
  const state = await mockWeek(page, { ...WEEK, left_open: [task(8, "Marcar dentista", "2026-10-20"), task(9, "Ligar para a tia", "2026-10-23")] });
  await page.goto("/semana");
  await expect(page.getByRole("heading", { name: "Ficaram 2 tarefas abertas nesta semana." })).toBeVisible();
  await page.getByRole("listitem").filter({ hasText: "Marcar dentista" }).getByRole("button", { name: "Para a semana que vem" }).click();
  await expect.poll(() => state.changes).toEqual([{ changes: [{ task_id: 8, expected_revision: 1, planned_on: "2026-10-26" }] }]);
  await expect(page.getByRole("status").filter({ hasText: "Marcar dentista vai para segunda, 26 de outubro." })).toBeAttached();
});

test("o dia abre em folha e o foco volta para a janela", async ({ page }) => {
  await mockWeek(page);
  await page.goto("/semana");
  const wednesday = page.getByRole("button", { name: /^Quarta, 21/ });
  await wednesday.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Quarta, 21 de outubro" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("66 % do dia planejado · 6 h 35 de 10 h");
  await expect(sheet.getByRole("link", { name: "Ver no calendário" })).toHaveAttribute("href", "/mes/2026-10?dia=2026-10-21");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(wednesday).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: /^Quinta, 22/ })).toBeFocused();
});

test("a seta após fechar a folha mantém o foco no próximo dia no frame seguinte", async ({ page }) => {
  await mockWeek(page);
  await page.goto("/semana");
  const wednesday = page.getByRole("button", { name: /^Quarta, 21/ });
  const thursday = page.getByRole("button", { name: /^Quinta, 22/ });
  await wednesday.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Quarta, 21 de outubro" });
  await expect(sheet).toBeVisible();
  // A seta pode chegar entre a restauração nativa do foco e o próximo frame.
  await page.clock.pauseAt(new Date("2026-10-24T08:40:01-03:00"));
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(wednesday).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(thursday).toBeFocused();
  await page.clock.runFor(100);
  await expect(thursday).toBeFocused();
});

test("em tela grande abre nas janelas, com as faixas a um toque", async ({ page }, info) => {
  await mockWeek(page);
  await page.goto("/semana");
  const group = page.getByRole("group", { name: "Forma da semana" });
  if (info.project.name === "celular") {
    await expect(group).toHaveCount(0);
    await expect(page.locator(".sj .week__window")).toHaveCount(7);
    return;
  }
  await expect(group.getByRole("button", { name: "Janelas" })).toHaveAttribute("aria-pressed", "true");
  await group.getByRole("button", { name: "Faixas" }).click();
  await expect(page).toHaveURL(/vista=faixas/);
  const bands = page.getByRole("table", { name: "Planejado, saídas e feitos por dia" });
  await expect(bands.getByRole("row")).toHaveCount(8);
  await expect(bands.getByRole("row", { name: /qua 21/ })).toContainText("R$ 180,30");
  await audit(page, info, "faixas");
});

test("sem a agenda do Google, oferece conectar", async ({ page }, info) => {
  await mockWeek(page, { ...WEEK, sheet: { ...WEEK.sheet, calendar_connected: false, sunday_without_agenda: false } });
  await page.goto("/semana");
  await expect(page.getByRole("link", { name: "Conectar o Google Agenda" })).toHaveAttribute("href", "/ajustes/google");
  await expect(page.locator(".headline__sub")).not.toContainText("domingo");
  await audit(page, info, "sem-agenda");
});

test("erro sem dados mostra o estado de erro e tenta de novo", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T08:40:00-03:00"));
  let fail = true;
  // Resposta vazia em vez de 5xx: o app trata igual e o navegador não registra erro no console.
  await page.route("**/api/rituals/weeks/*", (route) => fail
    ? route.fulfill({ contentType: "application/json", body: "null" })
    : route.fulfill({ json: WEEK }));
  await page.goto("/semana");
  await expect(page.getByRole("heading", { name: "Não foi possível abrir a semana" })).toBeVisible({ timeout: 15_000 });
  fail = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/13 tarefas feitas até agora/);
});

// C-1: a captura invalida todo o prefixo ["ritual"]. Com a Semana aberta, a tarefa de 1 h planejada
// para hoje (sábado, 24) entra nos totais da semana e do dia sem recarregar a página.
test("anotar tarefa com a Semana aberta atualiza os totais sem recarregar (C-1)", async ({ page }) => {
  const state = await mockWeek(page);
  let posted: Record<string, unknown> | null = null;
  await page.route("**/api/time/tasks", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const sent = route.request().postDataJSON() as Record<string, unknown>;
    posted = sent;
    const { sheet } = state.week;
    const today = sheet.days.find((item) => item.date === sent.planned_on)!;
    Object.assign(sheet, { planned_min: sheet.planned_min + 60, planned_count: sheet.planned_count + 1 });
    Object.assign(today, { planned_min: today.planned_min + 60, planned_count: today.planned_count + 1 });
    return route.fulfill({ status: 201, json: {
      id: 97, client_id: sent.client_id, title: sent.title, planned_on: sent.planned_on, due_on: null, estimate_min: 60, actual_min: null,
      state: "aberta", area_id: null, created_at: "2026-10-24T11:40:00Z", updated_at: "2026-10-24T11:40:00Z", revision: 1, done_at: null, source: "local",
    } });
  });
  await page.goto("/semana");
  const sub = page.locator(".headline__sub");
  await expect(sub).toContainText("25 h 40 planejadas");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const capture = page.locator("#quick-capture");
  await capture.getByLabel("Tarefa", { exact: true }).fill("Arrumar a garagem");
  await capture.getByRole("button", { name: "1 h", exact: true }).click();
  await capture.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(capture.getByRole("button", { name: "Guardar tarefa" })).toBeHidden();
  expect(posted).toMatchObject({ title: "Arrumar a garagem", planned_on: "2026-10-24", estimate_min: 60 });
  await expect(sub).toContainText("26 h 40 planejadas");
  await expect(page.getByRole("button", { name: /^Sábado, 24, hoje: 57 % do dia, 5 h 40 planejadas/ })).toBeVisible();
});
