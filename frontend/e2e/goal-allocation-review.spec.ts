// Regressões da revisão X-13; só dados sintéticos no banco descartável do Playwright.
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { investmentSettings, portfolio } from "./investimentos-data";

const headers = { "X-TomorrowPath": "1" };

async function setup(page: Page, tag: string, shares: number) {
  const areaResponse = await page.request.post("/api/goals/areas", { headers, data: { name: `Dinheiro ${tag}` } });
  expect(areaResponse.ok()).toBe(true);
  const area = await areaResponse.json();
  const goals = [];
  for (const title of [`Reserva ${tag}`, `Curso ${tag}`]) {
    const response = await page.request.post("/api/goals", { headers, data: {
      area_id: area.id, title, unit: "BRL", target: 6000000,
      start_date: "2026-01-01", remaining_minutes: 0,
    } });
    expect(response.ok()).toBe(true);
    goals.push(await response.json());
  }
  const account = await page.request.post("/api/money/accounts", { headers, data: {
    name: `B3 ${tag}`, kind: "investimento", custodian: "B3", opening_date: "2026-01-01",
  } });
  const accountId = (await account.json()).id;
  const assets = [];
  for (const name of [`Tesouro ${tag}`, `CDB ${tag}`]) {
    const response = await page.request.post("/api/investments/assets", { headers, data: {
      name, kind: "tesouro", market: "b3", quote_currency: "BRL", price_source: "nenhuma",
    } });
    expect(response.ok()).toBe(true);
    const asset = await response.json();
    assets.push(asset);
    expect((await page.request.put("/api/investments/positions/manual", { headers, data: {
      account_id: accountId, asset_id: asset.id, as_of: "2026-10-23", applied_cents: 3840000, value_cents: 3918000,
    } })).ok()).toBe(true);
  }
  if (shares) expect((await page.request.put("/api/goals/portfolio/allocation", { headers, data: {
    account_id: accountId, asset_id: assets[0].id, removed: [],
    allocations: goals.slice(0, shares).map((g, i) => ({ goal_id: g.id, expected_revision: g.revision, fraction: shares === 1 ? "1" : i === 0 ? "0.6" : "0.4" })),
  } })).ok()).toBe(true);
  return { goals, assets, accountId };
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
});

for (const theme of ["light", "dark"]) {
  test(`meta manual escolhe investimento e mostra só a própria parte (${theme})`, async ({ page }, info) => {
    const tag = `${info.project.name}-${theme}-${Date.now()}`;
    const { goals, assets } = await setup(page, tag, 0);
    await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, theme } }));
    await page.goto(`/metas/${goals[1].id}`);
    const source = page.getByRole("region", { name: "De onde vem", exact: true });
    await expect(source).toContainText("Você registra");
    await expect(source).not.toContainText(assets[0].name);
    await expect(source).not.toContainText(assets[1].name);
    await expect(source.getByRole("button", { name: /Mudar a divisão/ })).toHaveCount(0);
    await source.getByRole("button", { name: "Ligar a um investimento", exact: true }).click();
    const chooser = page.getByRole("dialog", { name: "Ligar a um investimento", exact: true });
    await expect(chooser).toBeVisible();
    await expect(chooser.locator("ul")).toHaveCSS("list-style-type", "none");
    await page.keyboard.press("Escape");
    await expect(source.getByRole("button", { name: "Ligar a um investimento", exact: true })).toBeFocused();
    await source.getByRole("button", { name: "Ligar a um investimento", exact: true }).click();
    if (info.project.name === "celular") {
      for (const control of await chooser.getByRole("button").all()) {
        const box = await control.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
    }
    await page.screenshot({ path: info.outputPath(`goal-chooser-${theme}.png`), fullPage: true });
    await chooser.getByRole("button", { name: `${assets[0].name} · B3 ${tag}`, exact: true }).click();
    await expect(source.getByRole("checkbox").first()).toHaveAccessibleName(goals[1].title);
    await expect(source.getByRole("checkbox", { name: goals[1].title, exact: true })).toBeChecked();
    await expect(source.locator("legend")).toBeFocused();
    const part = source.getByLabel(`Parte desta meta (%) · ${goals[1].title}`, { exact: true });
    await part.fill("90");
    await expect(source.getByText("Soma: 90% de 100%", { exact: true })).toBeVisible();
    await source.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
    await expect(source.getByRole("alert")).toContainText("100%");
    await expect(part).toBeFocused();
    await part.fill("100");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`goal-editor-${theme}.png`), fullPage: true });
    await source.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
    await expect(source.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
    await expect(source).toContainText(`${assets[0].name} · B3 ${tag}`);
    await expect(source).toContainText("Parte desta meta (%): 100%");
    await expect(source).not.toContainText(assets[1].name);
    await page.screenshot({ path: info.outputPath(`goal-linked-${theme}.png`), fullPage: true });
  });
}

