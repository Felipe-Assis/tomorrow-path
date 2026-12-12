// IA no mapeamento e em Ajustes › IA (ADR-13, I-2b). As rotas da IA são simuladas na página: nenhum
// teste fala com a OpenAI nem usa chave real. A planilha é sintética e a inspeção é a do servidor de
// e2e, que não grava nada; nenhum perfil é salvo aqui.
import AxeBuilder from "@axe-core/playwright";
// Respostas 409/503 simuladas viram console.error; esses casos ficam fora do guard.
import { test as plain, type Page, type Route, type TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

const KEY = "sk-sintetica-0000000000000000000000000000";
const SHA = "f".repeat(64);
const PAYLOAD = "Modelo: gpt-6-luna. Revisão dos ajustes: 2.\nProponha apenas como ler esta planilha de lançamentos.\n<<<DADOS\n{\"headers\":[\"Data\",\"Histórico\",\"Valor\"],\"rows\":[[\"05/01/2024\",\"[TEXTO]\",\"-120,50\"]]}\nDADOS>>>";
const SUGGESTION = {
  version: 1,
  file: { kind: "csv", encoding: null, delimiter: null, sheet: null, header_row: 0 },
  columns: { date: "Data", description: ["Histórico"], amount: "Valor", debit: null, credit: null, installment: null, category: null, original_amount: null, original_currency: null },
  date_format: "dd/mm/aaaa", decimal: ",", sign: "natural", ignore_rows_containing: ["SALDO DO DIA"],
};

type Ledger = { id: number; created_at: string; destino: string; modelo: string; finalidade: string; linhas: number; payload_sha256: string; tokens_entrada: number | null; tokens_saida: number | null; custo_usd: string | null; resultado: "ok" | "recusada" | "erro"; codigo_erro: string | null };

interface Mock {
  settings: { enabled: boolean; model: string; key_present: boolean; env_key_available: boolean; destino: string; retencao: string; revision: number };
  previews: Record<string, unknown>[];
  sends: Record<string, unknown>[];
  keys: string[];
  patches: Record<string, unknown>[];
  profiles: number;
  sendReply: (count: number) => { status: number; json: unknown };
  patchReply?: (count: number) => { status: number; json: unknown } | null;
  keyReply?: (count: number) => { status: number; json: unknown } | null;
  removalPending?: Promise<void>;
  ledgerFailures: number;
  ledgerCalls: number;
  ledger: Ledger[];
}

function mock(overrides: Partial<Mock["settings"]> = {}): Mock {
  return {
    settings: { enabled: true, model: "gpt-6-luna", key_present: true, env_key_available: false, destino: "OpenAI, EUA",
      retencao: "A API não usa estes dados para treino por padrão. A OpenAI pode guardar registros de abuso por até 30 dias.", revision: 2, ...overrides },
    previews: [], sends: [], keys: [], patches: [], profiles: 0, ledger: [], ledgerFailures: 0, ledgerCalls: 0,
    sendReply: () => ({ status: 200, json: { mapping: SUGGESTION, observacao: "Confira o mapeamento na prévia da importação. Nenhum perfil foi salvo." } }),
  };
}

async function routeAI(page: Page, state: Mock) {
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/settings/ai**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/settings/ai" && request.method() === "GET") return json(route, state.settings);
    if (url.pathname === "/api/settings/ai" && request.method() === "PATCH") {
      const body = request.postDataJSON() as { enabled?: boolean; model?: string; expected_revision: number };
      state.patches.push(body);
      const forced = state.patchReply?.(state.patches.length);
      if (forced) { state.settings.revision += 1; return json(route, forced.json, forced.status); }
      if (body.expected_revision !== state.settings.revision) return json(route, { code: "revision_conflict", message: "Os ajustes mudaram. Atualize a página." }, 409);
      state.settings = { ...state.settings, enabled: body.enabled ?? state.settings.enabled, model: body.model ?? state.settings.model, revision: state.settings.revision + 1 };
      return json(route, state.settings);
    }
    if (url.pathname === "/api/settings/ai/key" && request.method() === "PUT") {
      state.keys.push((request.postDataJSON() as { key: string }).key);
      const forced = state.keyReply?.(state.keys.length);
      if (forced) return json(route, forced.json, forced.status);
      state.settings = { ...state.settings, key_present: true, revision: state.settings.revision + 1 };
      return json(route, { key_present: true });
    }
    if (url.pathname === "/api/settings/ai/key" && request.method() === "DELETE") {
      await state.removalPending;
      state.settings = { ...state.settings, key_present: false, enabled: false, revision: state.settings.revision + 1 };
      return json(route, { key_present: false });
    }
    if (url.pathname === "/api/settings/ai/key/import-env") {
      state.settings = { ...state.settings, key_present: true, env_key_available: false, revision: state.settings.revision + 1 };
      return json(route, { imported: true, aviso: "A chave foi para o cofre. Agora apague a linha OPENAI_API_KEY do .env." });
    }
    return route.fallback();
  });
  await page.route("**/api/ai/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/ai/import-mapping/preview") {
      state.previews.push(request.postDataJSON());
      return json(route, { payload_text: PAYLOAD, payload_sha256: SHA, destino: state.settings.destino, retencao: state.settings.retencao, modelo: state.settings.model,
        custo_estimado_usd: "0.002100", linhas: (request.postDataJSON() as { rows: unknown[] }).rows.length, observacao: "Confira o texto antes de confirmar o envio. A sugestão precisa de revisão." });
    }
    if (url.pathname === "/api/ai/import-mapping/send") {
      state.sends.push(request.postDataJSON());
      // Atraso curto para o segundo clique cair enquanto o primeiro envio está em curso.
      await new Promise((resolve) => setTimeout(resolve, 300));
      const reply = state.sendReply(state.sends.length);
      // Como o servidor depois de traduzir os aliases: a descrição é o cabeçalho real da 2ª coluna.
      const sent = request.postDataJSON() as { headers: string[] };
      const answer = reply.json as { mapping?: typeof SUGGESTION };
      const body = reply.status === 200 && answer.mapping ? { ...answer, mapping: { ...answer.mapping, columns: { ...answer.mapping.columns, description: [sent.headers[1]] } } } : reply.json;
      return json(route, body, reply.status);
    }
    if (url.pathname === "/api/ai/requests") {
      state.ledgerCalls += 1;
      if (state.ledgerCalls <= state.ledgerFailures) return json(route, { code: "http_500", message: "Falha simulada." }, 500);
      const limit = Number(url.searchParams.get("limit")), offset = Number(url.searchParams.get("offset"));
      return json(route, { items: state.ledger.slice(offset, offset + limit), total: state.ledger.length, limit, offset });
    }
    return route.fallback();
  });
  await page.route("**/api/imports/profiles", async (route) => {
    if (route.request().method() === "POST") state.profiles += 1;
    return route.fallback();
  });
}

