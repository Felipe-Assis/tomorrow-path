import type { components } from "../src/api/types";
import { ANO } from "./ano-data";
import { test, expect } from "./fixtures";
import { portfolio } from "./investimentos-data";

// Mesmo ano reservado para telas vazias em ano.spec.ts, sem gravações na base compartilhada.
const emptyYear = 2012;
const emptyYearTitle = `Nenhum lançamento em ${emptyYear} ainda.`;

test("rotas sob demanda abrem com o título correto por link direto", async ({ page }) => {
  const title = page.getByRole("heading", { level: 1 });
  const emptyMonth = `${emptyYear}-10`;
  for (const [url, heading] of [
    [`/mes/${emptyMonth}`, /outubro/i],
    [`/mes/${emptyMonth}/fechamento`, "Fechamento de outubro"],
    [`/mes/${emptyMonth}/importacao`, "Extratos e faturas de outubro entram por aqui."],
    ["/ajustes", "Ajustes"],
    ["/ajustes/horarios", "Horários"],
    ["/ajustes#geral", "Aparência e reserva"],
    ["/ajustes/nao-existe", "Página não encontrada"],
  ] as const) {
    await page.goto(url);
    await expect(title).toHaveText(heading);
    if (url === "/ajustes/nao-existe") await expect(page.getByRole("link", { name: "Ir para Hoje" })).toBeVisible();
    await expect.poll(async () => title.evaluate(element =>
      document.title === `${element.textContent} · TomorrowPath`,
    ), { message: url }).toBe(true);
  }

  await page.goto(`/ano/${emptyYear}`);
  await expect(title).toHaveText(emptyYearTitle);
  await expect(page.getByRole("heading", { name: `${emptyYear} começa pelo primeiro extrato` })).toBeVisible();
  await expect(page).toHaveTitle(`${await title.textContent()} · TomorrowPath`);
});

for (const filled of [false, true]) {
  test(`links diretos de Dinheiro exibem os títulos carregados (${filled ? "com dados" : "sem dados"})`, async ({ page }) => {
    const data = portfolio();
    if (!filled) {
      data.summary = { ...data.summary, accounts: [], kinds: [], total: {
        guardado_cents: null, guardado_reason: "sem_movimentacao", guardado_unknown_count: 0,
        vale_hoje_cents: null, vale_hoje_reason: "sem_posicao", rendeu_cents: null,
      } };
      data.positions = [];
      data.history = data.history.map(point => ({ ...point, summary: { ...data.summary, as_of: point.as_of } }));
      data.manual_balances = [];
      data.staking = { ...data.staking, month_cents: null, year_cents: null, last_on: null };
    }
    let releaseInvestments!: () => void;
    const blockedInvestments = new Promise<void>(resolve => { releaseInvestments = resolve; });
    await page.route("**/api/investments/overview", async route => {
      await blockedInvestments;
      await route.fulfill({ json: data });
    });
    try {
      await page.goto("/dinheiro/investimentos");
      await expect(page).toHaveTitle("Investimentos · TomorrowPath");
    } finally {
      releaseInvestments();
    }
    await expect(page.getByRole("heading", { name: filled ? "Onde está o dinheiro" : "Nenhum investimento informado" })).toBeVisible();
    const title = page.getByRole("heading", { level: 1 });
    const investmentsTitle = filled ? "O que você guardou já rendeu R$ 10.684,72." : "Investimentos";
    await expect(title).toHaveText(investmentsTitle);
    await expect(page).toHaveTitle(`${investmentsTitle} · TomorrowPath`);

    const pair: components["schemas"]["TransferSuggestion"] = {
      from_account_id: 801, to_account_id: 802, amount_cents: 15000,
      out_transaction_id: 8001, in_transaction_id: 8002, reason: "par", between_own_accounts: true,
      ambiguous: false, invoice_candidates: [],
      out_leg: { id: 8001, account_id: 801, amount_cents: -15000, posted_on: "2026-10-10", competence_month: "2026-10", description_original: "PIX ENVIADO", revision: 1 },
      in_leg: { id: 8002, account_id: 802, amount_cents: 15000, posted_on: "2026-10-11", competence_month: "2026-10", description_original: "PIX RECEBIDO", revision: 1 },
    };
    const account = (id: number, name: string): components["schemas"]["AccountOut"] => ({
      id, name, institution: null, kind: "corrente", currency: "BRL", custodian: null, opening_balance_cents: 0,
      opening_date: "2026-01-01", closing_day: null, due_day: null, archived_at: null,
      balance_cents: 0, balance_as_of: "2026-10-26", revision: 1,
    });
    await page.route("**/api/money/accounts", route => route.fulfill({ json: filled ? [account(801, "Origem"), account(802, "Destino")] : [] }));
    await page.route(/\/api\/money\/(transfers\?|transfer-groups$|invoice-payments$)/, route => route.fulfill({ json: [] }));
    await page.route("**/api/money/transfer-suggestions?*", route => route.fulfill({ json: filled ? [pair] : [] }));
    await page.goto("/dinheiro/transferencias");
    const transfersTitle = filled ? "1 transferência para confirmar." : "Nenhuma transferência para confirmar.";
    await expect(title).toHaveText(transfersTitle);
    await expect(page).toHaveTitle(`${transfersTitle} · TomorrowPath`);
    await expect(page.getByRole("heading", { name: filled ? "Para confirmar" : "Os pares aparecem aqui", exact: true })).toBeVisible();
    if (filled) await expect(page.getByRole("button", { name: /Confirmar transferência de .* de Origem para Destino/ })).toBeVisible();
  });
}

