import { test as base, expect } from "@playwright/test";
import { settings as initial } from "../tests/settings-data";

const test = base.extend<{ guard: void }>({
  guard: [async ({ context, page, baseURL }, use) => {
    const errors: string[] = [];
    page.on("pageerror", () => errors.push("pageerror"));
    page.on("console", message => {
      if (message.type() !== "error") return;
      const expected = (message.text() === "Failed to load resource: the server responded with a status of 409 (Conflict)" && message.location().url === `${baseURL}/api/settings`)
        || (message.text() === "Failed to load resource: the server responded with a status of 503 (Service Unavailable)" && message.location().url === `${baseURL}/api/rituals/today`);
      if (!expected) errors.push(message.text());
    });
    await context.route("**/*", route => {
      if (new URL(route.request().url()).origin !== new URL(baseURL!).origin) { errors.push("external request"); return route.abort(); }
      return route.continue();
    });
    await page.route("**/api/settings", route => route.fulfill({ json: initial }));
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});

test("erro ao carregar o registro permite tentar de novo com foco", async ({ page }) => {
  await page.route("**/api/settings", route => route.fulfill({ json: { ...initial, sleep_enabled: true } }));
  let fails = true;
  await page.route("**/api/rituals/today", route => fails
    ? route.fulfill({ status: 503, json: { code: "unavailable", message: "Tente de novo." } })
    : route.fulfill({ json: { date: "2026-10-24", window: null, sleep_enabled: true, night: null, margin_pct: 30, margin_offer: false, capacity: null, calendar_coverage: false } }));
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: [] }));
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section.getByRole("alert")).toContainText("Não foi possível carregar");
  fails = false;
  await section.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  await expect(section.getByText("Nenhuma noite registrada neste dia.")).toBeVisible();
  await expect(section.getByRole("button", { name: "Salvar noite", exact: true })).toBeFocused();
});

test("foco após tentar de novo não depende do quadro de animação", async ({ page }) => {
  // Quadro que dispara antes de o React montar a seção: o foco não pode depender dele.
  await page.addInitScript(() => { window.requestAnimationFrame = cb => { cb(0); return 0; }; });
  await page.route("**/api/settings", route => route.fulfill({ json: { ...initial, sleep_enabled: true } }));
  let fails = true;
  await page.route("**/api/rituals/today", route => fails
    ? route.fulfill({ status: 503, json: { code: "unavailable", message: "Tente de novo." } })
    : route.fulfill({ json: { date: "2026-10-24", window: null, sleep_enabled: true, night: null, margin_pct: 30, margin_offer: false, capacity: null, calendar_coverage: false } }));
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: [] }));
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section.getByRole("alert")).toContainText("Não foi possível carregar");
  fails = false;
  await section.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  await expect(section.getByText("Nenhuma noite registrada neste dia.")).toBeVisible();
  await expect(section.getByRole("button", { name: "Salvar noite", exact: true })).toBeFocused();
});

test("tentativa que falha não leva o foco na recuperação automática seguinte", async ({ page }) => {
  await page.route("**/api/settings", route => route.fulfill({ json: { ...initial, sleep_enabled: true } }));
  let fails = true;
  await page.route("**/api/rituals/today", route => fails
    ? route.fulfill({ status: 503, json: { code: "unavailable", message: "Tente de novo." } })
    : route.fulfill({ json: { date: "2026-10-24", window: null, sleep_enabled: true, night: null, margin_pct: 30, margin_offer: false, capacity: null, calendar_coverage: false } }));
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: [] }));
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section.getByRole("alert")).toContainText("Não foi possível carregar");
  const failedAttempt = page.waitForResponse(response => response.url().endsWith("/api/rituals/today"));
  await section.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  await failedAttempt;
  await expect(section.getByRole("alert")).toContainText("Não foi possível carregar");
  await section.getByLabel("Margem do dia", { exact: true }).focus();
  fails = false;
  const recovery = page.waitForResponse(response => response.url().endsWith("/api/rituals/today"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
  await recovery;
  await expect(section.getByText("Nenhuma noite registrada neste dia.")).toBeVisible();
  await expect(section.getByLabel("Margem do dia", { exact: true })).toBeFocused();
});

test("tentativa abandonada não leva o foco quando termina", async ({ page }) => {
  await page.route("**/api/settings", route => route.fulfill({ json: { ...initial, sleep_enabled: true } }));
  let fails = true;
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/rituals/today", async route => {
    if (fails) { await route.fulfill({ status: 503, json: { code: "unavailable", message: "Tente de novo." } }); return; }
    await gate;
    await route.fulfill({ json: { date: "2026-10-24", window: null, sleep_enabled: true, night: null, margin_pct: 30, margin_offer: false, capacity: null, calendar_coverage: false } });
  });
  await page.route("**/api/time/sleep?*", route => route.fulfill({ json: [] }));
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await expect(section.getByRole("alert")).toContainText("Não foi possível carregar");
  fails = false;
  await section.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  await section.getByLabel("Margem do dia", { exact: true }).focus();
  release();
  await expect(section.getByText("Nenhuma noite registrada neste dia.")).toBeVisible();
  await expect(section.getByLabel("Margem do dia", { exact: true })).toBeFocused();
});

test("validação preserva campos e conflito exige recarregar", async ({ page }) => {
  await page.goto("/ajustes/horarios");
  const section = page.getByRole("region", { name: "Horários", exact: true });
  await section.getByRole("button", { name: "Janela de sono" }).click();
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Preencha os sete dias");
  await expect(section.locator("#sleep_window-0-wake")).toBeFocused();
  await section.getByRole("button", { name: "Janela de sono" }).click();
  await page.route("**/api/settings", async route => {
    if (route.request().method() !== "PATCH") { await route.fallback(); return; }
    await route.fulfill({ status: 409, json: { code: "revision_conflict", message: "Os horários mudaram." } });
  });
  await section.getByLabel("Margem do dia", { exact: true }).selectOption("40");
  await section.getByRole("button", { name: "Salvar horários", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("outra aba");
  await expect(section.getByLabel("Margem do dia", { exact: true })).toHaveValue("40");
  await section.getByRole("button", { name: "Recarregar horários salvos" }).click();
  await expect(section.getByLabel("Margem do dia", { exact: true })).toHaveValue("30");
  await expect(section.getByRole("button", { name: "Salvar horários", exact: true })).toBeFocused();
});