async function theme(page: Page, value: "light" | "dark") {
  await page.route("**/api/settings", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), theme: value } });
  });
}

const tagOf = (info: TestInfo) => `${info.project.name}${Date.now().toString(36)}x`;

async function openMapping(page: Page, info: TestInfo) {
  const tag = tagOf(info);
  const csv = Buffer.from([`Data;Histórico ${tag};Valor`, "05/01/2024;Mercado sintético;-120,50", "06/01/2024;SALDO DO DIA;0,00", "07/01/2024;Salário sintético;3.000,00"].join("\r\n"), "utf8");
  const account = await page.request.post("/api/money/accounts", { headers: { "X-TomorrowPath": "1" }, data: { name: `Conta IA ${tag}`, kind: "corrente", opening_date: "2024-01-01" } });
  expect(account.status(), await account.text()).toBe(201);
  await page.goto("/mes/2024-01/importacao");
  const form = page.locator("form.bank-import");
  await form.getByLabel("Conta", { exact: true }).selectOption({ label: `Conta IA ${tag}` });
  await form.getByLabel("Arquivo do banco").setInputFiles({ name: `ia-${tag}.csv`, mimeType: "text/csv", buffer: csv });
  await form.getByRole("button", { name: "Ver a prévia" }).click();
  await expect(page.locator("h1")).toHaveText("Escolha as colunas desta planilha.");
  return { mapping: page.getByRole("region", { name: "Como ler esta planilha" }), header: `Histórico ${tag}` };
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
}

