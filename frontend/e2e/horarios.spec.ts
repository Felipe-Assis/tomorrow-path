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
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await section.getByRole("button", { name: "Janela de sono" }).click();
  for (const day of ["Segunda a sexta", "Sábado e domingo"]) {
    const group = section.getByRole("group", { name: day, exact: true });
    await group.getByLabel("Acordar", { exact: true }).fill("07:30");
    await group.getByLabel("Dormir", { exact: true }).fill("00:30");
  }
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByText("Horários salvos.", { exact: true })).toBeVisible();
  return section;
}

test("formulário compacto salva os sete dias com três pares", async ({ page }) => {
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section.getByLabel("Começa", { exact: true })).toHaveCount(1);
  await section.getByLabel("Começa", { exact: true }).fill("08:00");
  await section.getByLabel("Termina", { exact: true }).fill("18:00");
  await section.getByRole("button", { name: "Janela de sono" }).click();
  await expect(section.getByLabel("Acordar", { exact: true })).toHaveCount(2);
  for (const [name, wake, bed] of [["Segunda a sexta", "07:00", "23:30"], ["Sábado e domingo", "07:30", "00:30"]]) {
    const group = section.getByRole("group", { name, exact: true });
    await group.getByLabel("Acordar", { exact: true }).fill(wake);
    await group.getByLabel("Dormir", { exact: true }).fill(bed);
  }
  const request = page.waitForRequest(r => r.url().endsWith("/api/settings") && r.method() === "PATCH");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  const body = (await request).postDataJSON();
  expect(body.day_window).toEqual(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(i => [i, { wake: "08:00", bed: "18:00" }])));
  expect(body.sleep_window).toEqual({
    0: { wake: "07:00", bed: "23:30" }, 1: { wake: "07:00", bed: "23:30" },
    2: { wake: "07:00", bed: "23:30" }, 3: { wake: "07:00", bed: "23:30" },
    4: { wake: "07:00", bed: "23:30" }, 5: { wake: "07:30", bed: "00:30" },
    6: { wake: "07:30", bed: "00:30" },
  });
  await expect(section.getByText("Horários salvos.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section.getByLabel("Começa", { exact: true })).toHaveValue("08:00");
  await expect(section.getByRole("group", { name: "Sábado e domingo", exact: true }).getByLabel("Dormir", { exact: true })).toHaveValue("00:30");
});

test("interruptor mostra o estado com trilho e responde ao teclado", async ({ page }) => {
  await page.goto("/ajustes/horarios");
  const toggle = page.getByRole("button", { name: "Janela de sono" });
  await expect(toggle.locator(".switch__track")).toBeVisible();
  await expect(toggle).toHaveText("LigadaDesligada");
  await expect(toggle.locator(".switch__off")).toBeVisible();
  await expect(toggle.locator(".switch__on")).toBeHidden();
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle.locator(".switch__on")).toBeVisible();
  await expect(toggle.locator(".switch__off")).toBeHidden();
});

test("explicação da regularidade leva a Metas sem termo interno", async ({ page }) => {
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await section.getByRole("button", { name: "Janela de sono" }).click();
  await expect(section.getByRole("link", { name: "Metas", exact: true })).toHaveAttribute("href", "/metas");
  await expect(section).toContainText('Uma meta de regularidade, como "Acordar até 07:30, 5 de 7 dias", é um hábito em Metas. Até 30 min depois ainda conta.');
  await expect(section).not.toContainText("tolerância");
});

test("ajuste dia a dia preserva diferenças e expande só o grupo necessário", async ({ page }) => {
  const section = await enableSleep(page);
  await section.getByRole("button", { name: "Ajustar dia a dia · Segunda a sexta", exact: true }).click();
  await expect(section.getByRole("button", { name: "Ajustar dia a dia · Segunda a sexta", exact: true })).toBeFocused();
  await section.getByRole("group", { name: "Sono · Terça", exact: true }).getByLabel("Acordar", { exact: true }).fill("08:00");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByText("Horários salvos.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section.getByRole("group", { name: "Sono · Terça", exact: true }).getByLabel("Acordar", { exact: true })).toHaveValue("08:00");
  await expect(section.getByRole("group", { name: "Sábado e domingo", exact: true })).toBeVisible();
  await section.getByLabel("Margem do dia", { exact: true }).selectOption("40");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByText("Horários salvos.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section.getByRole("group", { name: "Sono · Terça", exact: true }).getByLabel("Acordar", { exact: true })).toHaveValue("08:00");
  await expect(section.getByRole("group", { name: "Sono · Segunda", exact: true }).getByLabel("Acordar", { exact: true })).toHaveValue("07:30");
});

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
  await section.screenshot({ path: test.info().outputPath("horarios.png") });
});



test("Horários guarda cada dia e dormir depois da meia-noite", async ({ page }) => {
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section).toBeVisible();
  await section.getByRole("button", { name: "Janela de sono" }).click();
  for (const day of ["Segunda a sexta", "Sábado e domingo"]) {
    const group = section.getByRole("group", { name: day, exact: true });
    await group.getByLabel("Acordar", { exact: true }).fill("07:30");
    await group.getByLabel("Dormir", { exact: true }).fill("00:30");
  }
  await section.getByLabel("Margem do dia", { exact: true }).selectOption("40");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByRole("status").filter({ hasText: "Horários salvos." })).toBeVisible();
  await expect(section.getByRole("button", { name: "Salvar horários", exact: true })).toBeFocused();
  await page.reload();
  await expect(section.getByRole("group", { name: "Sábado e domingo", exact: true }).getByLabel("Dormir", { exact: true })).toHaveValue("00:30");
  await expect(section.getByLabel("Margem do dia", { exact: true })).toHaveValue("40");
});

for (const theme of ["Dia", "Noite"]) {
  test(`Horários acessível em ${theme}`, async ({ page }, info) => {
    await page.goto("/ajustes/horarios");
    // O tema mora em Ajustes › Aparência; aqui só o atributo muda.
    if (theme === "Noite") await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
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
