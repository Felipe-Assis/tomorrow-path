// Céu vivo do Hoje (WP 2.10) com os dados fictícios de dados-do-dia.md (Rio, 24/10/2026). O relógio é
// injetado (page.clock) para fixar 05:45, 08:40, 15:30 e 21:00 (R10 §5); a agenda e o clima entram
// por page.route, como no hoje.spec.ts.
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { settings } from "../tests/settings-data";

const AT = (hm: string) => `2026-10-24T${hm}:00-03:00`;
const task = (id: number, title: string, extra: Record<string, unknown> = {}) => ({
  id, title, estimate_min: 20, area_id: null, area_name: null, planned_on: "2026-10-24", due_on: null,
  state: "aberta", done_at: null, revision: 1, ...extra,
});
const DAY = {
  date: "2026-10-24", window: { wake: "08:00", bed: "18:00" }, sleep_enabled: false, night: null,
  margin_pct: 30, margin_offer: false, calendar_coverage: true, calendar_connected: true,
  capacity: { livre_min: 405, capacidade_min: 283, planejado_min: 85, saldo_min: 198, margem_pct: 30, cobertura_completa: true, eventos_sem_fim: 0, tarefas_sem_estimativa: 0 },
  events: [
    { title: "Caminhada", start: AT("09:00"), end: AT("09:45"), transparent: false },
    { title: "Almoço com a família", start: AT("11:00"), end: AT("12:00"), transparent: false },
    { title: "Conserto do carro", start: AT("15:00"), end: AT("16:30"), transparent: false },
    { title: "Jogo do campeonato (TV)", start: AT("20:00"), end: AT("22:00"), transparent: false },
  ],
  tasks: [task(1, "Pagar a conta de luz"), task(2, "Responder orçamento do eletricista")],
  carried: [] as ReturnType<typeof task>[],
  invoices: [], previous_open_on: "2026-10-23", close_state: null as string | null,
};
type Sky = "limpo" | "nublado_leve" | "nublado" | "neblina" | "chuva";
const weather = (hm: string, sky: Sky | null, temperature = 24) => ({
  enabled: sky !== null, city: "Rio de Janeiro", provider: "open_meteo", attribution: "Dados do tempo: Open-Meteo.com (CC BY 4.0)",
  fetched_at: AT(hm), stale: false,
  data: sky && { at: AT(hm), temperature_c: temperature, cloud_cover: 0, precipitation_mm: 0, is_day: true, sky },
  integration: { name: "weather", status: sky ? "ok" : "desligada" },
});

async function mock(page: Page, sky: Sky | null, day = DAY) {
  await page.route("**/api/rituals/today", (route) => route.fulfill({ json: day }));
  await page.route("**/api/rituals/today/visit", (route) => route.fulfill({ json: { previous_open_on: day.previous_open_on } }));
  await page.route("**/api/time/habits", (route) => route.fulfill({ json: { date: "2026-10-24", habits: [] } }));
  await page.route("**/api/weather?*", (route) => route.fulfill({ json: weather("22:00", sky === null ? null : "limpo", 22) }));
  await page.route("**/api/weather", (route) => route.fulfill({ json: weather("08:00", sky) }));
  await page.route("**/api/weather/refresh", (route) => route.fulfill({ json: weather("08:00", sky) }));
}

async function open(page: Page, time: string, sky: Sky | null, url = "/hoje") {
  await page.clock.setFixedTime(new Date(AT(time)));
  await mock(page, sky);
  await page.goto(url);
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /^Céu às/);
}

