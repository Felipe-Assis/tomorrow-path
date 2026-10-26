import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const doors = [
  { room: "reading", url: "http://127.0.0.1:8788/", state: "open", checked_at: "2026-10-26T12:30:00Z" },
  { room: "gaming", url: "http://127.0.0.1:8790/", state: "closed", checked_at: "2026-10-26T12:30:00Z" },
];

test("nova tentativa mantém o foco durante e depois da consulta", async ({ page }) => {
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  let requests = 0;
  await page.route("**/api/rooms", async (route) => {
    requests++;
    await pending;
    await route.fulfill({ json: doors });
  });
  const retry = page.getByRole("button", { name: "Tentar de novo" });
  try {
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toContainText("Consultando as salas");
    await expect(retry).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(retry).toBeFocused();
  } finally { release(); }
  await expect(page.getByRole("status", { includeHidden: true }).and(page.locator(".salas__notice"))).not.toContainText("Consultando as salas");
  await expect(retry).toBeFocused();
  expect(requests).toBe(1);
});

for (const previous of [false, true]) {
  test(`nova tentativa anuncia consulta após erro (consulta anterior: ${previous})`, async ({ page }) => {
    await page.route("**/api/rooms", (route) => route.fulfill({ json: previous ? doors : null }));
    await page.goto("/salas");
    const retry = page.getByRole("button", { name: "Tentar de novo" });
    if (previous) {
      await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
      await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
      await retry.click();
    }
    await expect(page.getByRole("alert")).toBeVisible();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/rooms", async (route) => {
      await pending;
      await route.fulfill({ json: doors });
    });
    try {
      await retry.click();
      await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toHaveText("Consultando as salas…");
    } finally { release(); }
    await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("status", { includeHidden: true }).and(page.locator(".salas__notice"))).not.toContainText("Consultando as salas");
  });
}

test("última consulta usa hoje, ontem e dia/mês no fuso de São Paulo", async ({ page }) => {
  const cases = [
    ["2026-03-01T02:30:00Z", "2026-03-01T02:00:00Z", "hoje às 23:00"],
    ["2026-03-01T02:30:00Z", "2026-02-28T02:00:00Z", "ontem às 23:00"],
    ["2026-03-01T03:30:00Z", "2026-03-01T02:00:00Z", "ontem às 23:00"],
    ["2027-01-01T03:30:00Z", "2026-12-31T12:30:00Z", "ontem às 09:30"],
    ["2028-03-01T03:30:00Z", "2028-02-29T12:30:00Z", "ontem às 09:30"],
    ["2026-03-01T03:30:00Z", "2025-12-20T12:30:00Z", "20/12 às 09:30"],
  ];
  for (const [now, checkedAt, label] of cases) {
    await page.clock.setFixedTime(new Date(now));
    await page.route("**/api/rooms", (route) => route.fulfill({
      json: doors.map((door) => ({ ...door, checked_at: checkedAt })),
    }));
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    await expect(reading.locator("time")).toHaveText(label);
    await expect(reading.locator("time")).toHaveAttribute("datetime", checkedAt);
    await expect(reading.locator(".salas__checked")).toHaveText(`Última consulta ${label}`);
  }
});

for (const theme of ["light", "dark"]) {
  test(`portas abertas e fechadas mantêm links, ícones e acessibilidade (${theme})`, async ({ page }, info) => {
    await page.addInitScript((value) => localStorage.setItem("tp.theme", value), theme);
    await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
    await page.goto("/salas");
    const reading = page.getByRole("article", { name: "Reading Room" });
    const gaming = page.getByRole("article", { name: "Gaming Room" });
    await expect(reading.getByText("Sala aberta", { exact: true })).toBeVisible();
    await expect(gaming.getByText("Sala fechada", { exact: true })).toBeVisible();
    await expect(reading.getByRole("link", { name: "Abrir o Reading Room" })).toHaveAttribute("href", doors[0].url);
    await expect(gaming.getByRole("link", { name: "Abrir o Gaming Room" })).toHaveAttribute("href", doors[1].url);
    await expect(gaming.getByRole("link")).toBeVisible();
    await expect(reading.locator("svg")).toBeVisible();
    await expect(gaming.locator("svg")).toBeVisible();
    await expect(reading.locator("time")).toContainText("09:30");
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    )).toEqual([]);
    if (info.project.name === "celular") {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      for (const link of await page.locator("main a:visible, main button:visible").all()) {
        const box = await link.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
    }
    await page.getByRole("link", { name: "Abrir o Reading Room" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeFocused();
    await expect(page.locator("main")).not.toContainText(/0 livros|0 h|Silksong|Grande Sertão/);
  });
}

test("durante a consulta os links já estão disponíveis, sem inventar estado", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/rooms", async (route) => {
    await pending;
    await route.fulfill({ json: doors });
  });
  try {
    await page.goto("/salas");
    await expect(page.getByRole("status").and(page.locator(".salas__notice"))).toContainText("Consultando as salas");
    await expect(page.getByRole("link", { name: "Abrir o Reading Room" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
    await expect(page.getByText("Sala fechada", { exact: true })).toHaveCount(0);
  } finally { release(); }
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
});

test("sem consulta anterior não mostra zero e permite tentar de novo", async ({ page }) => {
  await page.route("**/api/rooms", (route) => route.fulfill({ json: [] }));
  await page.goto("/salas");
  await expect(page.getByText("Sem consulta anterior", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/0 livros|0 h/);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
});

test("falha inicial mantém as portas e tentar de novo recupera a consulta", async ({ page }) => {
  await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
  await page.goto("/salas");
  await expect(page.getByRole("alert")).toContainText("Não foi possível consultar as salas");
  await expect(page.getByRole("link", { name: "Abrir o Reading Room" })).toBeVisible();
  await expect(page.getByText("Sala fechada", { exact: true })).toHaveCount(0);
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("falha ao atualizar mantém a última consulta marcada como desatualizada", async ({ page }) => {
  await page.route("**/api/rooms", (route) => route.fulfill({ json: doors }));
  await page.goto("/salas");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await page.route("**/api/rooms", (route) => route.fulfill({ json: null }));
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("alert")).toContainText("Estado desatualizado");
  await expect(page.getByText("Sala aberta", { exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Reading Room" }).locator("time")).toHaveAttribute("datetime", doors[0].checked_at);
  await expect(page.getByRole("link", { name: "Abrir o Gaming Room" })).toBeVisible();
});
