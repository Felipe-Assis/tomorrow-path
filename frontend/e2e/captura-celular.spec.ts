// Autorização do celular em Salas (docs/contracts/room-capture-v1.md). Hub e salas são simulados.
// Recusas HTTP viram console.error no navegador; por isso este arquivo fica fora do guard das fixtures.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { settings } from "../tests/settings-data";

type Destination = { room: "content" | "social"; scope: "default" | "personal" | "work"; offline?: boolean };
const code = "0a".repeat(32);
const secrets = { installation_id: "3f0c4a52-7d0e-4c1b-9a55-0123456789ab", owner_id: "c".repeat(64) };
const fold = "Autorizar o celular no Content ou no Social";

let versions = 0;
/** Como no hub, cada vínculo ganha outra versão, mesmo ao refazer o mesmo destino. */
const link = (target: Destination) => ({ ...target, version: `00000000-0000-4000-8000-${String(++versions).padStart(12, "0")}` });

/** Hub em memória: `answer` troca as respostas de uma rota e `gate` as segura. */
async function hub(page: Page, linked: Destination[] = [], theme: "light" | "dark" = "light") {
  const state = {
    linked: linked.map(link), calls: [] as { path: string; body: unknown }[],
    answer: {} as Record<string, { status: number; code: string } | undefined>,
    gate: {} as Record<string, Promise<void> | undefined>,
  };
  await page.route("**/api/settings", route => route.fulfill({ json: { ...settings, theme } }));
  await page.route("**/api/rooms", route => route.fulfill({ json: [] }));
  await page.route("**/api/rooms/*/refresh*", route => route.fulfill({ json: {
    room: "reading", reader_id: null, year: 2026, state: "unknown", title: null, message: null, last_consultation: null,
    fetched_at: null, last_attempt_at: null, error_code: null, stale: true, payload: null,
  } }));
  await page.route("**/api/room-capture/*", async route => {
    const path = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const body = route.request().postDataJSON() as Destination & { code?: string; expected_version?: string };
    state.calls.push({ path, body });
    await state.gate[path];
    const answer = state.answer[path];
    if (answer) return route.fulfill({ status: answer.status, json: { code: answer.code, message: "Recusado." } });
    if (path === "pair") {
      const target = { room: body.room, scope: body.scope };
      state.linked = [...state.linked, link(target)];
      return route.fulfill({ json: { ...target, ...secrets } });
    }
    if (path === "forget") {
      if (!state.linked.some(item => item.room === body.room && item.version === body.expected_version)) {
        return route.fulfill({ status: 409, json: { code: "capture_link_changed", message: "Recusado." } });
      }
      state.linked = state.linked.filter(item => item.room !== body.room);
      return route.fulfill({ json: { room: body.room } });
    }
    return route.fulfill({ json: { items: state.linked.map(({ offline, ...item }) => ({ ...item, state: offline ? "offline" : "linked" })) } });
  });
  return state;
}

function holding() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

async function open(page: Page) {
  await page.goto("/salas");
  await page.getByText(fold, { exact: true }).click();
}
const status = (page: Page) => page.locator("#aviso-captura");
const field = (page: Page) => page.getByLabel(/^Código do (Content|Social) Room$/);
const submit = (page: Page) => page.getByRole("button", { name: "Autorizar celular" });

/** Nem código nem identificadores em HTML, endereço, histórico ou armazenamento do navegador. */
async function expectNoSecrets(page: Page) {
  const traces = await page.evaluate(() => [
    document.documentElement.outerHTML, location.href, JSON.stringify(history.state),
    JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }),
  ].join("\n"));
  for (const secret of [code, secrets.installation_id, secrets.owner_id]) expect(traces.includes(secret)).toBe(false);
}

