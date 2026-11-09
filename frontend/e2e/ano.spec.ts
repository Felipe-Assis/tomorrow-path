// Ano (WP V-3) com os números fictícios de dados-do-dia.md ("Ano, dinheiro e investimentos"), sábado
// 24/10 às 08:40. A API do Ano, das metas e dos hábitos entra simulada por page.route; o último teste
// usa o servidor descartável, sem simulação. Desktop e 390 px (projetos do playwright.config).
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { ANO } from "./ano-data";
import { test, expect } from "./fixtures";

type YearView = components["schemas"]["YearView"];

const base = { initial_value: "0", tolerance: "0", reason: null, remaining_minutes: null, remaining_cents: null, contribution_cents: 0, pace: null, period_days: null, due_date: null, progress_source: "manual", state: "ativa", revision: 1 };
const goals = [
  { ...base, id: 5, area_id: 2, title: "Terminar o curso de japonês", unit: "item", target: "30", start_date: "2026-06-01", due_date: "2027-03-31", effort_minutes: 120, pace: "0.69", period_days: 7 },
  { ...base, id: 1, area_id: 1, title: "Ler 24 livros em 2026", unit: "livro", target: "24", start_date: "2026-01-01", due_date: "2026-12-31", tolerance: "1", effort_minutes: 240, pace: "0.46", period_days: 7, progress_source: "sala" },
  { ...base, id: 6, area_id: 3, title: "Reserva de emergência", unit: "BRL", target: "6000000", start_date: "2024-07-26", effort_minutes: 0, remaining_minutes: 0, contribution_cents: 140000, pace: "140000", period_days: 30, tolerance: "140000" },
  { ...base, id: 2, area_id: 1, title: "Zerar 5 jogos do backlog de RPG", unit: "jogo", target: "5", start_date: "2026-06-01", effort_minutes: 360, remaining_minutes: 3600, progress_source: "sala" },
];
const paces: Record<number, object> = {
  5: { status: "atras_do_ritmo", current: "12", expected: "15", lower: "15", upper: "15", difference: "-3" },
  1: { status: "no_ritmo", current: "19", expected: "19.5288", lower: "18.5288", upper: "20.5288", difference: "-0.5288" },
  6: { status: "no_ritmo", current: "3840000", expected: "3800000", lower: "3660000", upper: "3940000", difference: "40000" },
  2: { status: "sem_ritmo", current: "2" },
};
const habits = [
  { id: 1, name: "Caminhada", archived: false, paused: false, pause: null, strength: 0.72, days: [] },
  { id: 2, name: "Leitura antes de dormir", archived: false, paused: false, pause: null, strength: 0.58, days: [] },
  { id: 3, name: "Violão 3× por semana", archived: false, paused: true, pause: { id: 1, start_date: "2026-10-02", end_date: null }, strength: 0.4, days: [] },
];

async function mockYear(page: Page, view: YearView = ANO) {
  const calls: string[] = [];
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route(/\/api\/rituals\/years\/\d+$/, (route) => {
    calls.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: view });
  });
  await page.route("**/api/goals", (route) => route.fulfill({ json: goals }));
  await page.route(/\/api\/goals\/\d+\/fit\?/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/")[3]);
    return route.fulfill({ json: { goal_id: id, goal_state: "ativa", start: "2026-10-24", end: "2026-10-24", status: "cabe", pace: { recalculation_required: false, required_daily_pace: null, ...paces[id] }, projection: null, weeks: [], months: [], missing_categories: {}, missing: [], calendar_coverage: false } });
  });
  await page.route(/\/api\/goals\/\d+\/history$/, (route) => route.fulfill({ json: { events: [], observations: [] } }));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: "2026-10-24", habits } }));
  return calls;
}

