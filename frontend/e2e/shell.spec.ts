import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { test, expect } from "./fixtures";
import { settings as defaults } from "../tests/settings-data";

test.beforeEach(async ({ page }) => {
  let saved: typeof defaults | undefined;
  await page.route("**/api/settings", async route => {
    saved ??= { ...defaults, theme: await page.evaluate(() => { try { return localStorage.getItem("tp.theme") === "dark" ? "dark" : "light"; } catch { return "light"; } }) };
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      expect(expected_revision).toBe(saved.revision);
      saved = { ...saved, ...changes, revision: saved.revision + 1 };
    }
    await route.fulfill({ json: saved });
  });
});

// Uma URL por rota do MVP (03 §7), com parâmetros sintéticos.
const ROTAS = [
  "/hoje", "/hoje/encerrar", "/semana", "/mes/2026-10",
  "/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/faturas/7", "/dinheiro/importar",
  "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites", "/dinheiro/recorrentes",
  "/tempo/agenda", "/tempo/tarefas", "/tempo/habitos",
  "/metas", "/metas/7", "/metas/areas", "/listas/7", "/salas", "/ajustes",
];

async function graves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((item) => item.impact === "serious" || item.impact === "critical").map((item) => item.id);
}

async function hojeVazioANoite(page: Page) {
  await page.clock.setFixedTime(new Date("2026-10-24T23:50:00-03:00"));
  await page.route("**/api/rituals/today", (route) => route.fulfill({ json: {
    date: "2026-10-24", window: null, sleep_enabled: false, night: null,
    margin_pct: 30, margin_offer: false, calendar_coverage: false, calendar_connected: false,
    capacity: null, events: [], tasks: [], carried: [], invoices: [], previous_open_on: null, close_state: null,
  } }));
  await page.route("**/api/rituals/today/visit", (route) => route.fulfill({ json: { previous_open_on: null } }));
}