test("sem uso fica em uma linha e não consulta o hub antes de abrir", async ({ page }) => {
  const state = await hub(page);
  await page.goto("/salas");
  await expect(page.getByText(fold, { exact: true })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  expect(state.calls).toEqual([]);
  await page.getByText(fold, { exact: true }).click();
  await expect(page.getByRole("radio")).toHaveCount(3);
  // Nenhum destino vem marcado e o código só é pedido depois da escolha.
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(field(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Retirar/ })).toHaveCount(0);
  expect(new Set(state.calls.map(call => call.path))).toEqual(new Set(["status"]));
});

test("autoriza e retira só com o teclado, sem perder o foco nem expor o código", async ({ page }) => {
  const state = await hub(page);
  await page.goto("/salas");
  await page.locator("summary", { hasText: fold }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /Social Room, Trabalho/ })).toBeChecked();
  const form = page.locator("form", { has: field(page) });
  await expect(form).toContainText("Criar retornos em Trabalho e corrigir o rascunho dos que enviou.");
  await expect(form).toContainText("Todos em que você abre o TomorrowPath com a sua conta do Tailscale.");
  await expect(form).toContainText("Enquanto o TomorrowPath e o Social Room estiverem abertos neste PC.");
  await expect(form).toContainText("O destino e o texto ficam no aparelho, mesmo depois do envio, até você apagar lá.");
  await expect(form.getByRole("list", { name: "Como obter o código" })).toContainText("escolha Celular, gere o código para Trabalho");

  await page.keyboard.press("Tab");
  await expect(field(page)).toBeFocused();
  await page.keyboard.insertText(` ${code}\n`);
  await expectNoSecrets(page);
  await page.keyboard.press("Enter");
  await expect(status(page)).toContainText("Celular autorizado: Social Room, Trabalho.");
  // A versão para retirar só vem do status, consultado de novo depois de autorizar.
  expect(state.calls.slice(-2)).toEqual([{ path: "pair", body: { room: "social", scope: "work", code } }, { path: "status", body: {} }]);
  const { version } = state.linked[0]!;
  await expect(page.locator("#captura-social-work")).toBeFocused();
  await expect(field(page)).toHaveCount(0);
  // Uma sala guarda uma autorização: a outra opção do Social sai da escolha.
  await expect(page.getByRole("radio")).toHaveCount(1);
  await expectNoSecrets(page);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Retirar autorização do Social Room" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(status(page)).toContainText("Autorização retirada do Social Room. O que está guardado no celular continua lá até você apagar.");
  expect(state.calls.slice(-2)).toEqual([{ path: "forget", body: { room: "social", expected_version: version } }, { path: "status", body: {} }]);
  await expect(page.getByRole("radio", { name: /Social Room, Pessoal/ })).toBeFocused();
  await expect(page.getByRole("radio")).toHaveCount(3);
});

test("código com formato errado não sai da tela e trocar o destino limpa o campo", async ({ page }) => {
  const state = await hub(page);
  await open(page);
  await page.getByRole("radio", { name: /Content Room/ }).check();
  for (const [value, message] of [
    ["", "Cole o código da sala."],
    ["content:2026:default", "Este é o código do resumo."],
    [code.slice(1), "O código está incompleto ou tem caracteres a mais."],
  ]) {
    await field(page).fill(value);
    await submit(page).click();
    await expect(status(page)).toContainText(message);
    await expect(field(page)).toHaveAttribute("aria-invalid", "true");
    await expect(field(page)).toBeFocused();
  }
  await field(page).fill(code);
  await expect(status(page)).toBeEmpty();
  await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
  await expect(field(page)).toHaveValue("");
  await page.getByRole("radio", { name: /Content Room/ }).check();
  await expect(field(page)).toHaveValue("");
  expect(state.calls.some(call => call.path === "pair")).toBe(false);
});

