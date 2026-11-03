// Dinheiro › Fatura (F-1). Roda no banco descartável do e2e com dados sintéticos criados pela API:
// cartão, categoria, fatura e lançamentos com nomes marcados pelo projeto e pela hora. Cada caso usa
// um mês próprio de 2024 por projeto, para o desktop e o celular não se cruzarem no mesmo banco.
// Não há API para criar compra parcelada (ela nasce na importação), então o caso da compra parcelada
// simula só as duas leituras e o PATCH; o PATCH real está no pytest.
import AxeBuilder from "@axe-core/playwright";
// Falha HTTP vira console.error no navegador; os casos de 409 ficam fora do guard.
import { test as plain, type Locator, type Page, type TestInfo } from "@playwright/test";
import type { components } from "../src/api/types";
import { expect, test } from "./fixtures";

type S = components["schemas"];
const headers = { "X-TomorrowPath": "1" };
const NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nb = (text: string) => text.replaceAll("R$ ", "R$ ");
const press = (info: TestInfo, target: Locator) => (info.project.name === "celular" ? target.tap() : target.click());

async function call<T>(page: Page, method: "post" | "patch", url: string, data: unknown, status = method === "post" ? 201 : 200): Promise<T> {
  const response = await page.request[method](url, { headers, data });
  expect(response.status(), `${url} ${response.status() === status ? "" : await response.text()}`).toBe(status);
  return response.json();
}

/** Um mês por caso e por projeto: slots 0 a 5 em 2024, 6 a 11 em 2023 (anos que nenhum outro e2e usa). */
function monthFor(info: TestInfo, slot: number): { month: string; name: string } {
  const number = (slot % 6) * 2 + (info.project.name === "celular" ? 2 : 1);
  return { month: `${slot < 6 ? 2024 : 2023}-${String(number).padStart(2, "0")}`, name: NAMES[number - 1] };
}

interface Seed { tag: string; month: string; name: string; owner: string; account: S["AccountOut"]; category: S["CategoryOut"]; invoice: S["InvoiceOut"]; items: S["TransactionOut"][] }

const nextMonthFirst = (month: string) => {
  const number = Number(month.slice(5));
  return number === 12 ? `${Number(month.slice(0, 4)) + 1}-01-01` : `${month.slice(0, 5)}${String(number + 1).padStart(2, "0")}-01`;
};

/** Cartão, categoria e fatura com o total impresso e os lançamentos dados; os primeiros `reviewed`
 *  ficam revisados (todos, por padrão). Sem dia de fechamento e de vencimento na conta, o cartão
 *  sintético não aparece no calendário de outros meses (shell.spec); a fatura recebe as datas direto. */
async function seed(page: Page, info: TestInfo, slot: number, informed: number | null, amounts: number[], reviewed = amounts.length): Promise<Seed> {
  const { month, name } = monthFor(info, slot);
  const tag = `${info.project.name}-${slot}-${Date.now().toString(36)}`;
  const owner = `Cartão ${tag}`;
  const account = await call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: owner, kind: "cartao", opening_date: "2024-01-01" });
  const category = await call<S["CategoryOut"]>(page, "post", "/api/money/categories", { name: `Lazer ${tag}`, type: "despesa" });
  const invoice = await call<S["InvoiceOut"]>(page, "post", "/api/money/invoices", {
    account_id: account.id, competence_month: month, informed_total_cents: informed, closes_on: `${month}-24`, due_on: nextMonthFirst(month),
  });
  const items: S["TransactionOut"][] = [];
  for (const [index, cents] of amounts.entries()) {
    const created = await call<S["TransactionCreated"]>(page, "post", "/api/money/transactions", {
      account_id: account.id, posted_on: `${month}-1${index}`, amount_cents: -cents, kind: "despesa",
      description: `COMPRA ${index + 1} ${tag}`, category_id: category.id, invoice_id: invoice.id,
    });
    items.push(index < reviewed
      ? await call<S["TransactionOut"]>(page, "patch", `/api/money/transactions/${created.transaction.id}`, { expected_revision: 1, review_state: "revisado" })
      : created.transaction);
  }
  // Cada lançamento novo muda a revisão da fatura (gatilho da 1.6): devolve a leitura atual.
  const current = await (await page.request.get(`/api/money/invoices/${invoice.id}`)).json() as S["InvoiceOut"];
  return { tag, month, name, owner, account, category, invoice: current, items };
}