for (const tema of ["light", "dark"] as const) {
  test(`toda rota do MVP: estado vazio, axe e celular sem rolagem lateral (${tema})`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 50, offset: 0 } }));
    // Metas e listas leem o banco do e2e, que outros testes enchem (a reserva da 3.9): aqui, vazio.
    for (const lista of ["**/api/goals", "**/api/goals/areas", "**/api/lists"]) await page.route(lista, (route) => route.fulfill({ json: [] }));
    // A fatura (F-1) lê o banco do e2e; a fatura 7 é sintética, vazia e sem total impresso.
    await page.route("**/api/money/invoices/7", (route) => route.fulfill({ json: {
      id: 7, account_id: 1, competence_month: "2026-10", closes_on: "2026-10-24", due_on: "2026-11-01", informed_total_cents: null,
      previous_balance_cents: null, informed_adjustments_cents: null, statement_status: "aberta", reconciled_at: null, revision: 1,
      paid_cents: 0, remaining_cents: null, payment_status: "desconhecido", items_total_cents: 0, old_installments_cents: 0,
      new_purchases_cents: 0, other_items_cents: 0, items: [], payments: [],
    } }));
    // Outros specs deixam lançamentos, ciclos e contas fixas no banco compartilhado.
    // O estado vazio exige limpar também os dias, não só os vencimentos.
    await page.route("**/api/rituals/months/*/calendar", async route => {
      const body = await (await route.fetch()).json() as components["schemas"]["CalendarOut"];
      await route.fulfill({ json: { ...body, dues: [], fixed_bills: [], cycles: [], total_spent_cents: 0, pending_count: 0,
        days: body.days.map(day => ({ ...day, entries: [], spent_cents: 0, variable_cents: 0, fixed_cents: 0, income_cents: 0, pending_cents: 0, heat: 0 })),
      } });
    });
    // Noite só por escolha explícita: aqui a escolha lembrada (tp.theme) já está gravada.
    if (tema === "dark") await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
    for (const rota of ROTAS) {
      await page.goto(rota);
      if (rota === "/salas") {
        await expect(page.getByRole("article", { name: "Reading Room" })).toBeVisible();
        await expect(page.getByRole("article", { name: "Gaming Room" })).toBeVisible();
      } else if (rota === "/ajustes") await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
      // Hoje e Encerramento (2.5) e Semana (2.7) mostram o período sem tarefas, não o estado vazio genérico.
      else if (rota.startsWith("/hoje") || rota === "/semana") await expect(page.locator(".next-step, .day-window").first(), rota).toBeVisible();
      // Telas de Dinheiro da 1.10 leem o banco do e2e, que outros testes já podem ter preenchido (contas,
      // e as categorias padrão da migração): vale o estado vazio ou a tela com dados, nunca o carregando.
      else if (["/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites", "/dinheiro/faturas/7"].includes(rota)) {
        await expect(page.locator(".empty-state, .money > .next-step, .money > .stage").first(), rota).toBeVisible();
      }
      // Importar (1.10): com ou sem conta de investimento no banco do e2e, a área do arquivo aparece.
      else if (rota === "/dinheiro/importar") await expect(page.getByRole("region", { name: "Arquivo" })).toBeVisible();
      else await expect(page.locator(".empty-state, .calendar__next").first(), rota).toBeVisible();
      // WCAG 2.4.2: o título do documento diz em que tela se está, como nos drafts.
      await expect(page, rota).toHaveTitle(`${await page.locator("h1").textContent()} · TomorrowPath`);
      await expect(page.locator("html"), rota).toHaveAttribute("data-theme", tema);
      expect(await graves(page), rota).toEqual([]);
      if (info.project.name !== "celular") continue;
      const largura = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(largura[0], `${rota}: rolagem horizontal`).toBeLessThanOrEqual(largura[1]);
      const pequenos = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex=\"-1\"])")]
          .filter((el) => el.checkVisibility() && el.getClientRects().length > 0)
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 44 || box.height < 44)
          .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`),
      );
      expect(pequenos, `${rota}: alvo menor que 44 × 44`).toEqual([]);
    }
  });
}

test("a raiz abre o Hoje e o Mês abre o mês atual", async ({ page }) => {
  await hojeVazioANoite(page);
  // Banco sem nenhum dado leva a raiz a /comecar (R-2); aqui o banco já tem uma tarefa.
  await page.route((url) => url.pathname === "/api/time/tasks" && url.searchParams.get("limit") === "1",
    (route) => route.fulfill({ json: { items: [], total: 1, limit: 1, offset: 0 } }));
  await page.goto("/");
  await expect(page).toHaveURL(/\/hoje$/);
  await expect(page.getByRole("heading", { level: 1, name: "Nenhuma tarefa ficou aberta hoje.", exact: true })).toBeVisible();
  await page.goto("/mes");
  await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
});

test("rota fora do MVP mostra o aviso e leva de volta ao Hoje", async ({ page }) => {
  await page.goto("/ano-que-vem");
  await expect(page.getByRole("alert")).toContainText("Este endereço não leva a nenhuma tela");
  await page.getByRole("link", { name: "Ir para Hoje" }).click();
  await expect(page).toHaveURL(/\/hoje$/);
});

test("barra lateral a partir de 720 px, completa a partir de 1024; barra inferior no celular", async ({ page }, info) => {
  await page.goto("/hoje");
  const lateral = page.getByRole("navigation", { name: "Navegação principal" });
  const inferior = page.locator("nav.bottom-nav");
  if (info.project.name === "celular") {
    await expect(lateral).toBeHidden();
    await expect(inferior).toBeVisible();
    await expect(inferior.getByRole("link")).toHaveText(["Hoje", "Semana", "Mês", "Ano", "Diário"]);
    await expect(page.getByRole("navigation", { name: "Áreas e ajustes" }).getByRole("link"))
      .toHaveText(["Dinheiro", "Tempo", "Metas", "Salas", "Ajustes"]);
    return;
  }
  await expect(lateral).toBeVisible();
  await expect(inferior).toBeHidden();
  await expect(page.getByRole("list", { name: "Períodos" }).getByRole("link")).toHaveText(["Hoje1", "Semana2", "Mês3", "Ano4", "Diário5"]);
  expect((await lateral.boundingBox())!.width).toBe(232);
  await page.setViewportSize({ width: 1024, height: 768 });
  expect((await lateral.boundingBox())!.width).toBe(232);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(async () => (await lateral.boundingBox())!.width).toBe(84);
  await page.setViewportSize({ width: 719, height: 900 });
  await expect(lateral).toBeHidden();
  await expect(inferior).toBeVisible();
});

test("atalhos 1 a 5 levam a Hoje, Semana, Mês, Ano e Diário, fora de campo de texto", async ({ page }) => {
  await page.goto("/hoje");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
  await page.keyboard.press("4");
  await expect(page).toHaveURL(/\/ano\/\d{4}$/);
  await page.keyboard.press("5");
  await expect(page).toHaveURL(/\/diario$/);
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/hoje$/);
  // A URL muda antes de o efeito da navegação levar o foco ao título.
  // Desde a 2.5 o h1 do Hoje é a manchete do dia, não a palavra "Hoje".
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.evaluate(() => {
    const campo = document.createElement("input");
    campo.setAttribute("aria-label", "Campo de teste");
    document.querySelector("main")!.append(campo);
    campo.focus();
  });
  const campo = page.getByRole("textbox", { name: "Campo de teste" });
  await expect(campo).toBeFocused();
  await page.keyboard.press("2");
  await expect(campo).toHaveValue("2");
  await expect(page).toHaveURL(/\/hoje$/);
});

// Segura o código de uma tela sob demanda até o teste liberar.
async function segura(page: Page, asset: RegExp) {
  let solta = () => {};
  const presa = new Promise<void>((resolve) => { solta = resolve; });
  await page.route(asset, async (route) => { await presa; await route.continue(); });
  return solta;
}

test("voltar ao Hoje antes de o Mês carregar leva o foco ao novo título (WCAG 2.4.3)", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Calendario-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    const titulo = page.getByRole("heading", { level: 1 });
    await expect(titulo).not.toHaveText("Hoje");
    await page.keyboard.press("3");
    await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
    // O redirecionamento de /mes já desmontou o Hoje, e o calendário ainda não chegou.
    await expect(titulo).toHaveCount(0);
    await page.keyboard.press("1");
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(titulo).toBeFocused();
    // O mesmo título segue com o foco quando o dia termina de carregar.
    await expect(titulo).not.toHaveText("Hoje");
    await expect(titulo).toBeFocused();
  } finally {
    solta();
  }
});

test("a tela que termina de carregar não tira o foco de um campo escolhido durante a espera", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await page.evaluate(() => {
      const campo = document.createElement("input");
      campo.setAttribute("aria-label", "Campo de teste");
      document.querySelector("main")!.append(campo);
      campo.focus();
    });
    const campo = page.getByRole("textbox", { name: "Campo de teste" });
    await expect(campo).toBeFocused();
    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(campo).toBeFocused();
  } finally {
    solta();
  }
});

test("abrir /mes direto não move o foco, mesmo com o redirecionamento", async ({ page }) => {
  await page.goto("/mes");
  await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
});

test("o primeiro Tab chega ao link de pular para o conteúdo", async ({ page }) => {
  await page.goto("/hoje");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
});

test("Noite só por escolha explícita: o sistema escuro não troca o tema", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/hoje");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  test.skip(info.project.name === "celular", "No celular a escolha fica em Ajustes › Aparência (1.17).");
  const noite = page.getByRole("button", { name: "Noite" });
  await expect(noite).toHaveAttribute("aria-pressed", "false");
  await noite.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(noite).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Noite" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("trocar de tela pela navegação leva o foco ao título, que é anunciado (WCAG 2.4.3, 4.1.3)", async ({ page }, info) => {
  await page.goto("/hoje");
  const barra = info.project.name === "celular" ? page.locator("nav.bottom-nav") : page.getByRole("navigation", { name: "Navegação principal" });
  await barra.getByRole("link", { name: /^Semana/ }).click();
  // Desde a 2.7 o h1 da Semana é a manchete; o título do documento acompanha.
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toBeFocused();
  await expect(page.locator(".next-step")).toBeVisible();
  await expect(page).toHaveTitle(`${await titulo.textContent()} · TomorrowPath`);
  // O título não é controle: recebe o foco sem anel (como o .sheet__title do kit).
  expect(await titulo.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("none");
  // Ao abrir a página o foco não sai do lugar: o primeiro Tab segue no link de pular.
  await page.reload();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
});

test("atalho com o foco numa ação que some leva o foco ao título da nova tela (MASTER invariante 17)", async ({ page }) => {
  await page.goto("/hoje");
  // Desde a 2.5 o Hoje é a tela de verdade: a ação que some é um link do apoio.
  await page.getByRole("link", { name: "Ver o mês" }).focus();
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toBeFocused();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("H1");
});

test("atalho com o foco num controle que fica na tela não move o foco (MASTER §5.1)", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "O botão Noite só aparece com a barra lateral.");
  await page.goto("/hoje");
  const noite = page.getByRole("button", { name: "Noite" });
  await expect(noite).toBeEnabled();
  await noite.focus();
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(noite).toBeFocused();
});

test("Importação marca o Mês nas navegações de períodos, não o Dinheiro (MASTER §5.1)", async ({ page }, info) => {
  await page.goto("/dinheiro/importar");
  await expect(page.getByRole("heading", { level: 1, name: "Relatórios da B3 e arquivos da OKX entram por aqui." })).toBeVisible();
  // A navegação interna de Dinheiro (1.10) marca a própria tela; aqui contam só as da casca.
  const atuais = page.locator('[aria-current="page"]:visible:not(.money-nav__link)');
  await expect(atuais).toHaveText(info.project.name === "celular" ? ["Mês"] : ["Mês3"]);
  if (info.project.name === "celular") await expect(page.locator(".bottom-nav [aria-current=page]")).toHaveText("Mês");
});

test("o atalho de uma tecla desliga em Ajustes e a escolha vale depois de recarregar (WCAG 2.1.4)", async ({ page }, info) => {
  await page.goto("/ajustes/aparencia");
  const atalho = page.getByRole("button", { name: "Atalho de uma tecla" });
  await expect(atalho).toHaveAttribute("aria-pressed", "true");
  // aria-keyshortcuts segue a preferência; "[" só a partir de 720 px, onde a tecla funciona.
  const anunciados = page.locator(".app-nav [aria-keyshortcuts], .nav-reveal[aria-keyshortcuts]");
  await expect(page.locator('.app-nav__list a[href="/hoje"]')).toHaveAttribute("aria-keyshortcuts", "1");
  if (info.project.name === "celular") {
    await expect(page.locator(".app-nav__collapse")).not.toHaveAttribute("aria-keyshortcuts", /.*/);
    await expect(page.locator(".nav-reveal")).not.toHaveAttribute("aria-keyshortcuts", /.*/);
  } else await expect(page.locator(".app-nav__collapse")).toHaveAttribute("aria-keyshortcuts", "[");
  await atalho.click();
  await expect(anunciados).toHaveCount(0);
  await expect(atalho).toHaveAttribute("aria-pressed", "false");
  await expect(atalho).toHaveText("Atalho de uma tecla: desligado");
  await expect(page.locator("html")).toHaveAttribute("data-keys", "off");
  await page.keyboard.press("1");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-keys", "off");
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/ajustes\/aparencia$/);
  if (info.project.name !== "celular") await expect(page.locator(".app-nav__kbd").first()).toBeHidden();
  await expect(anunciados).toHaveCount(0);
  await page.getByRole("button", { name: "Atalho de uma tecla" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-keys", "off");
  await expect(page.locator('.app-nav__list a[href="/hoje"]')).toHaveAttribute("aria-keyshortcuts", "1");
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/hoje$/);
});

test("rotas curtas levam à primeira tela da área (decisão 74)", async ({ page }) => {
  for (const [rota, destino] of [["/dinheiro", /\/dinheiro\/contas$/], ["/tempo", /\/tempo\/agenda$/]] as const) {
    await page.goto(rota);
    await expect(page).toHaveURL(destino);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("Noite escolhida vale antes do pacote JS rodar: sem piscar o Dia ao recarregar", async ({ page }) => {
  await hojeVazioANoite(page);
  await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
  let solta = () => {};
  const segura = new Promise<void>((resolve) => { solta = resolve; });
  await page.route("**/assets/*.js", async (route) => { await segura; await route.continue(); });
  await page.goto("/hoje", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.locator("#root").innerHTML()).toBe("");
  solta();
  await expect(page.getByRole("heading", { level: 1, name: "Nenhuma tarefa ficou aberta hoje.", exact: true })).toBeVisible();
});
