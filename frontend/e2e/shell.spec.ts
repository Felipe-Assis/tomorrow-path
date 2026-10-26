import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Uma URL por rota do MVP (03 §7), com parâmetros sintéticos.
const ROTAS = [
  "/hoje", "/hoje/encerrar", "/semana", "/mes/2026-10",
  "/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/faturas/7", "/dinheiro/importar",
  "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites",
  "/tempo/agenda", "/tempo/tarefas", "/tempo/habitos",
  "/metas", "/metas/7", "/metas/areas", "/listas/7", "/salas", "/ajustes",
];

async function graves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((item) => item.impact === "serious" || item.impact === "critical").map((item) => item.id);
}

for (const tema of ["light", "dark"] as const) {
  test(`toda rota do MVP: estado vazio, axe e celular sem rolagem lateral (${tema})`, async ({ page }, info) => {
    test.setTimeout(120_000);
    // Noite só por escolha explícita: aqui a escolha lembrada (tp.theme) já está gravada.
    if (tema === "dark") await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
    for (const rota of ROTAS) {
      await page.goto(rota);
      if (rota === "/salas") {
        await expect(page.getByRole("article", { name: "Reading Room" })).toBeVisible();
        await expect(page.getByRole("article", { name: "Gaming Room" })).toBeVisible();
      } else await expect(page.locator(".empty-state"), rota).toBeVisible();
      await expect(page.locator("html"), rota).toHaveAttribute("data-theme", tema);
      expect(await graves(page), rota).toEqual([]);
      if (info.project.name !== "celular") continue;
      const largura = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(largura[0], `${rota}: rolagem horizontal`).toBeLessThanOrEqual(largura[1]);
      const pequenos = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")]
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
  await page.goto("/");
  await expect(page).toHaveURL(/\/hoje$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hoje" })).toBeVisible();
  await page.goto("/mes");
  await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
});

test("rota fora do MVP mostra o aviso e leva de volta ao Hoje", async ({ page }) => {
  await page.goto("/ano/2026");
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
    await expect(inferior.getByRole("link")).toHaveText(["Hoje", "Semana", "Mês"]);
    await expect(page.getByRole("navigation", { name: "Áreas e ajustes" }).getByRole("link"))
      .toHaveText(["Dinheiro", "Tempo", "Metas", "Salas", "Ajustes"]);
    return;
  }
  await expect(lateral).toBeVisible();
  await expect(inferior).toBeHidden();
  await expect(page.getByRole("list", { name: "Períodos" }).getByRole("link")).toHaveText(["Hoje1", "Semana2", "Mês3"]);
  expect((await lateral.boundingBox())!.width).toBe(232);
  await page.setViewportSize({ width: 1024, height: 768 });
  expect((await lateral.boundingBox())!.width).toBe(232);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(async () => (await lateral.boundingBox())!.width).toBe(84);
  await page.setViewportSize({ width: 719, height: 900 });
  await expect(lateral).toBeHidden();
  await expect(inferior).toBeVisible();
});

test("atalhos 1, 2 e 3 levam a Hoje, Semana e Mês, fora de campo de texto", async ({ page }) => {
  await page.goto("/hoje");
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/semana$/);
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/hoje$/);
  await page.keyboard.press("4");
  await expect(page).toHaveURL(/\/hoje$/);
  await page.evaluate(() => {
    const campo = document.createElement("input");
    campo.setAttribute("aria-label", "Campo de teste");
    document.querySelector("main")!.append(campo);
    campo.focus();
  });
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/\/hoje$/);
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
