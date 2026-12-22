// Escrita para as salas no /m. As quedas de rede simuladas viram console.error no navegador; por isso
// fora do guard de fixtures.ts, com a própria lista do que é esperado.
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type BrowserContext, type Page, type Route } from "@playwright/test";
import { ANA, content, late, Pc, RUI, social, stored } from "./escrita-salas-pc";

const test = base.extend<{ quiet: void }>({
  quiet: [async ({ context }, use) => {
    const problems: string[] = [];
    context.on("page", page => {
      page.on("pageerror", error => problems.push(error.message));
      page.on("console", message => {
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) problems.push(message.text());
      });
    });
    await use();
    expect(problems).toEqual([]);
  }, { auto: true }],
});

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "celular");
  await page.clock.setFixedTime(new Date("2026-10-26T12:00:00Z"));
});

const shortcut = (page: Page) => page.getByRole("button", { name: "Escrever nas salas", exact: true });
const openWriting = (page: Page) => shortcut(page).click();
const area = (page: Page) => page.getByRole("region", { name: "Escrever para as salas" });
const button = (page: Page, name: string | RegExp) => area(page).getByRole("button", { name, exact: true });
const title = (page: Page, name: string) => area(page).getByRole("heading", { level: 3, name, exact: true });
const pauta = (page: Page) => area(page).getByRole("button", { name: /^Pauta/ });
const retorno = (page: Page) => area(page).getByRole("button", { name: /^Retorno/ });

const visibility = (page: Page, hidden: boolean) => page.evaluate(value => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);

async function start(page: Page) {
  await page.goto("/m/hoje");
  await openWriting(page);
}

/** Aceita guardar no celular e deixa uma pauta guardada, sem enviar. */
async function keepPauta(page: Page, name = "Pauta sintética", text = "Texto sintético") {
  await start(page);
  await pauta(page).click();
  await button(page, "Guardar neste celular").click();
  await area(page).getByLabel("Título").fill(name);
  await area(page).getByLabel("Texto público").fill(text);
  await button(page, "Guardar pauta").click();
  await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
}

async function keepRetorno(page: Page) {
  await area(page).getByLabel("Pessoa").fill("Bia Sintética");
  await area(page).getByLabel("Combinado").fill("Mandar o orçamento");
  await button(page, "Em 7 dias").click();
  await expect(area(page).getByLabel("Data do retorno")).toHaveValue("02/11/2026");
  await area(page).getByLabel("Rascunho").fill("Oi, Bia.");
  await button(page, "Guardar retorno").click();
}

test("quem nunca usou vê o atalho no Hoje; sem permissão a tela ensina a liberar", async ({ page }) => {
  const pc = new Pc();
  await pc.attach(page);
  const files: string[] = [];
  page.on("request", request => files.push(new URL(request.url()).pathname));
  await page.goto("/m/hoje");
  await expect(page.getByRole("button", { name: "Atualizar e enviar pendentes" })).toBeEnabled();
  await expect(shortcut(page)).toBeVisible();
  await expect(shortcut(page)).toHaveAttribute("aria-expanded", "false");
  await expect(area(page)).toHaveCount(0);
  expect(pc.asks).toBe(0);
  expect(files.filter(path => path.includes("RoomWriting"))).toEqual([]);
  expect(await stored(page)).toEqual({ owner: null, rows: null });
  await openWriting(page);
  await expect(area(page).getByRole("heading", { level: 2 })).toBeFocused();
  await expect(area(page).getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
  await expect(area(page).getByRole("listitem")).toHaveCount(3);
  expect(await stored(page)).toEqual({ owner: null, rows: [] });
  await button(page, "Fechar").click();
  await expect(shortcut(page)).toBeFocused();
  await expect(shortcut(page)).toHaveAttribute("aria-expanded", "false");
});

test("sem simulação, o hub responde que nenhuma sala liberou a escrita", async ({ page }) => {
  await start(page);
  await expect(area(page).getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
  expect(await stored(page)).toEqual({ owner: null, rows: [] });
});

test("guardar pede aceite, enviar é outro toque e a correção segue na mesma ficha", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await start(page);
  await pauta(page).click();
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await expect(area(page).getByLabel("Título")).toHaveCount(0);
  await button(page, "Agora não").click();
  expect(await stored(page)).toMatchObject({ owner: null, rows: [] });
  await pauta(page).click();
  await button(page, "Guardar neste celular").click();
  await button(page, "Guardar pauta").click();
  await expect(area(page).getByLabel("Título")).toBeFocused();
  await expect(area(page).getByLabel("Título")).toHaveAccessibleDescription("Escreva um título para a pauta.");
  await area(page).getByLabel("Título").fill("Bastidores da oficina");
  await button(page, "Guardar pauta").click();
  await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
  expect(pc.saves).toHaveLength(0);

  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  await expect(area(page).getByText("No Content Room, abra Peças e busque pelo título.")).toBeVisible();
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  expect(pc.only().fields).toEqual({ title: "Bastidores da oficina", public_text: "" });

  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Texto público").fill("Com o texto novo");
  await button(page, "Guardar correção").click();
  await expect(area(page).getByText("Texto anterior", { exact: true })).toBeVisible();
  expect(pc.only().revision).toBe(1);
  await button(page, "Enviar correção").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.only()).toMatchObject({ revision: 2, fields: { public_text: "Com o texto novo" } });

  await button(page, "Começar outra pauta").click();
  await expect(area(page).getByLabel("Título")).toHaveValue("");
  expect(pc.cards.size).toBe(1);
  // Nada do vínculo aparece na tela nem no endereço.
  const shown = await page.content() + page.url();
  expect(shown).not.toContain(ANA);
  expect(shown).not.toContain(content().installation_id);
});

test("no retorno recebido só o rascunho muda pelo celular", async ({ page }) => {
  const pc = new Pc(social("work"));
  await pc.attach(page);
  await start(page);
  await retorno(page).click();
  await expect(area(page).getByText("Área Trabalho")).toBeVisible();
  await button(page, "Guardar neste celular").click();
  await area(page).getByLabel("Data do retorno").fill("31/02/2026");
  await button(page, "Guardar retorno").click();
  await expect(area(page).getByLabel("Pessoa")).toBeFocused();
  await expect(area(page).getByLabel("Data do retorno")).toHaveAttribute("aria-invalid", "true");
  await keepRetorno(page);
  await button(page, "Enviar retorno").click();
  await expect(area(page).getByText("Recebido", { exact: true })).toBeVisible();
  await expect(area(page).getByText(/No Social Room, selecione Trabalho.+A mensagem não foi enviada ao contato\./)).toBeVisible();
  await button(page, "Corrigir retorno").click();
  await expect(area(page).getByRole("textbox")).toHaveCount(1);
  await area(page).getByLabel("Rascunho").fill("Oi, Bia. Segue o valor.");
  await button(page, "Guardar correção").click();
  await button(page, "Enviar correção").click();
  await expect(area(page).getByText("Recebido", { exact: true })).toBeVisible();
  expect(pc.only().fields).toEqual({ person: "Bia Sintética", commitment: "Mandar o orçamento", due_date: "2026-11-02", draft: "Oi, Bia. Segue o valor." });
});

test("texto longo colado não é cortado e sair com texto novo pede confirmação", async ({ page }) => {
  await new Pc(content()).attach(page);
  await start(page);
  await pauta(page).click();
  await button(page, "Guardar neste celular").click();
  await area(page).getByLabel("Título").fill("Longa");
  await area(page).getByLabel("Texto público").fill("é".repeat(4001));
  await button(page, "Guardar pauta").click();
  await expect(area(page).getByText("O texto tem 4.001 caracteres. O limite é 4.000.")).toBeVisible();
  await expect(area(page).getByLabel("Texto público")).toBeFocused();
  await button(page, "Voltar").click();
  await expect(area(page).getByText("O que você escreveu ainda não foi guardado.")).toBeFocused();
  await button(page, "Continuar escrevendo").click();
  await expect(area(page).getByLabel("Texto público")).toHaveValue("é".repeat(4001));
  await button(page, "Voltar").click();
  await button(page, "Sair sem guardar").click();
  await expect(area(page).getByRole("group", { name: "Para onde escrever" })).toBeFocused();
  await expect(pauta(page)).toContainText("Nada escrito ainda");
});

test("resposta perdida congela o texto e reenviar não cria outra ficha, nem depois de fechar", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  pc.mode = "lost";
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Sem confirmação", { exact: true })).toBeVisible();
  await expect(area(page).getByText(/^O PC ou o Content Room não respondeu\. O texto continua neste celular\./)).toBeVisible();
  await expect(button(page, "Corrigir pauta")).toHaveCount(0);
  pc.mode = "ok";
  await page.reload();
  await openWriting(page);
  await expect(pauta(page)).toContainText("Envio sem confirmação");
  await pauta(page).click();
  expect(pc.saves).toHaveLength(1);
  await button(page, "Enviar de novo").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.saves).toHaveLength(2);
  expect(pc.saves[1]).toEqual(pc.saves[0]);
  expect(pc.only().revision).toBe(1);
});

