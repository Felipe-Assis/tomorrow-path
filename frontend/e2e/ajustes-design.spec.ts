import { test, expect } from "./fixtures";
import { settings as initial } from "../tests/settings-data";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-26T12:00:00Z"));
  let stored = { ...initial };
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      expect(expected_revision).toBe(stored.revision);
      stored = { ...stored, ...changes, revision: stored.revision + 1 };
    }
    await route.fulfill({ json: stored });
  });
});

test("vazio oferece acesso à importação de B3, Inter e OKX", async ({ page }) => {
  await page.goto("/ajustes");
  // O estado das fontes é a linha do cartão Integrações; a manchete do índice é só "Ajustes".
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
  await expect(page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Integrações", exact: true })).toHaveAccessibleDescription("Nenhum arquivo importado");
  await page.goto("/ajustes/integracoes");
  for (const [id, label, origin, title] of [
    ["b3", "Importar um arquivo da B3", "b3", "Relatórios da B3 e arquivos da OKX entram por aqui."],
    ["inter", "Importar um arquivo do Inter", "drivewealth", "O extrato da DriveWealth entra por aqui."],
    ["okx", "Importar um arquivo da OKX", "okx", "Relatórios da B3 e arquivos da OKX entram por aqui."],
  ]) {
    const source = page.locator(`#integration-${id}`);
    await expect(source).toContainText("Nenhum arquivo importado");
    const link = source.getByRole("link", { name: label });
    await expect(link).toHaveAttribute("href", `/dinheiro/importar?origem=${origin}`);
    await link.click();
    await expect(page).toHaveURL(`/dinheiro/importar?origem=${origin}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.goto("/ajustes/integracoes");
  }
});

test("fonte atrasada aparece no cartão de Integrações com ícone e ação para atualizar", async ({ page }) => {
  await page.route("**/api/settings", route => route.fulfill({ json: {
    ...initial,
    integrations: initial.integrations.map(item => item.name === "b3"
      ? { ...item, status: "atrasada", last_success_at: "2026-10-20T13:10:00Z" }
      : item.name === "inter" ? { ...item, status: "ok", last_success_at: "2026-10-26T11:00:00Z" } : item),
  } }));
  await page.goto("/ajustes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
  const card = page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Integrações", exact: true });
  await expect(card).toHaveAccessibleDescription("B3 não atualiza desde 20/10");
  await expect(page.locator(".ajustes-indice__item", { hasText: "Integrações" }).locator(".ajustes-indice__estado use")).toHaveAttribute("href", "#i-atencao");
  await card.click();
  await expect(page).toHaveURL(/\/ajustes\/integracoes$/);
  await expect(page.locator("#integration-b3").getByRole("link", { name: "Importar um arquivo da B3" })).toHaveAttribute("href", "/dinheiro/importar?origem=b3");
});

test("grupos segmentados indicam seleção com filete e peso nos dois temas", async ({ page }) => {
  const check = async (name: string) => {
    const group = page.getByRole("group", { name, exact: true });
    expect(await group.evaluate(el => el.tagName)).toBe("FIELDSET");
    await expect(group.locator("legend")).toHaveText(name);
    const selected = group.locator('[aria-pressed="true"]');
    await expect(selected).toHaveCount(1);
    await expect.poll(() => selected.evaluate(el => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600);
    await expect.poll(() => selected.evaluate(el => getComputedStyle(el).boxShadow)).toContain("inset");
  };
  for (const theme of ["Dia", "Noite"]) {
    await page.goto("/ajustes/aparencia");
    const option = page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(option).not.toHaveAttribute("aria-disabled", "true");
    for (const name of ["Tema", "Barra lateral", "Lado"]) await check(name);
    // A exportação tem a sua subpágina; o tema salvo vale lá também.
    await page.goto("/ajustes/exportar");
    await check("Formato da exportação");
  }
});

for (const [group, control] of [["Tema", "Noite"], ["Barra lateral", "Trilho"]]) {
  test(`salvar ${group} mantém foco e bloqueia envio duplicado`, async ({ page }) => {
    let release!: () => void;
    let started!: () => void;
    let writes = 0;
    const pending = new Promise<void>(resolve => { started = resolve; });
    const barrier = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/settings", async route => {
      if (route.request().method() !== "PATCH") return route.fallback();
      writes++;
      started();
      await barrier;
      return route.fallback();
    });
    await page.goto("/ajustes/aparencia");
    const button = page.getByRole("group", { name: group, exact: true }).getByRole("button", { name: control, exact: true });
    await button.focus();
    await page.keyboard.press("Enter");
    await pending;
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    release();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toBeFocused();
    expect(writes).toBe(1);
  });
}