async function storedText(page: Page): Promise<string> {
  return page.evaluate(() => [localStorage, sessionStorage].flatMap((storage) => Array.from({ length: storage.length }, (_, index) => `${storage.key(index)}=${storage.getItem(storage.key(index)!)}`)).join("\n"));
}

for (const value of ["light", "dark"] as const) {
  test(`mapeamento: prévia exata, confirmação explícita e sugestão para revisar (${value})`, async ({ page }, info) => {
    const state = mock();
    await theme(page, value);
    await routeAI(page, state);
    const { mapping, header } = await openMapping(page, info);
    await mapping.getByRole("button", { name: "Pedir sugestão à IA" }).click();
    const sheet = page.getByRole("dialog", { name: "Pedir sugestão à IA" });
    await expect(sheet.getByRole("region", { name: "Texto exato que vai para a OpenAI" })).toHaveText(`Texto exato que vai para a OpenAI${PAYLOAD}`);
    await expect(sheet).toContainText("OpenAI, EUA");
    await expect(sheet).toContainText("gpt-6-luna");
    await expect(sheet).toContainText("3 linhas");
    await expect(sheet).toContainText("US$ 0,0021");
    await expect(sheet).toContainText("registros de abuso por até 30 dias");
    // A amostra vem da inspeção: cabeçalho, linhas, linha do cabeçalho e datas nativas; sem nome de arquivo.
    expect(state.previews).toEqual([{ file_kind: "csv", headers: ["Data", header, "Valor"], rows: [["05/01/2024", "Mercado sintético", "-120,50"], ["06/01/2024", "SALDO DO DIA", "0,00"], ["07/01/2024", "Salário sintético", "3.000,00"]],
      delimiter: ";", encoding: expect.any(String), header_row: 0, native_date_columns: [] }]);
    expect(JSON.stringify(state.previews)).not.toContain("ia-");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`ia-previa-${info.project.name === "celular" ? 390 : 1440}-${value}.png`), fullPage: true });

    // Sem marcar, nada sai.
    await sheet.getByRole("button", { name: "Enviar à OpenAI" }).click();
    await expect(sheet.getByText("Marque que conferiu o texto antes de enviar.")).toBeVisible();
    expect(state.sends).toHaveLength(0);
    await sheet.getByLabel("Conferi o texto e quero enviá-lo para OpenAI, EUA.").check();
    // Clique duplo envia uma vez só.
    await sheet.getByRole("button", { name: "Enviar à OpenAI" }).dblclick();
    await expect(sheet).toBeHidden();
    expect(state.sends).toHaveLength(1);
    expect(state.sends[0].payload_sha256).toBe(SHA);

    // Sugestão aplicada no formulário, para revisar; nada salvo.
    await expect(mapping.locator("p.notice", { hasText: "A IA sugeriu as colunas abaixo." })).toBeFocused();
    await expect(mapping.getByLabel("Data", { exact: true })).toHaveValue("Data");
    await expect(mapping.getByLabel("Descrição", { exact: true })).toHaveValue(header);
    await expect(mapping.getByLabel("Coluna do valor")).toHaveValue("Valor");
    await expect(mapping.getByLabel("Ignorar linhas com estes textos")).toHaveValue("SALDO DO DIA");
    await expect(mapping.getByRole("complementary", { name: "Como as primeiras linhas vão entrar" }).getByRole("listitem")).toHaveCount(2);
    await mapping.getByRole("button", { name: "Salvar perfil e ver a prévia" }).click();
    await expect(mapping.getByText("Confira as colunas sugeridas e marque que revisou antes de salvar.")).toBeVisible();
    await expect(mapping.getByLabel("Conferi as colunas sugeridas pela IA")).toBeFocused();
    expect(state.profiles).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    await page.screenshot({ path: info.outputPath(`ia-sugestao-${info.project.name === "celular" ? 390 : 1440}-${value}.png`), fullPage: true });
  });
}

