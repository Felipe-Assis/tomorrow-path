import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const rooms = [
  ["reading", "Reading Room", 8788],
  ["gaming", "Gaming Room", 8790],
  ["watch", "Watch Room", 8791],
  ["social", "Social Room", 8795],
  ["content", "Content Room", 8793],
  ["finance", "Finance Room", 8796],
] as const;

const url = (port: number) => `http://127.0.0.1:${port}/`;
const addresses = new Set(rooms.map(([, , port]) => url(port)));
const openRoom = (page: Page, name: string) => page.getByRole("article", { name, exact: true })
  .getByRole("link", { name: `Abrir o ${name} (abre em outra janela)`, exact: true });
const doorData = rooms.map(([room, , port]) => ({ room, url: url(port), state: "closed", checked_at: "2026-10-24T11:40:00Z" }));

async function setup(page: Page, installed: string[], hub: string) {
  await page.addInitScript(({ ids, pins, hub }) => {
    if (location.origin !== hub) return;
    Object.defineProperty(window, "tomorrowPathDesktop", { value: Object.freeze({ rooms: Object.freeze(ids) }) });
    localStorage.setItem("tomorrowpath:outros-atalhos:1", JSON.stringify({ pinned: pins }));
  }, { ids: installed, pins: rooms.slice(2).map(([room]) => room), hub });
  await page.clock.setFixedTime(new Date("2026-10-24T11:40:00Z"));
  const date = "2026-10-24";
  await page.route("**/api/rituals/today", route => route.fulfill({ json: {
    date, window: { wake: "08:00", bed: "18:00" }, sleep_enabled: false, night: null,
    margin_pct: 30, margin_offer: false, capacity: null,
    calendar_connected: false, calendar_coverage: false, calendar_status: "desligada", calendar_errors: [],
    events: [], tasks: [], carried: [], invoices: [], previous_open_on: null, close_state: null,
  } }));
  await page.route("**/api/rituals/today/visit", route => route.fulfill({ json: { previous_open_on: null } }));
  await page.route("**/api/time/habits", route => route.fulfill({ json: { date, habits: [] } }));
  await page.route(/\/api\/weather(?:\?|$)/, route => route.fulfill({ json: { enabled: false } }));

  const reads: string[] = [];
  await page.route("**/api/rooms/local/read", route => {
    reads.push(route.request().method());
    return route.fulfill({ json: { status: "closed", summary: null } });
  });
  await page.route("**/api/rooms/*/refresh*", route => route.fulfill({ json: {
    room: new URL(route.request().url()).pathname.split("/")[3],
    state: "unknown", payload: null, stale: true,
  } }));
  return reads;
}

