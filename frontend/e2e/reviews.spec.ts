import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const ready = {
  draft: { status: "pronto", frases: ["Foram 15 tarefas feitas.", "Saíram R$ 1.751,23 nesta semana.", "A leitura segue no ritmo."], sugestoes: [{ texto: "Rever a próxima semana.", acao: "mover_tarefa" }], gerado_em: "2026-10-25T08:04:00-03:00", message: null },
  enabled: true, digest: "a".repeat(64), pending: false, busy: false,
};

for (const [route, api] of [["/semana?inicio=2026-10-19", "semana/2026-10-19"], ["/mes/2026-10/fechamento", "mes/2026-10"]]) {
  for (const theme of ["light", "dark"]) {
    test(`Rascunho do Claude é conferido e só usado por toque (${route}, ${theme})`, async ({ page }, info) => {
      let mutations = 0;
      let used = false;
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
      const section = page.getByRole("region", { name: route.startsWith("/mes") ? "Rascunho do Claude: outubro" : "Rascunho do Claude", exact: true });
      await expect(section).toContainText("Os números foram conferidos.");
      await expect(section).toContainText("Foram 15 tarefas feitas.");
      expect(mutations).toBe(0);
      await section.getByRole("button", { name: "Usar como ponto de partida", exact: true }).click();
      await expect.poll(() => mutations).toBe(1);
      await expect(page.getByRole("textbox").filter({ hasNot: page.locator("[readonly]") }).first()).toHaveValue(/15 tarefas/);
      expect((await new AxeBuilder({ page }).include(".rascunho").analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: info.outputPath(`rascunho-${theme}.png`) });
    });
  }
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
  const period = info.project.name === "celular" ? "2026-09-07" : "2026-09-14";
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
  await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  await expect.poll(() => saves).toBe(2);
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
  // A conclusão fica no banco compartilhado pelo servidor. Cada repetição precisa de uma semana
  // própria: uma revisão já concluída não mostra mais o rascunho, mesmo com a rota simulada.
  const monday = new Date("2026-08-03T12:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - info.repeatEachIndex * 14 - (info.project.name === "celular" ? 7 : 0));
  const period = monday.toISOString().slice(0, 10);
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
