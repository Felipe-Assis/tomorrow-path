import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page, Route } from "@playwright/test";
import { test, expect } from "./fixtures";
import { accounts, b3Preview, categories, limits, okxPreview, rules, transactions, type Transaction } from "./dinheiro-data";
import { investmentSettings } from "./investimentos-data";

interface Write { method: string; path: string; body: unknown }

/** API simulada com estado: as telas de Dinheiro leem e gravam sem banco real nem dado do dono. */
async function mockMoney(page: Page, options: { empty?: boolean; fail?: string; rows?: Transaction[]; llm?: boolean; suggest?: "unavailable" } = {}) {
  const writes: Write[] = [];
  const state = {
    accounts: options.empty ? [] : structuredClone(accounts),
    categories: options.empty ? [] : structuredClone(categories),
    transactions: options.empty ? [] as Transaction[] : options.rows ?? transactions(),
    rules: options.empty ? [] : structuredClone(rules),
    limits: options.empty ? { ...limits, items: [] } : structuredClone(limits),
  };
  // Como em tasks.spec e investimentos.spec: o status de erro chega ao fetch da página sem virar
  // "Failed to load resource" no console do Chromium, que o guard das fixtures reprova.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await original(input, init);
      const status = response.headers.get("x-mock-status");
      return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
    };
  });
  const json = (route: Route, body: unknown, status = 200) => status >= 400
    ? route.fulfill({ status: 200, headers: { "content-type": "application/json", "x-mock-status": String(status) }, body: JSON.stringify(body) })
    : route.fulfill({ status, json: body });
  await page.route("**/api/settings", (route) => json(route, investmentSettings));
  await page.route(/\/api\/(money|investments\/imports)\//, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api", "");
    const method = request.method();
    if (options.fail && path.startsWith(options.fail) && method === "GET") return json(route, { code: "boom", message: "Falhou." }, 500);
    const body = method === "GET" ? null : request.postDataBuffer() && request.headers()["content-type"] === "application/json" ? request.postDataJSON() : null;
    if (method !== "GET") writes.push({ method, path: `${path}${url.search}`, body });
    if (path === "/money/category-suggestions/status") return json(route, { enabled: Boolean(options.llm), url: options.llm ? "http://127.0.0.1:11434" : null, model: options.llm ? "modelo-sintetico" : null });
    if (path.endsWith("/suggest-category")) return options.suggest === "unavailable" ? json(route, { code: "llm_unavailable", message: "O modelo local não respondeu." }, 503) : json(route, { category_id: 5, category_name: "Restaurantes" });
    if (path === "/money/accounts" && method === "GET") return json(route, state.accounts);
    if (path === "/money/accounts" && method === "POST") {
      const created = { ...structuredClone(accounts[1]), ...(body as object), id: 50, balance_cents: 0, revision: 1, archived_at: null };
      state.accounts.push(created);
      return json(route, created, 201);
    }
    if (path.startsWith("/money/accounts/") && method === "PATCH") {
      const item = state.accounts.find((a) => a.id === Number(path.split("/").pop()))!;
      const { archived, expected_revision: _r, ...rest } = body as { archived?: boolean; expected_revision: number };
      Object.assign(item, rest, archived === undefined ? {} : { archived_at: archived ? "2026-10-24T11:40:00Z" : null }, { revision: item.revision + 1 });
      return json(route, item);
    }
    if (path === "/money/categories" && method === "GET") return json(route, state.categories);
    if (path === "/money/categories" && method === "POST") {
      const created = { id: 60, parent_id: null, archived_at: null, revision: 1, ...(body as object) } as (typeof categories)[number];
      state.categories.push(created);
      return json(route, created, 201);
    }
    if (path.startsWith("/money/categories/") && method === "PATCH") {
      const item = state.categories.find((c) => c.id === Number(path.split("/").pop()))!;
      const { archived, expected_revision: _r, ...rest } = body as { archived?: boolean; expected_revision: number };
      Object.assign(item, rest, archived === undefined ? {} : { archived_at: archived ? "2026-10-24T11:40:00Z" : null }, { revision: item.revision + 1 });
      return json(route, item);
    }
    if (path === "/money/transactions") {
      const q = url.searchParams;
      const items = state.transactions.filter((t) => (!q.get("month") || t.competence_month === q.get("month"))
        && (!q.get("review_state") || t.review_state === q.get("review_state"))
        && (!q.get("account_id") || t.account_id === Number(q.get("account_id")))
        && (!q.get("category_id") || t.category_id === Number(q.get("category_id"))));
      const limit = Number(q.get("limit") ?? 200), offset = Number(q.get("offset") ?? 0);
      if (limit > 500) return json(route, { code: "invalid_limit", message: "Use até 500 lançamentos por página." }, 422);
      return json(route, { items: items.slice(offset, offset + limit), total: items.length, limit, offset });
    }
    if (path.startsWith("/money/transactions/") && method === "PATCH") {
      const item = state.transactions.find((t) => t.id === Number(path.split("/").pop()))!;
      const patch = body as { review_state?: Transaction["review_state"]; category_id?: number | null; expected_revision: number };
      if (patch.expected_revision !== item.revision) return json(route, { code: "revision_conflict", message: "O lançamento mudou desde a última leitura." }, 409);
      const changed = patch.category_id !== undefined && patch.category_id !== item.category_id;
      Object.assign(item, { review_state: patch.review_state ?? item.review_state, revision: item.revision + 1 },
        patch.category_id === undefined ? {} : { category_id: patch.category_id, category_source: "manual" });
      return json(route, { ...item, rule_suggestion: changed ? { priority: 100, active: true, account_id: null, description: item.description_normalized, match_mode: "contains", min_amount_cents: null, max_amount_cents: null, category_id: patch.category_id, origin: "correcao" } : null });
    }
    if (path === "/money/category-rules" && method === "GET") return json(route, state.rules);
    if (path === "/money/category-rules" && method === "POST") {
      const created = { priority: 100, active: true, account_id: null, min_amount_cents: null, max_amount_cents: null, ...(body as object), id: 70, revision: 1, created_at: "2026-10-24T11:40:00Z", updated_at: "2026-10-24T11:40:00Z" } as (typeof rules)[number];
      state.rules.push(created);
      return json(route, created, 201);
    }
    if (path === "/money/category-rules/coverage") return json(route, { month: url.searchParams.get("month"), total_count: options.empty ? 0 : 57, automatic_count: 41, percentage: "71.93" });
    if (path === "/money/category-rules/preview") {
      const items = state.transactions.filter((t) => t.review_state === "pendente" && t.description_normalized.includes("AMAZON")).map((t) => ({ transaction_id: t.id, expected_revision: t.revision }));
      return json(route, { rule_id: (body as { rule_id?: number }).rule_id ?? null, expected_revision: 1, items, total: items.length, limit: 200, offset: 0 });
    }
    if (path === "/money/category-rules/apply") return json(route, { applied_count: (body as { transactions: unknown[] }).transactions.length });
    if (path === "/money/category-rules/order" && method === "PUT") {
      const order = (body as { rules: { id: number }[] }).rules.map(({ id }) => state.rules.find((r) => r.id === id)!);
      order.forEach((item, index) => { if (item.priority !== index) Object.assign(item, { priority: index, revision: item.revision + 1 }); });
      state.rules = order;
      return json(route, order);
    }
    if (path.startsWith("/money/category-rules/") && method === "PATCH") {
      const item = state.rules.find((r) => r.id === Number(path.split("/").pop()))!;
      const { expected_revision: _r, ...rest } = body as { expected_revision: number };
      Object.assign(item, rest, { revision: item.revision + 1 });
      return json(route, item);
    }
    if (path === "/money/limits" && method === "GET") return json(route, { ...state.limits, month: url.searchParams.get("month") });
    if (path.startsWith("/money/limits/") && method === "PUT") {
      const [, , , month, id] = path.split("/");
      const value = (body as { limit_cents: number }).limit_cents;
      if (Number(id) === 2) return json(route, { code: "limit_overlap", message: "Defina o limite na categoria mãe ou nas filhas." }, 409);
      const item = { month, category_id: Number(id), limit_cents: value, revision: 1, spent_cents: 0, pending_cents: 0, remaining_cents: value, exceeded_cents: 0 };
      state.limits.items = [...state.limits.items.filter((l) => l.category_id !== Number(id)), item];
      return json(route, item);
    }
    if (path.startsWith("/money/limits/") && method === "DELETE") {
      state.limits.items = state.limits.items.filter((l) => l.category_id !== Number(path.split("/").pop()));
      return route.fulfill({ status: 204 });
    }
    if (path === "/investments/imports/b3/preview") return json(route, b3Preview);
    if (path === "/investments/imports/b3/confirm") return json(route, { assets_created: 1, positions: 3, movements: 2, prices: 0 });
    if (path === "/investments/imports/okx/preview") return json(route, okxPreview);
    if (path === "/investments/imports/okx/confirm") return json(route, { source: "funding", movements: 12, warnings: [] });
    return json(route, { code: "not_found", message: "Não encontrado." }, 404);
  });
  return writes;
}