plain("mapeamento: pedido vindo do celular não oferece envio", async ({ page }, info) => {
  const state = mock();
  await routeAI(page, state);
  // O servidor decide pela origem; aqui simula a resposta que o celular recebe.
  await page.route("**/api/settings/ai", (route) => route.request().method() === "GET"
    ? route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "not_on_mobile", message: "Só no PC." }) })
    : route.fallback());
  const { mapping } = await openMapping(page, info);
  await expect(mapping.getByText("A sugestão da IA é pedida no PC. Aqui, escolha as colunas à mão.")).toBeVisible();
  await expect(mapping.getByRole("button", { name: "Pedir sugestão à IA" })).toHaveCount(0);
  expect(state.previews).toHaveLength(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await noHorizontalScroll(page);
});

plain("mapeamento: prévia usada ou OpenAI fora pedem nova prévia, sem reenviar sozinho", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "o mesmo fluxo roda na tela larga");
  const state = mock();
  state.sendReply = (count) => count === 1
    ? { status: 409, json: { code: "previa_mudou", message: "Abra a prévia novamente antes de confirmar o envio." } }
    : { status: 503, json: { code: "ia_indisponivel", message: "A OpenAI está indisponível. Tente de novo depois." } };
  await routeAI(page, state);
  const { mapping } = await openMapping(page, info);
  await mapping.getByRole("button", { name: "Pedir sugestão à IA" }).click();
  const sheet = page.getByRole("dialog", { name: "Pedir sugestão à IA" });
  const check = sheet.getByLabel(/Conferi o texto/);
  await check.check();
  await sheet.getByRole("button", { name: "Enviar à OpenAI" }).click();
  // Enviando: dois Esc seguidos não fecham a folha nem largam a resposta.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("alert")).toContainText("A prévia mudou ou já foi usada.");
  await expect(sheet.getByRole("alert")).toContainText("Código: previa_mudou.");
  await expect(sheet.getByRole("button", { name: "Enviar à OpenAI" })).toHaveCount(0);
  await expect(sheet.getByRole("region", { name: "Texto exato que vai para a OpenAI" })).toHaveCount(0);
  expect(state.sends).toHaveLength(1);
  await sheet.getByRole("button", { name: "Abrir a prévia de novo" }).click();
  await expect(sheet.getByLabel(/Conferi o texto/)).not.toBeChecked();
  expect(state.previews).toHaveLength(2);
  await sheet.getByLabel(/Conferi o texto/).check();
  await sheet.getByRole("button", { name: "Enviar à OpenAI" }).click();
  await expect(sheet.getByRole("alert")).toContainText("A OpenAI não respondeu. Nada foi aplicado.");
  await expect(sheet.getByRole("alert")).toContainText("Código: ia_indisponivel.");
  await page.waitForTimeout(500);
  expect(state.sends).toHaveLength(2);
  await sheet.getByRole("button", { name: "Fechar sem enviar" }).click();
  await expect(sheet).toBeHidden();
  await expect(mapping.getByLabel("Data", { exact: true })).toHaveValue("");
  await expect(mapping.getByText("A IA sugeriu as colunas abaixo.")).toHaveCount(0);
});

test("mapeamento: ajustes mudam com a folha aberta e a confirmação cai", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "mesma regra na tela larga");
  const state = mock();
  await routeAI(page, state);
  const { mapping } = await openMapping(page, info);
  await mapping.getByRole("button", { name: "Pedir sugestão à IA" }).click();
  const sheet = page.getByRole("dialog", { name: "Pedir sugestão à IA" });
  await sheet.getByLabel(/Conferi o texto/).check();
  // Outra aba trocou o modelo: a revisão sobe e a tela relê os ajustes ao voltar o foco.
  state.settings = { ...state.settings, model: "gpt-6-sol", revision: state.settings.revision + 1 };
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await expect(sheet.getByRole("alert")).toContainText("Os ajustes da IA mudaram depois desta prévia.");
  await expect(sheet.getByRole("button", { name: "Enviar à OpenAI" })).toHaveCount(0);
  await expect(sheet.getByLabel(/Conferi o texto/)).toHaveCount(0);
  await sheet.getByRole("button", { name: "Abrir a prévia de novo" }).click();
  await expect(sheet).toContainText("gpt-6-sol");
  await expect(sheet.getByLabel(/Conferi o texto/)).not.toBeChecked();
  expect(state.previews).toHaveLength(2);
  expect(state.sends).toHaveLength(0);
});

