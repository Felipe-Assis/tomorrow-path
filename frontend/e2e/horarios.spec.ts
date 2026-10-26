import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

test.beforeEach(async ({ page, request }) => {
  let settings = { ...(await (await request.get("/api/settings")).json()), sleep_enabled: false, sleep_window: {}, day_window: {}, margin_pct: 30 };
  await page.route("**/api/settings", async route => {
    if (route.request().method() === "PATCH") {
      const { expected_revision, ...changes } = route.request().postDataJSON();
      expect(expected_revision).toBe(settings.revision);
      settings = { ...settings, ...changes, revision: settings.revision + 1 };
    }
    await route.fulfill({ json: settings });
  });
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: [] }));
  await page.route("**/api/rituals/today", route => route.fulfill({ json: {
    date: "2026-10-24", window: null, sleep_enabled: settings.sleep_enabled, night: null,
    margin_pct: settings.margin_pct, margin_offer: false, capacity: null, calendar_coverage: false,
  } }));
});

async function enableSleep(page: Page) {
  await page.goto("/ajustes#horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await section.getByRole("button", { name: "Janela de sono" }).click();
  for (const day of ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]) {
    const group = section.getByRole("group", { name: `Sono · ${day}`, exact: true });
    await group.getByLabel("Acordar", { exact: true }).fill("07:30");
    await group.getByLabel("Dormir", { exact: true }).fill("00:30");
  }
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByText("Horários salvos.", { exact: true })).toBeVisible();
  return section;
}

test("registro manual cria, corrige, apaga e desfaz sem perder foco", async ({ page }) => {
  let night: Record<string, unknown> | null = null;
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: night ? [night] : [] }));
  await page.route("**/api/time/sleep/2026-10-24", async route => {
    if (route.request().method() === "DELETE") { night = null; await route.fulfill({ status: 204 }); return; }
    night = { id: 1, wake_date: "2026-10-24", asleep_min: null, recorded_at: "2026-10-24T07:32:00-03:00", ...route.request().postDataJSON() };
    await route.fulfill({ json: night });
  });
  const section = await enableSleep(page);
  await expect(section.getByText("Nenhuma noite registrada neste dia.")).toBeVisible();
  await section.getByLabel("Dormiu às").fill("00:30");
  await section.getByLabel("Acordou às").fill("07:30");
  await section.getByRole("button", { name: "Salvar noite", exact: true }).click();
  await expect(section.getByText("Noite registrada.", { exact: true })).toBeVisible();
  await section.getByLabel("Acordou às").fill("07:45");
  await section.getByRole("button", { name: "Salvar noite", exact: true }).click();
  await expect(section.getByText("Noite registrada.", { exact: true })).toBeVisible();
  await section.getByRole("button", { name: "Apagar registro" }).click();
  await expect(section.getByText("Registro apagado.", { exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Salvar noite", exact: true })).toBeFocused();
  await section.getByRole("button", { name: "Desfazer exclusão" }).click();
  await expect(section.getByLabel("Acordou às")).toHaveValue("07:45");
  await expect(section.getByRole("button", { name: "Salvar noite", exact: true })).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  await section.screenshot({ path: `../tmp/horarios-${test.info().project.name}.png` });
});



test("Horários guarda cada dia e dormir depois da meia-noite", async ({ page }) => {
  await page.goto("/ajustes#horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section).toBeVisible();
  await section.getByRole("button", { name: "Janela de sono" }).click();
  for (const day of ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]) {
    const group = section.getByRole("group", { name: `Sono · ${day}`, exact: true });
    await group.getByLabel("Acordar", { exact: true }).fill("07:30");
    await group.getByLabel("Dormir", { exact: true }).fill("00:30");
  }
  await section.getByLabel("Margem do dia", { exact: true }).selectOption("40");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByRole("status").filter({ hasText: "Horários salvos." })).toBeVisible();
  await expect(section.getByRole("button", { name: "Salvar horários", exact: true })).toBeFocused();
  await page.reload();
  await expect(section.getByRole("group", { name: "Sono · Sábado", exact: true }).getByLabel("Dormir", { exact: true })).toHaveValue("00:30");
  await expect(section.getByLabel("Margem do dia", { exact: true })).toHaveValue("40");
});

for (const theme of ["Dia", "Noite"]) {
  test(`Horários acessível em ${theme}`, async ({ page }, info) => {
    await page.goto("/ajustes#horarios");
    if (theme === "Noite") await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: "Noite", exact: true }).click();
    const section = page.getByRole("region", { name: "Horários", exact: true });
    await expect(section).toBeVisible();
    await section.getByRole("button", { name: "Janela de sono" }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const control of await section.locator("input, select, button").all()) {
        if (!await control.isVisible()) continue;
        const box = await control.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
    }
    await expect(section).not.toContainText(/nota de sono|fase de sono|streak|folga|ritual/i);
  });
}