for (const choice of ["device", "pc"] as const) {
  test(`texto diferente no PC exige escolha: ${choice}`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page);
    await button(page, "Enviar pauta").click();
    await button(page, "Corrigir pauta").click();
    await area(page).getByLabel("Título").fill("Título do celular");
    await button(page, "Guardar correção").click();
    Object.assign(pc.only(), { revision: 2, fields: { title: "Título do PC", public_text: "Texto sintético" } });
    await button(page, "Enviar correção").click();
    const mine = area(page).getByRole("region", { name: "Seu texto, neste celular" });
    const theirs = area(page).getByRole("region", { name: "Texto que está no PC" });
    await expect(mine).toContainText("Título (diferente)Título do celular");
    await expect(theirs).toContainText("Título (diferente)Título do PC");
    await expect(theirs).not.toContainText("Texto público (diferente)");
    expect(pc.only().fields.title).toBe("Título do PC");
    if (choice === "pc") {
      await button(page, "Ficar com o texto do PC").click();
      await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
      await expect(area(page).getByText("Título do PC")).toBeVisible();
      expect(pc.only().revision).toBe(2);
      return;
    }
    await button(page, "Usar o meu texto").click();
    await expect(button(page, "Enviar correção")).toBeVisible();
    expect(pc.only().fields.title).toBe("Título do PC");
    await button(page, "Enviar correção").click();
    await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
    expect(pc.only()).toMatchObject({ revision: 3, fields: { title: "Título do celular" } });
    expect(new Set(pc.saves.map(item => item.request_id)).size).toBe(3);
  });
}

test("ficha apagada no PC não volta sozinha; o texto pode virar uma nova a pedido", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  await button(page, "Enviar pauta").click();
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Título corrigido");
  await button(page, "Guardar correção").click();
  const [old] = pc.cards.keys();
  pc.cards.clear();
  await button(page, "Enviar correção").click();
  await expect(area(page).getByText("Não aceita correção", { exact: true })).toBeVisible();
  expect(pc.cards.size).toBe(0);
  await button(page, "Guardar como nova pauta").click();
  await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
  expect(pc.cards.size).toBe(0);
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.only().fields.title).toBe("Título corrigido");
  expect([...pc.cards.keys()]).not.toContain(old);
});

test("permissão retirada mantém o texto aqui e nada é enviado", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  pc.items = [];
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText(/^O PC não confirmou a permissão para escrever no Content Room\./)).toBeVisible();
  await expect(area(page).getByText(/Cópia de segurança → Conectar salas → Celular no Content Room/)).toBeVisible();
  await expect(area(page).getByText("Pauta sintética")).toBeVisible();
  expect(pc.saves).toHaveLength(0);
  await button(page, "Voltar").click();
  await expect(area(page).getByText("O PC não confirmou a permissão para escrever. O que está guardado aqui não se perde.")).toBeVisible();
});

for (const [reason, status, code] of [
  ["permissão", 403, "capture_forbidden"],
  ["sessão", 409, "capture_conflict"],
] as const) {
  test(`recusa de ${reason} depois da consulta: reconfere a conta antes de reler`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Pauta da Ana");
    let release = () => {};
    await page.route("**/api/mobile/room-capture", async route => {
      if (route.request().postDataJSON().kind !== "save") return route.fallback();
      pc.changeOwner(RUI);
      release = pc.hold();
      await route.fulfill({ status, json: { code, message: "Pedido recusado." } });
    });
    try {
      await button(page, "Enviar pauta").click();
      await expect(area(page).getByRole("status")).toHaveText("Conferindo a conta e a permissão com o PC…");
      await expect(area(page).getByText("Pauta da Ana")).toHaveCount(0);
      release();
      await expect(area(page).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
      await expect(pauta(page)).toHaveCount(0);
      expect(await stored(page)).toMatchObject({ rows: [{ destination: { owner_id: ANA }, draft: { fields: { title: "Pauta da Ana" } } }] });
      pc.changeOwner(ANA, content());
      await button(page, "Conferir de novo").click();
      await pauta(page).click();
      await expect(area(page).getByText("Pauta da Ana")).toBeVisible();
    } finally {
      release();
    }
  });
}

for (const online of [true, false]) {
  test(`envio de versão antiga ${online ? "reconfere a conta" : "relê só o texto local sem conexão"}`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    let asked = 0;
    page.on("request", request => {
      if (request.url().endsWith("/api/mobile/room-capture") && request.postDataJSON()?.kind === "destinations") asked += 1;
    });
    await keepPauta(page, "Pauta inicial da Ana");
    if (!online) {
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      await expect(area(page).getByText("Sem conexão com o PC. Envie quando ele responder.")).toBeVisible();
    }
    const other = await context.newPage();
    await start(other);
    await pauta(other).click();
    await button(other, "Corrigir pauta").click();
    await area(other).getByLabel("Título").fill("Revisão da Ana");
    await button(other, "Guardar correção").click();
    await expect(area(other).getByText("Revisão da Ana")).toBeVisible();
    // Isola a reconsulta do envio da que a outra aba faria após receber a troca de conta.
    await visibility(other, true);
    const before = asked;
    if (online) pc.changeOwner(RUI);
    await expect(area(page).getByText("Pauta inicial da Ana")).toBeVisible();
    // Aciona a versão já desenhada sem que o Playwright realce a aba e provoque uma releitura antes do clique.
    await button(page, "Enviar pauta").dispatchEvent("click");
    if (online) {
      await expect(area(page).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
      await expect(area(page).getByText("Revisão da Ana")).toHaveCount(0);
      expect(asked).toBe(before + 1);
    } else {
      await expect(area(page).getByText("O texto mudou em outra aba. Esta é a versão atual.")).toBeVisible();
      await expect(area(page).getByText("Revisão da Ana")).toBeVisible();
      expect(asked).toBe(before);
    }
    expect(pc.saves).toHaveLength(0);
  });
}

test("texto recusado pelo PC pode ser aproveitado sem ficar preso", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  pc.mode = "refused";
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("O PC não aceitou este texto. O texto continua neste celular. Corrija antes de enviar de novo.")).toBeVisible();
  await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
  await button(page, "Corrigir pauta").click();
  await button(page, "Guardar correção").click();
  // Depois de uma tentativa que pode ter chegado, a recusa não libera a mesma ficha para edição.
  pc.mode = "lost";
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Sem confirmação", { exact: true })).toBeVisible();
  pc.mode = "refused";
  await button(page, "Enviar de novo").click();
  await expect(area(page).getByText("O PC não aceitou este texto. O texto continua neste celular.")).toBeVisible();
  await expect(area(page).getByText(/copie o que quiser aproveitar, exclua daqui e comece outra pauta\./)).toBeVisible();
  // O primeiro envio ainda pode chegar ao PC: o texto não vira outra ficha nem volta à edição.
  await expect(area(page).getByRole("button", { name: /^(Corrigir|Guardar como)/ })).toHaveCount(0);
});

test("conta recusada pelo PC esconde os textos, inclusive depois sem conexão", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Segredo da Ana");
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Segredo da Ana em edição");
  pc.mode = "denied";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  expect(await page.content()).not.toContain("Segredo da Ana");
  expect((await stored(page)).owner).toBeNull();
  pc.mode = "offline";
  await page.reload();
  await openWriting(page);
  await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
  expect(await page.content()).not.toContain("Segredo da Ana");

  // Outra conta usa o mesmo navegador: não vê nem recebe o texto da primeira.
  pc.mode = "ok"; pc.changeOwner(RUI, content(RUI));
  await button(page, "Conferir de novo").click();
  await expect(pauta(page)).toContainText("Toque para começar");
  await pauta(page).click();
  await button(page, "Guardar neste celular").click();
  await expect(area(page).getByLabel("Título")).toHaveValue("");
  // A dona volta: o PC a confirma e o texto guardado reaparece.
  pc.changeOwner(ANA, content(ANA));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(area(page).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
  await pauta(page).click();
  await expect(area(page).getByText("Segredo da Ana", { exact: true })).toBeVisible();
  expect(pc.saves).toHaveLength(0);
});

test("a recusa do Hoje vence uma permissão atrasada", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Segredo da Ana");
  const release = pc.hold();
  const asked = pc.asks;
  // O Hoje só recusa depois que a consulta das salas saiu e ficou presa.
  await page.route("**/api/rituals/today", async route => {
    await expect.poll(() => pc.asks).toBeGreaterThan(asked);
    await route.fulfill({ status: 403, json: { code: "not_owner", message: "Conta recusada." } });
  });
  await page.reload();
  await openWriting(page);
  await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  await late(page, release);
  expect(await page.content()).not.toContain("Segredo da Ana");
  await expect(pauta(page)).toHaveCount(0);
  expect((await stored(page)).owner).toBeNull();
});