test("mapeamento: resposta fora do contrato é descartada sem tocar no formulário", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "mesma regra na tela larga");
  const state = mock();
  state.sendReply = () => ({ status: 200, json: { mapping: { ...SUGGESTION, date_format: "invalido" }, observacao: "x" } });
  await routeAI(page, state);
  const { mapping } = await openMapping(page, info);
  await mapping.getByRole("button", { name: "Pedir sugestão à IA" }).click();
  const sheet = page.getByRole("dialog", { name: "Pedir sugestão à IA" });
  await sheet.getByLabel(/Conferi o texto/).check();
  await sheet.getByRole("button", { name: "Enviar à OpenAI" }).click();
  await expect(sheet.getByRole("alert")).toContainText("não coube no formato do mapeamento");
  await expect(sheet.getByRole("alert")).toContainText("Código: ia_resposta_invalida.");
  await sheet.getByRole("button", { name: "Fechar sem enviar" }).click();
  await expect(mapping.getByLabel("Data", { exact: true })).toHaveValue("");
  await expect(mapping.locator("p.notice", { hasText: "A IA sugeriu" })).toHaveCount(0);
  expect(state.sends).toHaveLength(1);
});

test("mapeamento: IA desligada não oferece envio e aponta para Ajustes", async ({ page }, info) => {
  test.skip(info.project.name === "celular", "o mesmo texto na tela larga basta");
  const state = mock({ enabled: false });
  await routeAI(page, state);
  const { mapping } = await openMapping(page, info);
  await expect(mapping.getByText("A IA está desligada.")).toBeVisible();
  await expect(mapping.getByRole("link", { name: "Ajustes › IA" })).toHaveAttribute("href", "/ajustes/ia");
  await expect(mapping.getByRole("button", { name: "Pedir sugestão à IA" })).toHaveCount(0);
  expect(state.previews).toHaveLength(0);
});

