// Áreas da vida (WP G-1). Os dois primeiros testes usam o servidor descartável, sem simulação; os nomes
// levam o projeto para os dois projetos (desktop e celular) não se cruzarem no mesmo banco.
// O último simula a API para provar os estados, o axe, os 390 px e os temas Dia e Noite.
import AxeBuilder from "@axe-core/playwright";
import { test as plain, type Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { settings } from "../tests/settings-data";

async function captureOptions(page: Page) {
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  const options = await dialog.getByLabel("Área da vida").locator("option").allTextContents();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  return options;
}

async function goalFormOptions(page: Page) {
  await page.goto("/metas");
  await page.getByRole("button", { name: /^(Nova meta|Criar uma meta)$/ }).first().click();
  const sheet = page.getByRole("dialog", { name: "Nova meta" });
  const options = await sheet.getByLabel("Área da vida").locator("option").allTextContents();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  return options;
}

test("criar, renomear, arquivar e reativar mudam as escolhas da captura e da meta", async ({ page }, info) => {
  const tag = info.project.name;
  const original = `Saúde ${tag}`;
  const renamed = `Saúde e sono ${tag}`;
  await page.goto("/metas");
  await page.getByRole("link", { name: "Ajustar as áreas da vida" }).click();
  await expect(page).toHaveURL(/\/metas\/areas$/);
  await expect(page).toHaveTitle("Áreas da vida · TomorrowPath");

  const name = page.getByLabel("Nome da nova área");
  await page.getByRole("button", { name: "Criar área" }).click();
  await expect(page.getByRole("alert")).toContainText("Escreva o nome da área");
  await name.fill(original);
  await page.getByRole("button", { name: "Criar área" }).click();
  await expect(page.getByRole("heading", { level: 3, name: original })).toBeVisible();
  await expect(name).toHaveValue("");

  // Nome igual sem caixa e acento: só aviso, o backend aceita.
  await name.fill(original.toUpperCase().replace("Ú", "U"));
  await expect(page.getByText(`Já existe uma área ativa chamada “${original}”.`)).toBeVisible();
  await name.fill("");

  await page.getByRole("button", { name: `Renomear ${original}` }).click();
  const field = page.getByLabel(`Novo nome de ${original}`);
  await expect(field).toBeFocused();
  await field.fill(renamed);
  await page.getByRole("button", { name: "Salvar o nome" }).click();
  await expect(page.getByRole("status").filter({ hasText: `agora se chama ${renamed}` })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: renamed })).toBeVisible();
  expect(await captureOptions(page)).toContain(renamed);

  await expect(page.getByText("Arquivar não apaga nada. A área some das escolhas de área; metas e tarefas continuam com ela.")).toBeVisible();
  await page.getByRole("button", { name: `Arquivar ${renamed}` }).click();
  await expect(page.getByRole("status").filter({ hasText: `${renamed} foi arquivada. Metas e tarefas continuam com ela.` })).toBeFocused();
  await expect(page.getByRole("heading", { level: 3, name: renamed })).toHaveCount(0);
  expect(await captureOptions(page)).not.toContain(renamed);
  expect(await goalFormOptions(page)).not.toContain(renamed);

  await page.goto("/metas/areas");
  await page.getByText(/^Arquivadas \(\d+\)$/).click();
  await page.getByRole("button", { name: `Reativar ${renamed}` }).click();
  await expect(page.getByRole("status").filter({ hasText: `${renamed} voltou para as escolhas de área.` })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: renamed })).toBeVisible();
  expect(await captureOptions(page)).toContain(renamed);
  expect(await goalFormOptions(page)).toContain(renamed);
});