for (const afterSync of [false, true]) {
  test(`403 tardio do Hoje ${afterSync ? "após enviar a fila preserva A reconfirmada" : "preserva B confirmada em outra aba"}`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await keepPauta(page, "Texto particular da Ana");
    const rawMark = () => page.evaluate(() => localStorage.getItem("tp.mobile.room-writing-owner"));
    const original = await rawMark();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const held = afterSync ? 2 : 1;
    let requested = 0;
    await page.route("**/api/rituals/today", async route => {
      requested += 1;
      if (requested < held) return route.fallback();
      if (requested > held) return route.abort();
      await gate;
      await route.fulfill({ status: 403, json: { code: "not_owner", message: "Pedido anterior do Hoje recusado." } });
    });
    try {
      if (afterSync) {
        await page.getByRole("button", { name: "Anotar", exact: true }).click();
        await page.getByLabel("Tarefa", { exact: true }).fill("Tarefa sintética para a fila");
        await page.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
      }
      await expect.poll(() => requested).toBe(held);
      pc.changeOwner(RUI, content(RUI));
      const other = await context.newPage();
      await start(other);
      await pauta(other).click();
      await button(other, "Guardar neste celular").click();
      await area(other).getByLabel("Título").fill("Texto particular do Rui");
      await area(other).getByLabel("Texto público").fill("Dados fictícios de outra conta.");
      await button(other, "Guardar pauta").click();
      await expect(area(other).getByText("Texto particular do Rui")).toBeVisible();
      if (afterSync) {
        pc.changeOwner(ANA, content());
        await visibility(other, false);
        await expect(area(other).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
        await expect(pauta(other)).toContainText("Guardada só neste celular");
      }
      const confirmed = await rawMark();
      expect(confirmed).toMatch(new RegExp(`^${afterSync ? ANA : RUI}:`));
      expect(confirmed).not.toBe(original);
      pc.mode = "offline";
      release();
      await expect(page.getByRole("alert").filter({ hasText: "Pedido anterior do Hoje recusado." })).toBeVisible();
      expect(await rawMark()).toBe(confirmed);
      expect((await stored(page)).rows).toHaveLength(2);

      await page.reload();
      await openWriting(page);
      await pauta(page).click();
      await expect(area(page).getByText(afterSync ? "Texto particular da Ana" : "Texto particular do Rui")).toBeVisible();
      await expect(area(page).getByText(afterSync ? "Texto particular do Rui" : "Texto particular da Ana")).toHaveCount(0);
      expect(await rawMark()).toBe(confirmed);
    } finally {
      release();
    }
  });
}

test("resposta atrasada não aparece na outra sala nem na volta à primeira", async ({ page }) => {
  const pc = new Pc(content(), social());
  await pc.attach(page);
  await keepPauta(page);
  const release = pc.hold();
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Enviando para o PC. Não precisa tocar de novo.")).toBeVisible();
  await button(page, "Voltar").click();
  await retorno(page).click();
  await expect(title(page, "Retorno para o Social Room")).toBeVisible();
  await button(page, "Voltar").click();
  await pauta(page).click();
  const before = await area(page).innerText();
  await late(page, release);
  expect(await area(page).innerText()).toBe(before);
  expect(pc.saves).toHaveLength(0);
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.cards.size).toBe(1);
});

test("rede muda: a conferência desiste e o texto guardado abre", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  const release = pc.hold();
  try {
    await page.reload();
    await openWriting(page);
    await expect(area(page).getByText("Conferindo com o PC…")).toBeVisible();
    await expect(area(page).getByText(/^Sem conexão com o PC\. Você pode escrever e guardar/)).toBeVisible({ timeout: 12_000 });
    await expect(pauta(page)).toContainText("Guardada só neste celular");
  } finally { release(); }
});

test("sala restaurada: o texto antigo não vai para a nova sem pedir", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  pc.items = [content(ANA, 9)];
  await page.reload();
  await openWriting(page);
  const old = area(page).getByRole("button", { name: /Da ligação anterior com o PC/ });
  await old.click();
  await expect(area(page).getByText(/^A sala do PC foi restaurada ou trocada\./)).toBeVisible();
  await expect(area(page).getByRole("button", { name: /^Enviar/ })).toHaveCount(0);
  await button(page, "Guardar como nova pauta").click();
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.saves.map(item => item.installation_id)).toEqual([content(ANA, 9).installation_id]);
  await button(page, "Voltar").click();
  await expect(old).toHaveCount(0);
  await expect(pauta(page)).toHaveCount(1);
});

test("duas abas: a edição atrasada não apaga a outra e a exclusão pede a versão atual", async ({ page, context }) => {
  const pc = new Pc(content(), social());
  await pc.attach(context);
  await keepPauta(page, "Primeira versão");
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Escrita na aba 1");
  const other = await context.newPage();
  await start(other);
  await pauta(other).click();
  await button(other, "Corrigir pauta").click();
  await area(other).getByLabel("Título").fill("Escrita na aba 2");
  await button(other, "Guardar correção").click();
  await expect(area(other).getByText("Escrita na aba 2")).toBeVisible();
  await button(page, "Guardar correção").click();
  await expect(area(page).getByText(/^Este texto mudou em outra aba\. O que você escreveu/)).toBeFocused();
  await expect(area(page).getByText("Escrita na aba 2")).toBeVisible();
  await expect(area(page).getByLabel("Título")).toHaveValue("Escrita na aba 1");
  await button(page, "Guardar o que escrevi").click();
  await expect(area(page).getByText("Escrita na aba 1", { exact: true })).toBeVisible();

  // A outra aba ainda mostra a versão anterior: excluir por lá não pode levar a mais nova.
  await button(other, "Excluir deste celular").click();
  await button(other, "Excluir pauta").click();
  await expect(area(other).getByRole("alert")).toHaveText("O texto mudou em outra aba e não foi excluído. Confira a versão atual.");
  await expect(area(other).getByText("Escrita na aba 1", { exact: true })).toBeVisible();
  await button(other, "Excluir deste celular").click();
  await button(other, "Excluir pauta").click();
  await expect(area(other).getByText("Pauta excluída deste celular.")).toBeVisible();
  await expect(area(page).getByText("Os textos foram retirados deste celular em outra aba.")).toBeVisible();
  expect(await page.content()).not.toContain("Escrita na aba 1");
  expect(await stored(page)).toEqual({ owner: null, rows: [] });
  expect(pc.saves).toHaveLength(0);
});

test("reler entre abrir e confirmar a exclusão não apaga a versão nova", async ({ page, context }) => {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page, "Versão que Ana viu");
  await button(page, "Excluir deste celular").click();
  const other = await context.newPage();
  await start(other);
  await pauta(other).click();
  await button(other, "Corrigir pauta").click();
  await area(other).getByLabel("Título").fill("Versão guardada depois");
  await button(other, "Guardar correção").click();
  await expect(area(other).getByText("Versão guardada depois")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(area(page).getByText("Versão guardada depois")).toBeVisible();
  await button(page, "Excluir pauta").click();
  await expect(area(page).getByRole("alert")).toHaveText("O texto mudou em outra aba e não foi excluído. Confira a versão atual.");
  expect(await stored(page)).toMatchObject({ owner: ANA, rows: [{ draft: { fields: { title: "Versão guardada depois" } } }] });
  await button(page, "Excluir deste celular").click();
  await button(page, "Excluir pauta").click();
  await expect(area(page).getByText("Pauta excluída deste celular.")).toBeVisible();
  expect(await stored(page)).toEqual({ owner: null, rows: [] });
});

test("uma sala fechada não derruba a outra e o texto dela fica só no celular", async ({ page }) => {
  const pc = new Pc(content(), social());
  await pc.attach(page);
  await keepPauta(page);
  pc.offline = ["content"];
  await page.reload();
  await openWriting(page);
  await expect(area(page).getByText("O Content Room não respondeu. Abra a sala no PC e toque em Conferir de novo.")).toBeVisible();
  await expect(area(page).getByText(/liberou a escrita|não confirmou a permissão/)).toHaveCount(0);
  await expect(retorno(page)).toContainText("Toque para começar");
  await pauta(page).click();
  await expect(area(page).getByText("O Content Room não respondeu. Abra a sala no PC antes de enviar.")).toBeVisible();
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText(/^O PC ou o Content Room não respondeu\./)).toBeVisible();
  expect(pc.saves).toHaveLength(0);
  pc.offline = [];
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
});

for (const again of [false, true]) {
  test(`outra aba esqueceu a sala${again ? " e lembrou de novo" : ""}: o texto digitado fica e só é guardado a pedido`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await start(page);
    await pauta(page).click();
    await button(page, "Guardar neste celular").click();
    await area(page).getByLabel("Título").fill("Digitado na aba 1");
    const other = await context.newPage();
    await start(other);
    await pauta(other).click();
    await button(other, "Esquecer o Content Room neste celular").click();
    await button(other, "Esquecer o Content Room").click();
    await expect(area(other).getByText("Content Room esquecido neste celular.")).toBeVisible();
    if (again) {
      await pauta(other).click();
      await button(other, "Guardar neste celular").click();
      await expect(area(other).getByLabel("Título")).toBeVisible();
    }
    await expect(area(page).getByLabel("Título")).toHaveValue("Digitado na aba 1");
    await button(page, "Guardar pauta").click();
    await expect(area(page).getByText(/^Este texto foi excluído em outra aba\./)).toBeFocused();
    expect((await stored(page)).rows?.map(row => row.draft)).toEqual(again ? [null] : []);
    if (!again) await expect(area(page).getByText(/precisa lembrar o Content Room de novo/)).toBeVisible();
    await button(page, again ? "Guardar o que escrevi" : "Lembrar e guardar o que escrevi").click();
    await expect(area(page).getByText("Digitado na aba 1", { exact: true })).toBeVisible();
    expect(await stored(page)).toMatchObject({ owner: ANA, rows: [{ draft: { status: "local", fields: { title: "Digitado na aba 1" } } }] });
    expect(pc.saves).toHaveLength(0);
  });
}

test("a recusa vista em uma aba também esconde o que a outra está escrevendo", async ({ page, context }) => {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page, "Segredo da Ana");
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Segredo em edição");
  const other = await context.newPage();
  pc.mode = "denied";
  await start(other);
  await expect(area(other).getByText(/^Este celular não tem permissão/)).toBeVisible();
  await expect(area(page).getByLabel("Título")).toHaveCount(0);
  expect(await page.content()).not.toContain("Segredo");
});

