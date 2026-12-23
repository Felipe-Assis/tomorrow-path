// Metas, lista e detalhe (WP 3.7). Dados fictícios de docs/design/dados-do-dia.md, sábado 24/10 às 08:40.
// O veredito do tempo depende das horas livres (2.3, 2.11); o fit é simulado com page.route para provar
// as duas manchetes do V§6 6.4. O último teste usa o servidor descartável, sem simulação.
import AxeBuilder from "@axe-core/playwright";
import { test as faultTest, type Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { investmentSettings } from "./investimentos-data";

const base = { initial_value: "0", tolerance: "0", reason: null, remaining_minutes: null, remaining_cents: null, contribution_cents: 0, pace: null, period_days: null, due_date: null, progress_source: "manual", state: "ativa", revision: 1 };
const areas = [
  { id: 1, name: "Hobbies", position: 0, archived: false, revision: 1 },
  { id: 2, name: "Estudo", position: 1, archived: false, revision: 1 },
  { id: 3, name: "Dinheiro", position: 2, archived: false, revision: 1 },
];
const goals = () => [
  { ...base, id: 1, area_id: 1, title: "Ler 24 livros em 2026", unit: "livro", target: "24", start_date: "2026-01-01", due_date: "2026-12-31", tolerance: "1", effort_minutes: 240, pace: "0.46", period_days: 7, contribution_cents: 9000, progress_source: "sala" },
  { ...base, id: 2, area_id: 1, title: "Zerar 5 jogos do backlog de RPG", unit: "jogo", target: "5", start_date: "2026-06-01", effort_minutes: 360, pace: "0.2", period_days: 7, remaining_minutes: 3600, progress_source: "sala" },
  { ...base, id: 3, area_id: 1, title: "Clássicos do Kurosawa", unit: "filme", target: "10", start_date: "2026-01-01", effort_minutes: 0, progress_source: "lista" },
  { ...base, id: 4, area_id: 1, title: "Aprender 12 músicas no violão", unit: "item", target: "12", start_date: "2026-03-01", effort_minutes: 180, pace: "0.5", period_days: 7, state: "pausada" },
  { ...base, id: 5, area_id: 2, title: "Terminar o curso de japonês", unit: "item", target: "30", start_date: "2026-06-01", due_date: "2027-03-31", effort_minutes: 120, pace: "0.69", period_days: 7 },
  { ...base, id: 6, area_id: 3, title: "Reserva de emergência: 6 meses de custo de vida", unit: "BRL", target: "6000000", start_date: "2024-07-26", effort_minutes: 0, remaining_minutes: 0, contribution_cents: 140000, pace: "140000", period_days: 30, tolerance: "140000", progress_source: "carteira" },
  { ...base, id: 7, area_id: 3, title: "Juntar R$ 10.000 de reserva", unit: "BRL", target: "1000000", start_date: "2025-06-01", state: "concluida" },
  { ...base, id: 8, area_id: 2, title: "Curso de fotografia", unit: "item", target: "20", start_date: "2026-02-01", state: "desisti" },
];
const paces: Record<number, object> = {
  1: { status: "no_ritmo", current: "19", expected: "19.5288", lower: "18.5288", upper: "20.5288", difference: "-0.5288" },
  2: { status: "sem_ritmo", current: "2" },
  3: { status: "sem_ritmo", current: "4" },
  4: { status: "pausada", current: "5" },
  5: { status: "atras_do_ritmo", current: "12", expected: "15", lower: "15", upper: "15", difference: "-3" },
  6: { status: "no_ritmo", current: "3840000", expected: "3800000", lower: "3660000", upper: "3940000", difference: "40000" },
  7: { status: "concluida", current: "1000000" },
  8: { status: "desisti", current: "8" },
};
const events: Record<number, [string, string]> = { 4: ["pausada", "2026-10-02T12:00:00Z"], 7: ["concluida", "2026-03-28T12:00:00Z"], 8: ["desisti", "2026-08-15T12:00:00Z"] };

function week(fits: boolean) {
  const demand = fits ? 600 : 720;
  return {
    start: "2026-10-19", end: "2026-10-25", status: fits ? "cabe" : "nao_cabe", demand_minutes: demand, available_minutes: 600,
    missing_minutes: fits ? 0 : 120, remaining_minutes: 600 - demand, missing: [], goal_task_minutes: { 1: 0, 2: 0, 3: 0, 5: 0, 6: 0 }, goal_effort_minutes: { 1: 240, 2: fits ? 240 : 360, 3: 0, 5: 120, 6: 0 },
  };
}
const month = { month: "2026-10", status: "cabe", contribution_cents: 9000, expenses_cents: 9870035, available_cents: 112965, remaining_cents: 103965, missing_cents: 0, covered_by_category: false, missing: [] };
const fit = (id: number, from: string, to: string, fits: boolean) => ({
  goal_id: id, goal_state: "ativa", start: from, end: to, status: fits ? "cabe" : "nao_cabe", pace: { recalculation_required: false, required_daily_pace: null, ...paces[id] },
  projection: null, weeks: [week(fits)], months: [month], missing_categories: { "2026-10": [] }, missing: [], calendar_coverage: false,
});

async function mockGoals(page: Page, theme: "light" | "dark" = "light") {
  const state = { goals: goals(), fits: false, patches: [] as Record<string, unknown>[] };
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: 6, theme } }));
  await page.route("**/api/goals/areas", (route) => route.fulfill({ json: areas }));
  await page.route("**/api/goals", (route) => route.fulfill({ json: state.goals }));
  await page.route(/\/api\/goals\/\d+\/fit\?/, (route) => {
    const url = new URL(route.request().url());
    const id = Number(url.pathname.split("/")[3]);
    return route.fulfill({ json: fit(id, url.searchParams.get("from")!, url.searchParams.get("to")!, state.fits) });
  });
  await page.route(/\/api\/goals\/\d+\/history$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/")[3]);
    const event = events[id];
    return route.fulfill({ json: {
      events: event ? [{ id, goal_id: id, from_state: "ativa", to_state: event[0], happened_at: event[1], reason: null, operation_id: "00000000-0000-4000-8000-000000000001" }] : [],
      observations: id === 1 ? [
        { id: 1, goal_id: 1, observed_at: "2026-03-14T12:00:00Z", value: "6", unit: "livro", source: "sala", quality: "measured", source_key: "a", supersedes_id: null },
        { id: 2, goal_id: 1, observed_at: "2026-06-21T12:00:00Z", value: "12", unit: "livro", source: "sala", quality: "measured", source_key: "b", supersedes_id: null },
        { id: 3, goal_id: 1, observed_at: "2026-10-03T12:00:00Z", value: "18", unit: "livro", source: "sala", quality: "measured", source_key: "c", supersedes_id: null },
      ] : [],
    } });
  });
  await page.route(/\/api\/goals\/\d+$/, async (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/")[3]);
    const goal = state.goals.find((item) => item.id === id)!;
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      state.patches.push({ id, ...body });
      Object.assign(goal, Object.fromEntries(Object.entries(body).filter(([key]) => !["expected_revision", "operation_id"].includes(key))), { revision: goal.revision + 1 });
      if (id === 2 && "effort_minutes" in body) state.fits = body.effort_minutes === 240;
      return route.fulfill({ json: goal });
    }
    return route.fulfill({ json: {
      ...goal, links: id === 1 ? [{ kind: "resumo_sala", room: "reading", room_reader: "1", room_year: 2026, role: "progresso", measure: "books_finished" }] : [], current_progress: null,
      milestones: id === 1 ? [
        { id: 1, goal_id: 1, revision: 1, title: "6 livros", position: 0, target: "6", due_date: null, done_at: "2026-03-14T12:00:00Z" },
        { id: 2, goal_id: 1, revision: 1, title: "12 livros", position: 1, target: "12", due_date: null, done_at: "2026-06-21T12:00:00Z" },
        { id: 3, goal_id: 1, revision: 1, title: "18 livros", position: 2, target: "18", due_date: null, done_at: "2026-10-03T12:00:00Z" },
      ] : [],
    } });
  });
  await page.route("**/api/rooms/*/summary*", (route) => route.fulfill({ json: {
    room: "reading", reader_id: 1, year: 2026, state: "open", title: null, message: null, last_consultation: "última consulta às 08:12",
    fetched_at: "2026-10-24T11:12:00Z", last_attempt_at: "2026-10-24T11:12:00Z", error_code: null, stale: false,
    payload: { schema_version: 1, room: "reading", app_version: "x", generated_at: "2026-10-24T11:12:00Z", timezone: "America/Sao_Paulo", reader: { id: 1, name: "Leitor" }, now_total: 1,
      now: [{ id: "812", kind: "book", title: "Grande Sertão: Veredas", path: "/book/812", state: "in_progress", last_activity_at: null, measures: [{ key: "progress", value: 0.62, unit: "fraction", quality: "measured" }] }],
      year: { year: 2026, measures: [] } },
  } }));
  return state;
}

