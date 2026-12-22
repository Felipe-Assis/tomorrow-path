import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Segura o código de uma tela sob demanda até o teste liberar.
async function segura(page: Page, asset: RegExp) {
  let solta = () => {};
  const presa = new Promise<void>((resolve) => { solta = resolve; });
  await page.route(asset, async (route) => { await presa; await route.continue(); });
  return solta;
}

test("a Semana que termina de carregar não fecha o Anotar aberto durante a espera", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
    await expect(gatilho).toBeVisible();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    // O endereço já mudou, mas o Hoje continua na tela: o botão usado aqui sai junto com ele.
    await expect(page.locator(".headline__action")).toBeVisible();
    await gatilho.click();
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    const campo = folha.getByLabel("Tarefa", { exact: true });
    await campo.fill("Rascunho fictício da Semana");
    await folha.getByRole("button", { name: "Amanhã", exact: true }).click();
    await campo.focus();

    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(folha).toBeVisible();
    await expect(campo).toHaveValue("Rascunho fictício da Semana");
    await expect(folha.getByRole("button", { name: "Amanhã", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(campo).toBeFocused();

    // Fechar descarta o rascunho e leva o foco ao Anotar da tela nova.
    await page.keyboard.press("Escape");
    await expect(folha).not.toBeVisible();
    await expect(gatilho).toBeFocused();
    await gatilho.click();
    await expect(campo).toHaveValue("");

    // Com a tela já no lugar, sair dela continua fechando a folha.
    await campo.fill("Rascunho que some ao voltar");
    await page.goBack();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(folha).not.toBeVisible();
    await gatilho.click();
    await expect(campo).toHaveValue("");
  } finally {
    solta();
  }
});

test("o Mês que termina de carregar não fecha o Anotar aberto pelo atalho durante a espera", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Calendario-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    await expect(page.locator(".headline__action")).toBeVisible();
    const mes = page.getByRole("link", { name: "Mês", exact: true }).filter({ visible: true }).first();
    await mes.click();
    await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
    // O redirecionamento de /mes já desmontou o Hoje, e o calendário ainda não chegou.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
    await expect(mes).toBeFocused();
    await page.keyboard.press("n");
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    const campo = folha.getByLabel("Tarefa", { exact: true });
    await expect(campo).toBeFocused();
    await page.keyboard.insertText("Rascunho fictício do Mês");

    solta();
    await expect(page.locator(".calendar__controls")).toBeVisible();
    await expect(folha).toBeVisible();
    await expect(campo).toHaveValue("Rascunho fictício do Mês");
    await expect(campo).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(folha).not.toBeVisible();
    await expect(mes).toBeFocused();
  } finally {
    solta();
  }
});

test("a confirmação de quem guardou durante a espera não segue para a tela que chega", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.route("**/api/time/tasks", (route) => route.request().method() === "POST"
      ? route.fulfill({ status: 201, json: {} }) : route.continue());
    await page.goto("/hoje");
    const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
    await expect(gatilho).toBeVisible();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await gatilho.click();
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    await folha.getByLabel("Tarefa", { exact: true }).fill("Tarefa fictícia da espera");
    await folha.getByRole("button", { name: "Guardar tarefa" }).click();
    const aviso = page.locator(".quick-capture__bar [role=status]");
    await expect(aviso).toHaveText("Tarefa guardada.");
    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(aviso).toHaveText("");
  } finally {
    solta();
  }
});
