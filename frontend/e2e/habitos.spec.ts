// Tempo › Hábitos (WP 2.4, F-23 e F-04), em 1440 e 390 px, Dia e Noite.
// A API fica simulada nesta página: o servidor do e2e é um só para todos os specs, e o
// shell.spec espera /tempo/habitos vazia. As regras de força e pausa são testadas no pytest.
import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { test, expect } from "./fixtures";

const HOJE = "2026-10-24";
const DIAS = ["2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", HOJE];
type Habit = Record<string, unknown> & { id: number; days: { date: string; result: string | null; paused: boolean }[] };

function habito(id: number, name: string, extra: Partial<Habit> = {}): Habit {
  return {
    id, name, trigger: null, minimum: null, frequency_n: 1, frequency_days: 1, start_date: "2026-10-01", target: null,
    unit: null, archived: false, auto_rule: null, revision: 1, strength: 0.72, missed_in_row: 0, paused: false,
    pause: null, open_period: null, days: DIAS.map((date) => ({ date, result: null, paused: false })), ...extra,
  };
}

function cenario(): Habit[] {
  return [
    habito(1, "Caminhada", { trigger: "o café da manhã", minimum: "10 min" }),
    habito(2, "Leitura antes de dormir", { strength: 0.58, missed_in_row: 2 }),
    habito(3, "Violão", {
      frequency_n: 3, frequency_days: 7, strength: 0.41, paused: true,
      pause: { id: 9, habit_id: 3, start_date: "2026-10-02", end_date: null, reason: null, revision: 1 },
      days: DIAS.map((date) => ({ date, result: null, paused: true })),
    }),
  ];
}

async function simular(page: Page, habits: Habit[], falhar = false) {
  const marcas: string[] = [];
  // A tela confere a data civil do navegador antes de marcar hoje (revisão 2.4 M5).
  await page.clock.setFixedTime(new Date(`${HOJE}T12:00:00-03:00`));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: HOJE, habits } }));
  await page.route("**/api/time/habits/*/records/*", async (route: Route) => {
    const [, id, , date] = new URL(route.request().url()).pathname.split("/").slice(3);
    marcas.push(`${route.request().method()} ${id} ${date}`);
    // Resposta inválida em vez de 503: o navegador registra um 503 como erro de console.
    if (falhar) return route.fulfill({ contentType: "application/json", body: "null" });
    const habit = habits.find((item) => item.id === Number(id))!;
    const result = route.request().method() === "PUT" ? (route.request().postDataJSON() as { result: string }).result : null;
    habit.days = habit.days.map((day) => (day.date === date ? { ...day, result } : day));
    habit.strength = result ? 0.734538 : 0.72;
    return route.fulfill({ json: habit });
  });
  return marcas;
}

async function graves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((item) => item.impact === "serious" || item.impact === "critical").map((item) => item.id);
}

