import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

// DD/D7, 24/10/2026 às 08:40: dados fictícios; o servidor usa banco descartável.
test("calendário mantém ciclo, vencimentos e detalhe acessíveis", async ({ page }, info) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10");
  await expect(page.getByRole("button", { name: "Vencimentos", exact: true })).toHaveAttribute("aria-pressed", "false");
  const grid = page.getByRole("table", { name: "Calendário de outubro de 2026" });
  await expect(grid.locator("button")).toHaveCount(31);
  await expect(grid.locator('[data-cycle="current"]')).toHaveCount(24);
  await expect(grid.locator('[data-cycle="next"]')).toHaveCount(7);
  await expect(page).toHaveTitle("Saídas de outubro por dia · TomorrowPath");
  const closing = grid.getByRole("button", { name: /^sábado, 24 de outubro/ });
  await closing.click();
  await expect(page.getByRole("region", { name: "Detalhe do dia" })).toContainText("01/11");
  if (info.project.name === "celular") {
    await expect(page.getByRole("dialog", { name: "Detalhe do dia" })).toBeVisible();
    await page.getByRole("button", { name: "Fechar detalhe" }).click();
    await expect(closing).toBeFocused();
  }
  await closing.press("Home");
  await expect(grid.getByRole("button", { name: /^segunda-feira, 19 de outubro/ })).toBeFocused();
  await expect(page).toHaveTitle(`${await page.locator("h1").textContent()} · TomorrowPath`);
  await page.keyboard.press("End");
  await expect(grid.getByRole("button", { name: /^domingo, 25 de outubro/ })).toBeFocused();
  await page.getByRole("button", { name: "Vencimentos", exact: true }).click();
  await expect(page.getByRole("region", { name: "Vencimentos do mês" })).toContainText("4.312,80");
  await expect(page).toHaveURL(/#vencimentos$/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Vencimentos", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (info.project.name === "celular") {
      const small = await page.locator("button, a[href], input, select, summary, [tabindex]:not([tabindex=\"-1\"])").evaluateAll((items) => items
        .filter((el) => el.checkVisibility() && el.getClientRects().length)
        .filter((el) => { const box = el.getBoundingClientRect(); return box.width < 44 || box.height < 44; })
        .map((el) => el.textContent));
      expect(small).toEqual([]);
    }
    await page.screenshot({ path: info.outputPath(`calendar-${theme}.png`), fullPage: true });
  }
});

function calendarFixture() {
  const amounts = [28000,8600,50473,6400,74590,48500,0,7640,31590,320000,46200,52280,57352,49847,28990,6890,58960,26500,24023,5999,18030,11111,25060];
  return {
    month: "2026-10", today: "2026-10-24", leading_empty: 3, trailing_empty: 1,
    total_spent_cents: 987035, pending_count: 4, basis: "posted_on", heat_cuts_cents: [10000,25000,50000,75000],
    fixed_bills: [
      { id: 1, name: "Aluguel e condomínio", day_of_month: 10, amount_cents: 320000, category_id: null, active: true, revision: 1 },
      { id: 2, name: "Conta de luz", day_of_month: 30, amount_cents: 28640, category_id: null, active: true, revision: 1 },
    ],
    cycles: [{ account_id: 1, name: "Nubank", starts_on: "2026-09-25", closes_on: "2026-10-24", due_on: "2026-11-01", next_closes_on: "2026-11-24", next_due_on: "2026-12-01", amount_cents: 431280, statement_status: "aberta" }],
    dues: [
      { date: "2026-10-01", name: "Fatura do Nubank", kind: "invoice", amount_cents: 396410, status: "paga", invoice_id: 1, provisional: false },
      { date: "2026-10-10", name: "Aluguel e condomínio", kind: "fixed", amount_cents: 320000, status: "paga", fixed_bill_id: 1 },
      { date: "2026-10-30", name: "Conta de luz", kind: "fixed", amount_cents: 28640, status: "em_aberto", fixed_bill_id: 2 },
      { date: "2026-11-01", name: "Fatura do Nubank", kind: "invoice", amount_cents: 431280, status: "em_aberto", invoice_id: 2, provisional: true },
    ],
    days: Array.from({ length: 31 }, (_, i) => ({
      date: `2026-10-${String(i + 1).padStart(2, "0")}`, spent_cents: amounts[i] ?? 0,
      variable_cents: i === 9 ? 0 : amounts[i] ?? 0, fixed_cents: i === 9 ? 320000 : 0,
      income_cents: 0, pending_cents: 0, heat: i === 9 || !amounts[i] ? 0 : 1 + [10000,25000,50000,75000].filter((cut) => amounts[i] > cut).length, entries: [],
    })),
  };
}

