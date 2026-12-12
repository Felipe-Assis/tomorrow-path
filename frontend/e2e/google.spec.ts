import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

test("Agenda abre no dia local se o mês da URL é inválido", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-25T01:00:00Z"));
  const calendar = page.waitForRequest("**/api/time/calendar?**");
  await page.goto("/tempo/agenda?data=2026-13-01");
  await expect(page.locator("#agenda-date")).toHaveValue("2026-10-24");
  expect((await calendar).url()).toContain("from=2026-10-24&to=2026-10-25");
});

for (const [name, url] of [
  ["agenda", "/tempo/agenda?data=2026-10-29"], ["ajustes", "/ajustes/google"],
  ["hoje", "/hoje"], ["semana", "/semana?inicio=2026-10-26"],
]) {
  for (const reverse of [false, true]) {
    test(`Falhas simultâneas mantêm a causa permanente em ${name} (${reverse ? "cota primeiro" : "cota por último"})`, async ({ page }, info) => {
      await page.clock.setFixedTime(new Date("2026-10-29T12:30:00Z"));
      const last = "2026-10-29T12:00:00Z";
      const issues = [
        { calendar_id: "a", name: "Principal", code: "invalid_request", last_success_at: last },
        { calendar_id: "b", name: "Outra", code: "quota", last_success_at: last },
      ];
      if (reverse) issues.reverse();
      const state = {
        configured: true, connected: true, status: "atrasada", last_success_at: last,
        last_error_code: issues[1].code, calendar_errors: issues, list_allowed: true, events: [],
        calendars: issues.map(issue => ({ ...issue, timezone: "America/Sao_Paulo", selected: true, status: "atrasada" })),
      };
      await page.route("**/api/time/calendar?**", route => route.fulfill({ json: state }));
      await page.route("**/api/time/calendar/status", route => route.fulfill({ json: state }));
      for (const path of ["today", "weeks/*"]) {
        await page.route(`**/api/rituals/${path}`, async route => {
          const response = await route.fetch();
          const body = await response.json();
          await route.fulfill({ json: { ...body, calendar_connected: true,
            calendar_status: state.status, calendar_last_success_at: last,
            calendar_last_error_code: state.last_error_code, calendar_errors: issues } });
        });
      }
      await page.goto(url);
      const notice = page.locator(".google__freshness");
      await expect(notice).toContainText("Isso é um defeito do TomorrowPath");
      await expect(notice).not.toContainText("tenta de novo sozinho");
      await expect(notice).toContainText("Última sincronização");
      for (const theme of ["light", "dark"]) {
        await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
        expect((await new AxeBuilder({ page }).include(".google__freshness").analyze()).violations).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        if (!reverse) await notice.screenshot({ path: info.outputPath(`mixed-${name}-${theme}.png`) });
      }
    });
  }
}

test("Em dia, a data da leitura fica só em Ajustes; com atraso, ícone e texto ficam na mesma linha (N-2)", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-10-29T12:30:00Z"));
  const last = "2026-10-29T12:00:00Z";
  const state = {
    configured: true, connected: true, status: "ok", last_success_at: last, last_error_code: null as string | null,
    calendar_errors: [], list_allowed: true, events: [],
    calendars: [{ calendar_id: "primary", name: "Principal", timezone: "America/Sao_Paulo", selected: true, status: "ok", last_success_at: last }],
  };
  await page.route("**/api/time/calendar?**", route => route.fulfill({ json: state }));
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: state }));
  for (const path of ["today", "weeks/*"]) {
    await page.route(`**/api/rituals/${path}`, async route => {
      const body = await (await route.fetch()).json();
      await route.fulfill({ json: { ...body, calendar_connected: true, calendar_status: state.status,
        calendar_last_success_at: last, calendar_last_error_code: state.last_error_code, calendar_errors: [] } });
    });
  }
  const pages = [["agenda", "/tempo/agenda?data=2026-10-29"], ["hoje", "/hoje"], ["semana", "/semana?inicio=2026-10-26"]];
  for (const [, path] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Última sincronização/)).toHaveCount(0);
  }
  await page.goto("/ajustes/google");
  await expect(page.locator("#google").getByText(/Última sincronização/)).toBeVisible();

  Object.assign(state, { status: "atrasada", last_error_code: "invalid_request" });
  for (const [name, path] of pages) {
    await page.goto(path);
    const notice = page.locator(".google__notice").first();
    await expect(notice).toContainText("Isso é um defeito do TomorrowPath");
    await expect(page.locator(".google__freshness")).toContainText("Última sincronização");
    const [icon, text] = await notice.evaluate(element => [element.querySelector("svg")!, element.querySelector("span")!]
      .map(part => { const box = part.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, left: box.left, right: box.right }; }));
    expect(icon.right, `${name}: ícone à esquerda do texto`).toBeLessThanOrEqual(text.left);
    expect(icon.top, `${name}: ícone na primeira linha do texto`).toBeLessThan(text.top + 24);
    for (const theme of ["light", "dark"]) {
      await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
      await notice.screenshot({ path: info.outputPath(`n2-${name}-${theme}.png`) });
    }
  }
});