// 409 de verdade: outra aba muda a área depois desta tela ler. Sem a fixture de console, porque o
// navegador registra a resposta 409 como erro de recurso.
plain("área mudada em outra aba: 409 avisa e a lista é relida", async ({ page, context, baseURL }, info) => {
  await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
  const name = `Estudo ${info.project.name}`;
  await page.goto("/metas/areas");
  await page.getByLabel("Nome da nova área").fill(name);
  await page.getByRole("button", { name: "Criar área" }).click();
  await expect(page.getByRole("heading", { level: 3, name })).toBeVisible();
  const areas: { id: number; name: string; revision: number }[] = await (await page.request.get("/api/goals/areas")).json();
  const area = areas.find((item) => item.name === name)!;
  const other = await page.request.patch(`/api/goals/areas/${area.id}`, {
    headers: { "X-TomorrowPath": "1", Origin: new URL(baseURL!).origin },
    data: { expected_revision: area.revision, name: `${name} (outra aba)` },
  });
  expect(other.status()).toBe(200);
  await page.getByRole("button", { name: `Arquivar ${name}` }).click();
  await expect(page.getByRole("status").filter({ hasText: "Esta área mudou em outra aba. A lista foi atualizada; confira e tente de novo." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: `${name} (outra aba)` })).toBeVisible();
  // Depois de reler, a mesma ação passa com a revisão nova.
  await page.getByRole("button", { name: `Arquivar ${name} (outra aba)` }).click();
  await expect(page.getByRole("status").filter({ hasText: "foi arquivada" })).toBeVisible();
});

const fake = [
  { id: 1, name: "Saúde", position: 0, archived: false, revision: 1 },
  { id: 2, name: "Estudo", position: 1, archived: false, revision: 1 },
  { id: 3, name: "Leituras de um nome bem comprido para ver a quebra no celular", position: 2, archived: false, revision: 1 },
  { id: 4, name: "Trabalho", position: 3, archived: true, revision: 2 },
];
const goals = [
  { id: 1, area_id: 1, state: "ativa" }, { id: 2, area_id: 1, state: "pausada" }, { id: 3, area_id: 2, state: "ativa" },
  { id: 4, area_id: 4, state: "ativa" },
];

async function graves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((item) => item.impact === "serious" || item.impact === "critical").map((item) => item.id);
}

async function smallTargets(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main a[href], main button, main input, main summary, main [tabindex]")]
      .filter((el) => el.checkVisibility() && el.getClientRects().length > 0)
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`));
}

for (const theme of ["light", "dark"] as const) {
  test(`estados, axe, 390 px e tema ${theme === "light" ? "Dia" : "Noite"}`, async ({ page }, info) => {
    test.setTimeout(90_000);
    // O erro é uma resposta inválida, sem status de erro, para o console ficar limpo (como em metas.spec.ts).
    let list: typeof fake | "erro" = fake;
    await page.route("**/api/goals", (route) => route.fulfill({ json: goals }));
    await page.route("**/api/goals/areas", (route) => list === "erro"
      ? route.fulfill({ json: null })
      : route.fulfill({ json: list }));
    // O tema salvo vem dos ajustes do servidor; Noite só por escolha explícita.
    await page.route("**/api/settings", (route) => route.fulfill({ json: { ...settings, theme } }));
    if (theme === "dark") await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
    await page.goto("/metas/areas");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("heading", { level: 3, name: "Saúde" })).toBeVisible();
    await expect(page.getByText("2 metas")).toBeVisible();
    await expect(page.getByText("1 meta", { exact: true })).toBeVisible();
    await expect(page.getByText("Nenhuma meta", { exact: true })).toBeVisible();
    await expect(page.locator("details.areas-archived")).not.toHaveAttribute("open");
    await page.getByText("Arquivadas (1)").click();
    await expect(page.getByRole("button", { name: "Reativar Trabalho" })).toBeVisible();
    await page.getByRole("button", { name: "Renomear Estudo" }).click();
    await page.getByLabel("Novo nome de Estudo").fill("saude");
    await expect(page.getByText("Já existe uma área ativa chamada “Saúde”.")).toBeVisible();
    expect(await graves(page)).toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.screenshot({ path: info.outputPath(`g1-areas-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Renomear Estudo" })).toBeFocused();
    if (info.project.name === "celular") {
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scroll).toBeLessThanOrEqual(client);
      expect(await smallTargets(page)).toEqual([]);
    }

    // Desatualizado: depois de arquivar, a releitura falha e a última lista continua na tela.
    await page.route("**/api/goals/areas/1", (route) => route.fulfill({ json: { ...fake[0], archived: true, revision: 2 } }));
    list = "erro";
    await page.getByRole("button", { name: "Arquivar Saúde" }).click();
    await expect(page.getByText("Não foi possível atualizar. Mostrando a última leitura.")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 3, name: "Estudo" })).toBeVisible();
    expect(await graves(page)).toEqual([]);

    // Erro sem leitura anterior: o estado de erro, sem número.
    await page.reload();
    await expect(page.getByRole("alert")).toContainText("Não foi possível carregar as áreas", { timeout: 15_000 });
    expect(await graves(page)).toEqual([]);

    list = [];
    await page.getByRole("button", { name: /Tentar de novo/ }).click();
    await expect(page.locator(".empty-state")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nenhuma área da vida ainda" })).toBeVisible();
    expect(await graves(page)).toEqual([]);
    await page.screenshot({ path: info.outputPath(`g1-areas-vazio-${theme}.png`), fullPage: true });
  });
}