for (const tema of ["light", "dark"] as const) {
  test(`hábitos: lista, axe e celular sem rolagem lateral (${tema})`, async ({ page }, info) => {
    if (tema === "dark") await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
    await simular(page, cenario());
    await page.goto("/tempo/habitos");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhum hábito marcado hoje ainda.");
    await expect(page.locator(".headline__sub")).toHaveText("Caminhada 72% · Leitura antes de dormir 58% · Violão pausado");
    await expect(page.getByText("Violão pausado desde 02/10. O histórico fica guardado.")).toBeVisible();
    await expect(page.getByText("Os dois últimos dias ficaram sem registro. Se der hoje, a força volta a subir.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Retomar Violão/ })).toBeVisible();
    expect(await graves(page)).toEqual([]);
    const corpo = (await page.locator("main").innerText()).toLowerCase();
    expect(corpo).not.toMatch(/streak|sequ[êe]ncia|ofensiva|recorde|dias seguidos/);
    if (info.project.name !== "celular") return;
    const largura = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(largura[0]).toBeLessThanOrEqual(largura[1]);
    const pequenos = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main a[href], main button, main input, main select")]
        .filter((el) => el.checkVisibility())
        .map((el) => el.getBoundingClientRect())
        .filter((box) => box.width < 44 || box.height < 44).length,
    );
    expect(pequenos).toBe(0);
    // Decisão 15: no celular o próximo passo vem logo depois da manchete.
    const ordem = await page.evaluate(() => [...document.querySelectorAll("main > *")].map((el) => el.className));
    expect(ordem.indexOf("next-step")).toBe(ordem.findIndex((name) => name.includes("headline")) + 1);
  });
}

test("marcar hoje responde no lugar e marcar de novo desmarca", async ({ page }) => {
  const marcas = await simular(page, cenario());
  await page.goto("/tempo/habitos");
  const feito = page.getByRole("button", { name: "Feito hoje, Caminhada" });
  await feito.click();
  await expect(feito).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje teve Caminhada.");
  await expect(page.getByRole("button", { name: "sábado, 24 de outubro, feito" }).first()).toBeVisible();
  await feito.click();
  await expect(feito).toHaveAttribute("aria-pressed", "false");
  expect(marcas).toEqual([`PUT 1 ${HOJE}`, `DELETE 1 ${HOJE}`]);
});

test("falha ao marcar devolve a marca anterior e oferece repetir", async ({ page }) => {
  await simular(page, cenario(), true);
  await page.goto("/tempo/habitos");
  const feito = page.getByRole("button", { name: "Feito hoje, Caminhada" });
  await feito.click();
  await expect(page.getByRole("alert")).toContainText("A marca anterior voltou.");
  await expect(feito).toHaveAttribute("aria-pressed", "false");
});

test("criar hábito pela folha, com foco no título e volta ao botão", async ({ page }) => {
  const habits: Habit[] = [];
  await simular(page, habits);
  await page.route("**/api/time/habits", async (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: { date: HOJE, habits } });
    const body = route.request().postDataJSON() as { name: string; frequency_n: number; frequency_days: number };
    const novo = habito(7, body.name, { strength: 0, frequency_n: body.frequency_n, frequency_days: body.frequency_days });
    habits.push(novo);
    return route.fulfill({ status: 201, json: novo });
  });
  await page.goto("/tempo/habitos");
  await expect(page.locator(".empty-state")).toBeVisible();
  const criar = page.getByRole("button", { name: "Criar hábito" });
  await criar.click();
  const folha = page.getByRole("dialog", { name: "Novo hábito" });
  await expect(folha).toBeVisible();
  await expect(folha.getByRole("heading", { name: "Novo hábito" })).toBeFocused();
  await folha.getByRole("button", { name: "Criar hábito" }).click();
  await expect(folha.getByText("Escreva um nome, como “Caminhada”.")).toBeVisible();
  await folha.getByLabel("Nome").fill("Alongar");
  await folha.getByLabel("Frequência").selectOption({ label: "3× por semana" });
  await folha.getByRole("button", { name: "Criar hábito" }).click();
  await expect(folha).toBeHidden();
  await expect(page.getByRole("heading", { level: 3, name: "Alongar" })).toBeVisible();
  await expect(page.locator(".habit-row__meta").getByText("3× por semana")).toBeVisible();
});

