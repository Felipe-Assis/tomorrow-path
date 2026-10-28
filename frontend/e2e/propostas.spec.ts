import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const proposal = {
  id: "a".repeat(32), digest: "b".repeat(64), tipo: "tarefa",
  titulo: "Tarefa proposta sintética", resumo: ["28/10/2026 · 30 min", "Estudo"], quantidade: 1,
};

for (const theme of ["light", "dark"]) {
  test(`Proposta do Claude só aplica por toque (${theme})`, async ({ page }, info) => {
    let decided = false;
    let changes = 0;
    const settings = await (await page.request.get("/api/settings")).json();
    await page.route("**/api/settings", route => route.fulfill({ json: { ...settings, theme } }));
    await page.route("**/api/review-proposals?*", route => route.fulfill({ json: decided ? [] : [proposal] }));
    await page.route(`**/api/review-proposals/${proposal.id}/apply`, async route => {
      changes++;
      expect(route.request().postDataJSON()).toEqual({ digest: proposal.digest });
      decided = true;
      await route.fulfill({ json: { status: "aplicada" } });
    });
    await page.goto("/tempo/tarefas");
    const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
    await expect(section).toContainText(proposal.titulo);
    await expect(section).toContainText("Só muda seus dados quando você aplica.");
    expect(changes).toBe(0);
    expect((await new AxeBuilder({ page }).include(".propostas").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const button of await section.getByRole("button").all()) {
        const box = await button.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
    }
    await section.screenshot({ path: info.outputPath(`proposta-${theme}.png`) });
    await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Proposta aplicada." })).toBeVisible();
    await expect(section.getByRole("button", { name: "Aplicar proposta", exact: true })).toHaveCount(0);
    expect(changes).toBe(1);
    await page.reload();
    await expect(section).toHaveCount(0);
  });
}

test("Categoria aparece só no mês da proposta e pode ser descartada", async ({ page }) => {
  let discarded = false;
  let applied = 0;
  await page.route("**/api/review-proposals?*", route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("kind")).toBe("categoria");
    return route.fulfill({ json: !discarded && url.searchParams.get("month") === "2026-10" ? [{ ...proposal, tipo: "categoria", titulo: "Lazer", resumo: ["STEAMGAMES.COM", "1 lançamento sem categoria"] }] : [] });
  });
  await page.route(`**/api/review-proposals/${proposal.id}/*`, route => {
    if (route.request().url().endsWith("/apply")) applied++;
    discarded = true;
    return route.fulfill({ json: { status: "descartada" } });
  });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(section).toContainText("STEAMGAMES.COM");
  await section.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Proposta descartada." })).toBeVisible();
  expect(applied).toBe(0);
});

test("Etapas aparecem na meta correspondente e preservam o resumo antes do toque", async ({ page, request }) => {
  const headers = { "X-TomorrowPath": "1" };
  const areaResponse = await request.post("/api/goals/areas", { headers, data: { name: "Estudo sintético" } });
  const area = await areaResponse.json();
  const goalResponse = await request.post("/api/goals", { headers, data: { title: "Curso sintético", area_id: area.id, unit: "item", target: "5", initial_value: "0", start_date: "2026-10-01", remaining_minutes: 120 } });
  const goal = await goalResponse.json();
  let changes = 0;
  await page.route("**/api/review-proposals?*", route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("goal_id")).toBe(String(goal.id));
    expect(url.searchParams.get("kind")).toBe("partes_da_meta");
    return route.fulfill({ json: changes ? [] : [{ ...proposal, tipo: "partes_da_meta", titulo: "Curso sintético", resumo: ["Etapa proposta · 3 item · 01/11/2026"] }] });
  });
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, route => {
    changes++;
    return route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto(`/metas/${goal.id}`);
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(section).toContainText("Etapa proposta");
  expect(changes).toBe(0);
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});

test("Falha de rede mantém a proposta e exige atualizar antes de tentar novamente", async ({ page }) => {
  await page.addInitScript(({ id }) => {
    const original = window.fetch.bind(window);
    let failed = false;
    window.fetch = async (input, init) => {
      if (!failed && String(input).endsWith(`/api/review-proposals/${id}/apply`)) {
        failed = true;
        throw new Error("PRIVATE_SENTINEL");
      }
      return original(input, init);
    };
  }, { id: proposal.id });
  let changes = 0;
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: changes ? [] : [proposal] }));
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, route => {
    changes++;
    return route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto("/tempo/tarefas");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Não foi possível falar com o servidor local.");
  await expect(section).not.toContainText("PRIVATE_SENTINEL");
  await expect(section.getByRole("button", { name: "Aplicar proposta", exact: true })).toBeDisabled();
  expect(changes).toBe(0);
  await section.getByRole("button", { name: "Atualizar propostas", exact: true }).click();
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});

test("Clique repetido durante a aplicação envia uma única confirmação", async ({ page }) => {
  let changes = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: changes ? [] : [proposal] }));
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, async route => {
    changes++;
    await pending;
    await route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto("/tempo/tarefas");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  const button = section.getByRole("button", { name: "Aplicar proposta", exact: true });
  await button.click();
  await expect(button).toBeDisabled();
  await button.evaluate(element => (element as HTMLButtonElement).click());
  await expect.poll(() => changes).toBe(1);
  release();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});