/** Contraste WCAG entre duas cores computadas (rgb/rgba sem transparência). */
async function inkContrast(page: Page) {
  return page.evaluate(() => {
    const rgb = (value: string) => value.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const lum = (value: string) => {
      const [r, g, b] = rgb(value).map((c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const element = document.querySelector(".day-line__ground");
    if (!element) return null;
    const ground = getComputedStyle(element).backgroundColor;
    const line = getComputedStyle(document.querySelector(".day-line__line")!).borderBottomColor;
    const now = getComputedStyle(document.querySelector(".day-line__now")!).borderLeftColor;
    const tick = document.querySelector<HTMLElement>(".live-sky__tick span");
    return { line: ratio(line, ground), now: ratio(now, ground), label: tick ? ratio(getComputedStyle(tick).color, ground) : null };
  });
}

async function audit(page: Page, testInfo: TestInfo, label: string) {
  const mobile = testInfo.project.name === "celular";
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ["serious", "critical"].includes(item.impact ?? "")).map((item) => item.id), `${label} ${theme}`).toEqual([]);
    const contrast = await inkContrast(page);
    if (contrast) {
      expect(contrast.line, `${label} ${theme}: linha`).toBeGreaterThanOrEqual(3);
      expect(contrast.now, `${label} ${theme}: agora`).toBeGreaterThanOrEqual(3);
      if (contrast.label !== null) expect(contrast.label, `${label} ${theme}: rótulo`).toBeGreaterThanOrEqual(4.5);
    }
    await page.screenshot({ path: testInfo.outputPath(`2.10-${label}-${theme}.png`), fullPage: true });
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0], `${label}: rolagem horizontal`).toBeLessThanOrEqual(width[1]);
  if (!mobile) return;
  const small = await page.locator("main").evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")]
      .filter((element) => element.checkVisibility() && element.getClientRects().length > 0)
      .map((element) => ({ text: element.textContent?.trim(), box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44).map(({ text }) => text));
  expect(small, `${label}: alvo menor que 44 × 44`).toEqual([]);
}

const MOMENTS: [string, Sky, string, RegExp][] = [
  ["05:45", "limpo", "Dia", /sol \d+° acima do horizonte, céu limpo/],
  ["08:40", "limpo", "Dia", /^Céu às 08:40 no Rio de Janeiro: dia, sol \d+° acima do horizonte, céu limpo\./],
  ["15:30", "chuva", "Dia", /^Céu às 15:30 no Rio de Janeiro: dia, .*, chuva\./],
  ["21:00", "limpo", "Noite", /^Céu às 21:00 no Rio de Janeiro: noite, sol \d+° abaixo do horizonte, céu limpo/],
];

for (const [time, sky, phase, label] of MOMENTS) {
  test(`céu das ${time} (${sky}): fase, nome, nascer e pôr, contraste e acessibilidade`, async ({ page }, testInfo) => {
    await open(page, time, sky);
    const frame = page.locator(".day-line__frame");
    await expect(frame).toHaveAttribute("data-phase", phase);
    await expect(frame).toHaveAttribute("data-clima", sky);
    await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", label);
    await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /Sol nasce 05:13 e se põe 18:01\.$/);
    if (testInfo.project.name === "desktop") {
      await expect(page.locator(".live-sky__tick").first()).toHaveText("nasce 05:13");
      await expect(page.locator(".live-sky__tick--set")).toHaveText("põe 18:01");
    } else await expect(page.locator(".live-sky__tick span").first()).toBeHidden();
    await audit(page, testInfo, `hoje-${time.replace(":", "")}-${sky}`);
  });
}

test("o céu não depende do tema: a Noite só escurece a janela", async ({ page }) => {
  // O AppShell aplica o tema quando /api/settings responde; fixar a resposta evita a corrida com a troca manual.
  await page.route("**/api/settings", route => route.fulfill({ json: settings }));
  await open(page, "12:00", "limpo");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("tp.theme"))).toBe("light");
  const read = () => page.locator(".day-line__frame").evaluate((el) => [el.getAttribute("data-phase"), el.style.getPropertyValue("--sky-top")]);
  const [dayPhase, dayTop] = await read();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await expect.poll(async () => (await read())[1]).not.toBe(dayTop);
  const [nightPhase] = await read();
  expect(nightPhase).toBe(dayPhase);
});

/** Nuvens à vista: cada nuvem é um retângulo com dois círculos; o grupo some com display:none
 *  (checkVisibility não enxerga o display de um <g> do SVG). */
const clouds = (page: Page) => page.locator(".live-sky__weather--clouds rect")
  .evaluateAll((items) => items.filter((item) => getComputedStyle(item.parentElement!).display !== "none").length);