test("Google conserva os campos quando o cofre falha e permite tentar de novo", async ({ page }) => {
  await page.addInitScript(() => {
    // Entrega o 503 ao fetch sem o erro de recurso do Chromium, como nos outros testes de Ajustes.
    const fetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      return response.headers.get("x-mock-status") === "503"
        ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
        : response;
    };
  });
  let configured = false;
  let attempts = 0;
  const status = () => ({ configured, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] });
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: status() }));
  await page.route("**/api/time/calendar/credentials", route => {
    attempts++;
    if (attempts === 1) return route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "google_vault", message: "Não foi possível guardar os dados no cofre do Windows." } });
    expect(route.request().postDataJSON()).toEqual({ client_id: "fake-client", client_secret: "fake-secret" });
    configured = true;
    return route.fulfill({ json: status() });
  });
  await page.goto("/ajustes/google");
  const section = page.getByRole("region", { name: "Google Agenda", exact: true });
  const id = section.getByLabel("Client ID", { exact: true });
  const secret = section.getByLabel("Client Secret", { exact: true });
  await id.fill("fake-client");
  await secret.fill("fake-secret");
  await page.getByRole("button", { name: "Salvar dados do Google" }).click();
  await expect(page.getByRole("alert")).toContainText("cofre do Windows");
  await expect(id).toHaveValue("fake-client");
  await expect(secret).toHaveValue("fake-secret");
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("fake-secret");
  await page.getByRole("button", { name: "Salvar dados do Google" }).click();
  await expect(id).toHaveValue("");
  await expect(secret).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