async function checkScreen(page: Page, project: string) {
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  if (project !== "celular") return;
  // A linha da meta é o alvo do link (::after); os outros controles têm 44 px próprios.
  for (const element of await page.locator("main button:visible, main a:visible:not(.goal-row__name a), main summary:visible, main select:visible").all()) {
    const box = await element.boundingBox();
    expect(box!.height, await element.textContent() ?? "").toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  for (const row of await page.locator("main .goal-row").all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
}

for (const theme of ["light", "dark"] as const) {
  test(`lista de metas igual ao draft, sem violação de acessibilidade (${theme})`, async ({ page }, info) => {
    await mockGoals(page, theme);
    await page.goto("/metas");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cabem no dinheiro, mas faltam 2 h por semana.");
    await expect(page.locator(".headline__kicker")).toHaveText("Metas · 5 ativas");
    // "Não cabe" com o motivo em texto (01 F-31): o que pedem e o que está livre.
    await expect(page.locator(".headline__sub")).toHaveText("Pedem 12 h por semana · 10 h livres para metas");
    await expect(page.getByText("Pedem R$ 1.490 por mês. A sobra prevista do mês é R$ 2.529,65.")).toBeVisible();
    await expect(page.getByText("Dinheiro: cabe")).toBeVisible();
    await expect(page.getByText("Horas livres pelos horários de Ajustes, sem a agenda do Google.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Faltam 2 h por semana", level: 2 })).toBeVisible();
    await expect(page.getByText("Com 4 h para Zerar 5 jogos do backlog de RPG, tudo cabe. A meta leva 15 semanas em vez de 10.")).toBeVisible();
    const money = page.getByRole("region", { name: "Dinheiro" });
    await expect(money).toContainText("R$ 38.400 de R$ 60.000");
    await expect(money).toContainText("Nada registrado nesta semana");
    await expect(money.getByRole("link", { name: "Ver os investimentos" })).toHaveAttribute("href", "/dinheiro/investimentos");
    const hobbies = page.getByRole("region", { name: "Hobbies" });
    await expect(hobbies).toContainText("19 de 24 livros");
    await expect(hobbies).toContainText("Pausada desde 02/10");
    await expect(page.getByRole("region", { name: "Estudo" })).toContainText("Atrás do ritmo por 3");
    await expect(page.locator("main .button--primary:visible")).toHaveCount(1);
    await page.getByText("Concluídas e encerradas (2)").click();
    await expect(page.getByText("Concluída em 28/03")).toBeVisible();
    await expect(page.getByText("Encerrada em 15/08")).toBeVisible();
    await page.getByText("Ver em tabela").click();
    await expect(page.getByRole("table")).toContainText("Total");
    await checkScreen(page, info.project.name);
    await page.screenshot({ path: info.outputPath(`metas-${theme}.png`), fullPage: true });
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`meta de poucas horas ao lado de outras maiores mostra o nome sem quebrar palavras (${theme})`, async ({ page }, info) => {
    const state = await mockGoals(page, theme);
    const efforts: Record<number, number> = { 1: 900, 2: 120, 4: 120, 5: 1800 };
    state.goals = goals().filter((goal) => efforts[goal.id]).map((goal) => ({ ...goal, state: "ativa", effort_minutes: efforts[goal.id] }));
    await page.route(/\/api\/goals\/\d+\/fit\?/, (route) => {
      const result = fit(1, "2026-10-24", "2026-10-31", true);
      return route.fulfill({ json: { ...result, weeks: [{ ...result.weeks[0], demand_minutes: 2940, available_minutes: 4080, remaining_minutes: 1140, goal_effort_minutes: efforts }] } });
    });
    await page.goto("/metas");
    await expect(page.getByText("68 h livres", { exact: true })).toBeVisible();
    const names = page.locator(".cap__name");
    await expect(names).toHaveText(["15 hLer 24 livros em 2026", "2 hZerar 5 jogos do backlog de RPG", "2 hAprender 12 músicas no violão", "30 hTerminar o curso de japonês"]);
    for (const width of info.project.name === "celular" ? [390] : [1440, 1024, 720]) {
      await page.setViewportSize({ width, height: 900 });
      // Uma palavra dividida ocupa mais de uma linha.
      await expect.poll(() => names.evaluateAll((items) => items.flatMap((item) => {
        const text = item.lastChild!;
        return [...text.textContent!.matchAll(/\S+/g)].filter((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1;
        }).map((word) => word[0]);
      })), { message: `${width} px` }).toEqual([]);
      await checkScreen(page, info.project.name);
      await page.screenshot({ path: info.outputPath(`metas-estreita-${theme}-${width}.png`) });
    }
  });
}

test("ajustar 2 h muda a manchete, mantém o foco e pode ser desfeito", async ({ page }, info) => {
  const state = await mockGoals(page);
  await page.goto("/metas");
  await expect(page.getByRole("button", { name: "Ajustar 2 h" })).toBeVisible();
  if (info.project.name === "celular") {
    // No celular o próximo passo vem logo depois da manchete (decisão 15).
    const order = await page.locator("main .next-step, main .goals-stage").evaluateAll((items) => items.map((item) => item.className));
    expect(order[0]).toContain("next-step");
  }
  await page.getByRole("button", { name: "Ajustar 2 h" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agora cabem todas, no dinheiro e no tempo.");
  await expect(page.getByRole("heading", { name: "Agora tudo cabe", level: 2 })).toBeFocused();
  await expect(page.getByText("Zerar 5 jogos do backlog de RPG ficou com 4 h por semana e leva 15 semanas em vez de 10.")).toBeVisible();
  expect(state.patches).toEqual([{ id: 2, expected_revision: 1, effort_minutes: 240 }]);
  await page.getByRole("button", { name: "Desfazer o ajuste" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cabem no dinheiro, mas faltam 2 h por semana.");
  await expect(page.locator(":focus")).not.toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
  expect(state.patches.at(-1)).toEqual({ id: 2, expected_revision: 2, effort_minutes: 360 });
  await page.getByRole("button", { name: "Manter assim" }).click();
  await expect(page.getByRole("heading", { name: "Faltam 2 h por semana", level: 2 })).toBeFocused();
});

for (const theme of ["light", "dark"] as const) {
  test(`detalhe da meta com percurso, quanto pede e ações sem vermelho (${theme})`, async ({ page }, info) => {
    const state = await mockGoals(page, theme);
    await page.goto("/metas/1");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Faltam 5 livros em 10 semanas, e você está no ritmo.");
    await expect(page.locator(".headline__kicker")).toHaveText("Metas · Hobbies · Ler 24 livros em 2026");
    await expect(page.locator(".headline__sub")).toHaveText("19 de 24 livros · até 31/12 · cerca de 4 h por semana");
    await expect(page.getByText("Tempo: não cabe por 2 h")).toBeVisible();
    await expect(page.getByText("Dinheiro: cabe")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver em Metas", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajustar 2 h" })).toHaveCount(0);
    await expect(page.getByText("Grande Sertão: Veredas")).toBeVisible();
    await expect(page.getByText("62%, pelo Reading Room")).toBeVisible();
    await page.getByText("Percurso em tabela").click();
    await expect(page.getByRole("table")).toContainText("Etapa: 18 livros");
    await page.getByText("Mais ações").click();
    for (const name of ["Tirar o prazo", "Pausar a meta", "Desistir da meta"]) {
      const button = page.getByRole("button", { name });
      await expect(button).toBeVisible();
      await expect(button).not.toHaveClass(/danger/);
    }
    await checkScreen(page, info.project.name);
    await page.screenshot({ path: info.outputPath(`metas-detalhe-${theme}.png`), fullPage: true });
    await page.getByRole("button", { name: "Pausar a meta" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Meta pausada." })).toBeVisible();
    await expect(page.getByText("Mais ações")).toBeFocused();
    expect(state.patches[0]).toMatchObject({ id: 1, state: "pausada" });
    await page.getByRole("button", { name: "Desfazer" }).click();
    await expect.poll(() => state.patches.at(-1)).toMatchObject({ id: 1, state: "ativa" });
  });
}

test("mudar a meta abre a folha, Esc fecha e o foco volta", async ({ page }) => {
  await mockGoals(page);
  await page.goto("/metas/1");
  const change = page.getByRole("button", { name: "Mudar a meta" });
  await change.click();
  await expect(page.getByRole("heading", { name: "Mudar a meta", level: 2 })).toBeFocused();
  await expect(page.getByLabel("Meta", { exact: true })).toHaveValue("Ler 24 livros em 2026");
  await expect(page.getByLabel("Horas por semana")).toHaveValue("4");
  await page.keyboard.press("Escape");
  await expect(change).toBeFocused();
});

test("endereço inválido e erro não mostram número inventado", async ({ page }) => {
  await page.goto("/metas/abc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta meta não existe.");
  await expect(page.getByRole("link", { name: "Ver as metas" })).toBeVisible();
  // Resposta inválida do servidor (sem status de erro, para o console ficar limpo): estado de erro.
  await page.route("**/api/goals", (route) => route.fulfill({ json: null }));
  await page.goto("/metas");
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar as metas");
  for (const text of await page.locator("main .headline, main .error-state").allInnerTexts()) expect(text).not.toMatch(/\d+ h|R\$/);
});

for (const closeEvent of ["normal", "adiado"] as const) {
  test(`nova meta pela folha valida, envia o plano e mostra o estado honesto sem os horários (close ${closeEvent})`, async ({ page }) => {
    // Simulado para não deixar metas no banco do e2e, que as outras telas leem vazio; o mesmo corpo é
    // aceito pela API em tests/test_goals_screens.py.
    await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
    const created: Record<string, unknown>[] = [];
    const list: Record<string, unknown>[] = [];
    await page.route("**/api/goals/areas", (route) => route.fulfill({ json: areas }));
    await page.route("**/api/goals", (route) => {
      if (route.request().method() !== "POST") return route.fulfill({ json: list });
      const body = route.request().postDataJSON() as Record<string, unknown>;
      created.push(body);
      const goal = { ...base, ...body, id: 21, revision: 1, remaining_minutes: null, remaining_cents: null };
      list.push(goal);
      return route.fulfill({ status: 201, json: goal });
    });
    await page.route(/\/api\/goals\/21\/fit\?/, (route) => {
      const url = new URL(route.request().url());
      return route.fulfill({ json: {
        ...fit(1, url.searchParams.get("from")!, url.searchParams.get("to")!, false), goal_id: 21,
        pace: { status: "no_ritmo", current: "0", expected: "0", lower: "0", upper: "0", difference: "0", recalculation_required: false, required_daily_pace: null },
        weeks: [{ ...week(false), status: "dados_insuficientes", available_minutes: null, missing_minutes: null, remaining_minutes: null, demand_minutes: 180, missing: ["calendar_capacity"] }],
        months: [{ ...month, status: "dados_insuficientes", available_cents: null, remaining_cents: null, missing_cents: null, missing: ["month_forecast"] }],
      } });
    });
    await page.goto("/metas");
    await page.getByRole("button", { name: "Criar uma meta" }).click();
    const sheet = page.locator(".goal-sheet");
    await expect(sheet.getByRole("heading", { name: "Nova meta" })).toBeFocused();
    if (closeEvent === "adiado") {
      // A lista pode atualizar antes de o evento nativo close chegar ao React.
      await sheet.evaluate((dialog) => dialog.addEventListener("close", (event) => event.stopImmediatePropagation(), { capture: true, once: true }));
    }
    // As áreas chegam em outra consulta; a criação usa a área escolhida, sem depender da corrida do GET.
    await expect(sheet.getByLabel("Área da vida").locator('option[value="1"]')).toHaveCount(1);
    await sheet.getByLabel("Área da vida").selectOption("1");
    await sheet.getByLabel("Meta", { exact: true }).fill("Ler 12 livros");
    await sheet.getByLabel("Conta em").selectOption("livro");
    await sheet.getByRole("button", { name: "Criar a meta" }).click();
    await expect(sheet.getByText("Escreva quanto quer chegar, um número maior que zero.")).toBeVisible();
    await expect(sheet.getByText("Diga quantas horas por semana ou quanto por mês ela pede. Zero vale.")).toBeVisible();
    expect(created).toEqual([]);
    await sheet.getByLabel("Chegar a").fill("12");
    await sheet.getByLabel("Horas por semana").fill("3");
    await sheet.getByLabel("Prazo").fill("2026-12-31");
    await sheet.getByRole("button", { name: "Criar a meta" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(created).toEqual([{
      area_id: 1, title: "Ler 12 livros", unit: "livro", target: "12", initial_value: "0", tolerance: "0",
      due_date: "2026-12-31", effort_minutes: 180, contribution_cents: null, pace: "1.217391", period_days: 7,
      start_date: "2026-10-24", progress_source: "manual",
    }]);
    await expect(page.getByRole("link", { name: "Ler 12 livros" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Sem Ajustes › Horários a conta do tempo fica em aberto e a tela diz o que falta (2.3, 2.11).
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ainda não dá para dizer se as metas cabem.");
    await expect(page.getByRole("heading", { name: "Faltam os horários do dia" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Abrir os horários" })).toHaveAttribute("href", "/ajustes/horarios");
    await expect(page.getByText("Tempo: faltam os horários")).toHaveCount(0);
    await expect(page.getByText("Dinheiro: falta a previsão do mês")).toBeVisible();
  });
}

test("a captura de tarefa escolhe a área da vida (follow-up da 2.2)", async ({ page }) => {
  await page.route("**/api/goals/areas", (route) => route.fulfill({ json: areas }));
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { id: 99, client_id: sent!.client_id, title: sent!.title, planned_on: sent!.planned_on, estimate_min: null, state: "aberta", area_id: sent!.area_id, created_at: "2026-10-24T11:40:00Z", updated_at: "2026-10-24T11:40:00Z", revision: 1, done_at: null } });
  });
  await page.goto("/metas");
  await page.getByRole("button", { name: "Anotar" }).click();
  const capture = page.locator("#quick-capture");
  await capture.getByLabel("Tarefa", { exact: true }).fill("Separar livros para doar");
  const area = capture.getByLabel("Área da vida");
  await expect(area).toHaveValue("");
  await area.selectOption({ label: "Hobbies" });
  await capture.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect.poll(() => sent?.area_id).toBe(1);
});

test("revisão: custos desconhecidos não são total zero nem subtotal sem aviso", async ({ page }) => {
  const state = await mockGoals(page);
  state.goals.forEach((goal) => Object.assign(goal, { contribution_cents: null }));
  Object.assign(state.goals[0], { effort_minutes: null });
  await page.route(/\/api\/goals\/\d+\/fit\?/, route => route.fulfill({ json: {
    ...fit(1, "2026-10-19", "2026-10-25", false),
    weeks: [{ ...week(false), status: "dados_insuficientes", demand_minutes: null, missing: ["goal_time_cost"] }],
    months: [{ ...month, status: "dados_insuficientes", contribution_cents: null, remaining_cents: null, missing: ["goal_money_cost"] }],
  } }));
  await page.goto("/metas");
  await expect(page.locator(".cap-money")).toHaveText("Falta informar o custo mensal de uma ou mais metas.");
  await expect(page.getByText("Dinheiro: falta o custo das metas")).toBeVisible();
  await expect(page.locator(".headline__sub")).toContainText("Falta estimar o tempo");
  await page.getByText("Ver em tabela").click();
  const total = page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Total", exact: true }) });
  await expect(total).toContainText("sem estimativa");
  await expect(total).toContainText("não informado");
  await expect(total).not.toContainText("R$ 0");
});

test("revisão: o próximo passo do detalhe não ajusta outra meta", async ({ page }) => {
  const state = await mockGoals(page);
  await page.goto("/metas/1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajustar 2 h" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ver em Metas", exact: true })).toBeVisible();
  await expect(page.locator(".next-step")).toHaveCount(0);
  expect(state.patches).toEqual([]);
});

test("revisão: formulário inválido foca o resumo de erros", async ({ page }) => {
  await mockGoals(page);
  await page.goto("/metas");
  await page.getByRole("button", { name: "Nova meta", exact: true }).click();
  await page.getByRole("button", { name: "Criar a meta" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Confira os campos indicados" })).toBeFocused();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("revisão: etapas sem data usam observações e etiquetas ficam no quadro", async ({ page }) => {
  await mockGoals(page);
  await page.route("**/api/goals/1", route => route.fulfill({ json: {
    ...goals()[0], links: [], current_progress: null,
    milestones: [6, 12, 18, 24].map((target, i) => ({ id: i + 1, goal_id: 1, revision: 1, title: `${target} livros`, target: String(target), position: i, due_date: null, done_at: null })),
  } }));
  await page.goto("/metas/1");
  await expect(page.locator(".path__stone")).toHaveCount(3);
  await expect(page.locator(".path__stone--ahead")).toHaveCount(0);
  const positions = await page.locator(".path__tag--below").evaluateAll(tags => tags.map(tag => tag.getBoundingClientRect().left));
  expect(new Set(positions).size).toBe(3);
  await page.getByText("Percurso em tabela").click();
  await expect(page.getByRole("row").filter({ hasText: "Etapa: 6 livros" })).toContainText("alcançada");
  const frame = (await page.locator(".path").boundingBox())!;
  for (const tag of await page.locator(".path__tag--here, .path__tag--end").all()) {
    const box = (await tag.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(frame.x);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(box.y).toBeGreaterThanOrEqual(frame.y);
  }
});

test("revisão: meta sem prazo compara só o avanço desta semana", async ({ page }) => {
  const state = await mockGoals(page);
  Object.assign(state.goals[1], { progress_source: "manual", pace: "4", unit: "item" });
  await page.route("**/api/goals/2/history", route => route.fulfill({ json: { events: [], observations: [
    { id: 1, goal_id: 2, observed_at: "2026-10-18T12:00:00Z", value: "1", source: "manual", quality: "measured", unit: "item", source_key: "a", supersedes_id: null },
    { id: 2, goal_id: 2, observed_at: "2026-10-24T12:00:00Z", value: "3", source: "manual", quality: "measured", unit: "item", source_key: "b", supersedes_id: null },
  ] } }));
  await page.route(/\/api\/goals\/2\/fit\?/, route => route.fulfill({ json: { ...fit(2, "2026-10-19", "2026-10-25", false), pace: { ...paces[1], current: "3", status: "atras_do_ritmo", difference: "-99" } } }));
  await page.goto("/metas");
  const row = page.locator(".goal-row").filter({ hasText: "Zerar 5 jogos" });
  await expect(row).toContainText("Nesta semana, 2 de 4 itens.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(row).not.toContainText("Atrás");
  await page.goto("/metas/2");
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("atrás");
  await expect(page.getByText("Nesta semana, 2 de 4 itens.")).toBeVisible();
});

// Falhas HTTP deliberadas geram console.error do Chromium. Aqui se verifica a rejeição da
// página separadamente e só se admite a mensagem de recurso correspondente à falha simulada.
for (const failure of ["conflict", "network"] as const) {
  faultTest(`revisão: ajuste no detalhe trata ${failure} e impede duplicação`, async ({ page, context, baseURL }) => {
    const errors: string[] = [];
    const unexpected: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && !/Failed to load resource:.*(409|ERR_FAILED)/.test(message.text())) unexpected.push(message.text());
    });
    await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
    await mockGoals(page);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let requests = 0;
    await page.route("**/api/goals/2", async route => {
      if (route.request().method() !== "PATCH") return route.fallback();
      requests++;
      await pending;
      return failure === "conflict" ? route.fulfill({ status: 409, json: { code: "revision_conflict", message: "A meta mudou em outra aba." } }) : route.abort("failed");
    });
    await page.goto("/metas/2");
    const button = page.getByRole("button", { name: "Ajustar 2 h" });
    await button.click();
    await expect(button).toBeDisabled();
    release();
    await expect(page.getByRole("alert")).toContainText("Não foi possível mudar a meta");
    await expect(button).toBeEnabled();
    expect(requests).toBe(1);
    expect(errors).toEqual([]);
    expect(unexpected).toEqual([]);
  });
}

// Auditoria de Metas: Tirar o prazo oferece o mesmo Desfazer do Pausar. A primeira tentativa cai
// na rede; o Desfazer continua com o foco e a segunda devolve a data exata com a revisão nova.
faultTest("revisão: desfazer Tirar o prazo devolve a data exata e tenta de novo depois de uma falha", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource:.*ERR_FAILED/.test(message.text())) unexpected.push(message.text());
  });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
  const state = await mockGoals(page);
  let failNext = false;
  const failed: unknown[] = [];
  await page.route("**/api/goals/1", (route) => {
    if (route.request().method() !== "PATCH" || !failNext) return route.fallback();
    failNext = false;
    failed.push(route.request().postDataJSON());
    return route.abort("failed");
  });
  await page.goto("/metas/1");
  await expect(page.locator(".headline__sub")).toContainText("até 31/12");
  await page.getByText("Mais ações").click();
  await page.getByRole("button", { name: "Tirar o prazo" }).click();
  const offer = page.getByRole("status").filter({ hasText: "Prazo retirado." });
  await expect(offer).toBeVisible();
  await expect(page.getByText("Mais ações")).toBeFocused();
  await expect(page.locator(".headline__sub")).toContainText("sem prazo");
  expect(state.patches).toEqual([{ id: 1, expected_revision: 1, due_date: null }]);

  failNext = true;
  const undo = offer.getByRole("button", { name: "Desfazer" });
  await undo.click();
  await expect(page.getByRole("alert")).toContainText("Não foi possível mudar a meta");
  expect(failed).toEqual([{ due_date: "2026-12-31", expected_revision: 2 }]);
  await expect(undo).toBeFocused();
  await expect(undo).not.toHaveAttribute("aria-disabled", "true");
  await expect(page.locator(".headline__sub")).toContainText("sem prazo");

  await page.keyboard.press("Enter");
  await expect(page.locator(".headline__sub")).toContainText("até 31/12");
  await expect(offer).toHaveCount(0);
  await expect(page.getByText("Mais ações")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(state.patches).toEqual([{ id: 1, expected_revision: 1, due_date: null }, { id: 1, due_date: "2026-12-31", expected_revision: 2 }]);
  expect(errors).toEqual([]);
  expect(unexpected).toEqual([]);
});

// WP 3.6: o "De onde vem" mostra o hábito ligado (draft metas-detalhe.html) e liga a meta ao resumo
// anual da sala. A sala nunca é chamada: o vínculo e o refresh são simulados.
test("detalhe não mostra o livro de outro leitor na meta vinculada", async ({ page }) => {
  await mockGoals(page);
  await page.route("**/api/rooms/reading/summary*", route => route.fulfill({ json: {
    room: "reading", reader_id: 2, year: 2026, state: "open",
    payload: { reader: { id: 2 }, now: [{ title: "Livro do segundo leitor", measures: [] }] },
  } }));
  const response = page.waitForResponse(/rooms\/reading\/summary/);
  await page.goto("/metas/1");
  await response;
  await expect(page.locator(".headline__sub")).toContainText("19 de 24 livros");
  await expect(page.getByText("Livro do segundo leitor")).toHaveCount(0);
});

test("detalhe: hábito ligado com a força e contar pelo Reading Room", async ({ page }, info) => {
  const state = await mockGoals(page);
  const link = { milestone_id: null, task_id: null, list_id: null, list_item_id: null, account_id: null, asset_id: null, room: null, room_year: null, measure: null, room_reader: null };
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: "2026-10-24", habits: [
    { id: 2, name: "Leitura antes de dormir", archived: false, paused: false, strength: 0.58, days: [] },
  ] } }));
  await page.route(/\/api\/goals\/1$/, (route) => route.fulfill({ json: {
    ...state.goals[0], milestones: [], current_progress: null,
    links: [{ ...link, id: 5, goal_id: 1, kind: "habito", habit_id: 2, role: "apoio" }],
  } }));
  await page.goto("/metas/1");
  const source = page.locator("section[aria-labelledby=vem]");
  await expect(source.locator("dl")).toContainText("Hábito ligadoLeitura antes de dormir, força 58%");
  await expect(source.locator("dl")).toContainText("ContagemReading Room");
  await expect(source.getByRole("button", { name: /Contar pelo/ })).toHaveCount(0);

  const manual: Record<string, unknown> = { ...base, id: 9, area_id: 1, title: "Ler 30 livros", unit: "livro", target: "30", start_date: "2026-01-01", due_date: "2026-12-31", effort_minutes: 60 };
  state.goals.push(manual as (typeof state.goals)[number]);
  let posted: unknown = null;
  let refreshed = 0;
  await page.route(/\/api\/goals\/9$/, (route) => route.fulfill({ json: {
    ...manual, links: [], milestones: [],
    current_progress: posted ? { id: 1, goal_id: 9, observed_at: "2026-10-24T11:58:03Z", value: "19", unit: "livro", source: "sala", quality: "measured", source_key: "room", supersedes_id: null } : null,
  } }));
  await page.route("**/api/goals/9/links", (route) => {
    posted = route.request().postDataJSON();
    manual.progress_source = "sala";
    return route.fulfill({ status: 201, json: { ...link, id: 6, goal_id: 9, kind: "resumo_sala", habit_id: null, role: "progresso", room: "reading", room_year: 2026, measure: "books_finished", room_reader: "1" } });
  });
  await page.route("**/api/rooms/reading/refresh*", (route) => { refreshed += 1; return route.fulfill({ json: { state: "open", payload: null } }); });
  await page.goto("/metas/9");
  const button = source.getByRole("button", { name: "Contar pelo Reading Room" });
  await expect(button).toBeVisible();
  await checkScreen(page, info.project.name);
  await button.click();
  await expect.poll(() => posted).toEqual({ kind: "resumo_sala", room: "reading", measure: "books_finished", role: "progresso" });
  await expect(button).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "De onde vem" })).toBeFocused();
  await expect(source.locator("dl")).toContainText("ContagemReading Room");
  expect(refreshed).toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath("metas-detalhe-sala.png"), fullPage: true });
});