test("código recusado é apagado e sala fechada permite repetir com o mesmo código", async ({ page }) => {
  const state = await hub(page);
  await open(page);
  await page.getByRole("radio", { name: /Content Room/ }).check();
  for (const [http, reason, message] of [
    [403, "capture_forbidden", "O Content Room recusou o código."],
    [409, "capture_conflict", "O Content Room mudou de sessão."],
  ] as const) {
    state.answer.pair = { status: http, code: reason };
    await field(page).fill(code);
    await submit(page).click();
    await expect(status(page)).toContainText(message);
    await expect(field(page)).toHaveValue("");
    await expect(field(page)).toBeFocused();
    await expect(page.locator(".phone-links")).toHaveCount(0);
  }
  state.answer.pair = { status: 503, code: "capture_offline" };
  await field(page).fill(code);
  await submit(page).click();
  await expect(status(page)).toContainText("O Content Room não respondeu.");
  await expect(submit(page)).toBeFocused();
  await expectNoSecrets(page);
  state.answer.pair = undefined;
  await submit(page).click();
  await expect(status(page)).toContainText("Celular autorizado: Content Room.");
});

test("autorização feita em outra janela aparece no lugar da nova", async ({ page }) => {
  const state = await hub(page);
  await open(page);
  await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
  await field(page).fill(code);
  state.linked = [link({ room: "social", scope: "work" })];
  state.answer.pair = { status: 409, code: "capture_already_linked" };
  await submit(page).click();
  await expect(status(page)).toHaveText("O Social Room já tem uma autorização. Para fazer outra, retire a atual.");
  await expect(page.locator(".phone-links li")).toHaveCount(1);
  await expect(page.locator(".phone-links")).toContainText("Social Room, Trabalho");
  await expect(page.locator("#captura-social-work")).toBeFocused();
});

test("durante a autorização, destino e ações ficam travados", async ({ page }) => {
  const state = await hub(page, [{ room: "content", scope: "default" }]);
  const late = holding();
  state.gate.pair = late.promise;
  try {
    await open(page);
    await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
    await field(page).fill(code);
    await field(page).press("Enter");
    await expect(status(page)).toHaveText("Autorizando…");
    await field(page).press("Enter");
    await page.getByRole("radio", { name: /Social Room, Trabalho/ }).click({ force: true });
    await expect(page.getByRole("radio", { name: /Social Room, Pessoal/ })).toBeChecked();
    await page.getByRole("button", { name: "Retirar autorização do Content Room" }).click({ force: true });
    late.release();
    await expect(status(page)).toContainText("Celular autorizado: Social Room, Pessoal.");
    expect(state.calls.filter(call => call.path === "pair")).toHaveLength(1);
    expect(state.calls.some(call => call.path === "forget")).toBe(false);
  } finally { late.release(); }
});

for (const exit of ["recolher", "trocar de tela"] as const) {
  test(`resposta que chega depois de ${exit} não aparece na nova abertura`, async ({ page }) => {
    const state = await hub(page);
    const late = holding();
    state.gate.pair = late.promise;
    try {
      await open(page);
      await page.getByRole("radio", { name: /Content Room/ }).check();
      await field(page).fill(code);
      await submit(page).click();
      await expect(status(page)).toHaveText("Autorizando…");
      if (exit === "recolher") {
        await page.getByText(fold, { exact: true }).click();
      } else {
        await page.locator('a[href="/metas"]:visible').first().click();
        await expect(page).toHaveURL(/\/metas$/);
      }
      await expect(field(page)).toHaveCount(0);
      await expectNoSecrets(page);
      if (exit === "trocar de tela") await page.goBack();
      await page.getByText(fold, { exact: true }).click();
      await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
      await expect(field(page)).toHaveValue("");
      const answered = page.waitForResponse("**/api/room-capture/pair");
      late.release();
      await (await answered).finished();
      // A resposta da abertura anterior não muda a escolha nem anuncia sucesso aqui.
      await expect(status(page)).toBeEmpty();
      await expect(page.getByRole("radio", { name: /Social Room, Pessoal/ })).toBeChecked();
      await expect(page.locator(".phone-links")).toHaveCount(0);
      // A próxima abertura mostra o que o hub confirma.
      await page.getByText(fold, { exact: true }).click();
      await page.getByText(fold, { exact: true }).click();
      await expect(page.locator(".phone-links")).toContainText("Content Room");
    } finally { late.release(); }
  });
}