// Ajustes › IA: depende do registro da seção em Ajustes/index.tsx (integração com B1/A1).
for (const value of ["light", "dark"] as const) {
  plain(`Ajustes › IA: desligada por padrão, chave sem eco, modelo com revisão e registro paginado (${value})`, async ({ page }, info) => {
    const state = mock({ enabled: false, key_present: false, env_key_available: true, revision: 1 });
    state.ledgerFailures = 1;
    state.keyReply = (count) => (count === 1 ? { status: 422, json: { code: "validation_error", message: "Dados inválidos na requisição." } } : null);
    state.ledger = Array.from({ length: 23 }, (_, index) => ({ id: 23 - index, created_at: `2026-11-0${(index % 8) + 1}T10:00:00+00:00`, destino: "OpenAI, EUA", modelo: "gpt-6-luna", finalidade: "mapeamento_planilha",
      linhas: 4, payload_sha256: String(index % 10).repeat(64), tokens_entrada: index % 3 ? 900 : null, tokens_saida: index % 3 ? 120 : null, custo_usd: index % 3 ? "0.000150" : null,
      resultado: index % 3 ? "ok" : "erro", codigo_erro: index % 3 ? null : "ia_indisponivel" }));
    await theme(page, value);
    await routeAI(page, state);
    await page.goto("/ajustes/ia");
    const section = page.locator("section#ia");
    await expect(section.getByRole("heading", { name: "IA (OpenAI)" })).toBeVisible();
    // Registro que falhou ao carregar tem como tentar de novo.
    const ledgerBox = section.locator(".ia__ledger");
    await expect(ledgerBox.getByRole("alert")).toHaveText("Não foi possível carregar o registro.");
    await ledgerBox.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(section.getByText("1–10 de 23 pedidos")).toBeVisible();
    await expect(section.getByText("Desligada", { exact: true }).first()).toBeVisible();
    await expect(section.getByRole("button", { name: "Ligada", exact: true })).toHaveAttribute("aria-disabled", "true");
    await expect(section).toContainText("OpenAI, EUA");
    await expect(section.getByRole("button", { name: "Trazer do .env" })).toBeVisible();
    expect((await new AxeBuilder({ page }).include("section#ia").analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);
    const width = info.project.name === "celular" ? 390 : 1440;
    await section.screenshot({ path: info.outputPath(`ajustes-ia-${width}-${value}.png`) });

    // Chave: o campo limpa também quando o PUT falha, e o texto nunca aparece na tela nem no navegador.
    await section.getByLabel("Cole a chave").fill(KEY);
    await section.getByRole("button", { name: "Guardar no cofre" }).click();
    await expect(section.getByRole("alert")).toContainText("A chave precisa ter de 20 a 512 caracteres.");
    await expect(section.getByLabel("Cole a chave")).toHaveValue("");
    expect(await page.content()).not.toContain(KEY);
    await section.getByLabel("Cole a chave").fill(KEY);
    await section.getByRole("button", { name: "Guardar no cofre" }).click();
    await expect(section.getByText("Chave guardada no cofre do Windows.")).toBeVisible();
    expect(state.keys).toEqual([KEY, KEY]);
    await expect(section.getByText("Guardada no cofre do Windows", { exact: true })).toBeVisible();
    await expect(section.getByRole("button", { name: "Trazer do .env" })).toHaveCount(0);
    expect(await page.content()).not.toContain(KEY);
    expect(await storedText(page)).not.toContain(KEY);

    await section.getByRole("button", { name: "Ligada", exact: true }).click();
    await expect(section.getByText("IA ligada. Cada pedido ainda pede a sua confirmação.")).toBeVisible();
    expect(state.patches.at(-1)).toEqual({ enabled: true, expected_revision: 2 });

    // Outra aba mudou os ajustes: 409 traz a revisão nova e pede para conferir.
    state.patchReply = (count) => (count === 2 ? { status: 409, json: { code: "revision_conflict", message: "Os ajustes mudaram. Atualize a página." } } : null);
    await section.getByLabel("Modelo").fill("gpt-6-sol");
    await section.getByRole("button", { name: "Salvar modelo" }).click();
    await expect(section.getByRole("alert")).toContainText("Os ajustes da IA mudaram em outra aba.");
    await expect(section.getByLabel("Modelo")).toHaveValue("gpt-6-luna");
    await section.getByLabel("Modelo").fill("gpt-6-sol");
    await section.getByRole("button", { name: "Salvar modelo" }).click();
    await expect(section.getByText("Modelo trocado para gpt-6-sol.")).toBeVisible();
    expect(state.patches.at(-1)).toEqual({ model: "gpt-6-sol", expected_revision: 4 });

    const ledger = section.getByRole("region", { name: "O que saiu deste PC" });
    await expect(ledger.getByRole("row")).toHaveCount(11);
    await expect(ledger).toContainText("Sem resposta (ia_indisponivel)");
    await section.getByRole("button", { name: "Mais antigos" }).click();
    await expect(section.getByText("11–20 de 23 pedidos")).toBeVisible();
    await section.getByRole("button", { name: "Mais antigos" }).click();
    await expect(section.getByText("21–23 de 23 pedidos")).toBeVisible();
    await expect(section.getByRole("button", { name: "Mais antigos" })).toHaveAttribute("aria-disabled", "true");
    expect((await new AxeBuilder({ page }).include("section#ia").analyze()).violations).toEqual([]);
    await noHorizontalScroll(page);

    await section.getByRole("button", { name: "Remover chave" }).click();
    const confirm = page.getByRole("dialog", { name: "Remover a chave da OpenAI?" });
    const remove = confirm.getByRole("button", { name: "Remover chave" });
    let finishRemoval = () => {};
    state.removalPending = new Promise<void>((resolve) => { finishRemoval = resolve; });
    try {
      await remove.click();
      await expect(remove).toHaveAttribute("aria-disabled", "true");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(confirm).toBeVisible();
    } finally {
      finishRemoval();
    }
    await expect(confirm).toBeHidden();
    await expect(section.getByText("Chave removida do cofre. A IA ficou desligada.")).toBeVisible();
    await expect(section.getByLabel("Cole a chave")).toHaveValue("");
  });
}