test("clima: no máximo quatro nuvens e chuva a 40%", async ({ page }) => {
  await open(page, "15:30", "chuva");
  expect(await clouds(page)).toBeLessThanOrEqual(4);
  await expect(page.locator(".live-sky__weather--rain")).toHaveCSS("opacity", "0.4");
});

test("poucas nuvens mostra só duas", async ({ page }) => {
  await open(page, "12:00", "nublado_leve");
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-clima", "nublado-leve");
  expect(await clouds(page)).toBe(2);
});

test("sem clima, o chip some e o céu continua pela hora", async ({ page }) => {
  await open(page, "08:40", null);
  await expect(page.locator(".weather-chip")).toHaveCount(0);
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-phase", "Dia");
  await expect(page.locator(".live-sky__scene")).not.toHaveAttribute("aria-label", /limpo|nublado|chuva|neblina/);
  await page.getByText("Céu de hoje").click();
  await expect(page.getByText("Sem previsão do tempo, o céu segue só a hora.")).toBeVisible();
});

test("Céu de hoje lista os horários e a atribuição do tempo", async ({ page }) => {
  await open(page, "08:40", "limpo");
  await page.getByText("Céu de hoje").click();
  const list = page.locator("details:has(summary:text('Céu de hoje')) li");
  await expect(list.nth(1)).toHaveText("05:13Sol nasce");
  await expect(list.nth(5)).toHaveText("18:01Sol se põe");
  await expect(page.getByText("Dados do tempo: Open-Meteo.com (CC BY 4.0).", { exact: false })).toBeVisible();
});

test("o relógio para com a aba oculta e volta na hora certa", async ({ page }) => {
  await page.clock.install({ time: new Date(AT("08:40")) });
  await mock(page, "limpo");
  await page.goto("/hoje");
  const now = page.locator(".day-line__now .stage__tag");
  await expect(now).toHaveText("agora 08:40");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(5 * 60_000);
  await expect(now).toHaveText("agora 08:40");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(now).toHaveText("agora 08:45");
});

test("demonstração: Ajustes › Sobre abre o Hoje em outra hora e com outro tempo", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(AT("08:40")));
  await mock(page, "limpo");
  await page.goto("/ajustes/sobre");
  // Sobre apresenta a família com os ícones dos atalhos; o nome escrito acompanha cada ícone.
  const familia = page.getByRole("list", { name: "Aplicativos da família" });
  await expect(familia.getByRole("listitem")).toHaveText([/TomorrowPath/, /Reading Room/, /Gaming Room/]);
  await expect(familia.locator("use")).toHaveCount(3);
  const hour = page.getByLabel("Hora");
  await hour.fill("930");
  await page.getByRole("button", { name: "Chuva", exact: true }).click();
  await expect(page.getByRole("link", { name: "Passar o dia no Hoje" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Chuva", exact: true })).toHaveAttribute("aria-pressed", "true");
  await audit(page, testInfo, "ajustes-sobre");
  await page.getByRole("link", { name: "Ver no Hoje" }).click();
  await expect(page).toHaveURL(/\/hoje\?h=15:30&clima=chuva$/);
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-clima", "chuva");
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /^Céu às 15:30 .*, chuva\./);
  await expect(page.getByText("Demonstração do céu às 15:30, com chuva. A sobra e a agenda continuam as de agora.")).toBeVisible();
  // Só o céu muda: o "agora" da linha continua o do relógio.
  await expect(page.locator(".day-line__now .stage__tag")).toHaveText("agora 08:40");
  await audit(page, testInfo, "demo-1530-chuva");
  const body = () => page.evaluate(() => document.activeElement === document.body);
  await page.getByRole("link", { name: "Voltar ao relógio" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/hoje$/);
  // O link some com a demonstração: o foco vai para a manchete, nunca para o body.
  await expect.poll(body).toBe(false);
  await expect(page.locator("#conteudo h1")).toBeFocused();
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /^Céu às 08:40/);
});

