import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
});

test("evolução separa o ativo do câmbio com fonte e data", async ({ page }, info) => {
  await page.route("**/api/quotes/evolution", route => route.fulfill({ json: {
    start: "2026-10-01", end: "2026-10-24", native_start: "200", native_end: "206",
    brl_start_cents: 100000, brl_end_cents: 101970, usd_pct: "3", brl_pct: "1.97", fx_pct: "-1",
    price_start_date: "2026-10-01", price_end_date: "2026-10-23", price_sources: ["tiingo"],
    fx_start_date: "2026-10-01", fx_end_date: "2026-10-23", fx_source: "ptax", estimated: true,
  } }));
  await page.goto("/dinheiro/investimentos");
  const block = page.locator("section").filter({ has: page.getByRole("heading", { name: "Em reais e em dólar", exact: true }) }).last();
  await expect(block).toContainText("Em reais, +1,97%. O ativo subiu 3%. O dólar caiu 1%.");
  await expect(block).toContainText("Em dólar, +3%.");
  await expect(block).toContainText("PTAX de venda de 01/10 a 23/10 · estimado");
  await block.screenshot({ path: info.outputPath("evolucao-cambio.png") });
  await page.route("**/api/quotes/evolution", route => route.fulfill({ json: { start: "2026-10-01", end: "2026-10-24", brl_pct: null } }));
  await page.reload();
  await expect(page.getByText("A evolução ainda está sem dado.", { exact: true })).toBeVisible();
});

test("evolução só com saldo em dólar mostra PTAX sem inventar fechamento", async ({ page }) => {
  await page.route("**/api/quotes/evolution", route => route.fulfill({ json: {
    start: "2026-10-01", end: "2026-10-25", native_start: "10", native_end: "10",
    brl_start_cents: 5000, brl_end_cents: 4950, usd_pct: "0", brl_pct: "-1", fx_pct: "-1",
    price_start_date: null, price_end_date: null, price_sources: [],
    fx_start_date: "2026-10-01", fx_end_date: "2026-10-23", fx_source: "ptax", estimated: true,
  } }));
  await page.goto("/dinheiro/investimentos");
  const block = page.getByRole("region", { name: "Em reais e em dólar", exact: true });
  await expect(block).toContainText("Em reais, -1%. O ativo não mudou. O dólar caiu 1%.");
  await expect(block).toContainText("PTAX de venda de 01/10 a 23/10 · estimado.");
  await expect(block).not.toContainText("fechamento");
});

test("carteira do dia, fontes, reserva e staking separados", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O que você guardou já rendeu R$ 10.684,72.");
  await expect(page.locator(".headline__sub")).toContainText("88.684,72");
  await expect(page.locator(".headline__sub")).toContainText("78.000,00");
  const reserve = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await expect(reserve).toContainText("60.000,00");
  await expect(reserve).toContainText("Ainda não está ligada aos investimentos.");
  await expect(page.getByRole("region", { name: "Cripto na OKX", exact: true })).toContainText("23,80");
  await expect(page.getByRole("region", { name: "Cripto na OKX", exact: true })).toContainText("214,60");
  await expect(page.getByText(/arquivo da B3, posição de 23\/10/).first()).toBeVisible();
  await expect(page.getByText(/à mão, 09\/09/).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true })).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\b(aporte|rentabilidade|recomendação|rebalancear|IR|DARF|ranking)\b|cotação ao vivo/i);
  await page.getByText("Ver em tabela", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText("65.800,00");
  await expect(page.getByRole("table")).toContainText("88.684,72");
});

for (const theme of ["light", "dark"] as const) {
  test(`acessibilidade, alvos e foco no tema ${theme}`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.goto("/dinheiro/investimentos");
    await expect(page.getByRole("button", { name: "Informar saldo", exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const element of info.project.name === "celular" ? await page.locator("main button:visible, main a:visible, main summary:visible").all() : []) {
      const box = await element.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: info.outputPath(`investimentos-${theme}.png`), fullPage: true });
    const open = page.getByRole("button", { name: "Informar saldo", exact: true });
    await open.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    const point = page.getByRole("button", { name: /Outubro de 2026/ });
    await point.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Setembro de 2026");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
  });
}

test("saldo em dólar valida, salva e devolve foco", async ({ page }) => {
  const writes: { path: string; body: unknown }[] = [];
  await page.route("**/api/investments/balance/manual", async route => { writes.push({ path: "balance", body: route.request().postDataJSON() }); await route.fulfill({ json: {} }); });
  await page.goto("/dinheiro/investimentos");
  const open = page.getByRole("button", { name: "Informar saldo", exact: true });
  await open.click();
  await page.getByLabel("Saldo em dólar").fill("6.x");
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByLabel("Saldo em dólar")).toHaveAttribute("aria-invalid", "true");
  expect(writes).toEqual([]);
  await page.getByLabel("Saldo em dólar").fill("2.486,30");
  await page.getByLabel("Data do saldo").fill("2026-10-24");
  await page.getByLabel("PTAX de venda").fill("5,0377");
  await page.getByLabel("Data da PTAX").fill("2026-10-23");
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(open).toBeFocused();
  expect(writes).toEqual([
    { path: "balance", body: { account_id: 2, asset_id: 7, as_of: "2026-10-24", value_native: "2486.30", fx_date: "2026-10-23", fx_rate: "5.0377", expected_revision: "a".repeat(64) } },
  ]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /invest|saldo|carteira/i.test(key)))).toEqual([]);
});