// A tarefa de 1 h soma 60 min à demanda da semana: o fit simulado passa a responder 3 h em vez de 2 h,
// e a manchete precisa mostrar o novo cálculo sem recarregar a página.
test("anotar com Metas aberta atualiza o Cabe (C-1)", async ({ page }) => {
  await mockGoals(page);
  let created = false;
  await page.route(/\/api\/goals\/\d+\/fit\?/, (route) => {
    const url = new URL(route.request().url());
    const answer = fit(Number(url.pathname.split("/")[3]), url.searchParams.get("from")!, url.searchParams.get("to")!, false);
    if (created) answer.weeks = [{ ...answer.weeks[0], demand_minutes: 780, missing_minutes: 180, remaining_minutes: -180 }];
    return route.fulfill({ json: answer });
  });
  await page.route("**/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const sent = route.request().postDataJSON();
    created = true;
    return route.fulfill({ status: 201, json: { id: 98, client_id: sent.client_id, title: sent.title, planned_on: sent.planned_on, due_on: null, estimate_min: 60, actual_min: null, state: "aberta", area_id: null, created_at: "2026-10-24T11:40:00Z", updated_at: "2026-10-24T11:40:00Z", revision: 1, done_at: null, source: "local" } });
  });
  await page.goto("/metas");
  const headline = page.getByRole("heading", { level: 1 });
  await expect(headline).toHaveText("Cabem no dinheiro, mas faltam 2 h por semana.");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const capture = page.locator("#quick-capture");
  await capture.getByLabel("Tarefa", { exact: true }).fill("Estudar uma hora");
  await capture.getByRole("button", { name: "1 h", exact: true }).click();
  await capture.getByRole("button", { name: "Guardar tarefa" }).click();
  await expect(capture.getByRole("button", { name: "Guardar tarefa" })).toBeHidden();
  await expect(headline).toHaveText("Cabem no dinheiro, mas faltam 3 h por semana.");
});