for (const connected of [false, true]) {
  test(`Google usa folha no celular no diálogo de ${connected ? "desconexão" : "permissão"}`, async ({ page }, info) => {
    await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured: true, connected, status: connected ? "ok" : "desligada", last_success_at: null, list_allowed: true, calendars: [] } }));
    await page.goto("/ajustes/google");
    const name = connected ? "Desconectar o Google" : "Conectar o Google Agenda";
    const opener = page.getByRole("button", { name, exact: true });
    for (const theme of ["light", "dark"]) {
      // O tema mora em Ajustes › Aparência; aqui só o atributo muda, como nos outros testes do Google.
      await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
      await opener.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const dialog = page.getByRole("dialog");
      const cancel = dialog.getByRole("button", { name: connected ? "Manter conectado" : "Deixar para depois" });
      await expect(cancel).toBeFocused();
      const bounds = await dialog.boundingBox();
      const buttons = await dialog.getByRole("button").all();
      if (info.project.name === "celular") {
        expect(bounds!.y + bounds!.height).toBeCloseTo(page.viewportSize()!.height, 0);
        const first = (await buttons[0].boundingBox())!;
        const second = (await buttons[1].boundingBox())!;
        expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
        expect(first.width).toBeGreaterThan(bounds!.width - 80);
        expect(second.width).toBeCloseTo(first.width, 0);
      } else {
        expect(bounds!.width).toBeLessThan(700);
      }
      expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`${connected ? "disconnect" : "permission"}-${theme}.png`) });
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(opener).toBeFocused();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const [code, message] of [
  ["unavailable", "Sem conexão com o Google"],
  ["quota", "O TomorrowPath tenta de novo sozinho"],
  ["not_found", "não está mais acessível"],
]) {
  test(`Agenda e Ajustes explicam a falha ${code}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-29T14:00:00Z"));
    const state = {
      configured: true, connected: true, status: "atrasada", last_success_at: "2026-10-29T12:00:00+00:00",
      last_error_code: code, list_allowed: true,
      calendar_errors: [{ calendar_id: "primary", name: "Principal", code, last_success_at: "2026-10-29T12:00:00+00:00" }],
      calendars: [{ calendar_id: "primary", name: "Principal", timezone: "America/Sao_Paulo", selected: true, status: "atrasada", last_success_at: "2026-10-29T12:00:00+00:00" }],
      events: [],
    };
    await page.route("**/api/time/calendar?**", route => route.fulfill({ json: state }));
    await page.route("**/api/time/calendar/status", route => route.fulfill({ json: state }));
    await page.route("**/api/time/calendar/calendars", route => {
      expect(route.request().postDataJSON()).toEqual({ calendar_ids: [] });
      return route.fulfill({ json: { ...state, status: "ok", last_error_code: null, calendar_errors: [], calendars: [{ ...state.calendars[0], selected: false }] } });
    });
    await page.goto("/tempo/agenda?data=2026-10-29");
    await expect(page.getByText(message, { exact: false })).toBeVisible();
    if (code !== "unavailable") await expect(page.getByText("Sem conexão com o Google", { exact: false })).toHaveCount(0);
    if (code === "not_found") await page.getByRole("link", { name: "Tirar da lista" }).click();
    else await page.goto("/ajustes/google");
    const section = page.getByRole("region", { name: "Google Agenda", exact: true });
    await expect(section.getByText(message, { exact: false })).toBeVisible();
    if (code === "not_found") {
      await section.getByRole("button", { name: "Tirar da lista" }).click();
      await expect(section.getByText(message, { exact: false })).toHaveCount(0);
      await expect(section.getByRole("checkbox", { name: /Principal/ })).not.toBeChecked();
    }
  });
}

test("Google abre pelos Ajustes, guarda credenciais sem mostrá-las e explica a permissão", async ({ page }, info) => {
  let configured = false;
  await page.route("**/api/time/calendar/status", route => route.fulfill({ json: { configured, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] } }));
  await page.route("**/api/time/calendar/credentials", async route => {
    expect(route.request().postDataJSON()).toEqual({ client_id: "fake-client", client_secret: "fake-secret" });
    configured = true;
    await route.fulfill({ json: { configured, connected: false, status: "desligada", last_success_at: null, list_allowed: false, calendars: [] } });
  });
  await page.goto("/ajustes");
  await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Google Agenda", exact: true }).click();
  const section = page.getByRole("region", { name: "Google Agenda", exact: true });
  await expect(section.getByText(/Crie o projeto/)).toBeVisible();
  await section.getByLabel("Client ID", { exact: true }).fill("fake-client");
  await section.getByLabel("Client Secret", { exact: true }).fill("fake-secret");
  await section.getByRole("button", { name: "Salvar dados do Google" }).click();
  await expect(section.getByLabel("Client Secret", { exact: true })).toHaveValue("");
  await section.getByRole("button", { name: "Conectar o Google Agenda", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Conectar o Google Agenda", exact: true });
  await expect(dialog.getByText("Não cria, não muda e não apaga eventos.")).toBeVisible();
  await expect(dialog.getByText("Não lê e-mails.")).toBeVisible();
  await dialog.getByRole("button", { name: "Deixar para depois" }).click();
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("fake-secret");
  for (const theme of ["Dia", "Noite"]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme === "Noite" ? "dark" : "light");
    const violations = (await new AxeBuilder({ page }).include("#google").analyze()).violations;
    expect(violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await section.screenshot({ path: info.outputPath(`google-${theme}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Agenda preserva evento e data da última sincronização sem conexão", async ({ page }, info) => {
  await page.route("**/api/time/calendar?**", route => route.fulfill({ json: {
    connected: true, status: "atrasada", last_success_at: "2026-10-29T12:00:00+00:00", last_error_code: "unavailable", calendar_errors: [],
    events: [{ external_id: "a", calendar_id: "primary", calendar_name: "Principal", title: "Reunião sintética", start: "2026-10-29T09:00:00-03:00", end: "2026-10-29T10:00:00-03:00", start_date: null, end_date: null, busy: true, recurring: true, response: "tentative", event_type: "default", timezone: "America/Sao_Paulo" }],
  } }));
  await page.goto("/tempo/agenda?data=2026-10-29");
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  await expect(page.getByText("Reunião sintética", { exact: true })).toBeVisible();
  await expect(page.getByText(/Sem conexão com o Google/)).toBeVisible();
  await expect(page.getByText(/Última sincronização.*29\/10\/2026/)).toBeVisible();
  await expect(page.getByText(/09:00.*10:00/)).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    await page.screenshot({ path: info.outputPath(`agenda-${theme}.png`) });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