test("vazio e valores ausentes não inventam zero", async ({ page }) => {
  const data = portfolio();
  data.positions = []; data.summary.accounts = []; data.summary.total.vale_hoje_cents = null;
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Nenhum investimento informado", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Importar arquivo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Cadastre a conta internacional do Inter");
  await page.keyboard.press("Escape");
  data.positions = portfolio().positions; data.summary.accounts = portfolio().summary.accounts;
  data.summary.total.rendeu_cents = null;
  await page.reload();
  await expect(page.locator(".headline__sub")).toContainText("sem dado");
});

test("carregamento, falha e nova tentativa mantêm foco", async ({ page }) => {
  let release!: () => void;
  const barrier = new Promise<void>(resolve => { release = resolve; });
  // Resposta inválida simula falha de leitura sem produzir erro de transporte no console do Chromium.
  await page.route("**/api/investments/overview*", async route => { await barrier; await route.fulfill({ json: null }); });
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Carregando investimentos…", { exact: true })).toBeVisible();
  release();
  await expect(page.getByText("Não foi possível carregar os investimentos", { exact: true })).toBeVisible();
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.getByRole("button", { name: "Atualizar investimentos", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test("falha ao atualizar conserva os últimos números e suas datas", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: null }));
  const refresh = page.getByRole("button", { name: "Atualizar investimentos", exact: true });
  await refresh.click();
  await expect(page.getByText("Investimentos desatualizados", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10.684,72");
  await expect(page.getByText(/à mão, 09\/09/).first()).toBeVisible();
  await expect(refresh).toBeFocused();
});

test("trocar a conta não leva o saldo anterior para outra conta", async ({ page }) => {
  const data = portfolio();
  data.summary.accounts.push({ ...data.summary.accounts[1], account_id: 20, name: "Outra conta internacional" });
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await page.getByLabel("Conta", { exact: true }).selectOption("20");
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("");
  await expect(page.getByLabel("PTAX de venda")).toHaveValue("");
  await expect(page.getByLabel("Data do saldo")).toHaveValue(data.summary.as_of);
  await expect(page.getByLabel("Data da PTAX")).toHaveValue(data.summary.as_of);
  await page.getByLabel("Conta", { exact: true }).selectOption("2");
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("2480,00");
  await expect(page.getByLabel("PTAX de venda")).toHaveValue("5,0377");
});

test("conflito preserva rascunho sem anunciar PTAX salva", async ({ page }) => {
  // Como na captura de tarefas, simula o HTTP no fetch sem erro de recurso do Chromium.
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let first = true;
    window.fetch = async (input, init) => {
      if (first && input === "/api/investments/balance/manual" && init?.method === "PUT") {
        first = false;
        return new Response(JSON.stringify({ code: "revision_conflict", message: "O saldo ou a PTAX mudou em outra edição." }), { status: 409 });
      }
      return fetch(input, init);
    };
  });
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("O saldo ou a PTAX mudou em outra edição.");
  await expect(page.getByRole("alert")).not.toContainText("foi salva");
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("2480,00");
  await page.route("**/api/investments/balance/manual", route => route.fulfill({ json: {} }));
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("atualização em segundo plano não troca revisão do rascunho", async ({ page }) => {
  const data = portfolio();
  let submitted: { expected_revision: string } | undefined;
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.route("**/api/investments/balance/manual", async route => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ json: {} });
  });
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Informar saldo", exact: true }).click();
  await page.getByLabel("Saldo em dólar").fill("1.100,00");
  data.manual_balances[0].revision = "b".repeat(64);
  const refreshed = page.waitForResponse("**/api/investments/overview");
  await page.getByRole("button", { name: "Atualizar investimentos", exact: true }).evaluate((button: HTMLButtonElement) => button.click());
  await refreshed;
  await expect(page.getByLabel("Saldo em dólar")).toHaveValue("1.100,00");
  await page.getByRole("button", { name: "Salvar saldo", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(submitted?.expected_revision).toBe("a".repeat(64));
});

test("ausência usa frases completas na reserva, staking e detalhe", async ({ page }) => {
  const data = portfolio();
  data.staking.month_cents = data.staking.year_cents = null;
  data.summary.total.guardado_cents = data.summary.total.rendeu_cents = null;
  await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, reserve_target_cents: null } }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Ainda não há rendimento de staking neste mês.", { exact: true })).toBeVisible();
  await expect(page.getByText("Ainda não há rendimento de staking em 2026.", { exact: true })).toBeVisible();
  await expect(page.getByText("Valor alvo ainda não definido.", { exact: true })).toBeVisible();
  await page.locator(".headline__sub button").first().click();
  await expect(page.getByRole("dialog")).toContainText("Ainda não há dados para calcular o total guardado.");
  await expect(page.getByRole("dialog")).not.toContainText(";");
  await expect(page.getByRole("dialog")).not.toContainText("Guardado ao todo sem dado");
});