test("sair do documento apaga o código antes de o navegador guardar a página", async ({ page }) => {
  await hub(page);
  await open(page);
  await page.getByRole("radio", { name: /Content Room/ }).check();
  await field(page).fill(code);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await expect(field(page)).toHaveCount(0);
  await page.getByText(fold, { exact: true }).click();
  await page.getByRole("radio", { name: /Content Room/ }).check();
  await expect(field(page)).toHaveValue("");
});

test("sala sem resposta continua na lista e pode ser retirada", async ({ page }) => {
  const state = await hub(page, [{ room: "content", scope: "default" }, { room: "social", scope: "work", offline: true }]);
  const [content, social] = state.linked;
  await open(page);
  const items = page.locator(".phone-links li");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("Celular autorizado");
  await expect(items.nth(1)).toContainText("Social Room, Trabalho");
  await expect(items.nth(1)).toContainText("Sala sem resposta");
  await expect(items.nth(1)).toContainText("O celular pode voltar a enviar se a sala responder.");
  // Nenhuma sala com vínculo volta a oferecer autorização.
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Conferir de novo" })).toBeVisible();
  await page.getByRole("button", { name: "Retirar autorização do Social Room" }).click();
  await expect(status(page)).toContainText("Autorização retirada do Social Room.");
  expect(state.calls.find(call => call.path === "forget")?.body).toEqual({ room: "social", expected_version: social!.version });
  expect(state.linked).toEqual([content]);
  await expect(items).toHaveCount(1);
});

test("versão trocada em outra janela não é retirada, nem no mesmo destino", async ({ page }) => {
  const state = await hub(page, [{ room: "content", scope: "default" }, { room: "social", scope: "work" }]);
  const [original, social] = state.linked;
  const forgets = () => state.calls.filter(call => call.path === "forget").map(call => call.body);
  await open(page);
  const remove = page.getByRole("button", { name: "Retirar autorização do Content Room" });
  await remove.focus();
  const replacement = link({ room: "content", scope: "default" });
  state.linked = [replacement, social!];
  await page.keyboard.down("Enter");
  await expect(status(page)).toHaveText("A autorização do Content Room mudou em outra janela e não foi retirada. Confira como está agora.");
  // Um segundo keydown antes do keyup simula a repetição da tecla mantida.
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.locator("#captura-content")).toBeFocused();
  expect(forgets()).toEqual([{ room: "content", expected_version: original!.version }]);
  expect(state.linked).toEqual([replacement, social]);

  // Só voltar ao botão e apertar Enter de novo retira a versão conferida.
  await page.keyboard.press("Tab");
  await expect(remove).toBeFocused();
  await page.keyboard.down("Enter");
  await expect(status(page)).toContainText("Autorização retirada do Content Room.");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  const contentChoice = page.getByRole("radio", { name: /Content Room/ });
  await expect(contentChoice).toBeFocused();
  await expect(contentChoice).not.toBeChecked();
  expect(forgets()).toEqual([
    { room: "content", expected_version: original!.version },
    { room: "content", expected_version: replacement.version },
  ]);
  expect(state.linked).toEqual([social]);
  await expect(page.getByRole("button", { name: "Retirar autorização do Social Room" })).toBeVisible();

  state.linked = [link({ room: "content", scope: "default" })];
  await page.getByText(fold, { exact: true }).click();
  await page.getByText(fold, { exact: true }).click();
  await expect(remove).toBeVisible();
  state.linked = [];
  await remove.click();
  await expect(status(page)).toHaveText("A autorização do Content Room já tinha terminado.");
});

