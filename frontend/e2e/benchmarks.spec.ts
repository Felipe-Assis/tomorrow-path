import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { portfolio, investmentSettings } from "./investimentos-data";

const comparison = {
  start: "2025-10-24", end: "2026-10-24", cash_flows_since: "2021-01-01",
  cdi_cents: 8995179, ipca_cents: 8110354, current_cents: 8868472,
  cdi_as_of: "2026-10-23", ipca_as_of: "2026-09-01", time_weighted_pct: "4.5",
  time_weighted_approximate: true, photo_dates: ["2025-10-24", "2026-06-30", "2026-10-24"],
  estimated: false, reason: null, source: "Banco Central · SGS 12 e 433",
};
const settings = { enabled: true, sources: [
  { name: "sgs_cdi", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null, position_as_of: "2026-10-22" },
  { name: "sgs_ipca", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: null, position_as_of: "2026-09-01" },
] };

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  await page.route("**/api/settings", route => route.fulfill({ json: investmentSettings }));
  await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: comparison }));
  await page.route("**/api/investments/benchmarks/settings", route => route.fulfill({ json: settings }));
});

for (const theme of ["light", "dark"] as const) {
  test(`comparação com datas e percentual apenas no detalhe, tema ${theme}`, async ({ page }, info) => {
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.goto("/dinheiro/investimentos");
    await expect(page.getByText("Percentual ponderado pelo tempo", { exact: true })).toHaveCount(0);
    const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
    await expect(card).toContainText("Se tivesse ficado no CDI");
    await expect(card).toContainText("89.951,79");
    await expect(card).toContainText("R$ 1.267,07 abaixo do CDI");
    await expect(card).toContainText("R$ 7.581,18 acima da inflação");
    await expect(card).toContainText("setembro de 2026");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`cartao-${theme}.png`), fullPage: true });
    const opener = page.getByRole("button", { name: "Ver o percentual ponderado pelo tempo", exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("4,5% · aproximado");
    await expect(dialog).toContainText("30/06");
    await expect(dialog).toContainText("De 24/10/2025 a 24/10/2026");
    await expect(dialog).not.toContainText(/foto|interpolação diária/i);
    await expect(dialog.locator(".investments__source")).toHaveCount(1);
    await expect(dialog).not.toContainText("Guardado, corrigido pela inflação");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (info.project.name === "celular") for (const element of await dialog.getByRole("button").all()) {
      const box = await element.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: info.outputPath(`comparacao-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
  });
}

for (const theme of ["light", "dark"] as const) {
test(`comparação sem dados explica o próximo passo, tema ${theme}`, async ({ page }, info) => {
  await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: { ...comparison, cdi_cents: null, ipca_cents: null, time_weighted_pct: null, estimated: true, reason: "historico_incompleto" } }));
  await page.goto("/dinheiro/investimentos");
  const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
  await expect(card).toContainText("A comparação ainda está sem dado.");
  await expect(card).toContainText("Falta o histórico");
  await expect(card).toContainText("depois de importar");
  await expect(card.getByRole("link", { name: "Ver as cotações" })).toBeVisible();
  await expect(card).not.toContainText(/R\$ 0,00|Mostrando os últimos dados|CDI até|IPCA até|O mesmo dinheiro|23\/10|2026/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`sem-dado-${theme}.png`), fullPage: true });
});

test(`fonte SGS distingue falha de rede, configuração e atualização, tema ${theme}`, async ({ page }, info) => {
  let enabled = true;
  let fresh = false;
  await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
  await page.route("**/api/investments/benchmarks/settings", async route => {
    if (route.request().method() === "PATCH") enabled = route.request().postDataJSON().enabled;
    await route.fulfill({ json: { ...settings, enabled } });
  });
  await page.route("**/api/investments/benchmarks/refresh", route => route.fulfill({ json: { ...settings, enabled, sources: settings.sources.map(source => ({ ...source, status: fresh ? "ok" : "atrasada" })) } }));
  await page.goto("/ajustes#cotacoes");
  const block = page.getByRole("region", { name: "CDI e inflação", exact: true });
  await expect(block).toContainText("Sem atualização desde 23/10");
  await expect(block).toContainText("setembro de 2026");
  await block.getByRole("button", { name: "Atualizar CDI e inflação", exact: true }).click();
  await expect(block.getByRole("status")).toContainText("Não foi possível atualizar. A última leitura foi mantida.");
  await expect(block).not.toContainText("CDI e inflação atualizados.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath(`ajustes-${theme}.png`), fullPage: true });
  await block.getByRole("button", { name: "Desligar CDI e inflação", exact: true }).click();
  await expect(block.getByRole("button", { name: "Ligar CDI e inflação", exact: true })).toBeVisible();
  await expect(block.getByRole("status")).toHaveText("Configuração salva.");
  expect(enabled).toBe(false);
  await block.getByRole("button", { name: "Ligar CDI e inflação", exact: true }).click();
  fresh = true;
  await block.getByRole("button", { name: "Atualizar CDI e inflação", exact: true }).click();
  await expect(block.getByRole("status")).toHaveText("CDI e inflação atualizados.");
});
}

test("sem movimentos não oferece o percentual ponderado pelo tempo", async ({ page }) => {
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: {
    ...comparison, cash_flows_since: null, current_cents: 110000,
    cdi_cents: null, ipca_cents: null, cdi_as_of: null, ipca_as_of: null,
    time_weighted_pct: null, time_weighted_approximate: false, photo_dates: [],
    reason: "sem_movimentacao",
  } }));
  await page.goto("/dinheiro/investimentos");
  const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
  await expect(card).toContainText("Faltam as entradas e retiradas.");
  await expect(card.getByRole("button", { name: "Ver o percentual ponderado pelo tempo", exact: true })).toHaveCount(0);
  await expect(card).not.toContainText(/10%|R\$ 0,00/);
});

test("comparação mostra ganho, perda e igualdade sem depender de cor", async ({ page }) => {
  let current = 9119179;
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: { ...comparison, current_cents: current } }));
  await page.goto("/dinheiro/investimentos");
  const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
  await expect(card).toContainText("R$ 1.240,00 acima do CDI");
  current = 8000000;
  await page.reload();
  await expect(card).toContainText("R$ 1.103,54 abaixo da inflação");
  current = comparison.cdi_cents;
  await page.reload();
  await expect(card).toContainText("Igual ao CDI");
});

test("inflação ausente não mostra a data da série nem inventa um veredito", async ({ page }) => {
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: { ...comparison, ipca_cents: null, estimated: true } }));
  await page.goto("/dinheiro/investimentos");
  const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
  await expect(card).toContainText("R$ 1.267,07 abaixo do CDI");
  await expect(card).toContainText("Faltam as taxas da inflação");
  await expect(card).toContainText("depois de atualizar as cotações");
  await expect(card).toContainText("Mostrando os últimos dados");
  await expect(card).not.toContainText(/IPCA até|acima da inflação|abaixo da inflação/);
});

test("percentual ausente explica o que falta e quando aparece", async ({ page }) => {
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: { ...comparison, time_weighted_pct: null, photo_dates: [] } }));
  await page.goto("/dinheiro/investimentos");
  await page.getByRole("button", { name: "Ver o percentual ponderado pelo tempo", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("sem dado");
  await expect(dialog).toContainText("Faltam posições registradas");
  await expect(dialog).toContainText("quando esse histórico estiver completo");
  await expect(dialog).not.toContainText(/foto|interpolação|2026|aproximado/);
});

test("comparação carrega e permite tentar de novo depois de falha", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await fetch(input, init);
      return response.headers.get("x-mock-status") === "503"
        ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
        : response;
    };
  });
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/investments/benchmarks", async route => {
    await waiting;
    await route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível" } });
  });
  await page.goto("/dinheiro/investimentos");
  const card = page.getByRole("region", { name: "Comparado com o CDI e a inflação", exact: true });
  await expect(card.getByRole("status")).toHaveText("Carregando comparação…");
  release();
  await expect(card.getByRole("alert")).toContainText("Não foi possível atualizar a comparação.");
  await expect(card).not.toContainText("Mostrando a última leitura");
  await page.route("**/api/investments/benchmarks", route => route.fulfill({ json: comparison }));
  await card.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  await expect(card).toContainText("R$ 1.267,07 abaixo do CDI");
});