test("reserva explica ausência de vínculo sem dois-pontos", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  const reserve = page.getByRole("region", { name: "Reserva de emergência", exact: true });
  await expect(reserve).toContainText("Ainda não está ligada aos investimentos.");
  await expect(reserve).not.toContainText(":");
});

test("fontes manuais conservam os nomes das contas", async ({ page }) => {
  const data = portfolio();
  data.positions.forEach(position => { position.origin = "manual"; });
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  const sources = page.getByRole("region", { name: "De onde vêm os números", exact: true });
  await expect(sources.getByText(/B3 · à mão/)).toBeVisible();
  await expect(sources.getByText(/OKX · à mão/)).toBeVisible();
  await expect(sources.getByText(/Conta internacional do Inter · à mão/)).toBeVisible();
});

test("estado vazio tem só um botão primário", async ({ page }) => {
  const data = portfolio();
  data.positions = []; data.summary.accounts = [];
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  await expect(page.getByText("Nenhum investimento informado", { exact: true })).toBeVisible();
  await expect(page.locator("main .button--primary:visible")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Importar arquivo", exact: true })).toHaveClass(/button--primary/);
});

test("conta internacional usa o nome do Inter na explicação", async ({ page }) => {
  await page.goto("/dinheiro/investimentos");
  const account = page.getByRole("region", { name: "Conta internacional do Inter", exact: true });
  await expect(account).toContainText("O guardado vem dos reais enviados nas remessas.");
  await expect(page.locator("main")).not.toContainText("Custódia DriveWealth");
});

test("carteira mostra a origem do câmbio na conta e nas fontes", async ({ page }, info) => {
  const data = portfolio();
  data.positions[4].fx_price_source = "manual";
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
  await page.goto("/dinheiro/investimentos");
  const account = page.getByRole("region", { name: "Conta internacional do Inter", exact: true });
  const sources = page.getByRole("region", { name: "De onde vêm os números", exact: true });
  await expect(account.getByText("USD/BRL informado", { exact: true })).toBeVisible();
  await expect(account.getByText("R$ 5,0377", { exact: true })).toBeVisible();
  await expect(sources).toContainText("USD/BRL informado de 23/10");
  await account.screenshot({ path: info.outputPath("cambio-informado.png") });

  data.positions[4].fx_price_source = "bcb";
  await page.reload();
  const bcbLabel = "PTAX de venda (fonte declarada como Banco Central)";
  await expect(account.getByText(bcbLabel, { exact: true })).toBeVisible();
  await expect(sources).toContainText(`${bcbLabel} de 23/10`);
  await account.screenshot({ path: info.outputPath("cambio-bcb-declarado.png") });

  data.positions[4].fx_price_source = "okx";
  await page.reload();
  const okxLabel = "USD/BRL (fonte declarada como OKX)";
  await expect(account.getByText(okxLabel, { exact: true })).toBeVisible();
  await expect(sources).toContainText(`${okxLabel} de 23/10`);

  data.positions[4].fx_price_source = null;
  await page.reload();
  await expect(account.getByText("USD/BRL", { exact: true })).toBeVisible();
  await expect(sources).toContainText("USD/BRL de 23/10");
  await account.screenshot({ path: info.outputPath("cambio-sem-origem.png") });
});

for (const count of [0, 1, 2]) {
  test(`histórico explica quando há ${count} meses de valor`, async ({ page }) => {
    const data = portfolio();
    data.history.forEach((point, index) => { if (index < data.history.length - count) point.summary.total.vale_hoje_cents = null; });
    await page.route("**/api/investments/overview*", route => route.fulfill({ json: data }));
    await page.goto("/dinheiro/investimentos");
    const history = page.getByRole("region", { name: "Quanto valem os investimentos, mês a mês", exact: true });
    if (count < 2) {
      await expect(history).toContainText("O gráfico aparece a partir do segundo mês com posição.");
      await expect(history.getByRole("img")).toHaveCount(0);
      await expect(history.getByRole("list", { name: "Legenda" })).toHaveCount(0);
    } else {
      await expect(history.getByRole("img")).toBeVisible();
    }
    await history.getByText("Ver em tabela", { exact: true }).click();
    await expect(history.getByRole("table")).toBeVisible();
  });
}