test("apagar a última cópia preserva a edição em outra aba até uma recusa da conta", async ({ page, context }) => {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page);
  const other = await context.newPage();
  await start(other);
  await pauta(other).click();
  await button(other, "Corrigir pauta").click();
  await area(other).getByLabel("Título").fill("Correção ainda não guardada");
  await other.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(other.getByText(/^Sem conexão com o PC\. Mostrando o Hoje/)).toBeVisible();
  await button(page, "Excluir deste celular").click();
  await button(page, "Excluir pauta").click();
  await expect(area(page).getByText("Pauta excluída deste celular.")).toBeVisible();
  await expect(area(other).getByLabel("Título")).toHaveValue("Correção ainda não guardada");
  await expect.poll(async () => (await stored(other)).owner).toBeNull();
  pc.mode = "denied";
  await button(page, "Conferir de novo").click();
  await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  await expect(area(other).getByLabel("Título")).toHaveCount(0);
  expect(await stored(other)).toEqual({ owner: null, rows: [] });
});

test("todas as salas fechadas: o PC confirma a conta e os textos continuam aqui", async ({ page }) => {
  const pc = new Pc(content(), social());
  await pc.attach(page);
  await keepPauta(page);
  pc.offline = ["content", "social"];
  await page.reload();
  await openWriting(page);
  await expect(area(page).getByText("O Content Room não respondeu. Abra a sala no PC e toque em Conferir de novo.")).toBeVisible();
  await expect(area(page).getByText("O Social Room não respondeu. Abra a sala no PC e toque em Conferir de novo.")).toBeVisible();
  await expect(area(page).getByText(/liberou a escrita|não confirmou a permissão|Sem conexão/)).toHaveCount(0);
  await expect(pauta(page)).toContainText("Guardada só neste celular");
  expect((await stored(page)).owner).toBe(ANA);
});

for (const offline of [[], ["content"]]) {
  test(`troca de conta aparece mesmo sem salas liberadas${offline.length ? ", com uma sala fora" : ""}`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Segredo da Ana");
    pc.changeOwner(RUI); pc.offline = offline;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(area(page).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
    await expect(pauta(page)).toHaveCount(0);
    expect(await page.content()).not.toContain("Segredo da Ana");
    // A orientação para apagar não diz de quem é nem o que há guardado, e nada é apagado sozinho.
    await area(page).getByText("Apagar o que outra conta guardou aqui").click();
    await expect(area(page).getByText(/limpe os dados deste site/)).toBeVisible();
    expect(await stored(page)).toMatchObject({ owner: null, rows: [{ draft: { fields: { title: "Segredo da Ana" } } }] });
    pc.mode = "offline";
    await page.reload();
    await openWriting(page);
    await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    // A dona volta, ainda sem salas liberadas: o texto dela reaparece.
    pc.mode = "ok"; pc.changeOwner(ANA); pc.offline = [];
    await button(page, "Conferir de novo").click();
    await expect(pauta(page)).toContainText("Guardada só neste celular");
    expect((await stored(page)).owner).toBe(ANA);
  });
}

test("a conta recusada na hora de enviar esconde o texto sem apagar", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Segredo da Ana");
  pc.mode = "denied";
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  expect(await page.content()).not.toContain("Segredo da Ana");
  expect(await stored(page)).toMatchObject({ owner: null, rows: [{ draft: { status: "local", fields: { title: "Segredo da Ana" } } }] });
  expect(pc.saves).toHaveLength(0);
});

test("a descoberta de outro dono no envio oculta a conta mesmo se o PC cair em seguida", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Escrita da Ana");
  pc.changeOwner(RUI);
  const asked = pc.asks;
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  expect(pc.asks).toBe(asked + 1);
  expect(pc.saves).toHaveLength(0);
  pc.mode = "offline";
  await start(page);
  await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
  expect(await stored(page)).toMatchObject({ owner: null, rows: [{ draft: { fields: { title: "Escrita da Ana" } } }] });
});

for (const scenario of ["fecha a conta que continua vigente", "fecha a mesma conta após aceite de outra sala", "respeita a nova marca em A, B, A"]) {
  test(`403 recebido depois de Voltar ${scenario}`, async ({ page }) => {
    const roundtrip = scenario.startsWith("respeita");
    const anotherRoom = scenario.includes("aceite");
    const pc = anotherRoom ? new Pc(content(), social()) : new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Escrita da Ana");
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let saveReached = false;
    await page.route("**/api/mobile/room-capture", async route => {
      if (route.request().postDataJSON().kind !== "save") return route.fallback();
      saveReached = true;
      await gate;
      await route.fulfill({ status: 403, json: { code: "not_owner", message: "Conta recusada." } });
    });
    try {
      await button(page, "Enviar pauta").click();
      await expect.poll(() => saveReached).toBe(true);
      await button(page, "Voltar").click();
      await expect(pauta(page)).toBeVisible();
      if (anotherRoom) {
        await retorno(page).click();
        await button(page, "Guardar neste celular").click();
        await keepRetorno(page);
        await expect(area(page).getByText("Oi, Bia.")).toBeVisible();
        pc.mode = "offline";
      }
      if (roundtrip) {
        pc.changeOwner(RUI);
        await button(page, "Conferir de novo").click();
        await expect(area(page).getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
        pc.changeOwner(ANA, content());
        await button(page, "Conferir de novo").click();
        await expect(pauta(page)).toBeVisible();
        expect((await stored(page)).owner).toBe(ANA);
      }
      await late(page, release);
      if (roundtrip) {
        await pauta(page).click();
        await expect(area(page).getByText("Escrita da Ana")).toBeVisible();
      } else {
        await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
        await expect(pauta(page)).toHaveCount(0);
        const snapshot = await stored(page);
        expect(snapshot.owner).toBeNull();
        expect(snapshot.rows?.find(row => row.destination.room === "content")).toMatchObject({ draft: { fields: { title: "Escrita da Ana" } } });
        if (anotherRoom) {
          expect(snapshot.rows?.map(row => row.destination.room).sort()).toEqual(["content", "social"]);
          await start(page);
          await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
          await expect(pauta(page)).toHaveCount(0);
          await expect(retorno(page)).toHaveCount(0);
        }
      }
    } finally {
      release();
    }
  });
}

for (const method of ["getItem", "setItem"] as const) {
  test(`falha em ${method} da marca não reabre a conta recusada sem conexão`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await keepPauta(page, "Escrita particular da Ana");
    const other = await context.newPage();
    await start(other);
    await pauta(other).click();
    await button(other, "Corrigir pauta").click();
    await area(other).getByLabel("Título").fill("O que estava sendo digitado");
    await other.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(other.getByText(/^Sem conexão com o PC\. Mostrando o Hoje/)).toBeVisible();
    await page.evaluate(name => {
      const original = Storage.prototype[name];
      Object.defineProperty(Storage.prototype, name, { value: function (key: string, ...args: string[]) {
        if (key === "tp.mobile.room-writing-owner") throw new DOMException("Armazenamento indisponível.", "SecurityError");
        return Reflect.apply(original, this, [key, ...args]);
      } });
    }, method);
    pc.mode = "denied";
    await visibility(page, false);
    await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
    await expect(area(other).getByLabel("Título")).toHaveCount(0);
    await expect(area(other).getByText("Escrita particular da Ana")).toHaveCount(0);
    pc.mode = "offline";
    await start(page);
    await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    expect(await stored(page)).toMatchObject({ rows: [{ draft: { fields: { title: "Escrita particular da Ana" } } }] });
  });
}

test("a consulta atrasada de uma aba em segundo plano não desfaz a troca de conta feita em outra", async ({ page, context }) => {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page, "Segredo da Ana");
  await button(page, "Voltar").click();
  const release = pc.hold(), asked = pc.asks;
  await button(page, "Conferir de novo").click();
  await expect.poll(() => pc.asks).toBe(asked + 1);
  await visibility(page, true);

  pc.letNew(); pc.changeOwner(RUI, content(RUI));
  const other = await context.newPage();
  await start(other);
  await expect(area(other).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
  await pauta(other).click();
  await button(other, "Guardar neste celular").click();
  await expect(area(other).getByLabel("Título")).toBeVisible();

  await late(page, release);
  expect((await stored(page)).owner).toBe(RUI);
  await expect(pauta(page)).toHaveCount(0);
  await expect(area(page).getByText("Conferindo com o PC…")).toBeVisible();
  await visibility(page, false);
  await expect(pauta(page)).toContainText("Nada escrito ainda");
  expect((await stored(page)).owner).toBe(RUI);
});