for (const [year, yearTitle] of [
  [emptyYear, emptyYearTitle],
  [2026, "Moradia aparece todo mês."],
] as const) {
  test(`Hoje abre antes do código do Ano e o atalho permite voltar (${year})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${year}-10-24T11:40:00Z`));
    const yearAsset = /\/assets\/Ano-[\w-]+\.js$/;
    let requested = false;
    let releaseAsset!: () => void;
    let releaseData!: () => void;
    const blockedAsset = new Promise<void>(resolve => { releaseAsset = resolve; });
    const blockedData = new Promise<void>(resolve => { releaseData = resolve; });
    await page.route(yearAsset, async route => {
      requested = true;
      await blockedAsset;
      await route.continue();
    });
    await page.route(`**/api/rituals/years/${year}`, async route => {
      await blockedData;
      if (year === 2026) await route.fulfill({ json: ANO });
      else await route.continue();
    });

    try {
      await page.goto("/hoje");
      const title = page.getByRole("heading", { level: 1 });
      await expect(title).toBeVisible();
      await expect(title).not.toHaveText("Hoje");
      const todayTitle = await title.innerText();
      expect(requested).toBe(false);

      await page.keyboard.press("4");
      await expect.poll(() => requested).toBe(true);
      releaseAsset();
      await expect(page).toHaveURL(new RegExp(`/ano/${year}$`));
      await expect(title).toHaveText("Ano");
      await expect(title).toBeFocused();

      releaseData();
      await expect(page.getByRole("navigation", { name: "Visão do ano" })).toBeVisible();
      await expect(title).toHaveText(yearTitle);
      await expect(page).toHaveTitle(`${yearTitle} · TomorrowPath`);
      await expect(title).toBeFocused();

      await page.goBack();
      await expect(page).toHaveURL(/\/hoje$/);
      await expect(title).toHaveText(todayTitle);
      await expect(page).toHaveTitle(`${todayTitle} · TomorrowPath`);
      await expect(title).toBeFocused();

      await page.keyboard.press("n");
      await expect(page.getByRole("dialog", { name: "Anotar tarefa" })).toBeVisible();
    } finally {
      releaseAsset();
      releaseData();
    }
  });
}

test("o atalho de Hoje interrompe a abertura de um Ano que ainda está carregando", async ({ page }) => {
  const yearAsset = /\/assets\/Ano-[\w-]+\.js$/;
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(yearAsset, async route => {
    await blocked;
    await route.continue();
  });

  try {
    await page.goto("/hoje");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await expect(title).not.toHaveText("Hoje");
    const todayTitle = await title.textContent();

    await page.keyboard.press("n");
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    const task = dialog.getByLabel("Tarefa", { exact: true });
    await expect(task).toBeFocused();
    await page.keyboard.press("4");
    await expect(task).toHaveValue("4");
    await expect(page).toHaveURL(/\/hoje$/);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();

    const request = page.waitForRequest(yearAsset);
    await page.keyboard.press("4");
    await request;
    await expect(page).toHaveURL(/\/ano\/\d{4}$/);

    await page.keyboard.press("1");
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(title).toHaveText(todayTitle!);

    // Com o mesmo módulo pendente, envie as duas teclas antes de o React renderizar.
    const paths = await page.evaluate(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true }));
      const afterYear = location.pathname;
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
      return { afterYear, afterToday: location.pathname };
    });
    expect(paths).toEqual({ afterYear: "/ano", afterToday: "/hoje" });

    const response = page.waitForResponse(yearAsset);
    release();
    expect(await (await response).finished()).toBeNull();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(title).toHaveText(todayTitle!);
    await expect(page).toHaveTitle(`${todayTitle} · TomorrowPath`);
  } finally {
    release();
  }
});