for (const [today, verb] of [["2026-10-23", "fecha em 24/10"], ["2026-10-24", "fecha hoje, no fim do dia"], ["2026-10-26", "fechou em 24/10"]]) {
  test(`fechamento usa a data atual ${today}`, async ({ page }) => {
    const data = { ...calendarFixture(), today, pending_count: 0 };
    await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: data }));
    await page.goto("/mes/2026-10");
    const card = page.getByRole("region", { name: "Fatura do cartão" });
    await expect(card).toContainText(verb);
    await page.getByRole("table", { name: "Calendário de outubro de 2026" }).getByRole("button", { name: /^sábado, 24 de outubro/ }).click();
    const detail = page.getByRole("region", { name: "Detalhe do dia" });
    await expect(detail).toContainText(verb);
    if (today > "2026-10-24") {
      await expect(card).not.toContainText("até agora");
      await expect(detail).not.toContainText("até agora");
    }
  });
}

test("revisar os lançamentos é a ação principal", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10");
  const card = page.getByRole("region", { name: "Fatura do cartão" });
  await expect(card.getByRole("heading", { level: 2 })).toHaveText("Faltam 4 lançamentos de outubro para revisar.");
  const review = card.getByRole("link", { name: "Revisar os 4 lançamentos" });
  await expect(review).toHaveClass(/button--primary/);
  await expect(card.getByRole("button", { name: "Adicionar conta fixa" })).not.toHaveClass(/button--primary/);
  await review.click();
  // A fila de revisão da 1.10 abre no mês e na situação do botão.
  await expect(page).toHaveURL(/\/dinheiro\/lancamentos\?mes=2026-10&estado=revisar$/);
});

test("gastos e vencimentos têm nomes acessíveis sem valor repetido", async ({ page }, info) => {
  const data = calendarFixture();
  data.days[9] = { ...data.days[9], spent_cents: 343450, variable_cents: 23450 };
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: data }));
  await page.goto("/mes/2026-10#vencimentos");
  const grid = page.getByRole("table", { name: "Calendário de outubro de 2026" });
  await expect(grid.getByRole("button", { name: /^sábado, 3 de outubro/ })).toHaveAccessibleName("sábado, 3 de outubro, saídas R$ 504,73");
  const day = grid.getByRole("button", { name: /^sábado, 10 de outubro/ });
  await expect(day).toHaveAccessibleName("sábado, 10 de outubro, saídas R$ 3.434,50, vencimento Aluguel e condomínio R$ 3.200,00");
  await expect(day.locator(".calendar__value--due use")).toHaveAttribute("href", "#i-cal-vencimento");
  if (info.project.name === "desktop") await expect(day.locator(".calendar__value--due svg")).toBeVisible();
});

test("ícones distinguem fechamento, conta fixa e vencimento da fatura", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10");
  const grid = page.getByRole("table", { name: "Calendário de outubro de 2026" });
  for (const [day, symbol] of [[24, "i-cal-fatura-fecha"], [30, "i-cal-vencimento"], [1, "i-dinheiro"]]) {
    const mark = grid.locator("button").nth(Number(day) - 1).locator(".calendar__marks use");
    await expect(mark).toHaveAttribute("href", `#${symbol}`);
    await expect(page.locator(`symbol#${symbol}`)).toHaveCount(1);
  }
  const legend = page.getByRole("list", { name: "Símbolos do calendário" });
  await expect(legend).toContainText("Fechamento da fatura");
  await expect(legend).toContainText("Conta fixa");
  await expect(legend).toContainText("Vencimento da fatura");
});

test("escala agrupa cortes iguais", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: { ...calendarFixture(), heat_cuts_cents: [12990, 35600, 78000, 78000] } }));
  await page.goto("/mes/2026-10");
  await expect(page.locator(".calendar__scale li").filter({ hasText: "até R$ 780" })).toHaveCount(1);
});

test("vencimentos mostram o estado por escrito", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10");
  const toggle = page.getByRole("button", { name: "Vencimentos", exact: true });
  await expect(page.locator(".calendar__controls").getByText("Desligado", { exact: true })).toBeVisible();
  await toggle.click();
  await expect(page.locator(".calendar__controls").getByText("Ligado", { exact: true })).toBeVisible();
});