for (const source of ["consulta", "envio"] as const) {
  test(`403 tardio de ${source} na aba oculta não fecha a conta que outra aba abriu`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await keepPauta(page, "Texto da Ana");
    // A marca nova já é visível ao responder, mas o aviso ainda não foi entregue ao app.
    await page.evaluate(() => window.addEventListener("storage", event => {
      if (event.key === "tp.mobile.room-writing-owner") event.stopImmediatePropagation();
    }, { capture: true }));
    let release = () => {};
    try {
      if (source === "consulta") {
        await button(page, "Voltar").click();
        pc.mode = "denied";
        release = pc.hold();
        const asked = pc.asks;
        await button(page, "Conferir de novo").click();
        await expect.poll(() => pc.asks).toBe(asked + 1);
        pc.letNew();
      } else {
        let saveReached = false;
        const gate = new Promise<void>(resolve => { release = resolve; });
        await page.route("**/api/mobile/room-capture", async route => {
          if (route.request().postDataJSON().kind !== "save") return route.fallback();
          saveReached = true;
          await gate;
          await route.fulfill({ status: 403, json: { code: "not_owner", message: "Conta recusada." } });
        });
        await button(page, "Enviar pauta").click();
        await expect.poll(() => saveReached).toBe(true);
      }
      await visibility(page, true);
      pc.mode = "ok";
      pc.changeOwner(RUI, content(RUI));
      const other = await context.newPage();
      await start(other);
      await expect(area(other).getByText("A conta do PC mudou. Confira para onde você vai escrever.")).toBeVisible();
      await expect(area(other).getByText("Texto da Ana")).toHaveCount(0);
      await pauta(other).click();
      await button(other, "Guardar neste celular").click();
      await area(other).getByLabel("Título").fill("Texto do Rui");
      await area(other).getByLabel("Texto público").fill("Escrita sintética de outra conta");
      await button(other, "Guardar pauta").click();
      await expect(area(other).getByText("Texto do Rui")).toBeVisible();

      await late(page, release);
      expect((await stored(page)).owner).toBe(RUI);
      await expect(area(page).getByText(/^Este celular não tem permissão/)).toHaveCount(0);
      await visibility(page, false);
      await pauta(page).click();
      await expect(area(page).getByText("Texto do Rui")).toBeVisible();
      pc.changeOwner(ANA, content());
      await visibility(page, false);
      await pauta(page).click();
      await expect(area(page).getByText("Texto da Ana")).toBeVisible();
      await expect(area(page).getByText("Texto do Rui")).toHaveCount(0);
      expect((await stored(page)).rows).toHaveLength(2);
    } finally {
      release();
    }
  });
}

for (const [source, status, code] of [
  ["consulta", 401, null],
  ["consulta", 403, "csrf"],
  ["consulta", 403, null],
  ["consulta", 503, "not_owner"],
  ["Hoje", 401, null],
  ["Hoje", 403, "invalid_host"],
] as const) {
  test(`classifica ${source} HTTP ${status} ${code ?? "sem código"} sem confundir erro com recusa`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Escrita consentida");
    await button(page, "Voltar").click();
    const path = source === "Hoje" ? "**/api/rituals/today" : "**/api/mobile/room-capture";
    const failRequest = (route: Route) => route.fulfill(code ? { status, json: { code, message: "Falha sintética." } } : { status });
    await page.route(path, failRequest);
    if (source === "Hoje") await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
    else await button(page, "Conferir de novo").click();
    if (status === 401) {
      await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
      expect((await stored(page)).owner).toBeNull();
      await expect(pauta(page)).toHaveCount(0);
    } else {
      if (status === 503) await expect(area(page).getByText(/^Sem conexão com o PC/)).toBeVisible();
      else await expect(page.getByRole("alert").filter({ hasText: /Não (deu para entender|foi possível ler o Hoje)/ })).toBeVisible();
      expect((await stored(page)).owner).toBe(ANA);
      pc.mode = "offline";
      if (source === "consulta") await page.unroute(path, failRequest);
      await page.reload();
      await openWriting(page);
      await pauta(page).click();
      await expect(area(page).getByText("Escrita consentida")).toBeVisible();
    }
    expect((await stored(page)).rows).toHaveLength(1);
  });
}

for (const hidden of [true, false]) {
  test(`not_owner da consulta sobrevive à revisão local em aba ${hidden ? "oculta" : "visível"}`, async ({ page, context }) => {
    const pc = new Pc(content(), social());
    await pc.attach(context);
    await keepPauta(page, "Escrita que deve ficar no aparelho");
    const other = await context.newPage();
    await start(other);
    await expect(pauta(other)).toBeVisible();
    await button(page, "Voltar").click();
    await visibility(page, hidden);
    await expect(button(page, "Conferir de novo")).toBeEnabled();
    pc.mode = "denied";
    const release = pc.hold(), asked = pc.asks;
    try {
      await button(page, "Conferir de novo").dispatchEvent("click");
      await expect.poll(() => pc.asks).toBe(asked + 1);
      pc.letNew();
      pc.mode = "ok";
      if (hidden) {
        await retorno(other).click();
        await button(other, "Guardar neste celular").click();
        await expect(area(other).getByLabel("Título")).toHaveCount(0);
        await expect(area(other).getByLabel("Pessoa")).toBeVisible();
      } else {
        await pauta(other).click();
        await button(other, "Excluir deste celular").click();
        await button(other, "Excluir pauta").click();
        await expect(area(other).getByText("Pauta excluída deste celular.")).toBeVisible();
        await expect(area(page).getByText("Os textos foram retirados deste celular em outra aba.")).toBeVisible();
      }
      pc.mode = "offline";
      await late(page, release);
      await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
      await expect(area(other).getByLabel("Pessoa")).toHaveCount(0);
      await expect(pauta(other)).toHaveCount(0);
      const snapshot = await stored(page);
      expect(snapshot.owner).toBeNull();
      expect(snapshot.rows).toHaveLength(hidden ? 2 : 0);
      if (hidden) expect(snapshot.rows?.find(row => row.destination.room === "content")).toMatchObject({ draft: { fields: { title: "Escrita que deve ficar no aparelho" } } });
      const reopen = pc.hold(), reopening = pc.asks;
      try {
        await start(page);
        await expect.poll(() => pc.asks).toBeGreaterThan(reopening);
        await expect(pauta(page)).toHaveCount(0);
      } finally {
        reopen();
      }
      await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
      await expect(pauta(page)).toHaveCount(0);
    } finally {
      release();
    }
  });
}

test("uma recusa tardia fecha a sessão gravada mesmo depois de limpar o dono da tela", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  await button(page, "Voltar").click();
  pc.mode = "denied";
  const release = pc.hold(), asked = pc.asks;
  try {
    await button(page, "Conferir de novo").click();
    await expect.poll(() => pc.asks).toBe(asked + 1);
    await visibility(page, true);
    await page.evaluate(() => {
      const key = "tp.mobile.room-writing-owner";
      const original = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) {
        if (name === key) throw new DOMException("Leitura indisponível.", "SecurityError");
        return original.call(this, name);
      };
      try {
        window.dispatchEvent(new StorageEvent("storage", { key, newValue: "marca ilegível" }));
      } finally {
        Storage.prototype.getItem = original;
      }
    });
    await expect(pauta(page)).toHaveCount(0);
    expect((await stored(page)).owner).toBe(ANA);
    await late(page, release);
    await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
    expect(await stored(page)).toMatchObject({ owner: null, rows: [{ destination: { owner_id: ANA } }] });
  } finally {
    release();
  }
});

for (const denied of [true, false]) {
  test(`consulta após o prazo ${denied ? "fecha se recusar a conta" : "ignora a lista atrasada do mesmo dono"}`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page);
    await button(page, "Voltar").click();
    if (denied) pc.mode = "denied";
    else pc.items = [content(), social()];
    const release = pc.hold(), asked = pc.asks;
    try {
      await button(page, "Conferir de novo").click();
      await expect.poll(() => pc.asks).toBe(asked + 1);
      await expect(area(page).getByText(/^Sem conexão com o PC/)).toBeVisible({ timeout: 11_000 });
      await expect(pauta(page)).toBeVisible();
      expect((await stored(page)).owner).toBe(ANA);
      await late(page, release);
      if (denied) {
        await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
        expect((await stored(page)).owner).toBeNull();
      } else {
        await expect(area(page).getByText(/^Sem conexão com o PC/)).toBeVisible();
        await expect(pauta(page)).toBeVisible();
        await expect(retorno(page)).toHaveCount(0);
        expect((await stored(page)).owner).toBe(ANA);
      }
      expect((await stored(page)).rows).toHaveLength(1);
    } finally {
      release();
    }
  });
}

test("outro dono chega após a queda de conexão e fecha só a sessão antiga", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page);
  await button(page, "Voltar").click();
  pc.changeOwner(RUI, social("personal", RUI));
  const release = pc.hold(), asked = pc.asks;
  try {
    await button(page, "Conferir de novo").click();
    await expect.poll(() => pc.asks).toBe(asked + 1);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(area(page).getByText(/^Sem conexão com o PC/)).toBeVisible();
    await late(page, release);
    await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
    await expect(pauta(page)).toHaveCount(0);
    await expect(retorno(page)).toHaveCount(0);
    expect(await stored(page)).toMatchObject({ owner: null, rows: [{ destination: { owner_id: ANA } }] });
  } finally {
    release();
  }
});

test("recusa antiga em A, B, A deixa a consulta nova terminar", async ({ page, context }) => {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page, "Escrita da Ana");
  await button(page, "Voltar").click();
  pc.mode = "denied";
  const old = pc.hold(), asked = pc.asks;
  let current = () => {};
  try {
    await button(page, "Conferir de novo").click();
    await expect.poll(() => pc.asks).toBe(asked + 1);
    await visibility(page, true);
    pc.letNew();
    pc.mode = "ok";
    pc.changeOwner(RUI);
    const other = await context.newPage();
    await start(other);
    await expect(area(other).getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
    pc.changeOwner(ANA, content());
    await button(other, "Conferir de novo").click();
    await expect(pauta(other)).toContainText("Guardada só neste celular");

    current = pc.hold();
    const before = pc.asks;
    await visibility(page, false);
    await expect.poll(() => pc.asks).toBe(before + 1);
    await late(page, old);
    expect(pc.asks).toBe(before + 1);
    expect((await stored(page)).owner).toBe(ANA);
    await late(page, current);
    await pauta(page).click();
    await expect(area(page).getByText("Escrita da Ana")).toBeVisible();
  } finally {
    old(); current();
  }
});