const screens = ["contas", "lancamentos", "categorias", "regras", "limites", "importar"] as const;

test("estorno ligado segue a compra na fila e na folha", async ({ page }) => {
  const reversal = { ...transactions()[1], reversal_of_id: 99, category_id: null };
  const writes = await mockMoney(page, { rows: [reversal], llm: true });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  await expect(page.getByText("O estorno segue a categoria da compra.", { exact: true })).toBeVisible();
  await expect(page.locator("#queue-category")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
  await page.getByRole("button", { name: "Revisar ESTORNO MERCADO LIVRE" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("O estorno segue a categoria da compra.", { exact: true })).toBeVisible();
  await expect(dialog.locator("#tx-category")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Marcar como revisado" }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes.filter(write => write.method === "PATCH").map(write => write.body)).toEqual([
    { expected_revision: 1, review_state: "revisado" },
  ]);
});

async function correctionOffer(page: Page) {
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await queue.getByLabel("Categoria").selectOption({ label: "Restaurantes" });
  await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  const offer = page.getByRole("region", { name: "Criar regra" });
  await expect(offer).toContainText("1 lançamento para revisar também entra");
  return offer;
}

for (const change of ["seleção", "revisão"] as const) {
  test(`regressão A1: mudança de ${change} exige confirmar a nova prévia`, async ({ page }) => {
    const writes = await mockMoney(page);
    const offer = await correctionOffer(page);
    const items = change === "seleção"
      ? [{ transaction_id: 14, expected_revision: 1 }, { transaction_id: 999, expected_revision: 1 }]
      : [{ transaction_id: 14, expected_revision: 2 }];
    await page.route("**/api/money/category-rules/preview", (route) => route.fulfill({ json: { rule_id: 70, expected_revision: 1, items, total: items.length, limit: 500, offset: 0 } }));
    await offer.getByRole("button", { name: "Criar regra e aplicar" }).click();
    await expect(offer).toContainText("Os lançamentos mudaram");
    expect(writes.filter((w) => w.path === "/money/category-rules/apply")).toHaveLength(0);
    await offer.getByRole("button", { name: "Confirmar aplicação" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Regra criada" })).toBeVisible();
    expect(writes.filter((w) => w.path === "/money/category-rules")).toHaveLength(1);
    expect(writes.find((w) => w.path === "/money/category-rules/apply")?.body).toMatchObject({ transactions: items });
  });
}

test("regressão A2: mês em carregamento não permite revisar a fila anterior", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Faltam 4");
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/money/transactions?**", async (route) => {
    if (new URL(route.request().url()).searchParams.get("month") === "2026-09") await held;
    await route.fallback();
  });
  try {
    await page.getByRole("button", { name: "Mês anterior", exact: true }).click();
    await expect(page).toHaveURL(/mes=2026-09/);
    await expect(page.getByRole("button", { name: "Marcar como revisado" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Faltam 4");
    expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  } finally { release(); }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("setembro");
});

test("regressão M1: devolver um lançamento revisado restaura a fila", async ({ page }) => {
  await mockMoney(page);
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Faltam 3");
  await page.getByRole("button", { name: "Editar PAG*JOSEMARIA" }).click();
  await page.getByRole("button", { name: "Voltar para revisar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Faltam 4");
  await expect(queue).toContainText("PAG*JOSEMARIA");
});

test("regressão M2: abre o lançamento 501 com páginas aceitas pela API", async ({ page }) => {
  const rows = Array.from({ length: 501 }, (_, i) => ({ ...transactions()[0], id: i + 1000, description_original: `Compra ${i + 1}`, review_state: "revisado" as const }));
  await mockMoney(page, { rows });
  const requests: URL[] = [];
  page.on("request", (request) => { if (request.url().includes("/money/transactions?")) requests.push(new URL(request.url())); });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "Ver mais lançamentos" }).click();
    await expect(page.getByRole("button", { name: `Editar Compra ${Math.min((i + 2) * 100, 501)}`, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Editar Compra 501", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Compra 501");
  expect(requests.every((url) => Number(url.searchParams.get("limit")) <= 500)).toBe(true);
  expect(requests.some((url) => Number(url.searchParams.get("offset")) > 0)).toBe(true);
});

test("regressão M3: a leitura congela a fonte, o mês e o arquivo", async ({ page }) => {
  await mockMoney(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/investments/imports/b3/preview?**", async (route) => { await held; await route.fallback(); });
  await page.goto("/dinheiro/importar");
  await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "relatorio.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha fictícia") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  try {
    await expect(page.getByRole("radio", { name: /Arquivo da OKX/ })).toBeDisabled();
    await expect(page.getByLabel("Mês do relatório")).toBeDisabled();
    await expect(page.getByLabel("Arquivo do relatório")).toBeDisabled();
  } finally { release(); }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("lidos no relatório");
});

test("regressão M4: retoma a prévia sem duplicar a regra salva", async ({ page }) => {
  const writes = await mockMoney(page);
  let fail = true;
  await page.route("**/api/money/category-rules/preview", (route) => fail
    ? route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Não foi possível ler a prévia." } })
    : route.fallback());
  await page.goto("/dinheiro/regras");
  await page.getByRole("button", { name: "Nova regra", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("A descrição tem").fill("AMAZON");
  await dialog.getByLabel("Categoria", { exact: true }).selectOption({ label: "Lazer" });
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog).toContainText("Regra salva");
  fail = false;
  await dialog.getByRole("button", { name: "Tentar prévia de novo" }).click();
  await dialog.getByRole("button", { name: "Aplicar a 1 lançamento", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes.filter((w) => w.path === "/money/category-rules")).toHaveLength(1);
});

test("regressão M4: oferta repete só a aplicação quando ela falha", async ({ page }) => {
  const writes = await mockMoney(page);
  const offer = await correctionOffer(page);
  let fail = true;
  await page.route("**/api/money/category-rules/apply", (route) => fail
    ? route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Não foi possível aplicar." } })
    : route.fallback());
  await offer.getByRole("button", { name: "Criar regra e aplicar" }).click();
  await expect(offer.getByRole("alert")).toBeVisible();
  fail = false;
  await offer.getByRole("button", { name: "Tentar aplicação de novo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Regra criada" })).toBeVisible();
  expect(writes.filter((w) => w.path === "/money/category-rules")).toHaveLength(1);
});

test("design: limite avisa quando o gasto para revisar ultrapassa o teto", async ({ page }) => {
  await mockMoney(page);
  await page.route("**/api/money/limits?**", (route) => route.fulfill({ json: {
    ...limits, items: [{ ...limits.items[0], spent_cents: 0, pending_cents: 81240, remaining_cents: 60000, exceeded_cents: 0 }],
  } }));
  await page.goto("/dinheiro/limites?mes=2026-10");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Restaurantes pode passar do limite");
  await expect(page.getByText("Com o que falta revisar, passa R$ 212,40", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: /Restaurantes:/ })).toHaveAccessibleName(/para revisar/);
});

test("design: importação usa navegação do mês", async ({ page }) => {
  await mockMoney(page);
  await page.goto("/dinheiro/importar");
  await expect(page.getByRole("navigation", { name: "Telas de dinheiro" })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Telas do mês" });
  await expect(nav.getByRole("link", { name: "Importação" })).toHaveAttribute("href", "/mes/2026-10/importacao");
  await expect(nav.getByRole("link", { name: "Calendário" })).toHaveAttribute("href", "/mes/2026-10");
});
const FORBIDDEN = /\b(marcos?|modo|rituais?|folga|coube|couberam|palco|protagonista|manchete|próximo passo|pede atenção|com erro|esperaram|transaç(ão|ões)|despesas?|receitas?|pendentes?|sem dado|undefined|null|NaN)\b/i;

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
});

test("fila de revisão aberta pelo calendário revisa, sugere regra e cria a regra da correção", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/lancamentos?mes=2026-10&estado=revisar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Faltam 4 lançamentos de outubro para revisar.");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await expect(queue).toContainText("PAG*JOSEMARIA");
  await expect(queue).toContainText("1 de 4");
  await queue.getByLabel("Categoria").selectOption({ label: "Restaurantes" });
  await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Faltam 3 lançamentos de outubro para revisar.");
  expect(writes.find((w) => w.path === "/money/transactions/11")?.body).toEqual({ expected_revision: 1, review_state: "revisado", category_id: 5 });
  const offer = page.getByRole("region", { name: "Criar regra" });
  await expect(offer).toContainText("Sempre que a descrição tiver “PAG*JOSEMARIA”, usar Restaurantes.");
  await expect(offer).toContainText("1 lançamento para revisar também entra");
  await offer.getByRole("button", { name: "Criar regra e aplicar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Regra criada" })).toContainText("Regra criada e aplicada a 1 lançamento.");
  expect(writes.find((w) => w.path === "/money/category-rules")?.body).toMatchObject({ description: "PAG*JOSEMARIA", category_id: 5, origin: "correcao" });
  expect(writes.find((w) => w.path === "/money/category-rules/apply")?.body).toMatchObject({ rule_id: 70, transactions: [{ transaction_id: 14, expected_revision: 1 }] });
  await expect(queue).toContainText("ESTORNO MERCADO LIVRE");
  await expect(queue.getByRole("heading", { name: "ESTORNO MERCADO LIVRE" })).toBeFocused();
});

test("lista do mês mostra sinal, estorno, câmbio, parcela e transferência sem virar entrada", async ({ page }) => {
  await mockMoney(page);
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const ledger = page.getByRole("table", { name: /Lançamentos de outubro/ });
  await expect(ledger).toContainText("−R$ 38,00");
  await expect(ledger).toContainText("Estorno de R$ 64,90");
  await expect(ledger).toContainText("US$ 19,99 → R$ 109,15 (cotação R$ 5,46)");
  await expect(ledger).toContainText("Parcela");
  await expect(ledger.getByRole("row", { name: /PAGAMENTO FATURA/ })).toContainText("Transferência");
  await expect(ledger.getByRole("row", { name: /PAGAMENTO FATURA/ })).not.toContainText("+R$");
  await expect(page.locator(".headline__sub")).toContainText("Entradas revisadas R$ 12.400,00");
  await page.getByLabel("Situação").selectOption({ label: "Para revisar" });
  await expect(page).toHaveURL(/estado=revisar/);
  await expect(ledger.getByRole("row")).toHaveCount(5);
  await expect(ledger.getByRole("button", { name: "Editar STEAMGAMES.COM" })).toHaveCount(0);
  await page.getByLabel("Situação").selectOption({ label: "Todos" });
  const edit = ledger.getByRole("button", { name: "Editar STEAMGAMES.COM" });
  await edit.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
});

test("contas: grupos, saldo com data, cadastro validado e arquivar", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/contas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 contas e 1 cartão em uso.");
  await expect(page.getByRole("region", { name: "Contas e cartões" })).toContainText("−R$ 4.312,80");
  await expect(page.getByRole("region", { name: "Contas e cartões" })).toContainText("fecha dia 24 · vence dia 1");
  await expect(page.getByRole("region", { name: "Contas e cartões" })).toContainText("saldo em 20/10");
  await expect(page.getByRole("region", { name: "Investimentos" })).toContainText("B3");
  await expect(page.getByText("Carteira antiga")).toBeHidden();
  const add = page.getByRole("button", { name: "Adicionar conta" });
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Salvar conta" }).click();
  await expect(dialog.getByText("Dê um nome à conta.")).toBeVisible();
  await expect(dialog.getByLabel("Nome")).toBeFocused();
  await dialog.getByLabel("Nome").fill("Cartão Inter");
  await dialog.getByLabel("Tipo").selectOption({ label: "Cartão de crédito" });
  await dialog.getByLabel("Dia do fechamento").fill("5");
  await dialog.getByLabel("Dia do vencimento").fill("12");
  await dialog.getByLabel("Saldo inicial", { exact: true }).fill("1.200,50");
  await dialog.getByRole("button", { name: "Salvar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();
  expect(writes.find((w) => w.path === "/money/accounts")?.body).toMatchObject({ name: "Cartão Inter", kind: "cartao", closing_day: 5, due_day: 12, opening_balance_cents: 120050, currency: "BRL" });
  await page.getByRole("button", { name: "Editar Conta Inter" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Arquivar conta" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(writes.find((w) => w.path === "/money/accounts/3")?.body).toEqual({ expected_revision: 1, archived: true });
});

test("categorias: saídas e entradas, filha sob a mãe, criar e renomear", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/categorias");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("8 categorias em uso.");
  const out = page.getByRole("region", { name: "Saídas" });
  await expect(out.getByRole("listitem").filter({ hasText: "Moradia" })).toContainText("Aluguel");
  await expect(page.getByRole("region", { name: "Entradas" })).toContainText("Salário");
  await page.getByRole("button", { name: "Adicionar categoria" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill("Condomínio");
  await dialog.getByLabel("Dentro de").selectOption({ label: "Moradia" });
  await dialog.getByRole("button", { name: "Salvar categoria" }).click();
  await expect(dialog).toBeHidden();
  expect(writes.find((w) => w.path === "/money/categories")?.body).toEqual({ name: "Condomínio", type: "despesa", parent_id: 1 });
  await page.getByRole("button", { name: "Editar Mercado" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill("Supermercado");
  await page.getByRole("dialog").getByRole("button", { name: "Salvar categoria" }).click();
  expect(writes.find((w) => w.path === "/money/categories/3")?.body).toEqual({ expected_revision: 1, name: "Supermercado", parent_id: null });
});

test("regras: frase, desligar, nova regra e aplicar aos lançamentos para revisar", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/regras");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("41 lançamentos de outubro ganharam categoria por regra.");
  await expect(page.getByRole("list", { name: "Regras" })).toContainText("Sempre que a descrição tiver “UBER”, usar Transporte.");
  await expect(page.getByRole("list", { name: "Regras" })).toContainText("Nasceu de uma correção");
  const off = page.getByRole("listitem").filter({ hasText: "OFICINA" });
  await expect(off).toContainText("Desligada");
  await page.getByRole("button", { name: "Desligar a regra de “UBER”" }).click();
  expect(writes.find((w) => w.path === "/money/category-rules/2")?.body).toEqual({ expected_revision: 1, active: false });
  await page.getByRole("button", { name: "Nova regra" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("A descrição tem").fill("amazon");
  await dialog.getByLabel("Categoria").selectOption({ label: "Casa e manutenção" });
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog).toContainText("1 lançamento para revisar entra nesta regra.");
  await dialog.getByRole("button", { name: "Aplicar a 1 lançamento" }).click();
  await expect(dialog).toBeHidden();
  expect(writes.find((w) => w.path === "/money/category-rules")?.body).toMatchObject({ description: "amazon", match_mode: "contains", category_id: 6, origin: "manual" });
  await expect(page.getByRole("status").filter({ hasText: "Regra" })).toContainText("Regra salva e aplicada a 1 lançamento.");
});

test("limites: cada barra tem a cor da sua categoria, e o estouro não depende só da cor (N-2)", async ({ page }) => {
  await mockMoney(page);
  await page.goto("/dinheiro/limites?mes=2026-10");
  const bars = page.locator(".limits .limit-bar");
  await expect(bars).toHaveCount(2);
  expect(await bars.evaluateAll((items) => items.map((item) => item.getAttribute("data-cat")))).toEqual(["restaurantes", "mercado"]);
  const fills = await page.locator(".limits .limit-bar__in").evaluateAll((items) => items.map((item) => getComputedStyle(item).backgroundColor));
  const tokens = await page.evaluate(() => ["--cat-restaurantes", "--cat-mercado", "--data-1"].map((name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }));
  expect(fills).toEqual(tokens.slice(0, 2));
  const over = page.getByRole("listitem").filter({ hasText: "Restaurantes" });
  await expect(over.locator(".limit-bar__over").first()).toHaveCSS("background-image", /repeating-linear-gradient/);
  await expect(over.locator(".limits__line .icon")).toBeVisible();
});

test("regras: subir e descer muda a ordem em que valem, com uma gravação por toque", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/regras");
  const list = page.getByRole("list", { name: "Regras" });
  await expect(page.getByText("Vale a primeira regra da lista que combinar.")).toBeVisible();
  const names = () => list.getByRole("listitem").locator(".money-list__name").allTextContents();
  await expect.poll(names).toEqual([expect.stringContaining("PAG*JOSEMARIA"), expect.stringContaining("UBER"), expect.stringContaining("OFICINA")]);
  await expect(page.getByRole("button", { name: "Subir a regra de “PAG*JOSEMARIA”" })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Descer a regra de “OFICINA”" })).toHaveAttribute("aria-disabled", "true");
  const up = page.getByRole("button", { name: "Subir a regra de “OFICINA”" });
  await expect(up).toHaveAttribute("title", "Subir a regra de “OFICINA”");
  await up.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "OFICINA" })).toHaveText("Regra de “OFICINA” na posição 2 de 3.");
  await expect.poll(names).toEqual([expect.stringContaining("PAG*JOSEMARIA"), expect.stringContaining("OFICINA"), expect.stringContaining("UBER")]);
  await expect(up).toBeFocused();
  const orders = () => writes.filter((w) => w.path === "/money/category-rules/order");
  expect(orders()).toHaveLength(1);
  expect(orders()[0]).toMatchObject({ method: "PUT", body: { rules: [{ id: 1, expected_revision: 1 }, { id: 3, expected_revision: 2 }, { id: 2, expected_revision: 1 }] } });
  await page.getByRole("button", { name: "Descer a regra de “PAG*JOSEMARIA”" }).click();
  await expect.poll(names).toEqual([expect.stringContaining("OFICINA"), expect.stringContaining("PAG*JOSEMARIA"), expect.stringContaining("UBER")]);
  expect(orders()).toHaveLength(2);
  expect(orders()[1].body).toEqual({ rules: [{ id: 3, expected_revision: 3 }, { id: 1, expected_revision: 2 }, { id: 2, expected_revision: 2 }] });
  // 44 px no toque; com mouse o kit usa 32 px (--target-min).
  const box = await up.boundingBox();
  const target = test.info().project.name === "celular" ? 44 : 32;
  expect(box!.width).toBeGreaterThanOrEqual(target);
  expect(box!.height).toBeGreaterThanOrEqual(target);
});

test("regras: faixa de valor em reais, validada junto do campo e mostrada na linha", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/regras");
  await page.getByRole("button", { name: "Nova regra" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("A descrição tem").fill("ifood");
  await dialog.getByLabel("Categoria").selectOption({ label: "Restaurantes" });
  await dialog.getByLabel("De", { exact: true }).fill("-5");
  await dialog.getByLabel("Até", { exact: true }).fill("10");
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog.getByLabel("De", { exact: true })).toHaveAccessibleDescription("Escreva o valor sem sinal, como 50 ou 50,00.");
  await expect(dialog.getByLabel("De", { exact: true })).toBeFocused();
  await dialog.getByLabel("De", { exact: true }).fill("80");
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog.getByLabel("Até", { exact: true })).toHaveAccessibleDescription("Use um valor maior que o do campo De.");
  expect(writes.filter((w) => w.path === "/money/category-rules")).toHaveLength(0);
  await dialog.getByLabel("De", { exact: true }).fill("10");
  await dialog.getByLabel("Até", { exact: true }).fill("80,50");
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog).toContainText("entra nesta regra.");
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  expect(writes.find((w) => w.path === "/money/category-rules")?.body).toMatchObject({ description: "ifood", category_id: 5, min_amount_cents: -8050, max_amount_cents: -1000 });
  await expect(page.getByRole("list", { name: "Regras" })).toContainText("Sempre que a descrição tiver “ifood”, de R$ 10,00 a R$ 80,50, usar Restaurantes.");
  await page.getByRole("button", { name: "Editar a regra de “ifood”" }).click();
  await expect(dialog.getByLabel("De", { exact: true })).toHaveValue("10,00");
  await expect(dialog.getByLabel("Até", { exact: true })).toHaveValue("80,50");
  await dialog.getByLabel("De", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Salvar regra" }).click();
  await expect(dialog).toContainText("entra nesta regra.");
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  expect(writes.find((w) => w.path === "/money/category-rules/70")?.body).toMatchObject({ expected_revision: 1, min_amount_cents: -8050, max_amount_cents: null });
});

test("limites: quem passou, quanto resta, definir com revisão e erro do servidor junto do campo", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/limites?mes=2026-10");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Restaurantes passou do limite em R$ 212,40.");
  const list = page.getByRole("list", { name: "Limites de outubro" });
  await expect(list).toContainText("R$ 812,40 revisados de R$ 600,00");
  await expect(list).toContainText("Com o que falta revisar, passa R$ 250,40");
  await expect(list).toContainText("Restam R$ 119,78");
  await expect(list).toContainText("R$ 38,00 para revisar");
  await page.getByRole("button", { name: "Definir limite" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Categoria").selectOption({ label: "Aluguel" });
  await dialog.getByLabel("Limite do mês").fill("abc");
  await dialog.getByRole("button", { name: "Salvar limite" }).click();
  await expect(dialog.getByText("Use só números, como 1.600 ou 1.600,00.")).toBeVisible();
  await dialog.getByLabel("Limite do mês").fill("2.500");
  await dialog.getByRole("button", { name: "Salvar limite" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Defina o limite na categoria mãe ou nas filhas.");
  await dialog.getByLabel("Categoria").selectOption({ label: "Transporte" });
  await dialog.getByRole("button", { name: "Salvar limite" }).click();
  await expect(dialog).toBeHidden();
  expect(writes.find((w) => w.path === "/money/limits/2026-10/4")?.body).toEqual({ limit_cents: 250000, expected_revision: 0 });
  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page).toHaveURL(/mes=2026-09/);
});

test("importar: banco vai para Mês › Importação, B3 com prévia, mês confirmado e OKX", async ({ page }) => {
  const writes = await mockMoney(page);
  await page.goto("/dinheiro/importar");
  await page.getByRole("radio", { name: /Extrato ou fatura do banco/ }).check();
  const bank = page.getByRole("region", { name: "Arquivo" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Importar extrato ou fatura do banco");
  await expect(bank).toContainText("fatura do cartão Inter em PDF");
  await expect(bank).not.toContainText("ainda não estão disponíveis");
  await expect(bank.getByRole("link", { name: "Importar extrato ou fatura do mês" })).toHaveAttribute("href", /^\/mes\/\d{4}-\d{2}\/importacao$/);
  await expect(bank.getByRole("button")).toHaveCount(0);
  await page.getByRole("radio", { name: /Relatório da B3/ }).check();
  await page.getByLabel("Mês do relatório").fill("10/2026");
  await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "relatorio.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha fictícia") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 posições e 2 movimentos lidos no relatório.");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByText("As datas dentro do relatório não batem com o mês informado.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Posições" })).toContainText("R$ 22.480,00");
  await expect(page.getByRole("table", { name: "Posições" })).toContainText("Valor não informado");
  expect(writes.filter((w) => w.path.includes("/confirm"))).toHaveLength(0);
  const confirm = page.getByRole("button", { name: "Importar o relatório de outubro" });
  await confirm.click();
  await expect(page.getByText("Confirme que o relatório é de outubro de 2026.")).toBeVisible();
  await page.getByLabel("O relatório é de outubro de 2026").check();
  await confirm.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Relatório de outubro importado.");
  const confirmWrite = writes.find((w) => w.path.startsWith("/investments/imports/b3/confirm"))!;
  expect(confirmWrite.path).toContain("month_confirmed=true");
  expect(confirmWrite.path).toContain(`preview_sha256=${"a".repeat(64)}`);
  expect(confirmWrite.path).toContain("account_id=5");
  await page.getByRole("button", { name: "Importar outro arquivo" }).click();
  await page.getByRole("radio", { name: /Arquivo da OKX/ }).check();
  await page.getByLabel("Arquivo CSV").setInputFiles({ name: "okx.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 movimentos lidos no arquivo da OKX.");
  // O airdrop aparece com o próprio nome, separado do rendimento.
  const movements = page.getByRole("region", { name: "Tabela de movimentos" });
  await expect(movements.getByRole("row").nth(1)).toContainText("Rendimento");
  await expect(movements.getByRole("row").nth(2)).toContainText("Airdrop");
  await expect(movements.getByRole("row").nth(2)).toContainText("Moeda de airdrop");
  await expect(page.getByText("Há movimentos sem valor em reais no arquivo.")).toBeVisible();
  await page.getByRole("button", { name: "Importar o arquivo da OKX" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arquivo da OKX importado.");
  await expect(page.getByText("12 movimentos no histórico da OKX para este arquivo.")).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  for (const report of [
    { parser: "b3-movimentacao-v1", years: [2026], period: "2026", precedence: "Os proventos do consolidado desses anos serão substituídos pelos deste relatório." },
    { parser: "b3-negociacao-v1", years: [2022, 2026], period: "2022 e 2026", precedence: "As liquidações de compras e vendas desses anos dão lugar às negociações deste relatório." },
  ]) {
    test(`regressão X-1: prévia anual ${report.parser} confirma anos e linhas pendentes (${theme})`, async ({ page }, info) => {
      const writes = await mockMoney(page);
      await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, theme } }));
      await page.route("**/api/investments/imports/b3/preview?**", (route) => route.fulfill({ json: {
        ...b3Preview, parser_version: report.parser, month: "2025-09", years: report.years,
        positions: [], prices: [], requires_confirmation: true,
        warnings: ["b3_asset_mapping_required", "b3_asset_ambiguous", "b3_right_ignored", "b3_future_ignored", "b3_liquidation_ignored"],
        skipped_rows: [
          { line: 6, code: "b3_asset_mapping_required" }, { line: 7, code: "b3_asset_ambiguous" },
          { line: 8, code: "b3_right_ignored" }, { line: 9, code: "b3_future_ignored" },
          { line: 10, code: "b3_liquidation_ignored" },
        ],
      } }));
      await page.goto("/dinheiro/importar");
      await page.getByLabel("Mês do relatório").fill("09/2025");
      await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "anual.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
      await page.getByRole("button", { name: "Ver a prévia" }).click();
      const confirm = page.getByRole("button", { name: `Substituir ${report.period}`, exact: true });
      await expect(confirm).toBeVisible();
      await expect(page.getByText(report.precedence, { exact: true })).toBeVisible();
      await expect(page.getByText("As posições mensais serão preservadas.", { exact: true })).toBeVisible();
      const skipped = page.getByRole("table", { name: "Linhas não importadas" });
      await expect(skipped.getByRole("row")).toHaveCount(6);
      await expect(skipped.getByRole("row").filter({ hasText: "Sem cadastro correspondente" })).toContainText("6");
      await expect(skipped.getByRole("row").filter({ hasText: "Mais de um cadastro" })).toContainText("7");
      await expect(skipped).toContainText("Direito ou recibo de subscrição");
      await expect(skipped).toContainText("Contrato futuro");
      await expect(skipped).toContainText("Liquidação já coberta pela Negociação");
      await expect(skipped.getByText(/Importe o consolidado mensal para cadastrar o ativo/)).toBeVisible();
      await expect(page.getByLabel("O relatório é de setembro de 2025")).toHaveCount(0);
      await confirm.click();
      const checkbox = page.getByRole("checkbox", { name: `Substituir os movimentos de ${report.period} nesta conta`, exact: true });
      await expect(checkbox).toBeFocused();
      expect(writes.filter((w) => w.path.includes("/confirm"))).toHaveLength(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`b3-anual-${report.parser}-${theme}.png`), fullPage: true });
      await checkbox.check();
      await confirm.click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Relatório de ${report.period} importado.`);
      const confirmed = writes.filter((w) => w.path.includes("/confirm"));
      expect(confirmed).toHaveLength(1);
      expect(confirmed[0].path).toContain(`preview_sha256=${"a".repeat(64)}`);
    });
  }
}

test("regressão X-1: nova prévia anual exige confirmar o alcance de novo", async ({ page }) => {
  const writes = await mockMoney(page);
  let year = 2026;
  await page.route("**/api/investments/imports/b3/preview?**", (route) => route.fulfill({ json: {
    ...b3Preview, parser_version: "b3-negociacao-v1", years: [year], positions: [], prices: [],
  } }));
  await page.route("**/api/investments/imports/b3/confirm?**", (route) => {
    writes.push({ method: "POST", path: route.request().url(), body: null });
    return route.fulfill({ headers: { "x-mock-status": "409" }, json: { code: "investment_preview_changed", message: "O arquivo ou os dados mudaram. Confira uma nova prévia." } });
  });
  await page.goto("/dinheiro/importar");
  await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "anual.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await page.getByRole("checkbox", { name: "Substituir os movimentos de 2026 nesta conta", exact: true }).check();
  await page.getByRole("button", { name: "Substituir 2026", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Confira uma nova prévia");
  year = 2027;
  await page.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.getByRole("checkbox", { name: "Substituir os movimentos de 2027 nesta conta", exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "Substituir 2027", exact: true }).click();
  await expect(page.getByText("Confirme a substituição dos movimentos de 2027 nesta conta.", { exact: true })).toBeVisible();
  expect(writes.filter((w) => w.path.includes("/confirm"))).toHaveLength(1);
});

test("lançamentos vazio: o OFX entra por Mês > Importação", async ({ page }) => {
  await mockMoney(page, { empty: true });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const empty = page.locator(".empty-state");
  await expect(empty).not.toContainText("ainda não está disponível");
  await expect(empty.getByRole("link", { name: "Importar o OFX do mês" })).toHaveAttribute("href", /^\/mes\/\d{4}-\d{2}\/importacao$/);
});

for (const screen of screens) {
  test(`${screen}: vazio, erro e desatualizado`, async ({ page }) => {
    await mockMoney(page, { empty: true });
    await page.goto(`/dinheiro/${screen}?mes=2026-10`);
    if (screen !== "importar") await expect(page.locator(".empty-state")).toBeVisible();
    else await expect(page.getByRole("region", { name: "Arquivo" })).toContainText("Cadastre a conta de investimento");
    expect(await page.locator("main").innerText()).not.toMatch(FORBIDDEN);
  });
}

for (const screen of screens.filter((item) => item !== "importar")) {
  test(`${screen}: erro sem dado e leitura desatualizada`, async ({ page }) => {
    // Uma rota só, com a falha ligada e desligada no lugar: trocar rotas com unrouteAll deixava
    // um pedido em voo cair no guard das fixtures ("Route is already handled").
    const options: { fail?: string } = { fail: "/money/" };
    await mockMoney(page, options);
    await page.goto(`/dinheiro/${screen}?mes=2026-10`);
    await expect(page.getByRole("alert")).toContainText("Não foi possível carregar");
    options.fail = undefined;
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    // O alerta some durante a carga; a leitura válida precisa terminar antes da nova falha.
    await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
    options.fail = "/money/";
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByRole("alert")).toContainText("desatualizad");
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("");
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const screen of screens) {
    test(`${screen}: acessibilidade, texto, rolagem e alvos no tema ${theme}`, async ({ page }, info) => {
      await mockMoney(page);
      await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, theme } }));
      await page.goto(`/dinheiro/${screen}?mes=2026-10`);
      await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/Carregando/);
      await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.locator("main").innerText()).not.toMatch(FORBIDDEN);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      if (info.project.name === "celular") {
        for (const element of await page.locator("main button:visible, main a:visible, main summary:visible, main select:visible, main input:visible").all()) {
          const box = await element.boundingBox();
          expect(box!.width).toBeGreaterThanOrEqual(44);
          expect(box!.height).toBeGreaterThanOrEqual(44);
        }
      }
      await page.screenshot({ path: info.outputPath(`dinheiro-${screen}-${theme}.png`), fullPage: true });
    });
  }
}

test("X-7: sugestão do modelo local só preenche o campo; salvar é com o botão da revisão", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "no celular o botão não existe: ver o teste de IA no celular");
  const writes = await mockMoney(page, { llm: true });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  await expect(queue).toContainText("Sugestão do modelo local: Restaurantes. Nada foi salvo.");
  expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  await expect(queue.getByLabel("Categoria")).toHaveValue("");
  await queue.getByRole("button", { name: "Usar Restaurantes" }).click();
  await expect(queue.getByLabel("Categoria")).toHaveValue("5");
  expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  await expect.poll(() => writes.filter((w) => w.method === "PATCH")).toHaveLength(1);
  expect(writes.find((w) => w.method === "PATCH")?.body).toMatchObject({ category_id: 5 });
});

test("X-7: sem o modelo local ligado não há botão de sugestão", async ({ page }) => {
  await mockMoney(page);
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
});

const pendingRows = (...names: string[]) => names.map((name, index) => ({ ...transactions().find((row) => row.id === 11)!, id: 21 + index, description_original: name, description_normalized: name }));

test("X-7: no layout de celular o botão de sugestão não aparece, mesmo com o modelo ligado", async ({ page }) => {
  await mockMoney(page, { llm: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const status = page.waitForResponse("**/api/money/category-suggestions/status");
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  await status;
  await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
});

test("X-7: falha do modelo aparece como alerta com ícone e diz o que fazer", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "o botão só existe no desktop");
  const writes = await mockMoney(page, { llm: true, suggest: "unavailable" });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  const alert = queue.getByRole("alert");
  await expect(alert).toHaveText("O modelo local não respondeu. Nada foi salvo. Confira se o Ollama está aberto e tente de novo.");
  await expect(alert.locator("svg")).toHaveCount(1);
  expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("X-7: a sugestão não desloca o campo nem as ações da fila", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "o botão só existe no desktop");
  await mockMoney(page, { llm: true });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await expect(queue.getByLabel("Categoria")).toBeVisible();
  // A troca da fonte após a primeira medida não é um deslocamento causado pela sugestão.
  await page.evaluate(() => document.fonts.ready);
  // Posição na página, não na janela: clicar em "Sugerir categoria" rola a tela quando a fila está
  // abaixo da dobra, e a rolagem mudaria as três caixas por igual sem que nada tenha se movido.
  const box = (locator: Locator) => locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + window.scrollX, y: y + window.scrollY, width, height };
  });
  const geometry = async () => ({
    field: await box(queue.getByLabel("Categoria")),
    review: await box(queue.getByRole("button", { name: "Marcar como revisado" })),
    ask: await box(queue.getByRole("button", { name: /Sugerir categoria|Pedindo sugestão/ })),
  });
  const before = await geometry();
  await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  await expect(queue.getByRole("button", { name: "Usar Restaurantes" })).toBeVisible();
  expect(await geometry()).toEqual(before);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("dinheiro-sugestao.png"), fullPage: true });
});

test("X-7: resposta atrasada de um lançamento não aparece nem é aceita no seguinte", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "o botão só existe no desktop");
  const writes = await mockMoney(page, { llm: true, rows: pendingRows("Compra A", "Compra B") });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let asked = 0;
  await page.route("**/api/money/transactions/*/suggest-category", async (route) => {
    asked += 1;
    await gate;
    await route.fulfill({ json: { category_id: 5, category_name: "Restaurantes" } });
  });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const queue = page.getByRole("region", { name: "Para revisar" });
  await expect(queue.getByRole("heading", { name: "Compra A" })).toBeVisible();
  await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  await expect.poll(() => asked).toBe(1);
  await queue.getByRole("button", { name: "Pular por agora" }).click();
  await expect(queue.getByRole("heading", { name: "Compra B" })).toBeVisible();
  release();
  await page.waitForTimeout(300);
  await expect(queue.getByRole("button", { name: "Usar Restaurantes" })).toHaveCount(0);
  await expect(queue).not.toContainText("Sugestão do modelo local");
  await expect(queue.getByRole("button", { name: "Sugerir categoria" })).toBeVisible();
  await expect(queue.getByLabel("Categoria")).toHaveValue("");
  expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
});