test("o grupo de uma área arquivada diz que ela está arquivada", async ({ page }, info) => {
  await mockGoals(page);
  // Uma meta ativa continua listada na área arquivada; o cabeçalho explica por que a área sumiu das escolhas.
  await page.route("**/api/goals/areas", (route) => route.fulfill({ json: areas.map((area) => area.id === 2 ? { ...area, archived: true, revision: 2 } : area) }));
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/metas");
  await expect(page.getByRole("heading", { level: 2, name: "Estudo (arquivada)" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Hobbies", exact: true })).toBeVisible();
  await page.getByRole("heading", { level: 2, name: "Estudo (arquivada)" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("metas-area-arquivada.png") });
});

// Rodada 08/11 (revisão de produto, achados 5, 6 e 9): a área criada não se repete, a folha não
// fecha nem muda enquanto grava, e os limites da API aparecem no campo.
async function newGoalRoutes(page: Page, state: Awaited<ReturnType<typeof mockGoals>>, goalReply: (attempt: number) => Promise<"fail" | "ok">) {
  const posts = { areas: [] as Record<string, unknown>[], goals: [] as Record<string, unknown>[] };
  const list = [...areas];
  await page.route("**/api/goals/areas", (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: list });
    const body = route.request().postDataJSON() as { name: string };
    posts.areas.push(body);
    const created = { id: 40 + posts.areas.length, name: body.name, position: list.length, archived: false, revision: 1 };
    list.push(created);
    return route.fulfill({ status: 201, json: created });
  });
  await page.route("**/api/goals", async (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: state.goals });
    const body = route.request().postDataJSON() as Record<string, unknown>;
    posts.goals.push(body);
    if (await goalReply(posts.goals.length) === "fail") return route.fulfill({ status: 500, json: { code: "internal_error", message: "O servidor não conseguiu salvar." } });
    const goal = { ...base, ...body, id: 90, revision: 1 } as unknown as ReturnType<typeof goals>[number];
    state.goals.push(goal);
    return route.fulfill({ status: 201, json: goal });
  });
  return posts;
}