/** O navegador recusa a gravação: na hora de pedir ou só ao confirmar a transação. */
const breakStorage = (page: Page, when: "put" | "commit") => page.evaluate(moment => {
  const { put } = IDBObjectStore.prototype;
  IDBObjectStore.prototype.put = function (...args) {
    if (moment === "put") throw new DOMException("Cheio.", "QuotaExceededError");
    const request = put.apply(this, args);
    request.addEventListener("success", () => this.transaction.abort());
    return request;
  };
}, when);

for (const when of ["put", "commit"] as const) for (const target of ["mesma ligação", "nova ligação"]) {
  test(`copiar como nova pauta falha sem perder o texto: ${target}, ${when}`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Única cópia");
    if (target === "mesma ligação") {
      await button(page, "Enviar pauta").click();
      await button(page, "Corrigir pauta").click();
      await button(page, "Guardar correção").click();
      pc.cards.clear();
      await button(page, "Enviar correção").click();
      await expect(area(page).getByText("Não aceita correção", { exact: true })).toBeVisible();
    } else {
      pc.items = [content(ANA, 9)];
      await page.reload();
      await openWriting(page);
      await area(page).getByRole("button", { name: /Da ligação anterior com o PC/ }).click();
    }
    const before = await stored(page);
    expect(before.rows).toHaveLength(1);
    await breakStorage(page, when);
    await button(page, "Guardar como nova pauta").click();
    await expect(area(page).getByRole("alert")).toHaveText(/^Não foi possível guardar como nova pauta\. O texto continua como estava\./);
    expect(await stored(page)).toEqual(before);
    await page.reload();
    await openWriting(page);
    await area(page).getByRole("button", { name: /O PC não aceita mais correção|Da ligação anterior com o PC/ }).click();
    await button(page, "Guardar como nova pauta").click();
    await expect(button(page, "Enviar pauta")).toBeVisible();
    const { rows } = await stored(page);
    expect(rows).toMatchObject([{ destination: pc.items[0], draft: { status: "local", fields: { title: "Única cópia" } } }]);
    expect(rows![0].draft!.version).not.toBe(before.rows![0].draft!.version);
  });
}

/** Deixa `page` com a versão anterior na tela, numa ligação restaurada, e `other` pronta para guardar a mais nova. */
async function twoVersions(page: Page, context: BrowserContext, restored = true) {
  const pc = new Pc(content());
  await pc.attach(context);
  await keepPauta(page, "Primeira versão");
  const other = await context.newPage();
  await start(other);
  await pauta(other).click();
  await button(other, "Corrigir pauta").click();
  await area(other).getByLabel("Título").fill("Versão mais nova");
  if (restored) {
    // A outra aba ainda não sabe da restauração e guarda enquanto esta mostra a versão anterior.
    pc.items = [content(ANA, 9)];
    await page.reload();
    await openWriting(page);
    await area(page).getByRole("button", { name: /Da ligação anterior com o PC/ }).click();
  }
  await expect(area(page).getByText("Primeira versão")).toBeVisible();
  // O Playwright foca a aba quando quer; aqui só os avisos do próprio teste contam, para a ordem ser sempre a mesma.
  await page.evaluate(() => window.addEventListener("focus", event => { if (event.isTrusted) event.stopImmediatePropagation(); }, true));
  const saveNewer = async () => {
    await button(other, "Guardar correção").dispatchEvent("click");
    await expect(area(other).getByText("Versão mais nova")).toBeVisible();
  };
  return { pc, saveNewer };
}
const reread = (page: Page) => page.evaluate(() => { window.dispatchEvent(new Event("focus")); });
const swapped = (page: Page) => area(page).getByText("O texto mudou em outra aba. Esta é a versão atual.", { exact: true });
const newerInOldLink = [{ destination: content(ANA, 1), draft: { fields: { title: "Versão mais nova" } } }];

test("o texto trocado pela releitura só é copiado depois de lido e de um novo toque", async ({ page, context }) => {
  const { saveNewer } = await twoVersions(page, context);
  const copy = button(page, "Guardar como nova pauta");
  await expect(copy).toBeVisible();
  await saveNewer();
  await reread(page);
  await expect(area(page).getByText("Versão mais nova")).toBeVisible();
  await expect(swapped(page)).toBeVisible();
  await expect(copy).toHaveCount(0);
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  if (process.env.TOMORROW_PATH_CAPTURAS) await page.screenshot({ path: `${process.env.TOMORROW_PATH_CAPTURAS}/texto-trocado.png`, fullPage: true });
  await button(page, "Continuar com este texto").click();
  await expect(copy).toBeVisible();
  expect((await stored(page)).rows).toMatchObject(newerInOldLink);
  await copy.click();
  await expect(copy).toHaveCount(0);
  await expect.poll(async () => (await stored(page)).rows).toMatchObject([{ destination: content(ANA, 9), draft: { fields: { title: "Versão mais nova" } } }]);
});

test("um toque que começou no texto anterior não copia a versão que chegou no meio dele", async ({ page, context }) => {
  const { saveNewer } = await twoVersions(page, context);
  const copy = button(page, "Guardar como nova pauta");
  await copy.scrollIntoViewIfNeeded();
  const box = (await copy.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await saveNewer();
  await reread(page);
  await expect(area(page).getByText("Versão mais nova")).toBeVisible();
  await page.mouse.up();
  await expect(swapped(page)).toBeVisible();
  await expect(copy).toHaveCount(0);
  expect((await stored(page)).rows).toMatchObject(newerInOldLink);
});

test("a releitura não toca no que está sendo digitado, e ficar com o texto da outra aba não pede outra confirmação", async ({ page, context }) => {
  const { saveNewer } = await twoVersions(page, context, false);
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Ainda digitando");
  await saveNewer();
  await reread(page);
  await button(page, "Guardar correção").click();
  await expect(area(page).getByText("Versão mais nova")).toBeVisible();
  await expect(area(page).getByLabel("Título")).toHaveValue("Ainda digitando");
  await button(page, "Ficar com o da outra aba").click();
  await expect(area(page).getByText("Versão mais nova")).toBeVisible();
  await expect(button(page, "Enviar pauta")).toBeVisible();
});

test("copiar de uma versão que mudou em outra aba não grava nada na ligação nova", async ({ page, context }) => {
  const { saveNewer } = await twoVersions(page, context);
  await saveNewer();
  await button(page, "Guardar como nova pauta").click();
  await expect(area(page).getByRole("alert")).toHaveText(/^Não foi possível guardar como nova pauta\./);
  await expect(area(page).getByText("Versão mais nova")).toBeVisible();
  await expect(swapped(page)).toBeVisible();
  await expect(button(page, "Guardar como nova pauta")).toHaveCount(0);
  expect((await stored(page)).rows).toMatchObject(newerInOldLink);
});

test("o texto trocado pela releitura também não vai para o PC sem ser lido", async ({ page, context }) => {
  const { pc, saveNewer } = await twoVersions(page, context, false);
  await saveNewer();
  await reread(page);
  await expect(swapped(page)).toBeVisible();
  await expect(button(page, "Enviar pauta")).toHaveCount(0);
  await button(page, "Continuar com este texto").click();
  expect(pc.saves).toHaveLength(0);
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  expect(pc.only().fields).toMatchObject({ title: "Versão mais nova" });
});

/** Outra aba troca o rascunho guardado: o teste escolhe o instante exato e depois faz esta aba reler. */
async function replaceDraft(page: Page, change: Record<string, unknown>) {
  await page.evaluate(async next => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("tomorrowpath-room-capture");
      open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("captures", "readwrite"), cursor = tx.objectStore("captures").openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result!.value;
        cursor.result!.update({ ...row, draft: { ...row.draft, ...next, version: crypto.randomUUID() } });
      };
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
    });
  }, change);
  await reread(page);
}
async function press(page: Page, target: ReturnType<typeof button>) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

test("uma terceira versão que chega no meio do toque em Continuar também precisa ser lida", async ({ page, context }) => {
  const { pc, saveNewer } = await twoVersions(page, context, false);
  await saveNewer();
  await reread(page);
  await expect(swapped(page)).toBeVisible();
  const go = button(page, "Continuar com este texto"), send = button(page, "Enviar pauta");
  // O leitor de tela só anuncia de novo se o conteúdo do aviso for trocado.
  await area(page).getByRole("status").evaluate(element => {
    const state = window as typeof window & { announced: number };
    state.announced = 0;
    new MutationObserver(changes => { state.announced += changes.filter(change => change.addedNodes.length).length; }).observe(element, { childList: true, subtree: true });
  });
  const announced = () => page.evaluate(() => (window as typeof window & { announced: number }).announced);

  await press(page, go);
  await replaceDraft(page, { fields: { title: "Terceira versão", public_text: "" } });
  await expect(area(page).getByText("Terceira versão")).toBeVisible();
  await page.mouse.up();
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await expect(go).toBeVisible();
  await expect(send).toHaveCount(0);
  await expect(swapped(page)).toBeVisible();
  expect(await announced()).toBe(1);

  await go.focus();
  await page.keyboard.down("Space");
  await replaceDraft(page, { fields: { title: "Quarta versão", public_text: "" } });
  await expect(area(page).getByText("Quarta versão")).toBeVisible();
  await page.keyboard.up("Space");
  // O botão foi recriado: o foco vai para o título, e o Tab volta a alcançar o botão.
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(go).toBeFocused();
  await expect(send).toHaveCount(0);
  expect(await announced()).toBe(2);

  await page.keyboard.press("Enter");
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await expect(send).toBeVisible();
  expect(pc.saves).toHaveLength(0);
});