test("conta desativada permite corrigir somente o pagamento histórico", async ({ page }) => {
  const data = calendarFixture();
  data.fixed_bills[0].active = false;
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: data }));
  let saved: unknown;
  await page.route("**/api/money/fixed-bills/1/links/2026-10", async (route) => {
    saved = route.request().postDataJSON();
    await route.fulfill({ json: data.fixed_bills[0] });
  });
  await page.goto("/mes/2026-10#vencimentos");
  await page.getByRole("button", { name: "Editar Aluguel e condomínio" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Desativar conta" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Salvar conta", exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel("Nome da conta")).toBeDisabled();
  await dialog.getByRole("button", { name: "Salvar vínculo do pagamento" }).click();
  await expect(dialog).toBeHidden();
  expect(saved).toEqual({ expected_revision: 1, transaction_id: null });
});

test("mês anterior ao cadastro permite mostrar o estado vazio", async ({ page }) => {
  const data = { ...calendarFixture(), cycles: [], dues: [], fixed_bills: [], pending_count: 0, total_spent_cents: 0, heat_cuts_cents: [],
    days: calendarFixture().days.map(day => ({ ...day, spent_cents: 0, variable_cents: 0, fixed_cents: 0, heat: 0 })) };
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: data }));
  await page.goto("/mes/2026-10#vencimentos");
  await expect(page.getByRole("heading", { name: "Nenhum lançamento em outubro" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Vencimentos do mês" })).toContainText("Nenhum vencimento neste mês.");
  await expect(page.getByRole("table", { name: "Calendário de outubro de 2026" })).not.toContainText("Conta fixa");
});

test("conta fixa pode ser cadastrada, editada e desativada na folha", async ({ page }, info) => {
  const billName = `Luz sintética ${info.project.name}`;
  await page.goto("/mes/2026-10#vencimentos");
  await page.getByRole("button", { name: "Adicionar conta fixa" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Nome da conta").fill(billName);
  await dialog.getByLabel("Dia do vencimento").fill("30");
  await dialog.getByLabel("Valor previsto (R$)").fill("1.60,00");
  await dialog.getByRole("button", { name: "Salvar conta" }).click();
  await expect(dialog.getByLabel("Valor previsto (R$)")).toBeFocused();
  await expect(dialog.getByText("Informe o valor em reais, como 1.600,00.")).toBeVisible();
  await dialog.getByLabel("Valor previsto (R$)").fill("1.600,00");
  await dialog.getByRole("button", { name: "Salvar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("region", { name: "Vencimentos do mês" })).toContainText(billName);
  await page.getByRole("button", { name: `Editar ${billName}` }).click();
  await expect(dialog.getByLabel("Pagamento de outubro de 2026")).toBeVisible();
  await expect(dialog.getByLabel("Valor previsto (R$)")).toHaveValue("1600,00");
  await dialog.getByLabel("Valor previsto (R$)").fill("290,00");
  await dialog.getByRole("button", { name: "Salvar conta" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: `Editar ${billName}` }).click();
  await dialog.getByRole("button", { name: "Desativar conta" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: `Editar ${billName}` })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Adicionar conta fixa" })).toBeFocused();
});

test("carregamento, erro e nova tentativa não inventam valores", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    const state = window as typeof window & { failCalendar?: () => void; recoverCalendar?: () => void };
    let intercept = true;
    window.fetch = (...args) => intercept && String(args[0]).includes("/calendar")
      ? new Promise<Response>((_resolve, reject) => { state.failCalendar = () => reject(new TypeError("Falha simulada")); })
      : original(...args);
    state.recoverCalendar = () => { intercept = false; };
  });
  await page.goto("/mes/2026-10");
  await expect(page.getByRole("status").filter({ hasText: "Carregando o calendário" })).toBeVisible();
  await page.evaluate(() => (window as typeof window & { failCalendar: () => void }).failCalendar());
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar o calendário");
  await page.evaluate(() => (window as typeof window & { recoverCalendar: () => void }).recoverCalendar());
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("table", { name: "Calendário de outubro de 2026" })).toBeVisible();
});

test("erro ao atualizar preserva a última consulta com aviso", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10#vencimentos");
  await expect(page.getByRole("region", { name: "Vencimentos do mês" })).toContainText("4.312,80");
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: null }));
  await page.getByRole("button", { name: "Atualizar calendário" }).click();
  await expect(page.getByRole("alert")).toContainText("Calendário desatualizado");
  await expect(page.getByRole("region", { name: "Vencimentos do mês" })).toContainText("4.312,80");
});

test("ligar vencimentos preserva o dia aberto pelo endereço", async ({ page }) => {
  await page.route("**/api/rituals/months/2026-10/calendar", (route) => route.fulfill({ json: calendarFixture() }));
  await page.goto("/mes/2026-10#d-2026-10-03");
  const day = page.getByRole("table", { name: "Calendário de outubro de 2026" }).getByRole("button", { name: /^sábado, 3 de outubro/ });
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Vencimentos", exact: true }).click();
  await expect(day).toHaveAttribute("aria-pressed", "true");
});