async function fillNewGoal(page: Page, area?: string) {
  await page.getByRole("button", { name: "Nova meta", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Nova meta" });
  if (area) {
    await sheet.getByLabel("Área da vida").selectOption({ label: "Nova área…" });
    await sheet.getByLabel("Nome da área").fill(area);
  }
  await sheet.getByLabel("Meta", { exact: true }).fill("Visitar 3 museus");
  await sheet.getByLabel("Chegar a").fill("3");
  await sheet.getByLabel("Horas por semana").fill("0");
  return sheet;
}

faultTest("revisão: meta que falha depois de criar a área reaproveita a área na nova tentativa", async ({ page, context, baseURL }) => {
  const unexpected: string[] = [];
  page.on("pageerror", (error) => unexpected.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource:.*500/.test(message.text())) unexpected.push(message.text()); });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
  const state = await mockGoals(page);
  const posts = await newGoalRoutes(page, state, async (attempt) => attempt === 1 ? "fail" : "ok");
  await page.goto("/metas");
  const sheet = await fillNewGoal(page, "Viagens");
  await sheet.getByRole("button", { name: "Criar a meta" }).click();
  await expect(sheet.getByRole("alert")).toContainText("O servidor não conseguiu salvar.");
  // A área já existe: a folha passa a mostrá-la escolhida, sem o campo de nome.
  await expect(sheet.getByLabel("Área da vida")).toHaveValue("41");
  await expect(sheet.getByLabel("Área da vida").locator("option:checked")).toHaveText("Viagens");
  await expect(sheet.getByLabel("Nome da área")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Criar a meta" }).click();
  await expect(sheet).toBeHidden();
  expect(posts.areas).toEqual([{ name: "Viagens", position: 3 }]);
  expect(posts.goals.map((body) => body.area_id)).toEqual([41, 41]);
  expect(unexpected).toEqual([]);
});

test("revisão: enquanto grava, Esc duplo, Cancelar e digitação não mudam a folha, e a resposta não fecha a próxima", async ({ page }) => {
  const state = await mockGoals(page);
  let release!: () => void;
  const answer = new Promise<void>((resolve) => { release = resolve; });
  const posts = await newGoalRoutes(page, state, async () => { await answer; return "ok"; });
  await page.goto("/metas");
  const sheet = await fillNewGoal(page);
  const create = sheet.getByRole("button", { name: "Criar a meta" });
  await create.click();
  const saving = sheet.getByRole("button", { name: "Salvando a meta…" });
  await expect(saving).toHaveAttribute("aria-disabled", "true");
  // O segundo Esc chega ao Chromium sem poder ser cancelado; closedby="none" segura os dois.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  // aria-disabled continua clicável para quem usa o mouse; force passa pela checagem do Playwright.
  await sheet.getByRole("button", { name: "Cancelar" }).click({ force: true });
  await expect(sheet).toBeVisible();
  await saving.click({ force: true });
  const title = sheet.getByLabel("Meta", { exact: true });
  await expect(title).toHaveAttribute("readonly", "");
  await title.press("End");
  await page.keyboard.type(" e mais");
  await expect(title).toHaveValue("Visitar 3 museus");
  expect(posts.goals).toHaveLength(1);
  // Fechamento fora do controle da folha (navegador sem closedby): a folha reaberta começa limpa,
  // continua ocupada pela gravação anterior e a resposta atrasada não a fecha.
  await page.evaluate(() => document.querySelector<HTMLDialogElement>("dialog[open]")!.close());
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: "Nova meta", exact: true }).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel("Meta", { exact: true })).toHaveValue("");
  await expect(sheet.getByRole("button", { name: "Salvando a meta…" })).toHaveAttribute("aria-disabled", "true");
  release();
  await expect(sheet.getByRole("button", { name: "Criar a meta" })).toBeVisible();
  await expect(sheet).toBeVisible();
  expect(posts.goals).toHaveLength(1);
  // Atrás da folha modal a página fica inerte: a linha nova é conferida pelo DOM, não pela árvore acessível.
  await expect(page.locator(".goal-row").filter({ hasText: "Visitar 3 museus" })).toHaveCount(1);
});