test("em conflito, o texto do PC que mudou é avisado e lido antes da escolha", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Pauta em conflito");
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Recebida", { exact: true })).toBeVisible();
  const card = pc.only();
  card.fields = { title: "Escrito no PC", public_text: "" };
  card.revision += 1;
  await button(page, "Corrigir pauta").click();
  await area(page).getByLabel("Título").fill("Corrigida no celular");
  await button(page, "Guardar correção").click();
  await button(page, "Enviar correção").click();
  const mine = button(page, "Usar o meu texto"), theirs = button(page, "Ficar com o texto do PC");
  // O conflito que nasce do próprio envio já mostra os dois textos e a escolha.
  await expect(theirs).toBeVisible();
  const notice = area(page).getByText("O texto do PC mudou. Esta é a versão atual.", { exact: true });
  await expect(notice).toHaveCount(0);
  await page.evaluate(() => window.addEventListener("focus", event => { if (event.isTrusted) event.stopImmediatePropagation(); }, true));

  await press(page, theirs);
  await replaceDraft(page, { revision: card.revision + 1, pcFields: { title: "Mais novo no PC", public_text: "" } });
  await expect(area(page).getByText("Mais novo no PC")).toBeVisible();
  await page.mouse.up();
  await expect(notice).toBeVisible();
  await expect(area(page).getByText("Corrigida no celular")).toBeVisible();
  await expect(mine).toHaveCount(0);
  await expect(theirs).toHaveCount(0);
  expect((await stored(page)).rows).toMatchObject([{ draft: { status: "conflict", fields: { title: "Corrigida no celular" } } }]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  if (process.env.TOMORROW_PATH_CAPTURAS) await page.screenshot({ path: `${process.env.TOMORROW_PATH_CAPTURAS}/conflito-trocado.png`, fullPage: true });
  await button(page, "Continuar com estes textos").click();
  await expect(mine).toBeVisible();
  await theirs.click();
  await expect.poll(async () => (await stored(page)).rows).toMatchObject([{ draft: { status: "saved", fields: { title: "Mais novo no PC" } } }]);
});

test("envio sem confirmação não passa para a sala restaurada, e a ligação ocupada não é trocada", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Pode ter chegado");
  pc.mode = "lost";
  await button(page, "Enviar pauta").click();
  await expect(area(page).getByText("Sem confirmação", { exact: true })).toBeVisible();
  pc.mode = "ok"; pc.items = [content(ANA, 9)];
  await page.reload();
  await openWriting(page);
  const old = area(page).getByRole("button", { name: /Da ligação anterior com o PC/ });
  await old.click();
  await expect(area(page).getByText(/^O último envio pode ter chegado ao PC/)).toBeVisible();
  await expect(area(page).getByRole("button", { name: /^(Enviar|Corrigir|Guardar)/ })).toHaveCount(0);
  await expect(area(page).getByText("Pode ter chegado", { exact: true })).toBeVisible();
  expect(pc.saves).toHaveLength(1);
});

test("a ligação nova que já tem texto não é trocada pelo antigo", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await keepPauta(page, "Texto antigo");
  pc.items = [content(ANA, 9)];
  await page.reload();
  await openWriting(page);
  await area(page).getByRole("button", { name: /Toque para começar/ }).click();
  await button(page, "Guardar neste celular").click();
  await area(page).getByLabel("Título").fill("Texto da ligação nova");
  await button(page, "Guardar pauta").click();
  await button(page, "Voltar").click();
  await area(page).getByRole("button", { name: /Da ligação anterior com o PC/ }).click();
  await expect(area(page).getByText(/^Já existe outra pauta na ligação atual\./)).toBeVisible();
  await expect(button(page, "Guardar como nova pauta")).toHaveCount(0);
});

test("falha ao gravar no celular mantém o que foi escrito na tela", async ({ page }) => {
  await new Pc(content()).attach(page);
  await start(page);
  await pauta(page).click();
  await button(page, "Guardar neste celular").click();
  await area(page).getByLabel("Título").fill("Não pode sumir");
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException("Cheio.", "QuotaExceededError"); }; });
  await button(page, "Guardar pauta").click();
  await expect(area(page).getByRole("alert")).toHaveText("Não foi possível guardar neste celular. O que você escreveu continua na tela.");
  await expect(area(page).getByRole("alert")).toBeFocused();
  await expect(area(page).getByLabel("Título")).toHaveValue("Não pode sumir");
});

for (const width of [320, 1280]) test(`teclado, contraste e alvos de toque nos estados principais, ${width} px`, async ({ page }) => {
  const pc = new Pc(content(), social());
  await pc.attach(page);
  await page.setViewportSize({ width, height: 844 });
  const audit = async () => {
    for (const theme of ["light", "dark"]) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      expect((await new AxeBuilder({ page }).include(".room-writing").analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      const small = await area(page).locator("button:visible, input:visible, textarea:visible, summary:visible").evaluateAll(controls =>
        controls.filter(control => control.getBoundingClientRect().height < 44).map(control => control.textContent));
      expect(small).toEqual([]);
    }
  };
  await start(page);
  await expect(pauta(page)).toBeVisible();
  await audit();
  await pauta(page).focus();
  await page.keyboard.press("Enter");
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await audit();
  await button(page, "Guardar neste celular").focus();
  await page.keyboard.press("Enter");
  await expect(title(page, "Pauta para o Content Room")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.type("Só com o teclado");
  await page.keyboard.press("Enter");
  await expect(area(page).getByText("Só com o teclado")).toBeVisible();
  await audit();
  await button(page, "Voltar").click();
  await retorno(page).click();
  await button(page, "Guardar neste celular").click();
  await button(page, "Guardar retorno").click();
  await expect(area(page).getByLabel("Pessoa")).toBeFocused();
  await audit();
  pc.mode = "denied";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await area(page).getByText("Apagar o que outra conta guardou aqui").focus();
  await page.keyboard.press("Enter");
  await expect(area(page).getByText(/limpe os dados deste site/)).toBeVisible();
  await audit();
});

/** Retém o aviso de uma transação já confirmada antes de o app processar o resultado. */
const holdCaptureCompletion = (page: Page, mode: "readwrite" | "readonly") => page.evaluateHandle(mode => {
  const descriptor = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete")!;
  let release!: () => void, reached!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const done = new Promise<void>(resolve => { reached = resolve; });
  Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
    ...descriptor,
    set(this: IDBTransaction, receive: (event: Event) => void) {
      if (this.db.name !== "tomorrowpath-room-capture" || this.mode !== mode) {
        descriptor.set!.call(this, receive);
        return;
      }
      Object.defineProperty(IDBTransaction.prototype, "oncomplete", descriptor);
      descriptor.set!.call(this, (event: Event) => {
        reached();
        void gate.then(() => receive.call(this, event));
      });
    },
  });
  return {
    wait: () => done,
    resume: async () => {
      release();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    },
  };
}, mode);

for (const waiting of ["PC", "leitura local"] as const) {
  test(`voltar à aba mantém Conferir de novo enquanto espera ${waiting}`, async ({ page }) => {
    const pc = new Pc(content());
    await pc.attach(page);
    await keepPauta(page, "Rascunho guardado antes da recusa");
    pc.mode = "denied";
    await visibility(page, false);
    await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();

    pc.mode = "ok";
    const asked = pc.asks;
    const release = waiting === "PC" ? pc.hold() : null;
    const read = waiting === "leitura local" ? await holdCaptureCompletion(page, "readonly") : null;
    try {
      await button(page, "Conferir de novo").click();
      await expect.poll(() => pc.asks).toBe(asked + 1);
      if (read) await read.evaluate(control => control.wait());
      await visibility(page, true);
      await visibility(page, false);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(area(page).getByText("Conferindo com o PC…")).toBeVisible();
      await expect(pauta(page)).toHaveCount(0);
      expect((await stored(page)).owner).toBeNull();
    } finally {
      if (release) release();
      if (read) await read.evaluate(control => control.resume());
    }
    await expect(pauta(page)).toContainText("Guardada só neste celular");
    await pauta(page).click();
    await expect(area(page).getByText("Rascunho guardado antes da recusa")).toBeVisible();
    expect(pc.asks).toBe(asked + 1);
    expect(pc.saves).toHaveLength(0);
  });
}