/** Noite por escolha explícita: as preferências do banco confirmam o tema (como no mes.spec). */
async function night(page: Page) {
  await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
  await page.route("**/api/settings", async (route) => route.fulfill({ json: { ...await (await route.fetch()).json(), theme: "dark" } }));
}

const today = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(new Date());

async function layoutChecks(page: Page, info: TestInfo) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (info.project.name !== "celular") return;
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")]
      .filter((el) => el.checkVisibility() && el.getClientRects().length > 0)
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`));
  expect(small).toEqual([]);
}

/** No celular, as ações do próximo passo empilham na largura do cartão (MASTER inv. 16): devolve
 *  quanto falta a cada botão para a largura interna do cartão. */
async function shortActions(page: Page): Promise<number[]> {
  return page.locator(".invoice-next").evaluate((card) => {
    const style = getComputedStyle(card);
    const inner = card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return [...card.querySelectorAll(".next-step__actions .button")].map((button) => Math.round(inner - button.getBoundingClientRect().width));
  });
}

async function capture(page: Page, info: TestInfo, file: string) {
  // Capturas do relatório em 1280 (desktop) e 390 (celular).
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: info.outputPath(file), fullPage: true });
}

test("abre pelo fechamento, concilia a fatura que bate e o fechamento deixa de esperar por ela", async ({ page }, info) => {
  const data = await seed(page, info, 0, 15000, [10000, 5000]);
  const h1 = page.locator("h1");
  await page.goto(`/mes/${data.month}/fechamento`);
  const waiting = page.locator(".closing-pending li").filter({ hasText: `Fatura do ${data.owner} sem conciliar` });
  await expect(waiting).toBeVisible();
  await press(info, waiting.getByRole("link", { name: "Ver a fatura" }));
  await expect(page).toHaveURL(new RegExp(`/dinheiro/faturas/${data.invoice.id}$`));
  await expect(h1).toHaveText(`A fatura de ${data.name} bate com o total impresso.`);
  await expect(page.locator(".headline__kicker")).toHaveText(`Dinheiro · Fatura do ${data.owner} de ${data.name}`);
  await expect(page.locator(".headline__sub")).toHaveText(`Fecha 24/${data.month.slice(5)} · vence 01/${String(Number(data.month.slice(5)) + 1).padStart(2, "0")}`);
  await expect(page.locator(".invoice-next")).toContainText("Sem conciliar");
  const facts = page.locator(".invoice-facts");
  await expect(facts.locator("div").filter({ hasText: "Total impresso" }).locator("dd")).toHaveText(nb("R$ 150,00"));
  await expect(facts.locator("div").filter({ hasText: "Lançamentos ligados" }).locator("dd")).toHaveText(nb("R$ 150,00"));
  await expect(facts.locator("div").filter({ hasText: "Diferença" }).locator("dd")).toHaveText("Nenhuma");
  await expect(page.getByRole("table")).toContainText(`COMPRA 1 ${data.tag}`);
  await expect(page.getByRole("link", { name: "Voltar ao fechamento" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  if (info.project.name === "celular") expect(await shortActions(page)).toEqual([0, 0]);
  await capture(page, info, "fatura-sem-conciliar.png");
  if (info.project.name !== "celular") {
    // A 1280 px, "Restante" não fica sozinho numa linha dos Totais: "Pago" e "Restante" andam juntos.
    const tops = await facts.locator(":scope > div").evaluateAll((divs) => divs.map((div) => Math.round(div.getBoundingClientRect().top)));
    expect(tops.at(-2), "Pago e Restante na mesma linha").toBe(tops.at(-1));
  }

  await press(info, page.getByRole("button", { name: "Conciliar fatura" }));
  await expect(page.locator(".invoice-next .money-status")).toHaveText("Fatura conciliada.");
  await expect(h1).toHaveText(`Fatura de ${data.name} conciliada em ${today()}.`);
  await expect(page.locator(".invoice-next")).toContainText(`Conciliada em ${today()}`);
  await expect(page.getByRole("button", { name: "Conciliar fatura" })).toHaveCount(0);
  // O botão some ao conciliar: o foco vai para o passo seguinte, não para o <body> (MASTER inv. 17).
  await expect(page.getByRole("link", { name: "Voltar ao fechamento" })).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  if (info.project.name === "celular") expect(await shortActions(page)).toEqual([0, 0]);
  await capture(page, info, "fatura-conciliada.png");

  await press(info, page.getByRole("link", { name: "Voltar ao fechamento" }));
  await expect(page).toHaveURL(new RegExp(`/mes/${data.month}/fechamento$`));
  await expect(page.locator(".closing-next")).toBeVisible();
  await expect(page.locator(".closing-pending li").filter({ hasText: `Fatura do ${data.owner} sem conciliar` })).toHaveCount(0);
});

plain("fatura que não bate mostra a diferença em reais e mantém o botão; 409 de revisão recarrega e avisa", async ({ page }, info) => {
  const data = await seed(page, info, 1, 20000, [10000, 5000]);
  const h1 = page.locator("h1");
  await night(page);
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  await expect(h1).toHaveText(nb(`A fatura de ${data.name} tem diferença de R$ 50,00.`));
  const diff = page.locator(".invoice-facts div").filter({ hasText: "Diferença" });
  await expect(diff.locator("dd")).toHaveText(nb("R$ 50,00 a mais no total impresso"));
  const reconcile = page.getByRole("button", { name: "Conciliar fatura" });
  await press(info, reconcile);
  const alert = page.locator(".invoice-next").getByRole("alert");
  await expect(alert).toHaveText(nb("A soma dos lançamentos não bate com o total impresso. Diferença de R$ 50,00."));
  await expect(reconcile).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-diferenca-noite.png");

  // Outra aba acerta o total impresso: a revisão que a tela tem fica velha.
  await call(page, "patch", `/api/money/invoices/${data.invoice.id}`, { expected_revision: data.invoice.revision, informed_total_cents: 15000 });
  await press(info, reconcile);
  await expect(alert).toHaveText("A fatura mudou desde a última leitura. Os números foram recarregados: confira e tente de novo.");
  await expect(h1).toHaveText(`A fatura de ${data.name} bate com o total impresso.`);
  await press(info, reconcile);
  await expect(h1).toHaveText(`Fatura de ${data.name} conciliada em ${today()}.`);
  await expect(alert).toHaveCount(0);
});

test("mês fechado: a tela diz que está fechado e não oferece mudança", async ({ page }, info) => {
  const data = await seed(page, info, 2, 15000, [15000]);
  await page.route(`**/api/rituals/months/${data.month}`, async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, state: "fechado" } });
  });
  await night(page);
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  const Name = data.name[0].toUpperCase() + data.name.slice(1);
  const next = page.locator(".invoice-next");
  await expect(next.getByRole("heading", { level: 2 })).toHaveText(`${Name} está fechado`);
  await expect(next).toContainText("Reabra o mês no Fechamento para mudar a fatura.");
  await expect(next).toContainText("Sem conciliar");
  for (const name of ["Conciliar fatura", "Editar fatura", "Informar o total", /^Editar a compra/]) await expect(page.getByRole("button", { name })).toHaveCount(0);
  await expect(next.getByRole("link", { name: "Voltar ao fechamento" })).toHaveAttribute("href", `/mes/${data.month}/fechamento`);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-mes-fechado-noite.png");
});

test("sem total impresso, a tela pede o total; a folha da fatura recebe total e datas pelo mesmo PATCH", async ({ page }, info) => {
  const data = await seed(page, info, 5, null, [15000]);
  const h1 = page.locator("h1");
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  const next = page.locator(".invoice-next");
  await expect(h1).toHaveText(`Fatura de ${data.name} sem o total impresso.`);
  await expect(next).toContainText("A fatura está sem o total impresso. Informe o total para conciliar.");
  // O backend recusaria conciliar sem total: a primária é informar o total, e ela é a única.
  await expect(page.getByRole("button", { name: "Conciliar fatura" })).toHaveCount(0);
  await expect(next.locator(".button--primary")).toHaveText("Informar o total");
  await expect(next.locator(".button")).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-sem-total.png");

  await press(info, next.getByRole("button", { name: "Informar o total" }));
  const sheet = page.getByRole("dialog", { name: "Editar a fatura" });
  await expect(sheet.getByLabel("Total impresso")).toHaveValue("");
  await sheet.getByLabel("Total impresso").fill("150,00");
  await sheet.getByLabel("Vence em").fill(`${data.month}-20`);
  await sheet.getByLabel("Fecha em").fill(`${data.month}-25`);
  await press(info, sheet.getByRole("button", { name: "Salvar fatura" }));
  await expect(sheet.locator(".field__error")).toHaveText("O vencimento vem depois do fechamento.");
  await sheet.getByLabel("Fecha em").fill(`${data.month}-15`);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-folha-total.png");
  await press(info, sheet.getByRole("button", { name: "Salvar fatura" }));
  await expect(sheet).toBeHidden();
  await expect(next.locator(".money-status")).toHaveText("Fatura salva.");
  await expect(h1).toHaveText(`A fatura de ${data.name} bate com o total impresso.`);
  await expect(page.locator(".headline__sub")).toHaveText(`Fecha 15/${data.month.slice(5)} · vence 20/${data.month.slice(5)}`);
  await expect(page.locator(".invoice-facts div").filter({ hasText: "Total impresso" }).locator("dd")).toHaveText(nb("R$ 150,00"));
  // O botão que abriu a folha é o mesmo: com o total, "Informar o total" vira "Editar fatura" e o foco fica nele.
  await expect(next.getByRole("button", { name: "Editar fatura" })).toBeFocused();
  await expect(next.locator(".button--primary")).toHaveText("Conciliar fatura");
  await press(info, next.getByRole("button", { name: "Conciliar fatura" }));
  await expect(h1).toHaveText(`Fatura de ${data.name} conciliada em ${today()}.`);
});

test("com lançamento para revisar, a primária leva à revisão e não oferece conciliar", async ({ page }, info) => {
  const data = await seed(page, info, 8, 15000, [10000, 5000], 1);
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  const next = page.locator(".invoice-next");
  await expect(page.locator("h1")).toHaveText(`Falta 1 lançamento para revisar na fatura de ${data.name}.`);
  await expect(next.getByRole("heading", { level: 2 })).toHaveText("Revise o lançamento antes de conciliar");
  await expect(page.getByRole("button", { name: "Conciliar fatura" })).toHaveCount(0);
  await expect(next.locator(".button--primary")).toHaveText("Revisar o lançamento");
  await expect(next.locator(".button--primary")).toHaveAttribute("href", `/dinheiro/lancamentos?mes=${data.month}&estado=revisar&conta=${data.account.id}`);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-pendente.png");
});

plain("erro ao ler a fatura mostra o erro e tenta de novo; fatura inexistente mantém a navegação de Dinheiro", async ({ page }, info) => {
  const data = await seed(page, info, 6, 15000, [15000]);
  let fail = true;
  await page.route(`**/api/money/invoices/${data.invoice.id}`, async (route) => {
    if (fail) await route.fulfill({ status: 500, json: { detail: { code: "internal", message: "Falha." } } });
    else await route.fallback();
  });
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  const failure = page.getByRole("alert").filter({ hasText: "Não foi possível carregar a fatura" });
  await expect(failure).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Carregando a fatura" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-erro.png");
  fail = false;
  await press(info, failure.getByRole("button", { name: "Tentar de novo" }));
  await expect(page.locator("h1")).toHaveText(`A fatura de ${data.name} bate com o total impresso.`);
  await expect(failure).toHaveCount(0);

  await page.goto("/dinheiro/faturas/987654321");
  await expect(page.locator(".empty-state")).toContainText("Fatura não encontrada");
  await expect(page.getByRole("navigation", { name: "Telas de dinheiro" })).toBeVisible();
  await layoutChecks(page, info);
});

plain("falha ao ler parcelas ou compras não afirma que não há compra parcelada", async ({ page }, info) => {
  const data = await seed(page, info, 7, 15000, [15000]);
  const section = page.getByRole("region", { name: "Compras parceladas" });
  for (const failing of ["**/api/money/installment-purchases?*", "**/api/money/installments?*"]) {
    await page.route(failing, (route) => route.fulfill({ status: 503, json: { detail: { code: "unavailable", message: "Indisponível." } } }));
    await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
    await expect(page.locator("h1")).toHaveText(`A fatura de ${data.name} bate com o total impresso.`);
    await expect(page.getByRole("alert").filter({ hasText: "Não foi possível carregar a fatura" })).toBeVisible();
    await expect(section, failing).toContainText("Não foi possível carregar as compras parceladas.");
    await expect(section, failing).not.toContainText("Nenhuma compra parcelada nesta fatura.");
    await page.unroute(failing);
  }
  // Com as duas leituras certas, aí sim o vazio é afirmado.
  await page.reload();
  await expect(section).toContainText("Nenhuma compra parcelada nesta fatura.");
});

test("liga o estorno à compra, a categoria segue a compra, e desliga", async ({ page }, info) => {
  const { month } = monthFor(info, 3);
  const tag = `${info.project.name}-estorno-${Date.now().toString(36)}`;
  const account = await call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: `Cartão ${tag}`, kind: "cartao", opening_date: "2024-01-01" });
  const category = await call<S["CategoryOut"]>(page, "post", "/api/money/categories", { name: `Lazer ${tag}`, type: "despesa" });
  await call(page, "post", "/api/money/transactions", { account_id: account.id, posted_on: `${month}-05`, amount_cents: -8000, kind: "despesa", description: `COMPRA ${tag}`, category_id: category.id });
  await call(page, "post", "/api/money/transactions", { account_id: account.id, posted_on: `${month}-12`, amount_cents: 2000, kind: "estorno", description: `ESTORNO ${tag}` });
  await page.goto(`/dinheiro/lancamentos?mes=${month}&conta=${account.id}`);
  const row = page.getByRole("row").filter({ hasText: `ESTORNO ${tag}` });
  await expect(row).toContainText("Sem categoria");

  await press(info, row.getByRole("button", { name: `Revisar ESTORNO ${tag}` }));
  const sheet = page.getByRole("dialog", { name: `ESTORNO ${tag}` });
  await expect(sheet).toContainText("Ligue o estorno à compra original para ele seguir a categoria dela.");
  const choice = sheet.getByRole("group", { name: "Compra que o estorno desfaz" });
  // Abrir e cancelar a escolha não deixa o foco cair no <body> (MASTER inv. 17).
  await press(info, sheet.getByRole("button", { name: "Ligar à compra" }));
  await expect(choice.locator("legend")).toBeFocused();
  await press(info, choice.getByRole("button", { name: "Não ligar agora" }));
  await expect(sheet.getByRole("button", { name: "Ligar à compra" })).toBeFocused();
  await expect(sheet.getByLabel("Categoria")).toBeVisible();
  await press(info, sheet.getByRole("button", { name: "Ligar à compra" }));
  // Com a escolha aberta, ligar é a única primária: categoria e revisão esperam a escolha terminar.
  await expect(sheet.locator(".button--primary")).toHaveCount(1);
  await expect(sheet.getByLabel("Categoria", { exact: true })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: "Marcar como revisado" })).toHaveCount(0);
  await press(info, choice.getByRole("radio", { name: new RegExp(`COMPRA ${tag}`) }));
  await expect(choice.getByRole("status")).toHaveText(`O estorno passa a seguir a categoria da compra: Lazer ${tag}.`);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "lancamentos-ligar-estorno.png");
  await press(info, choice.getByRole("button", { name: "Ligar à compra" }));
  await expect(sheet).toBeHidden();
  await expect(page.locator(".stage .money-status")).toHaveText("Estorno ligado à compra.");
  await expect(row).toContainText(`Lazer ${tag}`);

  await press(info, row.getByRole("button", { name: `Revisar ESTORNO ${tag}` }));
  await expect(sheet).toContainText("O estorno segue a categoria da compra.");
  await expect(sheet).toContainText(nb(`Estorno ligado à compra COMPRA ${tag}, 05/${month.slice(5)}, R$ 80,00.`));
  // A linha já mostrava "Lazer": espera a nova leitura da lista antes de reabrir, senão a folha abre o lançamento velho.
  const reread = page.waitForResponse((response) => response.request().method() === "GET" && response.url().includes("/api/money/transactions?limit=100") && response.url().includes(`account_id=${account.id}`));
  await press(info, sheet.getByRole("button", { name: "Desligar da compra" }));
  await expect(sheet).toBeHidden();
  await expect(page.locator(".stage .money-status")).toHaveText("Estorno desligado da compra.");
  await reread;
  // Desligado, o estorno fica com a categoria que tinha e volta a aceitar outra.
  await expect(row).toContainText(`Lazer ${tag}`);
  await press(info, row.getByRole("button", { name: `Revisar ESTORNO ${tag}` }));
  await expect(sheet.getByLabel("Categoria")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Ligar à compra" })).toBeVisible();
});

test("o convite de ligar o IOF fica discreto sem compra estrangeira na conta e em destaque com ela", async ({ page }, info) => {
  const { month } = monthFor(info, 9);
  // A etiqueta não pode ter "IOF": a descrição com IOF já põe o convite em destaque.
  const tag = `${info.project.name}-pao-${Date.now().toString(36)}`;
  const account = await call<S["AccountOut"]>(page, "post", "/api/money/accounts", { name: `Cartão ${tag}`, kind: "cartao", opening_date: "2023-01-01" });
  await call(page, "post", "/api/money/transactions", { account_id: account.id, posted_on: `${month}-05`, amount_cents: -4200, kind: "despesa", description: `PADARIA ${tag}` });
  await call(page, "post", "/api/money/transactions", { account_id: account.id, posted_on: `${month}-08`, amount_cents: -3100, kind: "despesa", description: `MERCADO ${tag}` });
  const invite = "Se este lançamento é o IOF de uma compra internacional, ligue-o à compra.";
  await page.goto(`/dinheiro/lancamentos?mes=${month}&conta=${account.id}`);
  const row = page.getByRole("row").filter({ hasText: `PADARIA ${tag}` });
  const sheet = page.getByRole("dialog", { name: `PADARIA ${tag}` });
  await press(info, row.getByRole("button", { name: `Revisar PADARIA ${tag}` }));
  const quiet = sheet.getByRole("button", { name: "Ligar como IOF de uma compra" });
  await expect(quiet).toBeVisible();
  await expect(quiet).toHaveClass(/button--ghost/);
  await expect(sheet.getByText(invite)).toHaveCount(0);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "lancamentos-ligar-discreto.png");
  // O link discreto abre a mesma escolha, com o foco na legenda.
  await press(info, quiet);
  await expect(sheet.getByRole("group", { name: "Compra que pagou este IOF" }).locator("legend")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await call(page, "post", "/api/money/transactions", {
    account_id: account.id, posted_on: `${month}-10`, amount_cents: -10915, kind: "despesa", description: `STEAM ${tag}`,
    original_currency: "USD", original_minor_units: 1999, original_scale: 2,
  });
  await page.reload();
  await press(info, row.getByRole("button", { name: `Revisar PADARIA ${tag}` }));
  await expect(sheet.getByText(invite)).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Ligar à compra" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Ligar como IOF de uma compra" })).toHaveCount(0);
  await capture(page, info, "lancamentos-ligar-destaque.png");
});

test("edita uma compra parcelada da fatura", async ({ page }, info) => {
  const data = await seed(page, info, 4, 15790, [15790]);
  let purchase: S["PurchaseOut"] = {
    id: 9001, account_id: data.account.id, description: `LOJA PARCELADA ${data.tag}`, purchased_on: null, total_count: 10,
    total_cents: 157900, quality: "informado", first_month: data.month, cancelled_at: null, revision: 4,
  };
  const installment: S["InstallmentOut"] = {
    id: 501, purchase_id: 9001, number: 2, expected_month: data.month, expected_amount_cents: 15790, quality: "informado",
    state: "lancada", transaction_id: data.items[0].id, obligation_cents: 15790, committed_cents: 0, source: "realizado",
  };
  const sent: unknown[] = [];
  await page.route("**/api/money/installments?*", (route) => route.fulfill({ json: [installment] }));
  await page.route("**/api/money/installment-purchases**", async (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      sent.push(body);
      const changes = { ...body };
      delete changes.expected_revision;
      purchase = { ...purchase, ...changes, revision: purchase.revision + 1 };
      await route.fulfill({ json: purchase });
    } else await route.fulfill({ json: [purchase] });
  });
  await page.goto(`/dinheiro/faturas/${data.invoice.id}`);
  await expect(page.getByRole("table")).toContainText("Parcela 2 de 10");
  const list = page.getByRole("region", { name: "Compras parceladas" });
  await expect(list).toContainText(nb(`Parcela 2 de 10 · lançada · total R$ 1.579,00`));
  await press(info, page.getByRole("button", { name: `Editar a compra LOJA PARCELADA ${data.tag}` }));
  const sheet = page.getByRole("dialog", { name: `Editar LOJA PARCELADA ${data.tag}` });
  await sheet.getByLabel("Número de parcelas").fill("0");
  await press(info, sheet.getByRole("button", { name: "Salvar compra" }));
  await expect(sheet.locator(".field__error")).toHaveText("Use um número de 1 a 600.");
  await sheet.getByLabel("Número de parcelas").fill("12");
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await layoutChecks(page, info);
  await capture(page, info, "fatura-compra-parcelada.png");
  await press(info, sheet.getByRole("button", { name: "Salvar compra" }));
  await expect(sheet).toBeHidden();
  expect(sent).toEqual([{ expected_revision: 4, total_count: 12 }]);
  await expect(page.locator(".invoice-next .money-status")).toHaveText("Compra parcelada salva.");
  await expect(page.getByRole("table")).toContainText("Parcela 2 de 12");

  // Apagar o total e o mês da primeira parcela que existiam manda null, não some do PATCH.
  await press(info, page.getByRole("button", { name: `Editar a compra LOJA PARCELADA ${data.tag}` }));
  await sheet.getByLabel("Valor total").fill("");
  await sheet.getByLabel("Mês da primeira parcela").fill("");
  await press(info, sheet.getByRole("button", { name: "Salvar compra" }));
  await expect(sheet).toBeHidden();
  expect(sent[1]).toEqual({ expected_revision: 5, total_cents: null, first_month: null });
  await expect(list).toContainText("Parcela 2 de 12 · lançada");
  await expect(list).not.toContainText("total R$");
});