async function audit(page: Page, info: TestInfo, label: string) {
  const mobile = info.project.name === "celular";
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))
      .map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(" ")).join(", ")}`), `${label} ${theme}`).toEqual([]);
    await page.screenshot({ path: info.outputPath(`ano-${label}-${theme}.png`), fullPage: true });
  }
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0], `${label}: rolagem horizontal`).toBeLessThanOrEqual(width[1]);
  // Termos internos nunca aparecem na tela (V§6 6.3): sem "marco", "modo", "ritual" nem "folga".
  expect(await page.locator("body").innerText()).not.toMatch(/\bmarcos?\b|\bmodo\b|\brituais?\b|\bfolga\b/i);
  if (!mobile) return;
  const small = await page.locator("main, nav.bottom-nav").evaluateAll((roots) => roots.flatMap((root) =>
    [...root.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")]
      // Na linha da meta (tela Metas) o alvo é a linha inteira, pelo ::after do link.
      .filter((element) => element.checkVisibility() && element.getClientRects().length > 0 && !element.closest(".goal-row__name"))
      .map((element) => ({ text: element.textContent?.trim() || element.getAttribute("aria-label"), box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text)));
  expect(small, `${label}: alvo menor que 44 × 44`).toEqual([]);
}

/** No celular, o próximo passo vem logo depois da manchete, antes do palco (MASTER §5.2, regra 2; revisão de tela M1). */
async function stepBefore(page: Page, stage: string) {
  const order = await page.evaluate((selector) => {
    const step = document.querySelector("section[aria-labelledby=ano-proximo]");
    const panel = document.querySelector(selector);
    return step && panel ? step.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING : null;
  }, stage);
  expect(order, `próximo passo antes de ${stage}`).toBeTruthy();
}

/** Seletor de visão em uma linha, quatro colunas iguais no celular (revisão de tela M3). */
async function selectorInOneRow(page: Page) {
  const boxes = await page.getByRole("navigation", { name: "Visão do ano" }).getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getBoundingClientRect()));
  expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
  expect(new Set(boxes.map((box) => Math.round(box.width))).size).toBe(1);
}

test("Meses: manchete, capa, próximo passo, números e mês a mês", async ({ page }, info) => {
  await mockYear(page);
  await page.goto("/ano");
  await expect(page).toHaveURL(/\/ano\/2026$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("19 livros lidos e R$ 12.370 guardados em 2026. Faltam 68 dias.");
  await expect(page.locator(".headline__sub")).toHaveText("Sobra do ano R$ 21.095 · Terminar o curso de japonês atrás do ritmo");
  await expect(page.locator(".headline__kicker")).toContainText("Ano");
  const views = page.getByRole("navigation", { name: "Visão do ano" });
  await expect(views.getByRole("link")).toHaveText(["Meses", "Dias", "Dinheiro", "Prateleira"]);
  await expect(views.getByRole("link", { name: "Meses" })).toHaveAttribute("aria-current", "page");
  const step = page.locator("section[aria-labelledby=ano-proximo]");
  await expect(step.getByRole("heading")).toHaveText("Outubro está importado, com 4 lançamentos para revisar.");
  await expect(step.getByRole("link", { name: "Revisar os 4 lançamentos" })).toHaveAttribute("href", "/mes/2026-10/fechamento");
  const numbers = page.locator("section[aria-labelledby=ano-numeros]");
  await expect(numbers).toContainText("Livros lidos19");
  await expect(numbers).toContainText("Sobra do anoR$ 21.095de R$ 125.750 que entraram");
  await expect(page.locator(".ano-month").filter({ hasText: "Julho" })).toContainText("sobra R$ 3.390");
  await expect(page.locator(".ano-month").filter({ hasText: "Outubro" })).toContainText("Importado, 4 para revisar");
  await expect(page.locator(".ano-month").filter({ hasText: "Dezembro" })).toContainText("ainda não chegou");
  await page.getByText("Ver em tabela").click();
  await expect(page.getByRole("row", { name: /Até agora/ })).toContainText("R$ 21.095,25");
  await expect(page.getByRole("heading", { name: "Metas" })).toBeVisible();
  await expect(page.locator("section[aria-labelledby=ano-habitos]")).toContainText("Pausado desde 02/10");
  // Revisão I4: o Gaming Room está fechado e o número de jogos vem da última consulta.
  await expect(numbers.locator(".ano-fact", { hasText: "Jogos zerados" })).toContainText("sala fechada, última consulta ontem às 22:10");
  // Revisão de tela M2: sol redondo, poste com ícone e valores fora da escala distorcida do SVG.
  const sun = await page.locator(".ano-hill__sun").boundingBox();
  expect(sun && Math.round(sun.width) === Math.round(sun.height)).toBe(true);
  await expect(page.locator(".ano-hill__pole .icon")).toHaveCount(3);
  await expect(page.locator(".ano-hill > svg text")).toHaveCount(0);
  // O ícone do poste fica ao lado do nome, não por cima dele.
  const flag = page.locator(".ano-hill__flag").first();
  const [icon, name] = [await flag.locator(".icon").boundingBox(), await flag.locator(".ano-hill__flag-name").boundingBox()];
  if (await flag.locator(".ano-hill__flag-name").isVisible()) expect(name!.x).toBeGreaterThanOrEqual(icon!.x + icon!.width);
  if (info.project.name === "celular") {
    await expect(page.locator(".ano-hill__value").first()).toBeHidden();
    await stepBefore(page, ".ano-cover");
    await selectorInOneRow(page);
  } else {
    await expect(page.locator(".ano-hill__now")).toHaveText("hoje, 24/10");
    await expect(page.locator(".ano-hill__pole", { hasText: "Sofá" })).toBeVisible();
    const value = await page.locator(".ano-hill__value").first().boundingBox();
    expect(value!.height).toBeGreaterThanOrEqual(14);
  }
  await audit(page, info, "meses");
});

test("Humor no Ano: cor sempre com nome e dias, sem média (X-10)", async ({ page }, info) => {
  await mockYear(page, { ...ANO, blocks: [{ key: "humor", data: { leve: 48, normal: 120, pesado: 15, sem_registro: 113 } }] });
  await page.goto("/ano/2026");
  const block = page.locator("section[aria-labelledby=ano-humor]");
  await expect(block.getByRole("heading", { level: 2 })).toHaveText("Como foram os dias");
  await expect(block.getByRole("listitem")).toHaveText(["Leve 48 dias", "Normal 120 dias", "Pesado 15 dias"]);
  await expect(block.locator(".ano-mood__missing")).toHaveText("Sem registro em 113 dias");
  await expect(block.locator(".ano-mood__bar span")).toHaveCount(3);
  expect(await block.innerText()).not.toMatch(/média|nota/i);
  await audit(page, info, "humor");
});

test("O ano em números: valores de 6 dígitos cabem na coluna (revisão de tela M6)", async ({ page }) => {
  await mockYear(page, { ...ANO, saved_cents: 12_575_000 });
  await page.goto("/ano/2026");
  const facts = page.locator("section[aria-labelledby=ano-numeros] > .ano-facts__list .ano-fact");
  await expect(facts.first()).toBeVisible();
  const boxes = await facts.evaluateAll((items) => items.map((item) => {
    const value = item.querySelector<HTMLElement>(".ano-fact__value")!;
    const own = item.getBoundingClientRect();
    const box = value.getBoundingClientRect();
    return { fits: value.scrollWidth <= value.clientWidth + 1 && box.right <= own.right + 1, left: box.left, right: box.right, top: Math.round(box.top) };
  }));
  expect(boxes.every((box) => box.fits)).toBe(true);
  const rows = boxes.filter((box) => box.top === boxes[0].top);
  rows.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(rows[i].right));
  await expect(facts.filter({ hasText: "Guardado em 2026" }).locator(".ano-fact__value")).toHaveText("R$ 125.750");
});

test("passos e frequência de repouso aparecem como um bloco do Ano, só quando existem", async ({ page }) => {
  await mockYear(page, { ...ANO, blocks: [{ key: "passos_fc", data: { steps_avg: 8400, steps_days: 120, resting_hr_avg: 59, resting_hr_days: 100 } }] });
  await page.goto("/ano");
  const block = page.locator("section[aria-labelledby=ano-passos-fc]");
  await expect(block).toContainText("Média de 8.400 passos por dia em 2026, em 120 dias com medida.");
  await expect(block).toContainText("Frequência cardíaca de repouso média de 59 bpm em 2026, em 100 dias com medida.");
  await mockYear(page);
  await page.goto("/ano");
  await expect(page.locator("section[aria-labelledby=ano-passos-fc]")).toHaveCount(0);
});

test("Dias: contas fixas na manchete, camadas e consulta de um dia", async ({ page }, info) => {
  await mockYear(page);
  await page.goto("/ano/2026?visao=dias");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Todo dia 10 saem R$ 3.200 de contas fixas.");
  await expect(page.locator(".headline__sub")).toHaveText("296 dias até hoje · 34 sem saída · IPTU em 06/02, R$ 1.386");
  await expect(page.locator(".ano-heat__cell")).toHaveCount(365);
  await expect(page.locator(".ano-heat__cell.is-today")).toHaveCount(1);
  await expect(page.locator(".ano-heat__cell.is-future")).toHaveCount(68);
  await expect(page.locator(".ano-heat__note")).toContainText("cinco faixas");
  // Sem dado de agenda, não há camada Agenda (decisão 47).
  await expect(page.getByRole("group", { name: "Camada" }).getByRole("button")).toHaveText(["Gastos", "Feito", "Hábitos", "Tudo"]);
  await page.getByRole("button", { name: "Tudo" }).click();
  await expect(page.locator(".ano-heat__note")).not.toContainText(/nota|produtividade|até ser conectada/);
  // Revisão de tela M5: a escala da Noite é invertida, então a nota não fala em "escuro".
  await expect(page.locator(".ano-heat__note")).toContainText("Quanto mais forte a cor, mais cheio o dia.");
  await expect(page.locator(".ano-heat__note")).not.toContainText(/escur|clar/);
  await page.getByLabel("Mês", { exact: true }).selectOption("2");
  await page.getByLabel("Dia", { exact: true }).selectOption("6");
  await page.getByRole("button", { name: "Consultar um dia" }).click();
  await expect(page.getByRole("status").filter({ hasText: "06/02" })).toHaveText("06/02, sexta: R$ 1.630,00 · 3 tarefas feitas · 2 hábitos");
  await expect(page.getByRole("link", { name: "Abrir o calendário de outubro" })).toHaveAttribute("href", "/mes/2026-10");
  await page.getByRole("button", { name: "Gastos" }).click();
  if (info.project.name === "celular") {
    await stepBefore(page, ".ano-heat");
    await selectorInOneRow(page);
    // Revisão de tela M4: os nomes dos meses não se cobrem na grade mês por linha.
    const labels = await page.locator(".ano-heat__mo").evaluateAll((items) => items.map((item) => item.getBoundingClientRect()));
    labels.slice(1).forEach((box, i) => expect(box.top, "rótulo de mês sobreposto").toBeGreaterThanOrEqual(labels[i].bottom - 0.5));
    const cell = await page.locator(".ano-heat__cell").first().boundingBox();
    expect(cell!.width).toBeGreaterThanOrEqual(9);
  }
  await audit(page, info, "dias");
});

test("Dinheiro: para onde foi o dinheiro, guardado e o que mudou desde 2025", async ({ page }, info) => {
  await mockYear(page);
  await page.goto("/ano/2026?visao=dinheiro");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Moradia levou R$ 32.000 dos R$ 105 mil que saíram.");
  await expect(page.locator(".headline__sub")).toHaveText("Entradas R$ 125.750 · Guardado em 2026 R$ 12.370 · Impostos R$ 3.636");
  // Revisão I3: os destaques do DD, com Impostos no lugar de Educação.
  await expect(page.locator(".ano-chip")).toHaveText(["Moradia R$ 32.000", "Mercado R$ 13.946", "Casa e manutenção R$ 12.809", "Impostos R$ 3.636", "Outras 7 R$ 42.264"]);
  await expect(page.locator(".ano-panel")).toContainText("Saídas de R$ 104.654,75");
  await expect(page.locator(".ano-panel")).toContainText("Janeiro a setembro fechados · outubro importado, 4 para revisar, ainda incompleto.");
  const changed = page.locator("section[aria-labelledby=ano-mudou]");
  await expect(changed.locator("li").first()).toContainText("Educação+R$ 2.900,00");
  await expect(changed).toContainText("Moradia+R$ 2.000,00");
  await expect(changed).toContainText("2025 contado como 10 meses");
  await page.getByText("Tudo em tabela").click();
  await page.locator(".ano-days-month > summary", { hasText: "Fevereiro" }).click();
  await expect(page.getByRole("row", { name: /Impostos/ }).first()).toContainText("R$ 2.136,00");
  if (info.project.name === "celular") {
    // Revisão de tela A1: no celular, uma barra por mês com o total escrito, como o draft de 390 px.
    await expect(page.locator(".ano-chart svg")).toHaveCount(0);
    const bars = page.locator(".ano-bars > li");
    await expect(bars).toHaveCount(10);
    await expect(bars.first()).toHaveText("janR$ 11.730,40");
    await expect(bars.nth(1).locator(".class-bar__seg")).toHaveCount(5);
    await stepBefore(page, ".ano-panel");
    await selectorInOneRow(page);
  } else {
    // A1 e M8: no desktop o eixo fica legível e cada área tem o nome escrito ao lado.
    const axis = await page.locator(".ano-chart__axis").first().boundingBox();
    expect(axis!.height).toBeGreaterThanOrEqual(12);
    await expect(page.locator(".ano-chart__label")).toHaveText(["Moradia", "Mercado", "Casa e manutenção", "Impostos, jan a mar", "Outras 7"]);
    await expect(page.locator(".ano-bars")).toHaveCount(0);
  }
  await audit(page, info, "dinheiro");
});

test("guardado sem histórico suficiente explica os dados que faltam", async ({ page }, info) => {
  await mockYear(page, { ...ANO, saved_cents: null });
  await page.goto("/ano/2026");
  // Sem dado, o tile sai da fileira; a explicação fica no apoio da visão Dinheiro.
  const numbers = page.locator("section[aria-labelledby=ano-numeros]");
  await expect(numbers.locator(".ano-fact", { hasText: "Livros lidos" })).toBeVisible();
  await expect(numbers.locator(".ano-fact").filter({ hasText: "Guardado em 2026" })).toHaveCount(0);
  await expect(numbers).not.toContainText(/sem dado|R\$ 0\b/);
  await page.getByRole("navigation", { name: "Visão do ano" }).getByRole("link", { name: "Dinheiro", exact: true }).click();
  const support = page.locator("section[aria-labelledby=ano-guardado]");
  await expect(support).toContainText("Faltam dados das entradas e retiradas para calcular o guardado.");
  await expect(support).not.toContainText(/posição|R\$ 0/);
  await expect(support.getByRole("link", { name: "Ver os investimentos" })).toBeVisible();
  await audit(page, info, "guardado-sem-historico");
});

test("Prateleira: livros, filmes e jogos pelo nome, sem termo interno", async ({ page }, info) => {
  await mockYear(page);
  await page.goto("/ano/2026?visao=prateleira");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Já são 19 livros, 4 filmes e 2 jogos.");
  await expect(page.locator(".headline__sub")).toHaveText("Sofá, última parcela · Notebook novo (R$ 10.000), meta concluída · Violão em pausa");
  await expect(page.locator(".headline__kicker")).not.toContainText("Prateleira");
  // Revisão de tela M7: a estante conta pelo nome da coisa.
  await expect(page.locator(".ano-shelf__month").first()).toContainText("1 filme visto");
  await expect(page.locator(".ano-shelf__month").nth(2)).toContainText("1 compra quitada · 1 meta concluída");
  await expect(page.locator(".ano-shelf")).not.toContainText(/item de lista|acontecimento/);
  await expect(page.locator(".ano-shelf__legend")).toContainText("filme");
  await expect(page.locator(".ano-shelf__legend")).toContainText("série");
  await expect(page.locator(".ano-shelf__month").last()).toContainText("ainda não chegou");
  const step = page.locator("section[aria-labelledby=ano-proximo]");
  await expect(step.getByRole("heading")).toHaveText("Grande Sertão: Veredas em 62% e Hollow Knight: Silksong em 18 h.");
  // Revisão I4: o GET do Ano respondeu, mas o jogo vem do cache de ontem com a sala fechada.
  await expect(step).toContainText("Sala fechada");
  await expect(step).toContainText("O Gaming Room não está rodando. Estes dados são da última consulta, ontem às 22:10.");
  await expect(page.locator("section[aria-labelledby=ano-contagem] .ano-fact", { hasText: "Jogos zerados" }))
    .toContainText("sala fechada, última consulta ontem às 22:10");
  if (info.project.name === "celular") await stepBefore(page, ".ano-shelf");
  await expect(page.locator("section[aria-labelledby=ano-contagem]")).toContainText("Livros terminados196.672 páginas, estimadas");
  await page.getByText("Tudo em lista").click();
  await expect(page.getByRole("table", { name: "O que aconteceu em 2026" }).getByRole("row")).toHaveCount(8);
  await expect(page.getByRole("row", { name: /Rashomon/ })).toContainText("filme visto");
  await expect(page.getByRole("table", { name: "O que aconteceu em 2026" })).not.toContainText("item de lista");
  await audit(page, info, "prateleira");
});

test("atalho 4 e o item Ano da navegação levam ao ano atual", async ({ page }, info) => {
  await mockYear(page);
  await page.goto("/ano/2026?visao=dias");
  const nav = info.project.name === "celular" ? page.locator("nav.bottom-nav") : page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav.getByRole("link", { name: /Ano/ })).toHaveAttribute("aria-current", "page");
  if (info.project.name === "celular") {
    // Hoje, Semana, Mês, Ano e Diário numa linha só, cada um com pelo menos 44 px (decisão do orquestrador).
    const boxes = await nav.getByRole("link").evaluateAll((links) => links.map((link) => link.getBoundingClientRect()));
    expect(boxes).toHaveLength(5);
    expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
    expect(boxes.every((box) => box.width >= 44 && box.height >= 44)).toBe(true);
    return;
  }
  await page.goto("/semana");
  await page.keyboard.press("4");
  await expect(page).toHaveURL(/\/ano\/2026$/);
});

async function failingYear(page: Page) {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/goals", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: "2026-10-24", habits: [] } }));
  // Como em dinheiro.spec: o status chega ao fetch sem virar "Failed to load resource" no console.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
}

const unavailable = { headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível." } };

test("erro sem dado: o ano não abre e oferece tentar de novo", async ({ page }) => {
  await failingYear(page);
  await page.route(/\/api\/rituals\/years\/\d+$/, (route) => route.fulfill(unavailable));
  await page.goto("/ano/2026");
  await expect(page.getByRole("alert")).toContainText("Não foi possível abrir o ano", { timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("desatualizado: depois de carregar, a falha mantém os números e diz o horário", async ({ page }) => {
  // Revisão, minor 1: sucesso primeiro, falha depois, com o conteúdo preservado.
  await failingYear(page);
  let fail = false;
  await page.route(/\/api\/rituals\/years\/\d+$/, (route) => route.fulfill(fail ? unavailable : { json: ANO }));
  await page.goto("/ano/2026");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("19 livros lidos e R$ 12.370 guardados em 2026. Faltam 68 dias.");
  fail = true;
  // O React Query escuta a volta da aba no window; o evento no document não sobe até lá.
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".hoje-stale")).toContainText("Não foi possível atualizar. Os números são das 08:40.", { timeout: 10_000 });
  await expect(title).toHaveText("19 livros lidos e R$ 12.370 guardados em 2026. Faltam 68 dias.");
  await expect(page.locator(".ano-month").filter({ hasText: "Julho" })).toContainText("sobra R$ 3.390");
  await expect(page.getByRole("button", { name: "Atualizar agora" })).toBeVisible();
});

test("ano inválido mostra a página inexistente", async ({ page }) => {
  await page.goto("/ano/1999");
  await expect(page.getByRole("alert")).toContainText("Este endereço não leva a nenhuma tela");
});

test("banco descartável: o ano vazio abre sem número fictício", async ({ page }) => {
  await page.goto("/ano/2026");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(Faltam \d+ dias para o fim de 2026\.|2026 terminou\.)$/);
  // Fato sem dado não vira tile; meses fechados e revisões da semana têm dado mesmo em 0.
  const numbers = page.locator("section[aria-labelledby=ano-numeros]");
  await expect(numbers).not.toContainText("sem dado");
  await expect(numbers.locator(".ano-fact", { hasText: "Meses fechados" })).toContainText("0");
  await expect(numbers.locator(".ano-fact", { hasText: "Revisões da semana" })).toContainText("0");
  await expect(page.locator("section[aria-labelledby=ano-metas]").getByRole("link", { name: "Criar uma meta" })).toBeVisible();
});