test("uma falha ao carregar a tela permite tentar de novo", async ({ page }) => {
  await page.route(/\/assets\/Ano-[\w-]+\.js$/, route => route.fulfill({
    contentType: "text/javascript",
    body: 'throw new Error("Módulo indisponível no teste.");',
  }), { times: 1 });

  await page.goto("/hoje");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Hoje");
  await page.keyboard.press("4");
  await expect(page.getByRole("alert").getByRole("heading")).toHaveText("A tela não carregou");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle("Não foi possível abrir esta tela · TomorrowPath");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page).toHaveURL(/\/ano\/\d{4}$/);
  await expect(page.getByRole("navigation", { name: "Visão do ano" })).toBeVisible();
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  await expect(page).toHaveTitle(`${title.replaceAll("\u00a0", " ")} · TomorrowPath`);
});

test("o link direto de Áreas abre após repetir e permite voltar por Metas", async ({ page }) => {
  await page.route(/\/api\/goals(?:\/areas)?$/, route => route.fulfill({ json: [] }));
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/assets\/Areas-[\w-]+\.js$/, async route => {
    await blocked;
    await route.fulfill({ contentType: "text/javascript", body: 'throw new Error("Módulo indisponível no teste.");' });
  }, { times: 1 });

  try {
    await page.goto("/metas/areas", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("status").filter({ hasText: "Abrindo tela…" })).toBeVisible();
  } finally {
    release();
  }

  await expect(page.getByRole("alert").getByRole("heading")).toHaveText("A tela não carregou");
  await expect(page).toHaveTitle("Não foi possível abrir esta tela · TomorrowPath");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  const title = page.getByRole("heading", { level: 1 });
  await expect(page).toHaveURL(/\/metas\/areas$/);
  await expect(page.getByRole("heading", { name: "Nenhuma área da vida ainda" })).toBeVisible();
  await expect(page).toHaveTitle("Áreas da vida · TomorrowPath");

  await page.getByRole("main").getByRole("link", { name: "Metas", exact: true }).click();
  await expect(page).toHaveURL(/\/metas$/);
  await expect(title).toHaveText("Nenhuma meta ainda.");
  await expect(page).toHaveTitle("Nenhuma meta ainda. · TomorrowPath");
  await expect(title).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL(/\/metas\/areas$/);
  await expect(page).toHaveTitle("Áreas da vida · TomorrowPath");
  await expect(title).toHaveText("Áreas da vida");
  await expect(title).toBeFocused();
});

test("uma rota atrasada não toma título nem foco da navegação seguinte", async ({ page }) => {
  const settingsAsset = /\/assets\/Ajustes-[\w-]+\.js$/;
  let release: () => void = () => {};
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(settingsAsset, async route => {
    await blocked;
    await route.continue();
  });

  try {
    await page.goto("/hoje");
    const title = page.getByRole("heading", { level: 1 });
    const settings = page.getByRole("link", { name: "Ajustes", exact: true }).filter({ visible: true });
    const request = page.waitForRequest(settingsAsset);
    await settings.click();
    await request;
    await expect(page).toHaveURL(/\/ajustes$/);
    // Com o foco no menu, o atalho preserva o link focado.
    await settings.blur();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await expect(page.locator(".semana-next")).toBeVisible();
    const weekTitle = await title.innerText();
    await expect(page).toHaveTitle(`${weekTitle} · TomorrowPath`);
    await expect(title).toBeFocused();

    const response = page.waitForResponse(settingsAsset);
    release();
    expect(await (await response).finished()).toBeNull();
    await expect(page).toHaveURL(/\/semana$/);
    await expect(page).toHaveTitle(`${weekTitle} · TomorrowPath`);
    await expect(title).toHaveText(weekTitle);
    await expect(title).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(/\/ajustes$/);
    await expect(page).toHaveTitle("Ajustes · TomorrowPath");
    await expect(title).toBeFocused();
  } finally {
    release();
  }
});