test("revisão: prazo opcional vazio não vira erro ao sair do campo e vai como nulo", async ({ page }) => {
  const state = await mockGoals(page);
  const posts = await newGoalRoutes(page, state, async () => "ok");
  await page.goto("/metas");
  const sheet = await fillNewGoal(page);
  const due = sheet.getByLabel("Prazo");
  await due.click();
  await due.press("Tab");
  await expect(due).not.toHaveAttribute("aria-invalid", "true");
  await expect(sheet.getByText("Informe uma data válida")).toHaveCount(0);
  // Texto que não é data continua com erro no campo; apagar volta a ser "sem prazo".
  await due.fill("32/01/2027");
  await due.press("Tab");
  await expect(due).toHaveAttribute("aria-invalid", "true");
  // O erro do próprio campo é o único alerta e toma o lugar da dica, que repetia o exemplo.
  await expect(sheet.getByRole("alert")).toHaveCount(1);
  await expect(sheet.getByRole("alert")).toContainText("Informe uma data válida");
  await expect(sheet.getByText("Dia/mês/ano, por exemplo")).toHaveCount(0);
  await due.fill("");
  await due.press("Tab");
  await expect(due).not.toHaveAttribute("aria-invalid", "true");
  await sheet.getByRole("button", { name: "Criar a meta" }).click();
  await expect(sheet).toBeHidden();
  expect(posts.goals).toEqual([expect.objectContaining({ due_date: null, title: "Visitar 3 museus" })]);
});