for (const surface of ["meta", "reserva"]) {
  for (const shares of [1, 2]) {
    test(`retira todos os vínculos pela ${surface} (${shares} metas)`, async ({ page }, info) => {
      const tag = `${info.project.name}-${surface}-${shares}-${Date.now()}`;
      const { goals, assets, accountId } = await setup(page, tag, shares);
      if (shares === 2) {
        const url = surface === "meta" ? `/api/investments/assets/${assets[0].id}` : `/api/money/accounts/${accountId}`;
        expect((await page.request.patch(url, { headers, data: { expected_revision: 1, archived: true } })).ok()).toBe(true);
      }
      await page.route("**/api/settings", route => route.fulfill({ json: { ...investmentSettings, reserve_goal_id: goals[0].id } }));
      await page.route("**/api/investments/overview*", route => route.fulfill({ json: portfolio() }));
      await page.goto(surface === "meta" ? `/metas/${goals[0].id}` : "/dinheiro/investimentos");
      const region = page.getByRole("region", { name: surface === "meta" ? "De onde vem" : "Reserva de emergência", exact: true });
      if (surface === "reserva") await region.getByRole("button", { name: "Escolher os investimentos da reserva" }).click();
      await region.getByRole("button", { name: new RegExp(`${surface === "meta" ? "Mudar a divisão" : "Dividir entre metas"}.*Tesouro ${tag}`) }).click();
      if (shares === 2) await expect(region).toContainText("Investimento arquivado");
      for (const goal of goals.slice(0, shares)) await region.getByRole("checkbox", { name: goal.title, exact: true }).uncheck();
      await region.getByRole("button", { name: /^Salvar(?: a divisão)?$/ }).click();
      await expect(region.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
      for (const goal of goals.slice(0, shares)) {
        const detail = await (await page.request.get(`/api/goals/${goal.id}`)).json();
        expect(detail.progress_source).toBe("manual");
        expect(detail.links.filter((link: { kind: string }) => link.kind === "investimento")).toEqual([]);
        expect((await (await page.request.get(`/api/goals/${goal.id}/portfolio`)).json()).pairs).toEqual([]);
      }
      if (surface === "meta") await expect(region).toContainText("Você registra");
      else {
        await expect(region.getByRole("button", { name: "Salvar investimentos da reserva" })).toBeVisible();
        await expect(region).not.toContainText("Investimentos da reserva salvos.");
      }
    });
  }
}

test("conflito no detalhe recarrega revisões ao fechar e permite salvar de novo", async ({ page }, info) => {
  const tag = `${info.project.name}-conflict-${Date.now()}`;
  const { goals, assets } = await setup(page, tag, 2);
  // O 409 é criado no fetch, como nos testes vizinhos, sem erro de recurso do Chromium.
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let conflict = true;
    window.fetch = async (input, init) => {
      if (input === "/api/goals/portfolio/allocation" && init?.method === "PUT" && conflict) {
        conflict = false;
        return new Response(JSON.stringify({ code: "revision_conflict", message: "A meta mudou." }), { status: 409 });
      }
      return fetch(input, init);
    };
  });
  await page.goto(`/metas/${goals[0].id}`);
  const source = page.getByRole("region", { name: "De onde vem", exact: true });
  const opener = source.getByRole("button", { name: new RegExp(`Mudar a divisão.*${assets[0].name}`) });
  await opener.click();
  const other = await (await page.request.get(`/api/goals/${goals[1].id}`)).json();
  expect((await page.request.patch(`/api/goals/${other.id}`, { headers, data: { expected_revision: other.revision, title: `${other.title} novo` } })).ok()).toBe(true);
  await source.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(source.getByRole("alert")).toContainText("A meta ou os investimentos mudaram");
  await expect(source.getByLabel(`Parte desta meta (%) · ${goals[0].title}`, { exact: true })).toHaveValue("60");
  await source.getByRole("button", { name: "Fechar seleção", exact: true }).click();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(source.getByRole("checkbox", { name: `${other.title} novo`, exact: true })).toBeChecked();
  await source.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(source.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
  await expect(source.getByRole("alert")).toHaveCount(0);
});

test("oferece metas ativas e pausadas e preserva vínculos de metas concluídas", async ({ page }, info) => {
  const tag = `${info.project.name}-state-${Date.now()}`;
  const { goals, assets } = await setup(page, tag, 2);
  const linked = await (await page.request.get(`/api/goals/${goals[1].id}`)).json();
  expect((await page.request.patch(`/api/goals/${linked.id}`, { headers, data: {
    expected_revision: linked.revision, state: "concluida", operation_id: randomUUID(),
  } })).ok()).toBe(true);
  const others = [];
  for (const state of ["concluida", "pausada"]) {
    const response = await page.request.post("/api/goals", { headers, data: {
      area_id: goals[0].area_id, title: `${state} ${tag}`, unit: "BRL", target: 6000000,
      start_date: "2026-01-01", remaining_minutes: 0,
    } });
    expect(response.ok()).toBe(true);
    const goal = await response.json();
    expect((await page.request.patch(`/api/goals/${goal.id}`, { headers, data: {
      expected_revision: goal.revision, state, operation_id: randomUUID(),
    } })).ok()).toBe(true);
    others.push(goal);
  }
  await page.goto(`/metas/${linked.id}`);
  const source = page.getByRole("region", { name: "De onde vem", exact: true });
  await expect(source.getByRole("button", { name: /Mudar a divisão/ })).toHaveCount(1);
  await expect(source.getByRole("button", { name: "Ligar a um investimento", exact: true })).toHaveCount(0);
  await page.goto(`/metas/${goals[0].id}`);
  await source.getByRole("button", { name: new RegExp(`Mudar a divisão.*${assets[0].name}`) }).click();
  await expect(source.getByRole("checkbox", { name: linked.title, exact: true })).toBeChecked();
  await expect(source.getByRole("checkbox", { name: others[0].title, exact: true })).toHaveCount(0);
  await expect(source.getByRole("checkbox", { name: others[1].title, exact: true })).toBeVisible();
  await source.getByRole("checkbox", { name: linked.title, exact: true }).uncheck();
  await source.getByLabel(`Parte desta meta (%) · ${goals[0].title}`, { exact: true }).fill("100");
  await source.getByRole("button", { name: "Salvar a divisão", exact: true }).click();
  await expect(source.getByRole("status").filter({ hasText: "Divisão salva." })).toBeVisible();
  expect((await (await page.request.get(`/api/goals/${linked.id}/portfolio`)).json()).pairs).toEqual([]);
});