async function mockAreas(page: Page) {
  await page.route("**/api/goals", (route) => route.fulfill({ json: goals }));
  await page.route("**/api/goals/areas", (route) => route.fulfill({ json: fake }));
}

test("renomear com nome vazio: o erro fica junto do campo, o foco não sai e o Esc cancela", async ({ page }, info) => {
  await mockAreas(page);
  // As capturas do relatório pedem 1280 no desktop (o projeto abre em 1440).
  if (info.project.name !== "celular") await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/metas/areas");
  await page.getByRole("button", { name: "Renomear Estudo" }).click();
  const field = page.getByLabel("Novo nome de Estudo");
  await field.fill("");
  await field.press("Enter");
  const error = page.locator(".areas-admin__rename").getByRole("alert");
  await expect(error).toHaveText("Escreva o novo nome da área.");
  await expect(error.locator("svg.icon")).toHaveCount(1);
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  // No desktop, o formulário de renomear para na mesma medida do formulário de criar.
  const width = async (selector: string) => (await page.locator(selector).boundingBox())!.width;
  expect(await width(".areas-admin__rename")).toBeLessThanOrEqual(await width(".areas-new") + 1);
  expect(await graves(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("areas-renomear-vazio-dia.png"), fullPage: true });
  await page.evaluate(() => document.documentElement.dataset.theme = "dark");
  expect(await graves(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("areas-renomear-vazio-noite.png"), fullPage: true });
  await page.evaluate(() => document.documentElement.dataset.theme = "light");
  if (info.project.name === "celular") {
    const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(scroll).toBeLessThanOrEqual(client);
    expect(await smallTargets(page)).toEqual([]);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Renomear Estudo" })).toBeFocused();
  await expect(field).toHaveCount(0);
  // Reabrir começa sem o erro anterior.
  await page.getByRole("button", { name: "Renomear Estudo" }).click();
  await expect(page.locator(".areas-admin__rename").getByRole("alert")).toHaveCount(0);
});

// A resposta 409 vira erro de recurso no console: fora da fixture que exige console limpo.
plain("o aviso de erro da área traz o ícone de atenção, além do texto", async ({ page, context, baseURL }) => {
  await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
  await mockAreas(page);
  await page.route("**/api/goals/areas/2", (route) => route.fulfill({ status: 409, json: { detail: { code: "revision_conflict", message: "Mudou." } } }));
  await page.goto("/metas/areas");
  await page.getByRole("button", { name: "Renomear Estudo" }).click();
  await page.getByLabel("Novo nome de Estudo").fill("Estudos");
  await page.getByLabel("Novo nome de Estudo").press("Enter");
  const message = page.locator(".areas-message");
  await expect(message).toHaveText("Esta área mudou em outra aba. A lista foi atualizada; confira e tente de novo.");
  await expect(message.locator("svg.icon")).toHaveCount(1);
});