test.describe("com movimento", () => {
  test.use({ reducedMotion: "no-preference" });
  test("passar o dia anda uma vez e pausa com a aba oculta", async ({ page }) => {
    await page.clock.install({ time: new Date(AT("08:40")) });
    await mock(page, "limpo");
    await page.goto("/hoje?passar=1&clima=limpo");
    const scene = page.locator(".live-sky__scene");
    const label = async () => (await scene.getAttribute("aria-label")) ?? "";
    // Anda: sai das 05:00 sozinho.
    await expect.poll(label).toMatch(/^Céu às (0[6-9]|1\d|2\d|0[01]):/);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const paused = await label();
    await page.clock.runFor(3000);
    expect(await label()).toBe(paused);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(20_000);
    await expect(scene).toHaveAttribute("aria-label", /^Céu às 01:00/);
    // Uma vez só: depois da 01:00 o céu fica parado.
    await page.clock.runFor(5000);
    await expect(scene).toHaveAttribute("aria-label", /^Céu às 01:00/);
  });
});

test("sem movimento, passar o dia fica parado na hora pedida", async ({ page }) => {
  await page.clock.install({ time: new Date(AT("08:40")) });
  await mock(page, "limpo");
  await page.goto("/hoje?passar=1&clima=limpo");
  await page.clock.runFor(3000);
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /^Céu às 05:00/);
});

test("a volta usa o céu vivo", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(AT("08:40")));
  await mock(page, "limpo", { ...DAY, previous_open_on: "2026-10-18", carried: [task(8, "Marcar dentista", { planned_on: "2026-10-20" })] });
  await page.goto("/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nada se perdeu.");
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-phase", "Dia");
  await audit(page, testInfo, "volta-0840");
});

test("o encerramento das 22:10 tem céu de noite", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(AT("22:10")));
  await mock(page, "limpo");
  await page.route("**/api/rituals/days/2026-10-24/close", (route) => route.fulfill({ json: { date: "2026-10-24", state: "rascunho", decisions: [], diary: "", closed_at: null, revision: 1, open_tasks: [], done_tasks: [], moved: [] } }));
  await page.goto("/hoje/encerrar");
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-phase", "Noite");
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /^Céu às 22:10 .*: noite/);
  await audit(page, testInfo, "encerramento-2210");
});

for (const [before, after] of [["limpo", "chuva"], ["limpo", null], [null, "chuva"]] as const) {
  test(`regressão: refresh ${before} para ${after} chega ao céu aberto`, async ({ page }) => {
    await page.clock.install({ time: new Date(AT("08:40")) });
    await mock(page, before);
    let current: Sky | null = before;
    let refreshes = 0;
    await page.route("**/api/weather", (route) => route.fulfill({ json: weather("08:00", current) }));
    await page.route("**/api/weather/refresh", (route) => {
      refreshes++;
      return route.fulfill({ json: weather("08:00", current) });
    });
    await page.goto("/hoje");
    await expect.poll(() => refreshes).toBe(1);
    await expect(page.locator(".day-line__frame")).toHaveAttribute("data-clima", before ?? "limpo");
    current = after;
    await page.clock.fastForward(3_601_000);
    await expect.poll(() => refreshes).toBe(2);
    if (after) {
      await expect(page.locator(".day-line__frame")).toHaveAttribute("data-clima", after);
      await expect(page.locator(".weather-chip")).toContainText("Chuva");
    } else {
      await expect(page.locator(".weather-chip")).toHaveCount(0);
      await expect(page.locator(".live-sky__scene")).not.toHaveAttribute("aria-label", /céu limpo|chuva/);
    }
  });
}

test("regressão: movimento reduzido muda durante a demonstração e em Sobre", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date(AT("08:40")) });
  await mock(page, "limpo");
  await page.goto("/hoje?passar=1&clima=limpo");
  const scene = page.locator(".live-sky__scene");
  await expect(scene).toHaveAttribute("aria-label", /^Céu às/);
  await page.clock.runFor(1000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Deixa o navegador entregar MediaQueryList.change antes de congelar o quadro.
  await page.waitForTimeout(100);
  const paused = await scene.getAttribute("aria-label");
  await page.clock.runFor(1000);
  await expect(scene).toHaveAttribute("aria-label", paused!);
  await page.goto("/ajustes/sobre");
  const play = page.getByRole("link", { name: "Passar o dia no Hoje" });
  await expect(play).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(play).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(play).toHaveCount(0);
});