test("enquanto o hábito grava, Esc duplo e Cancelar não fecham, e a resposta não fecha a próxima folha", async ({ page }) => {
  const habits = cenario();
  await simular(page, habits);
  let release!: () => void;
  const answer = new Promise<void>((resolve) => { release = resolve; });
  let patches = 0;
  await page.route("**/api/time/habits/1", async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    patches++;
    await answer;
    const body = route.request().postDataJSON() as { name: string };
    Object.assign(habits[0], { name: body.name, revision: 2 });
    return route.fulfill({ json: habits[0] });
  });
  await page.goto("/tempo/habitos");
  await page.getByRole("button", { name: "Editar Caminhada" }).click();
  const folha = page.getByRole("dialog", { name: "Editar “Caminhada”" });
  // A frequência nova não vale sempre "a partir de hoje" (hábito futuro, período aberto): o texto diz o que é certo.
  await expect(folha.getByLabel("Frequência")).toHaveAccessibleDescription("A nova frequência preserva o início do hábito e os períodos já encerrados.");
  await folha.getByLabel("Nome").fill("Caminhada longa");
  await folha.getByRole("button", { name: "Salvar hábito" }).click();
  const salvando = folha.getByRole("button", { name: "Salvando o hábito…" });
  await expect(salvando).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(folha).toBeVisible();
  // aria-disabled continua clicável para quem usa o mouse; force passa pela checagem do Playwright.
  await folha.getByRole("button", { name: "Cancelar" }).click({ force: true });
  await expect(folha).toBeVisible();
  await expect(folha.getByLabel("Nome")).toHaveAttribute("readonly", "");
  await salvando.click({ force: true });
  expect(patches).toBe(1);
  // Fechamento fora do controle da folha (navegador sem closedby): a próxima folha fica ocupada até a
  // gravação anterior terminar, e a resposta atrasada não a fecha.
  await page.evaluate(() => document.querySelector<HTMLDialogElement>("dialog[open]")!.close());
  await expect(folha).toBeHidden();
  await page.getByRole("button", { name: "Editar Leitura antes de dormir" }).click();
  const outra = page.getByRole("dialog", { name: "Editar “Leitura antes de dormir”" });
  await expect(outra).toBeVisible();
  await expect(outra.getByLabel("Nome")).toHaveValue("Leitura antes de dormir");
  await expect(outra.getByRole("button", { name: "Salvando o hábito…" })).toHaveAttribute("aria-disabled", "true");
  release();
  // Atrás da folha modal a página fica inerte: o nome novo é conferido pelo DOM.
  await expect(page.locator("h3", { hasText: "Caminhada longa" })).toBeVisible();
  await expect(outra.getByRole("button", { name: "Salvar hábito" })).toBeVisible();
  await expect(outra).toBeVisible();
  expect(patches).toBe(1);
});

test("Esc fecha a folha e devolve o foco a quem abriu", async ({ page }) => {
  await simular(page, cenario());
  await page.goto("/tempo/habitos");
  await expect(page.getByRole("heading", { level: 3, name: "Caminhada", exact: true })).toBeVisible();
  const editar = page.getByRole("button", { name: "Editar Caminhada" });
  await editar.click();
  const folha = page.getByRole("dialog", { name: "Editar “Caminhada”" });
  await expect(folha).toBeVisible();
  await expect(folha.getByRole("heading", { name: "Editar “Caminhada”" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(editar).toBeFocused();
});

test("virada do dia com a janela aberta: Feito hoje não marca ontem", async ({ page }) => {
  // Revisão 2.4 M5: lista buscada às 23:50; às 00:10 o clique busca o dia novo antes de marcar.
  const habits = cenario();
  const marcas = await simular(page, habits);
  const AMANHA = "2026-10-25";
  let dia = HOJE;
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: dia, habits } }));
  await page.clock.setFixedTime(new Date(`${HOJE}T23:50:00-03:00`));
  await page.goto("/tempo/habitos");
  const feito = page.getByRole("button", { name: "Feito hoje, Caminhada" });
  await expect(feito).toBeVisible();
  await page.clock.setFixedTime(new Date(`${AMANHA}T00:10:00-03:00`));
  dia = AMANHA;
  for (const habit of habits) {
    habit.days = [...habit.days.slice(1), { date: AMANHA, result: null, paused: habit.paused as boolean }];
  }
  await feito.click();
  await expect(page.getByRole("heading", { level: 2, name: "Hábitos de hoje, 25/10" })).toBeAttached();
  expect(marcas).toEqual([]);
  await feito.click();
  await expect(feito).toHaveAttribute("aria-pressed", "true");
  expect(marcas).toEqual([`PUT 1 ${AMANHA}`]);
});