test("recusa da conta durante o primeiro aceite preserva o banco e impede reabrir offline", async ({ page }) => {
  const pc = new Pc(content());
  await pc.attach(page);
  await start(page);
  await pauta(page).click();
  const commit = await holdCaptureCompletion(page, "readwrite");
  try {
    await button(page, "Guardar neste celular").click();
    await commit.evaluate(control => control.wait());
    expect(await stored(page)).toMatchObject({ owner: null, rows: [{ destination: { owner_id: ANA }, draft: null }] });
    pc.mode = "denied";
    await visibility(page, false);
    await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
  } finally {
    await commit.evaluate(control => control.resume());
  }
  expect(await stored(page)).toMatchObject({ owner: null, rows: [{ destination: { owner_id: ANA }, draft: null }] });
  pc.mode = "offline";
  await page.reload();
  await openWriting(page);
  await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
  expect(pc.saves).toHaveLength(0);
});

for (const delayed of [false, true]) {
  test(`recusa antes do primeiro aceite vale nas duas abas ${delayed ? "ao retomar com a leitura pendente" : "mesmo em segundo plano"}`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    const other = await context.newPage();
    await start(other);
    await expect(pauta(other)).toBeVisible();
    await start(page);
    await pauta(page).click();
    const rawMark = () => page.evaluate(() => localStorage.getItem("tp.mobile.room-writing-owner"));
    const commit = await holdCaptureCompletion(page, "readwrite");
    const read = async () => {
      const local = await holdCaptureCompletion(page, "readonly");
      await visibility(page, false);
      await local.evaluate(control => control.wait());
      return local;
    };
    try {
      await button(page, "Guardar neste celular").click();
      await commit.evaluate(control => control.wait());
      expect(await rawMark()).toBeNull();
      const local = await read();
      try {
        await visibility(page, true);
        if (delayed) {
          // A aba retomada pode ler o fechamento antes que receba o aviso da outra aba.
          await page.evaluate(() => window.addEventListener("storage", event => {
            if (event.key === "tp.mobile.room-writing-owner") event.stopImmediatePropagation();
          }, { capture: true }));
        }
        pc.mode = "denied";
        await button(other, "Conferir de novo").click();
        await expect(area(other).getByText(/^Este celular não tem permissão/)).toBeVisible();
        expect(await rawMark()).toBe("closed");
        pc.mode = "offline";
        if (delayed) await visibility(page, false);
        await expect(area(page).getByText(/^Este celular não tem permissão/)).toBeVisible();
      } finally {
        await local.evaluate(control => control.resume());
      }
    } finally {
      await commit.evaluate(control => control.resume());
    }
    expect(await rawMark()).toBe("closed");
    await expect(pauta(page)).toHaveCount(0);
    await expect(area(page).getByLabel("Título")).toHaveCount(0);
    expect(await stored(page)).toMatchObject({ owner: null, rows: [{ destination: content(), draft: null }] });

    pc.mode = "ok";
    await button(page, "Conferir de novo").click();
    await pauta(page).click();
    await area(page).getByLabel("Título").fill("Rascunho após reconfirmar a conta");
    await button(page, "Guardar pauta").click();
    await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
    expect(await stored(page)).toMatchObject({ owner: ANA, rows: [{ draft: { fields: { title: "Rascunho após reconfirmar a conta" } } }] });
    expect(pc.saves).toHaveLength(0);
  });
}

for (const roundtrip of [false, true]) {
  test(`troca de conta durante o primeiro aceite preserva ${roundtrip ? "a marca nova em A, B, A" : "os destinos dos dois donos"}`, async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await start(page);
    await pauta(page).click();
    // A marca é compartilhada pelo navegador antes de a aba processar o evento.
    await page.evaluate(() => {
      window.addEventListener("storage", event => {
        if (event.key === "tp.mobile.room-writing-owner") event.stopImmediatePropagation();
      }, { capture: true });
    });
    const commit = await holdCaptureCompletion(page, "readwrite");
    const other = await context.newPage();
    const mark = () => other.evaluate(() => localStorage.getItem("tp.mobile.room-writing-owner"));
    let confirmed: string | null;
    try {
      await button(page, "Guardar neste celular").click();
      await commit.evaluate(control => control.wait());
      pc.changeOwner(RUI, content(RUI));
      await keepPauta(other, "Texto da outra conta");
      if (roundtrip) {
        pc.changeOwner(ANA, content());
        await visibility(other, false);
        await expect(pauta(other)).toContainText("Nada escrito ainda");
      }
      confirmed = await mark();
      expect(confirmed).toMatch(new RegExp(`^${roundtrip ? ANA : RUI}:`));
    } finally {
      await commit.evaluate(control => control.resume());
    }
    expect(await mark()).toBe(confirmed);
    const snapshot = await stored(other);
    expect(snapshot.rows).toHaveLength(2);
    expect(snapshot.rows?.find(row => row.destination.owner_id === ANA)).toMatchObject({ draft: null });
    expect(snapshot.rows?.find(row => row.destination.owner_id === RUI)).toMatchObject({ draft: { fields: { title: "Texto da outra conta" } } });
    expect(pc.saves).toHaveLength(0);
  });
}

test("reconexão só oferece o primeiro aceite depois da leitura local", async ({ page }) => {
  const pc = new Pc(content());
  pc.mode = "offline";
  await pc.attach(page);
  await start(page);
  await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
  const read = await holdCaptureCompletion(page, "readonly");
  try {
    pc.mode = "ok";
    await button(page, "Conferir de novo").click();
    await read.evaluate(control => control.wait());
    await expect(pauta(page)).toHaveCount(0);
  } finally {
    await read.evaluate(control => control.resume());
  }
  await pauta(page).click();
  await expect(button(page, "Guardar neste celular")).toBeVisible();
});

test.describe("sem o PC", () => {
  test.use({ serviceWorkers: "allow" });

  test("queda no aceite da primeira sala preserva a edição e o rascunho offline", async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await page.goto("/m/hoje");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await openWriting(page);
    await pauta(page).click();

    // A transação confirma no IndexedDB. Retemos o aviso ao app antes de ele gravar a marca da conta.
    const commit = await holdCaptureCompletion(page, "readwrite");
    try {
      await button(page, "Guardar neste celular").click();
      await commit.evaluate(control => control.wait());
      await expect.poll(() => stored(page)).toMatchObject({ owner: null, rows: [{ draft: null }] });
      await context.setOffline(true);
      await expect(page.getByText(/^Sem conexão com o PC\. Mostrando o Hoje/)).toBeVisible();
    } finally {
      await commit.evaluate(control => control.resume());
    }
    await expect(area(page).getByLabel("Título")).toBeVisible();
    await area(page).getByLabel("Título").fill("Pauta escrita após a queda");
    await area(page).getByLabel("Texto público").fill("Rascunho sintético guardado offline.");
    await button(page, "Guardar pauta").click();
    await expect(area(page).getByText("Ainda não enviada", { exact: true })).toBeVisible();
    await page.reload();
    await openWriting(page);
    await expect(pauta(page)).toContainText("Guardada só neste celular");
    await pauta(page).click();
    await expect(area(page).getByText("Rascunho sintético guardado offline.")).toBeVisible();
    expect(pc.saves).toHaveLength(0);
  });

  test("queda antes do clique exige reconectar para o primeiro aceite", async ({ page, context }) => {
    const pc = new Pc(content());
    await pc.attach(context);
    await start(page);
    await pauta(page).click();
    await expect(button(page, "Guardar neste celular")).toBeVisible();
    await context.setOffline(true);
    await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    await expect(button(page, "Guardar neste celular")).toHaveCount(0);
    await expect(area(page).getByText("Os textos foram retirados deste celular em outra aba.")).toHaveCount(0);
    expect(await stored(page)).toEqual({ owner: null, rows: [] });
    await context.setOffline(false);
    await pauta(page).click();
    await expect(button(page, "Guardar neste celular")).toBeVisible();
    expect(pc.saves).toHaveLength(0);
  });

  test("a parte da escrita já vem com o app instalado, mesmo sem nunca ter sido aberta", async ({ page, context }) => {
    await page.goto("/m/hoje");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await openWriting(page);
    await expect(area(page).getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    await context.setOffline(false);
  });

  test("escreve um retorno sem conexão, reencontra ao reabrir e só envia no toque", async ({ page, context }) => {
    const pc = new Pc(social());
    await pc.attach(context);
    await start(page);
    await retorno(page).click();
    await button(page, "Guardar neste celular").click();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await openWriting(page);
    await expect(retorno(page)).toContainText("Nada escrito ainda");

    pc.mode = "offline";
    await context.setOffline(true);
    await page.reload();
    await openWriting(page);
    await expect(area(page).getByText(/^Sem conexão com o PC\. Você pode escrever e guardar/)).toBeVisible();
    await retorno(page).click();
    await keepRetorno(page);
    await expect(area(page).getByText("Ainda não enviado", { exact: true })).toBeVisible();
    await button(page, "Enviar retorno").click();
    await expect(area(page).getByText(/^O PC ou o Social Room não respondeu\./)).toBeVisible();
    await expect(button(page, "Corrigir retorno")).toBeVisible();
    await page.reload();
    await openWriting(page);
    await expect(retorno(page)).toContainText("Guardado só neste celular");

    pc.mode = "ok";
    await context.setOffline(false);
    await expect(area(page).getByText(/^Sem conexão com o PC/)).toHaveCount(0);
    await retorno(page).click();
    await expect(button(page, "Enviar retorno")).toBeVisible();
    expect(pc.saves).toHaveLength(0);
    await button(page, "Enviar retorno").click();
    await expect(area(page).getByText("Recebido", { exact: true })).toBeVisible();
    expect(pc.only().fields).toMatchObject({ person: "Bia Sintética", due_date: "2026-11-02" });
  });
});