async function opening(link: Locator, port: number, touch: boolean) {
  await expect(link).toHaveAttribute("href", url(port));
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  if (touch) {
    const box = await link.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
}

test("app abre seis salas instaladas mesmo com sondagem pendente, falha ou sala fechada", async ({ page, context, baseURL }, info) => {
  const reads = await setup(page, rooms.map(([id]) => id), baseURL!);
  const visits: string[] = [];
  await context.route(request => addresses.has(request.href), route => {
    visits.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<link rel='icon' href='data:,'><title>Sala simulada</title>" });
  });
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  let failed = true;
  await page.route("**/api/rooms", async route => {
    await pending;
    return failed ? route.fulfill({ contentType: "application/json", body: "invalid json" }) : route.fulfill({ json: doorData });
  });
  const touch = info.project.name === "celular";
  try {
    await page.goto("/salas");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Suas salas");
    for (const [, name, port] of rooms) await opening(openRoom(page, name), port, touch);
    await expect(page.getByText("Sala aberta", { exact: true })).toHaveCount(0);
    expect(visits).toEqual([]);
  } finally {
    finish();
  }

  await expect(page.getByRole("alert")).toContainText("Não foi possível consultar as salas.");
  for (const [, name, port] of rooms) await opening(openRoom(page, name), port, touch);
  failed = false;
  await page.getByRole("button", { name: "Verificar outras salas" }).click();
  await expect(page.getByText("Sala fechada", { exact: true })).toHaveCount(6);
  await page.screenshot({ path: info.outputPath("salas-instaladas-fechadas.png"), fullPage: true });
  for (const [, name, port] of rooms) {
    const [popup] = await Promise.all([page.waitForEvent("popup"), openRoom(page, name).click()]);
    await expect(popup).toHaveURL(url(port));
    await popup.close();
  }
  expect(visits).toEqual(rooms.map(([, , port]) => url(port)));

  failed = true;
  await page.goto("/hoje");
  const pinned = page.getByRole("region", { name: "Salas fixadas" });
  for (const [, name, port] of rooms.slice(2)) {
    await opening(pinned.getByRole("link", { name: new RegExp(`^${name} Abrir`) }), port, touch);
  }
  await expect(pinned.getByRole("link", { name: "Consultar resumo com código do Watch Room" }))
    .toHaveAttribute("href", "/salas#consultar-resumo-watch");
  await pinned.screenshot({ path: info.outputPath("hoje-salas-instaladas.png") });
  const watch = pinned.getByRole("link", { name: /^Watch Room Abrir/ });
  await watch.focus();
  const [popup] = await Promise.all([page.waitForEvent("popup"), watch.press("Enter")]);
  await expect(popup).toHaveURL(url(8791));
  await popup.close();
  expect(reads).toEqual([]);
});

test("app orienta a inclusão e abre sala avulsa só após sondagem positiva", async ({ page, baseURL }, info) => {
  const reads = await setup(page, ["watch"], baseURL!);
  let failed = false;
  let pending = Promise.resolve();
  await page.route("**/api/rooms", async route => {
    await pending;
    return failed
      ? route.fulfill({ contentType: "application/json", body: "invalid json" })
      : route.fulfill({ json: doorData.map(door => door.room === "finance" ? { ...door, state: "open" } : door) });
  });
  await page.goto("/salas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Suas salas");
  const local = page.getByRole("region", { name: "Salas no PC" });
  await expect(local.getByRole("article").getByRole("heading", { level: 3 })).toHaveText([
    "Watch Room", "Finance Room", "Reading Room", "Gaming Room", "Social Room", "Content Room",
  ]);
  await expect(local.getByRole("article", { name: "Watch Room" })).toContainText("Sala fechada");
  await expect(local.getByRole("article", { name: "Finance Room" })).toContainText("Sala aberta");
  await expect(local.getByText("Sala fechada", { exact: true })).toHaveCount(1);
  await expect(local.getByText(/Para incluir uma sala, use um instalador do TomorrowPath/)).toBeVisible();
  for (const name of ["Reading Room", "Gaming Room", "Social Room", "Content Room"]) {
    await expect(openRoom(page, name)).toHaveCount(0);
    const card = local.getByRole("article", { name, exact: true });
    await expect(card).toContainText("Fora desta instalação");
    await expect(card.getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
  }
  const touch = info.project.name === "celular";
  if (touch) await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await opening(openRoom(page, "Watch Room"), 8791, touch);
  await opening(openRoom(page, "Finance Room"), 8796, touch);
  await expect(openRoom(page, "Watch Room")).toBeInViewport();
  await expect(openRoom(page, "Finance Room")).toBeInViewport();
  await page.screenshot({ path: info.outputPath("salas-instalacao-parcial.png"), fullPage: true });
  if (touch) {
    const guide = local.getByText(/Para incluir uma sala, use um instalador do TomorrowPath/);
    await guide.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(guide).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath("salas-como-incluir-320.png") });
  }

  const pinned = page.getByRole("region", { name: "Salas fixadas" });
  const finance = pinned.getByRole("link", { name: /^Finance Room/ });
  let confirmToday!: () => void;
  pending = new Promise<void>(resolve => { confirmToday = resolve; });
  try {
    await page.goto("/hoje");
    await expect(finance).toHaveAttribute("href", "/salas#sala-finance");
    for (let tab = 0; tab < 40 && !(await finance.evaluate(link => link === document.activeElement)); tab++) {
      await page.keyboard.press("Tab");
    }
    await expect(finance).toBeFocused();
  } finally {
    confirmToday();
  }
  await opening(finance, 8796, touch);
  await expect(finance).toBeFocused();
  const roomLinks = pinned.getByRole("link", { name: /^(Watch|Finance|Social|Content) Room/ });
  await expect(roomLinks).toHaveText([
    /Watch Room.*Abrir/, /Finance Room.*Abrir/, /Social Room.*Ver como incluir/, /Content Room.*Ver como incluir/,
  ]);

  async function revalidate(minute: number, fail: boolean) {
    failed = fail;
    await page.clock.setFixedTime(new Date(`2026-10-24T11:${minute}:01Z`));
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  }

  await revalidate(42, true);
  await expect(roomLinks).toHaveText([
    /Watch Room.*Abrir/, /Social Room.*Ver em Salas/, /Content Room.*Ver em Salas/, /Finance Room.*Ver em Salas/,
  ]);
  await expect(finance).toHaveAttribute("href", "/salas#sala-finance");
  await expect(finance).toBeFocused();

  await revalidate(44, false);
  await opening(finance, 8796, touch);
  await expect(finance).toBeFocused();
  await page.keyboard.press("Tab");
  const social = pinned.getByRole("link", { name: /^Social Room/ });
  await expect(social).toBeFocused();

  await revalidate(46, true);
  await expect(finance).toHaveAttribute("href", "/salas#sala-finance");
  await expect(social).toBeFocused();

  await revalidate(48, false);
  await opening(finance, 8796, touch);
  await expect(social).toBeFocused();
  const missing = pinned.getByRole("link", { name: /^Social Room Ver como incluir/ });
  await expect(missing).toHaveAttribute("href", "/salas#sala-social");
  await missing.click();
  await expect(page.getByRole("heading", { name: "Social Room", exact: true })).toBeFocused();
  await opening(openRoom(page, "Finance Room"), 8796, touch);

  failed = true;
  await local.getByRole("button", { name: "Verificar outras salas" }).click();
  await expect(page.getByRole("alert")).toContainText("Não foi possível consultar as salas.");
  await expect(local.getByRole("article", { name: "Finance Room" })).toContainText("Não verificada");
  await expect(local.getByRole("article", { name: "Reading Room" })).toContainText("Não verificada");
  await expect(local.getByText("Fora desta instalação", { exact: true })).toHaveCount(0);
  await expect(local.getByText(/Para incluir uma sala/)).toHaveCount(0);
  await expect(openRoom(page, "Finance Room")).toHaveCount(0);
  await opening(openRoom(page, "Watch Room"), 8791, touch);

  await page.locator('a[href="/hoje"]:visible').first().click();
  await expect(finance).toHaveAttribute("href", "/salas#sala-finance");
  await expect(finance).toContainText("Ver em Salas");
  await opening(pinned.getByRole("link", { name: /^Watch Room Abrir/ }), 8791, touch);
  expect(reads).toEqual([]);
});