for (const theme of ["light", "dark"] as const) {
  test(`revisão: Enter no Prazo enquanto grava mantém o foco no campo e o valor (${theme})`, async ({ page }, info) => {
    const state = await mockGoals(page, theme);
    let release!: () => void;
    const answer = new Promise<void>((resolve) => { release = resolve; });
    const posts = await newGoalRoutes(page, state, async () => { await answer; return "ok"; });
    await page.goto("/metas");
    const sheet = await fillNewGoal(page);
    const due = sheet.getByLabel("Prazo");
    // ISO vira dia/mês/ano ao sair do campo e vai como ISO.
    await due.fill("2027-12-31");
    await due.press("Tab");
    await expect(due).toHaveValue("31/12/2027");
    await due.focus();
    await due.press("Enter");
    await expect(sheet.getByRole("button", { name: "Salvando a meta…" })).toHaveAttribute("aria-disabled", "true");
    await expect(due).toHaveAttribute("readonly", "");
    await expect(due).toBeFocused();
    await page.keyboard.type("1");
    await due.press("Enter");
    await expect(due).toBeFocused();
    await expect(due).toHaveValue("31/12/2027");
    expect(posts.goals).toHaveLength(1);
    // Sem erro, sob o Prazo fica a dica e só o espaço que o erro do campo ocuparia nessa largura.
    await page.screenshot({ path: info.outputPath(`meta-prazo-gravando-${theme}.png`), fullPage: true });
    release();
    await expect(sheet).toBeHidden();
    expect(posts.goals).toEqual([expect.objectContaining({ due_date: "2027-12-31" })]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`revisão: casas demais e prazo antes do início aparecem no campo (${theme})`, async ({ page }, info) => {
    const state = await mockGoals(page, theme);
    await page.goto("/metas/5");
    await page.getByRole("button", { name: "Mudar a meta" }).click();
    const sheet = page.getByRole("dialog", { name: "Mudar a meta" });
    // O prazo aparece e é digitado em dia/mês/ano (FormInput), como os outros campos de data.
    await expect(sheet.getByLabel("Prazo")).toHaveValue("31/03/2027");
    await sheet.getByLabel("Chegar a").fill("30,1234567");
    await sheet.getByLabel("Prazo").fill("31/05/2026");
    await sheet.getByRole("button", { name: "Salvar a meta" }).click();
    await expect(sheet.getByRole("alert").filter({ hasText: "Confira os campos indicados" })).toBeFocused();
    await expect(sheet.getByLabel("Chegar a")).toHaveAttribute("aria-invalid", "true");
    await expect(sheet.getByLabel("Chegar a")).toHaveAccessibleDescription(/Use até 6 casas depois da vírgula\./);
    await expect(sheet.getByLabel("Prazo")).toHaveAccessibleDescription(/O prazo não pode ser antes do início da meta \(01\/06\/2026\)\./);
    // Como os vizinhos: ícone de erro, e o resumo é o único anúncio.
    await expect(sheet.locator('[id$="-due-error"] svg.icon')).toHaveCount(1);
    await expect(sheet.getByRole("alert")).toHaveCount(1);
    expect(state.patches).toEqual([]);
    expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`meta-erros-${theme}.png`), fullPage: true });
    await sheet.getByLabel("Chegar a").fill("30,123456");
    await sheet.getByLabel("Prazo").fill("31/02/2027");
    await sheet.getByRole("button", { name: "Salvar a meta" }).click();
    await expect(sheet.getByLabel("Prazo")).toHaveAccessibleDescription(/Informe uma data válida no formato dia\/mês\/ano/);
    await expect(sheet.getByRole("alert")).toHaveCount(1);
    expect(state.patches).toEqual([]);
    // ISO também vale, e a API recebe ISO.
    await sheet.getByLabel("Prazo").fill("2026-06-01");
    await sheet.getByRole("button", { name: "Salvar a meta" }).click();
    await expect(sheet).toBeHidden();
    expect(state.patches).toEqual([expect.objectContaining({ id: 5, target: "30.123456", due_date: "2026-06-01" })]);
  });
}