test("reconferir só conserva o código se as autorizações forem as mesmas", async ({ page }) => {
  const state = await hub(page, [{ room: "content", scope: "default" }]);
  await open(page);
  const again = page.getByRole("button", { name: "Conferir de novo" });
  const type = async () => {
    await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
    await field(page).fill(code);
  };
  await type();
  await again.click();
  await expect(status(page)).toBeEmpty();
  await expect(field(page)).toHaveValue(code);

  // Refeito em outra janela: mesma sala e contexto, outra versão.
  state.linked = [link({ room: "content", scope: "default" })];
  await again.click();
  await expect(field(page)).toHaveCount(0);
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);

  // O contexto escolhido foi ocupado por outro: não sobra formulário para enviar.
  await type();
  state.linked = [...state.linked, link({ room: "social", scope: "work" })];
  await again.click();
  await expect(page.locator(".phone-links li")).toHaveCount(2);
  await expect(submit(page)).toHaveCount(0);

  // Sem confirmação do hub também não.
  state.linked = [];
  await again.click();
  await type();
  state.answer.pair = { status: 503, code: "capture_offline" };
  state.answer.status = { status: 503, code: "internal" };
  await submit(page).click();
  await expect(page.getByText("Não foi possível conferir as autorizações.")).toBeVisible();
  await expect(submit(page)).toHaveCount(0);
  await expect(again).toBeFocused();
  state.answer = {};
  await again.click();
  await expect(page.getByRole("radio", { checked: false })).toHaveCount(3);
  await expect(field(page)).toHaveCount(0);
  expect(state.calls.filter(call => call.path === "pair")).toHaveLength(1);
});

test("falha ao retirar mantém a autorização na tela", async ({ page }) => {
  const state = await hub(page, [{ room: "content", scope: "default" }]);
  state.answer.forget = { status: 500, code: "internal" };
  await open(page);
  const remove = page.getByRole("button", { name: "Retirar autorização do Content Room" });
  await remove.click();
  await expect(status(page)).toContainText("Não foi possível retirar a autorização do Content Room.");
  await expect(page.locator(".phone-links li")).toHaveCount(1);
  await expect(remove).toBeFocused();
});

for (const theme of ["light", "dark"] as const) {
  test(`cabe em 320 e 1280 px e passa no axe (${theme})`, async ({ page }, info) => {
    test.skip(info.project.name === "celular", "O teste define as próprias larguras.");
    const state = await hub(page, [], theme);
    const section = page.getByRole("region", { name: "Outras salas" });
    async function check(name: string) {
      for (const width of [320, 1280]) {
        // Alta o bastante para a barra fixa não cobrir a captura.
        await page.setViewportSize({ width, height: 2600 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${name} ${width}`).toBe(true);
        const { violations } = await new AxeBuilder({ page }).include("#outras-salas-t").include("details").analyze();
        expect(violations.map(item => item.id), `${name} ${width}`).toEqual([]);
        await section.screenshot({ path: info.outputPath(`${name}-${width}-${theme}.png`) });
      }
    }
    await page.goto("/salas");
    await check("1-sem-uso");
    await page.getByText(fold, { exact: true }).click();
    await expect(page.getByRole("radio")).toHaveCount(3);
    await check("2-escolha");
    await page.getByRole("radio", { name: /Social Room, Pessoal/ }).check();
    await check("3-termos-e-codigo");
    state.answer.pair = { status: 403, code: "capture_forbidden" };
    await field(page).fill(code);
    await submit(page).click();
    await expect(status(page)).toContainText("recusou o código");
    await check("4-recusa");
    state.answer.pair = undefined;
    await field(page).fill(code);
    await submit(page).click();
    await expect(page.locator(".phone-links")).toBeVisible();
    await check("5-autorizado");
    state.linked[0]!.offline = true;
    await page.getByRole("button", { name: "Conferir de novo" }).click();
    await expect(page.getByText("Sala sem resposta")).toBeVisible();
    await check("6-sala-sem-resposta");
    state.answer.status = { status: 503, code: "internal" };
    await page.getByRole("button", { name: "Conferir de novo" }).click();
    await expect(page.getByText("Não foi possível conferir as autorizações.")).toBeVisible();
    await check("7-sem-confirmacao");
  });
}