test("regressão: rótulo do sol cede espaço ao sono e reaparece sem colisão", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Os textos do sono aparecem a partir de 1400 px.");
  await page.clock.setFixedTime(new Date(AT("08:40")));
  await mock(page, "limpo", { ...DAY, sleep_enabled: true, window: { wake: "05:13", bed: "18:00" } });
  await page.goto("/hoje");
  await expect(page.locator(".day-line__end--bed span")).toBeVisible();
  await expect(page.locator(".live-sky__tick--set span")).toBeHidden();
  await expect(page.locator(".live-sky__tick").first().locator("span")).toBeHidden();
  await expect(page.locator(".live-sky__tick--set svg")).toBeVisible();
  await expect(page.locator(".live-sky__scene")).toHaveAttribute("aria-label", /se põe 18:01/);
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(page.locator(".live-sky__tick--set span")).toBeVisible();
  await expect(page.locator(".live-sky__tick").first().locator("span")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".live-sky__tick--set span")).toBeHidden();
});

for (const time of ["15:30", "21:00", "15:05"]) {
  test(`regressão: nome do bloco para antes do agora às ${time}`, async ({ page }) => {
    await open(page, time, "chuva");
    const overlaps = await page.locator(".day-line__track").evaluate((track) => {
      const line = track.querySelector(".day-line__now")!.getBoundingClientRect();
      return [...track.querySelectorAll<HTMLElement>(".day-line__block span")]
        .filter((span) => span.checkVisibility({ visibilityProperty: true }))
        .filter((span) => { const box = span.getBoundingClientRect(); return box.left < line.right && box.right > line.left; })
        .map((span) => span.textContent);
    });
    expect(overlaps).toEqual([]);
  });
}

test("regressão: selo da demonstração mostra o clima escolhido sem temperatura real", async ({ page }) => {
  await open(page, "08:40", "limpo", "/hoje?h=21:00&clima=chuva");
  await expect(page.locator(".weather-chip")).toContainText("Chuva");
  await expect(page.locator(".weather-chip")).not.toContainText("24°");
  await page.getByRole("link", { name: "Voltar ao relógio" }).click();
  await expect(page.locator(".weather-chip")).toContainText("24°");
});

test("regressão: Sobre abre o aviso local completo da SunCalc", async ({ page }) => {
  await page.goto("/ajustes/sobre");
  await page.getByRole("link", { name: "SunCalc (BSD-2)" }).click();
  await expect(page.locator("body")).toContainText("Volodymyr Agafonkin");
  await expect(page.locator("body")).toContainText("THIS SOFTWARE IS PROVIDED");
});

test("regressão: Sobre acompanha a preferência de movimento sem remontar", async ({ page }) => {
  await page.goto("/ajustes/sobre");
  const play = page.getByRole("link", { name: "Passar o dia no Hoje" });
  await expect(play).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(play).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(play).toHaveCount(0);
});

test("refresh no Encerramento preserva a leitura do horário escolhido", async ({ page }) => {
  await page.clock.install({ time: new Date(AT("22:10")) });
  await mock(page, "limpo");
  await page.route("**/api/rituals/days/2026-10-24/close", (route) => route.fulfill({ json: { date: "2026-10-24", state: "rascunho", decisions: [], diary: "", closed_at: null, revision: 1, open_tasks: [], done_tasks: [], moved: [] } }));
  let historical: Sky = "limpo";
  await page.route("**/api/weather?*", (route) => route.fulfill({ json: weather("22:00", historical, 22) }));
  // O refresh corrente difere da leitura das 22:00.
  await page.route("**/api/weather/refresh", (route) => route.fulfill({ json: weather("23:00", "nublado", 25) }));
  await page.goto("/hoje/encerrar");
  await expect(page.locator(".weather-chip")).toContainText("22°");
  historical = "chuva";
  await page.clock.fastForward(3_601_000);
  await expect(page.locator(".day-line__frame")).toHaveAttribute("data-clima", "chuva");
  await expect(page.locator(".weather-chip")).toContainText("22°");
});
