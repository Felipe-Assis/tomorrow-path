import AxeBuilder from "@axe-core/playwright";
import type { TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";

const ready = {
  draft: { status: "pronto", frases: ["Foram 15 tarefas feitas.", "Saíram R$ 1.751,23 nesta semana.", "A leitura segue no ritmo."], sugestoes: [{ texto: "Rever a próxima semana.", acao: "mover_tarefa" }], gerado_em: "2026-10-25T08:04:00-03:00", message: null },
  enabled: true, digest: "a".repeat(64), pending: false, busy: false,
};

function isolatedPeriod(kind: "semana" | "mes", slot: 0 | 1 | 2 | 3, info: TestInfo) {
  // Os quatro casos que usam a revisão têm faixas distintas em cada repetição e projeto.
  const project = info.config.projects.findIndex(item => item.name === info.project.name);
  const index = (info.repeatEachIndex * 4 + slot) * info.config.projects.length + project;
  const date = new Date(kind === "semana" ? "2025-12-29T12:00:00Z" : "2025-10-01T12:00:00Z");
  if (kind === "semana") date.setUTCDate(date.getUTCDate() - index * 7);
  else date.setUTCMonth(date.getUTCMonth() - index);
  return date.toISOString().slice(0, kind === "semana" ? 10 : 7);
}

for (const kind of ["semana", "mes"] as const) {
  for (const theme of ["light", "dark"]) {
    test(`Rascunho do Claude é conferido e só usado por toque (${kind}, ${theme})`, async ({ page }, info) => {
      const period = isolatedPeriod(kind, theme === "light" ? 0 : 1, info);
      const api = `${kind}/${period}`;
      const route = kind === "semana" ? `/semana?inicio=${period}` : `/mes/${period}/fechamento`;
      const month = kind === "mes" ? new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${period}-01T12:00:00Z`)) : "";
      let mutations = 0;
      let used = false;
      const revisions: number[] = [];
      await page.route("**/api/rituals/weeks/*", async intercepted => {
        if (intercepted.request().method() === "PUT") revisions.push(intercepted.request().postDataJSON().expected_revision);
        await intercepted.fallback();
      });
      await page.route("**/api/settings", async intercepted => {
        const response = await intercepted.fetch();
        await intercepted.fulfill({ json: { ...await response.json(), theme } });
      });
      await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: used ? { ...ready, draft: { ...ready.draft, status: "usado", texto: ready.draft.frases.join("\n\n") } } : ready }));
      await page.route(`**/api/reviews/${api}/use`, async intercepted => {
        mutations++;
        used = true;
        expect(intercepted.request().postDataJSON()).toEqual({ digest: ready.digest });
        await intercepted.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado", texto: ready.draft.frases.join("\n\n") } } });
      });
      await page.goto(route);
      const section = page.getByRole("region", { name: kind === "mes" ? `Rascunho do Claude: ${month}` : "Rascunho do Claude", exact: true });
      await expect(section).toContainText("Os números foram conferidos.");
      await expect(section).toContainText("Foram 15 tarefas feitas.");
      expect(mutations).toBe(0);
      await section.getByRole("button", { name: "Usar como ponto de partida", exact: true }).click();
      await expect.poll(() => mutations).toBe(1);
      if (api.startsWith("semana/")) expect(revisions).toEqual([0]);
      await expect(page.getByRole("textbox").filter({ hasNot: page.locator("[readonly]") }).first()).toHaveValue(/15 tarefas/);
      expect((await new AxeBuilder({ page }).include(".rascunho").analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: info.outputPath(`rascunho-${theme}.png`) });
    });
  }
}

for (const [screen, action, movedFocus] of [
  ["limpar", "Seguir para rever", false],
  ["limpar", "Versão de 5 min", false],
  ["rever", "Seguir para planejar", false],
  ["rever", "Salvar texto", false],
  ["planejar", "Concluir a revisão", false],
  ["planejar", "Voltar para rever", false],
  ["curta", "Concluir a versão curta", false],
  ["curta", "Fazer a revisão completa", false],
  ["rever", "Seguir para planejar", true],
] as const) {
  test(`Falha ao salvar recupera o foco (${action}, foco movido: ${movedFocus})`, async ({ page }) => {
    // Mesmo limite de fetch de semana.spec: o cliente recebe o erro sem console.error do Chromium.
    await page.context().addInitScript(() => {
      const original = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const response = await original(input, init);
        const status = response.headers.get("x-mock-status");
        return status ? new Response(await response.text(), { status: Number(status), headers: { "content-type": "application/json" } }) : response;
      };
    });
    let release: (() => void) | undefined;
    await page.route("**/api/rituals/weeks/2026-10-12", async route => {
      if (route.request().method() !== "PUT") return route.fallback();
      await new Promise<void>(resolve => { release = resolve; });
      await route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "unavailable", message: "Indisponível." } });
    });
    await page.goto(`/semana?inicio=2026-10-12&etapa=${screen}`);
    if (screen !== "limpar") await page.getByRole("textbox").fill("Texto preservado.");
    const trigger = page.getByRole("button", { name: action, exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const other = page.getByRole("link", { name: "Hoje", exact: true }).first();
    try {
      await expect.poll(() => Boolean(release)).toBe(true);
      await expect(trigger).toBeDisabled();
      if (movedFocus) {
        await other.focus();
        await expect(other).toBeFocused();
      }
    } finally { release?.(); }
    const error = page.getByRole("alert").filter({ hasText: "A revisão não foi gravada. Tente de novo." });
    await expect(error).toBeVisible();
    await expect(trigger).toBeEnabled();
    if (movedFocus) await expect(other).toBeFocused();
    else await expect(error).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`etapa=${screen}$`));
    if (screen !== "limpar") {
      await expect(page.getByRole("textbox")).toBeEnabled();
      await expect(page.getByRole("textbox")).toHaveValue("Texto preservado.");
    }
  });
}

test("Número divergente descarta o texto e oferece preparar de novo", async ({ page }) => {
  await page.route("**/api/reviews/semana/*", route => route.fulfill({ json: { ...ready, pending: true, digest: null, draft: { status: "invalido", frases: [], sugestoes: [], gerado_em: null, message: "O rascunho da revisão tinha um número que não confere. Ele foi descartado." } } }));
  await page.goto("/semana?inicio=2026-10-19");
  const section = page.locator(".notice").filter({ hasText: "tinha um número que não confere" });
  await expect(section).toContainText("tinha um número que não confere");
  await expect(section).not.toContainText("1.751,23");
  await expect(section.getByRole("button", { name: "Preparar agora", exact: true })).toBeVisible();
});

test("Usar o rascunho salva uma única resposta e mantém depois de recarregar", async ({ page }, info) => {
  const period = isolatedPeriod("semana", 2, info);
  let saves = 0;
  await page.route("**/api/rituals/weeks/*", async route => {
    if (route.request().method() === "PUT") saves++;
    await route.fallback();
  });
  await page.route(`**/api/reviews/semana/${period}`, route => route.fulfill({ json: ready }));
  await page.route(`**/api/reviews/semana/${period}/use`, route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado" } } }));
  await page.goto(`/semana?inicio=${period}&etapa=rever`);
  const section = page.getByRole("region", { name: "Rascunho do Claude", exact: true });
  await section.getByRole("button", { name: "Usar como ponto de partida" }).click();
  await expect(page.getByLabel("O que fica desta semana (opcional)")).toHaveValue(/15 tarefas/);
  await expect.poll(() => saves).toBe(1);
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await expect(page.getByLabel("O que fica desta semana (opcional)")).toBeFocused();
  await page.getByLabel("O que fica desta semana (opcional)").fill("Minha reflexão editada.");
  const saved = page.waitForResponse(response => response.request().method() === "PUT" && new URL(response.url()).pathname === `/api/rituals/weeks/${period}`);
  await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  await expect.poll(() => saves).toBe(2);
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(page.getByLabel("O que fica desta semana (opcional)")).toHaveValue("Minha reflexão editada.");
});

for (const route of ["/semana?inicio=2026-10-19", "/mes/2026-10/fechamento"]) {
  test(`Rascunho fica depois do palco (${route})`, async ({ page }, info) => {
    await page.route("**/api/reviews/**", intercepted => intercepted.fulfill({ json: ready }));
    if (route.startsWith("/mes")) await page.route("**/api/rituals/months/2026-10", async intercepted => {
      const response = await intercepted.fetch();
      await intercepted.fulfill({ json: { ...await response.json(), state: "revisado" } });
    });
    await page.goto(route);
    const draft = page.getByRole("region", { name: route.startsWith("/mes") ? "Rascunho do Claude: outubro" : "Rascunho do Claude", exact: true });
    await expect(draft).toBeVisible();
    const order = await page.evaluate(() => {
      const header = document.querySelector("h1")!;
      const stage = document.querySelector(".stage")!;
      const draft = document.querySelector(".rascunho")!;
      return [Boolean(header.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING), Boolean(stage.compareDocumentPosition(draft) & Node.DOCUMENT_POSITION_FOLLOWING)];
    });
    expect(order).toEqual([true, true]);
    const stageBox = await page.locator(".stage").boundingBox();
    const draftBox = await draft.boundingBox();
    expect(draftBox!.y).toBeGreaterThan(stageBox!.y);
    await page.screenshot({ path: info.outputPath("rascunho-ordem.png"), fullPage: true });
  });
}

test("Rascunho longo preserva o texto e só consome depois de encurtar e salvar", async ({ page }, info) => {
  const period = isolatedPeriod("semana", 3, info);
  const long = ["Uma reflexão sintética sobre a semana. ".repeat(6), "Outra reflexão sintética. ".repeat(8), "O próximo passo continua disponível. ".repeat(6)];
  let consumed = 0;
  let releaseUse: (() => void) | undefined;
  await page.route(`**/api/reviews/semana/${period}`, route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, frases: long } } }));
  await page.route(`**/api/reviews/semana/${period}/use`, async route => {
    consumed++;
    await new Promise<void>(resolve => { releaseUse = resolve; });
    await route.fulfill({ json: { ...ready, draft: { status: "usado" } } });
  });
  await page.goto(`/semana?inicio=${period}`);
  await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  const input = page.getByLabel("O que fica desta semana (opcional)");
  await expect(input).toHaveValue(long.join("\n\n"));
  await expect(page.getByRole("alert")).toContainText("500 caracteres");
  expect(consumed).toBe(0);
  await input.fill("A semana ficou reunida e pude escolher o próximo passo.");
  await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  try {
    await expect.poll(() => consumed).toBe(1);
    // O consumo ainda faz parte do salvamento: um clique aqui não pode parecer aceito e se perder.
    await expect(page.getByRole("button", { name: "Seguir para planejar" })).toBeDisabled();
  } finally { releaseUse?.(); }
  await page.getByRole("button", { name: "Seguir para planejar" }).click();
  await page.getByRole("button", { name: "Concluir a revisão" }).click();
  await expect(page.getByRole("heading", { name: "A revisão da semana está feita." })).toBeVisible();
});

test("Mês guarda a edição usada ao sair e voltar", async ({ page }) => {
  let state: object = ready;
  await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  await page.route("**/api/reviews/mes/2026-10/use", route => {
    state = { ...ready, draft: { status: "usado", texto: ready.draft.frases.join("\n\n") } };
    return route.fulfill({ json: state });
  });
  await page.route("**/api/reviews/mes/2026-10/text", route => {
    expect(route.request().method()).toBe("PUT");
    state = { ...ready, draft: { status: "usado", texto: route.request().postDataJSON().text } };
    return route.fulfill({ json: state });
  });
  await page.goto("/mes/2026-10/fechamento");
  await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await page.getByLabel("Seu ponto de partida").fill("Texto mensal editado e salvo.");
  await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Texto salvo." })).toBeVisible();
  await page.goto("/mes/2026-10/importacao");
  await page.goto("/mes/2026-10/fechamento");
  await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
  await page.reload();
  await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
});

test("Mês protege a edição enquanto o texto está sendo salvo", async ({ page }) => {
  let state = { ...ready, draft: { status: "usado", texto: "Texto já salvo." } };
  let release: (() => void) | undefined;
  await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  await page.route("**/api/reviews/mes/2026-10/text", async route => {
    const text = route.request().postDataJSON().text;
    await new Promise<void>(resolve => { release = resolve; });
    state = { ...state, draft: { status: "usado", texto: text } };
    await route.fulfill({ json: state });
  });
  await page.goto("/mes/2026-10/fechamento");
  const field = page.getByLabel("Seu ponto de partida");
  await field.fill("Texto mensal conferido.");
  await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  await expect.poll(() => Boolean(release)).toBe(true);
  try {
    await expect(field).toBeDisabled();
    await expect(field).toHaveValue("Texto mensal conferido.");
  } finally { release?.(); }
  await expect(field).toBeEnabled();
  await page.reload();
  await expect(field).toHaveValue("Texto mensal conferido.");
});

for (const [route, api] of [["/semana?inicio=2026-10-19", "semana/2026-10-19"], ["/mes/2026-10/fechamento", "mes/2026-10"]]) {
  test(`Descartar mantém o foco no aviso (${route})`, async ({ page }) => {
    let discarded = false;
    await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: discarded ? { ...ready, draft: { status: "descartado" } } : ready }));
    await page.route(`**/api/reviews/${api}/discard`, intercepted => { discarded = true; return intercepted.fulfill({ json: { ...ready, draft: { status: "descartado" } } }); });
    await page.goto(route);
    await page.getByRole("button", { name: "Descartar", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Rascunho descartado.", { exact: true })).toBeFocused();
  });
}

test("Preparar acompanha o início atrasado até o rascunho ficar pronto", async ({ page }) => {
  let requested = false;
  let polls = 0;
  await page.route("**/api/reviews/semana/2026-10-19", route => {
    if (requested) polls++;
    return route.fulfill({ json: polls >= 4 ? ready : { ...ready, pending: true, busy: polls === 3, draft: { status: "ausente" } } });
  });
  await page.route("**/api/reviews/prepare", route => { requested = true; return route.fulfill({ status: 202, json: { status: "iniciado" } }); });
  await page.goto("/semana?inicio=2026-10-19");
  await page.getByRole("button", { name: "Preparar agora", exact: true }).click();
  await expect(page.getByText("Foram 15 tarefas feitas.", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/Preparando a revisão/)).toHaveCount(0);
});
