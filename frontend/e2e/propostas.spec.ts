import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const proposal = {
  id: "a".repeat(32), digest: "b".repeat(64), tipo: "tarefa",
  titulo: "Tarefa proposta sintética", resumo: ["28/10/2026 · 30 min", "Estudo"], quantidade: 1,
  aplicavel: true, area: "Estudo", unidade: null,
  payload: { tipo: "tarefa", titulo: "Tarefa proposta sintética", data: "2026-10-28", duracao_min: 90, area_id: null },
};

const categoryProposal = {
  ...proposal, tipo: "categoria", titulo: "Lazer", quantidade: 12,
  resumo: ["2026-10", "Ifood", "12 lançamentos sem categoria"],
  payload: { tipo: "categoria", mes: "2026-10", categoria_id: 42, descricao: "Ifood", data: null, valor_cents: -150000 },
};

test("Carregamento de propostas não mostra bloco nem anuncia erro (a tela não pula)", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/review-proposals?*", async route => {
    await pending;
    await route.fulfill({ json: [] });
  });
  await page.goto("/tempo/tarefas");
  const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  try {
    await expect(region).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
  } finally { release(); }
  await expect(region).toHaveCount(0);
});

async function createGoal(request: import("@playwright/test").APIRequestContext) {
  const headers = { "X-TomorrowPath": "1" };
  const area = await (await request.post("/api/goals/areas", { headers, data: { name: "Estudo sintético" } })).json();
  return (await request.post("/api/goals", { headers, data: { title: "Curso sintético", area_id: area.id, unit: "item", target: "5", initial_value: "0", start_date: "2026-10-01", remaining_minutes: 120 } })).json();
}

for (const theme of ["light", "dark"]) {
  test(`Proposta do Claude só aplica por toque (${theme})`, async ({ page }, info) => {
    let decided = false;
    let changes = 0;
    const settings = await (await page.request.get("/api/settings")).json();
    await page.route("**/api/settings", route => route.fulfill({ json: { ...settings, theme } }));
    await page.route("**/api/review-proposals?*", route => route.fulfill({ json: decided ? [] : [proposal] }));
    await page.route(`**/api/review-proposals/${proposal.id}/apply`, async route => {
      changes++;
      expect(route.request().postDataJSON()).toEqual({ digest: proposal.digest });
      decided = true;
      await route.fulfill({ json: { status: "aplicada" } });
    });
    await page.goto("/tempo/tarefas");
    const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
    await expect(section).toContainText(proposal.titulo);
    await expect(section).toContainText("Só muda seus dados quando você aplica.");
    expect(changes).toBe(0);
    expect((await new AxeBuilder({ page }).include(".propostas").analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (info.project.name === "celular") {
      for (const button of await section.getByRole("button").all()) {
        const box = await button.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
    }
    await section.screenshot({ path: info.outputPath(`proposta-${theme}.png`) });
    await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Proposta aplicada." })).toBeVisible();
    await expect(section.getByRole("button", { name: "Aplicar proposta", exact: true })).toHaveCount(0);
    expect(changes).toBe(1);
    await page.reload();
    await expect(section).toHaveCount(0);
  });
}

test("Categoria aparece só no mês da proposta e pode ser descartada", async ({ page }) => {
  let discarded = false;
  let applied = 0;
  await page.route("**/api/review-proposals?*", route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("kind")).toBe("categoria");
    return route.fulfill({ json: !discarded && url.searchParams.get("month") === "2026-10" ? [{ ...categoryProposal, payload: { ...categoryProposal.payload, descricao: "STEAMGAMES.COM" } }] : [] });
  });
  await page.route(`**/api/review-proposals/${proposal.id}/*`, route => {
    if (route.request().url().endsWith("/apply")) applied++;
    discarded = true;
    return route.fulfill({ json: { status: "descartada" } });
  });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(section).toContainText("STEAMGAMES.COM");
  await section.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Proposta descartada." })).toBeVisible();
  expect(applied).toBe(0);
});

test("Etapas aparecem na meta correspondente e preservam o resumo antes do toque", async ({ page, request }) => {
  const headers = { "X-TomorrowPath": "1" };
  const areaResponse = await request.post("/api/goals/areas", { headers, data: { name: "Estudo sintético" } });
  const area = await areaResponse.json();
  const goalResponse = await request.post("/api/goals", { headers, data: { title: "Curso sintético", area_id: area.id, unit: "item", target: "5", initial_value: "0", start_date: "2026-10-01", remaining_minutes: 120 } });
  const goal = await goalResponse.json();
  let changes = 0;
  await page.route("**/api/review-proposals?*", route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("goal_id")).toBe(String(goal.id));
    expect(url.searchParams.get("kind")).toBe("partes_da_meta");
    return route.fulfill({ json: changes ? [] : [{ ...proposal, tipo: "partes_da_meta", titulo: "Curso sintético", unidade: "item", resumo: ["Etapa proposta · 3 item · 01/11/2026"], payload: { tipo: "partes_da_meta", meta_id: goal.id, partes: [{ titulo: "Etapa proposta", target: "3", data: "2026-11-01" }] } }] });
  });
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, route => {
    changes++;
    return route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto(`/metas/${goal.id}`);
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(section).toContainText("Etapa proposta");
  expect(changes).toBe(0);
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});

test("Falha de rede mantém a proposta e exige atualizar antes de tentar novamente", async ({ page }) => {
  await page.addInitScript(({ id }) => {
    const original = window.fetch.bind(window);
    let failed = false;
    window.fetch = async (input, init) => {
      if (!failed && String(input).endsWith(`/api/review-proposals/${id}/apply`)) {
        failed = true;
        throw new Error("PRIVATE_SENTINEL");
      }
      return original(input, init);
    };
  }, { id: proposal.id });
  let changes = 0;
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: changes ? [] : [proposal] }));
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, route => {
    changes++;
    return route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto("/tempo/tarefas");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section.getByRole("alert")).toContainText("Não foi possível falar com o servidor local.");
  await expect(section).not.toContainText("PRIVATE_SENTINEL");
  await expect(section.getByRole("button", { name: "Aplicar proposta", exact: true })).toBeDisabled();
  expect(changes).toBe(0);
  await section.getByRole("button", { name: "Atualizar propostas", exact: true }).click();
  await section.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});

test("Clique repetido durante a aplicação envia uma única confirmação", async ({ page }) => {
  let changes = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: changes ? [] : [proposal] }));
  await page.route(`**/api/review-proposals/${proposal.id}/apply`, async route => {
    changes++;
    await pending;
    await route.fulfill({ json: { status: "aplicada" } });
  });
  await page.goto("/tempo/tarefas");
  const section = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  const button = section.getByRole("button", { name: "Aplicar proposta", exact: true });
  await button.click();
  await expect(button).toBeDisabled();
  await button.evaluate(element => (element as HTMLButtonElement).click());
  await expect.poll(() => changes).toBe(1);
  release();
  await expect(section).toContainText("Proposta aplicada.");
  expect(changes).toBe(1);
});

test("Contexto inválido continua bloqueado depois de 409 e atualizar", async ({ page }) => {
  await page.addInitScript(({ id }) => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => String(input).endsWith(`/api/review-proposals/${id}/apply`)
      ? new Response(JSON.stringify({ code: "proposal_changed", message: "A proposta ou os dados mudaram. Atualize antes de aplicar." }), { status: 409, headers: { "Content-Type": "application/json" } })
      : original(input, init);
  }, { id: proposal.id });
  let changed = false;
  let reads = 0;
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: [{ ...proposal, aplicavel: !changed }] }));
  await page.route("**/api/review-proposals?*", route => { reads++; return route.fallback(); });
  await page.goto("/tempo/tarefas");
  const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await region.getByRole("button", { name: "Aplicar proposta", exact: true }).click();
  changed = true;
  await region.getByRole("button", { name: "Atualizar propostas", exact: true }).click();
  await expect(region.getByRole("button", { name: "Aplicar proposta", exact: true })).toBeDisabled();
  await expect(region).toContainText("Descarte esta proposta e peça outra ao Claude.");
  await page.reload();
  await expect(region.getByRole("button", { name: "Aplicar proposta", exact: true })).toBeDisabled();
  expect(reads).toBeGreaterThanOrEqual(3);
});

test("Categoria e etapas dizem a ação antes de aplicar", async ({ page, request }) => {
  const goal = await createGoal(request);
  await page.route("**/api/review-proposals?*", route => {
    const kind = new URL(route.request().url()).searchParams.get("kind");
    return route.fulfill({ json: [kind === "categoria" ? categoryProposal : {
      ...proposal, tipo: "partes_da_meta", titulo: "Curso sintético", unidade: "item", quantidade: 1,
      payload: { tipo: "partes_da_meta", meta_id: goal.id, partes: [{ titulo: "Etapa proposta", target: "3", data: null }] },
    }] });
  });
  await page.goto("/dinheiro/lancamentos?mes=2026-10");
  const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(region.getByRole("heading", { level: 3 })).toHaveText("Pôr 12 lançamentos de Ifood em Lazer");
  await page.goto(`/metas/${goal.id}`);
  await expect(region.getByRole("heading", { level: 3 })).toHaveText("1 etapa nova para Curso sintético");
});

test("Resumo da tarefa usa duração e datas do app", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-28T12:00:00-03:00") });
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: [proposal, {
    ...proposal, id: "c".repeat(32), titulo: "Outra tarefa sintética",
    payload: { ...proposal.payload, data: "2027-01-03" }, resumo: ["03/01/2027 · 90 min"],
  }] }));
  await page.goto("/tempo/tarefas");
  const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
  await expect(region).toContainText("28/10 · 1 h 30");
  await expect(region).toContainText("03/01/2027 · 1 h 30");
});

test("Botões descrevem a proposta correspondente", async ({ page }) => {
  const other = { ...proposal, id: "c".repeat(32), titulo: "Revisar o orçamento" };
  await page.route("**/api/review-proposals?*", route => route.fulfill({ json: [proposal, other] }));
  await page.goto("/tempo/tarefas");
  for (const item of [proposal, other]) {
    const article = page.getByRole("article", { name: item.titulo, exact: true });
    await expect(article.getByRole("button", { name: "Aplicar proposta", exact: true })).toHaveAccessibleDescription(item.titulo);
    await expect(article.getByRole("button", { name: "Descartar", exact: true })).toHaveAccessibleDescription(item.titulo);
  }
});

for (const theme of ["light", "dark"]) {
  for (const kind of ["tarefa", "partes_da_meta", "categoria"]) {
    test(`Hierarquia e resumo nas três telas: ${kind} (${theme})`, async ({ page, request }, info) => {
      await page.clock.install({ time: new Date("2026-10-28T12:00:00-03:00") });
      const settings = await (await request.get("/api/settings")).json();
      await page.route("**/api/settings", route => route.fulfill({ json: { ...settings, theme } }));
      const goal = kind === "partes_da_meta" ? await createGoal(request) : null;
      const item = kind === "categoria" ? categoryProposal : kind === "tarefa" ? proposal : {
        ...proposal, tipo: kind, titulo: "Curso sintético", quantidade: 2, unidade: "BRL",
        resumo: ["Etapa proposta · R$ 1500,00", "Outra etapa · R$ 3,00"],
        payload: { tipo: kind, meta_id: goal.id, partes: [{ titulo: "Etapa proposta", target: "150000", data: null }, { titulo: "Outra etapa", target: "300", data: null }] },
      };
      await page.route("**/api/review-proposals?*", route => route.fulfill({ json: [item] }));
      await page.goto(kind === "tarefa" ? "/tempo/tarefas" : kind === "categoria" ? "/dinheiro/lancamentos?mes=2026-10" : `/metas/${goal.id}`);
      const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
      const heading = region.getByRole("heading", { level: 3 });
      const note = region.getByText("Só muda seus dados quando você aplica.", { exact: true });
      await expect(heading).toBeVisible();
      const type = await heading.evaluate(element => {
        const style = getComputedStyle(element);
        return { family: style.fontFamily, size: parseFloat(style.fontSize) };
      });
      expect(type.family).toContain("Newsreader");
      expect(type.size).toBeGreaterThan(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize)));
      expect((await heading.boundingBox())!.y - ((await note.boundingBox())!.y + (await note.boundingBox())!.height)).toBeGreaterThanOrEqual(12);
      if (kind === "categoria") {
        await expect(heading).toHaveText("Pôr 12 lançamentos de Ifood em Lazer");
        await expect(region).toContainText("outubro de 2026");
        await expect(region).toContainText("−R$ 1.500,00");
      } else if (kind === "partes_da_meta") {
        await expect(heading).toContainText("2 etapas novas");
        await expect(region).toContainText("R$ 1.500,00");
        await expect(region.locator(".propostas__amount").first()).toHaveCSS("white-space", "nowrap");
      } else await expect(region).toContainText("1 h 30");
      expect((await new AxeBuilder({ page }).include(".propostas").analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await region.screenshot({ path: info.outputPath(`proposta-${kind}-${theme}.png`) });
    });
  }
}

for (const kind of ["tarefa", "partes_da_meta", "categoria"]) {
  test(`Descartar permite desfazer sem POST: ${kind}`, async ({ page, request }) => {
    await page.clock.install();
    const goal = kind === "partes_da_meta" ? await createGoal(request) : null;
    const item = kind === "categoria" ? categoryProposal : kind === "tarefa" ? proposal : {
      ...proposal, tipo: kind, titulo: "Curso sintético", unidade: "item", resumo: ["Etapa proposta · 3 item"],
      payload: { tipo: kind, meta_id: goal.id, partes: [{ titulo: "Etapa proposta", target: "3", data: null }] },
    };
    let discarded = 0;
    await page.route("**/api/review-proposals?*", route => route.fulfill({ json: discarded ? [] : [item] }));
    await page.route(`**/api/review-proposals/${proposal.id}/discard`, route => {
      discarded++;
      return route.fulfill({ json: { status: "descartada" } });
    });
    await page.goto(kind === "tarefa" ? "/tempo/tarefas" : kind === "categoria" ? "/dinheiro/lancamentos?mes=2026-10" : `/metas/${goal.id}`);
    const region = page.getByRole("region", { name: "Proposta do Claude", exact: true });
    if (kind === "partes_da_meta") await expect(region).toContainText("3 itens");
    await region.getByRole("button", { name: "Descartar", exact: true }).click();
    await expect(region.getByRole("article")).toHaveCount(0);
    await region.getByRole("button", { name: "Desfazer", exact: true }).click();
    await expect(region.getByRole("article")).toHaveCount(1);
    await page.clock.fastForward(10000);
    expect(discarded).toBe(0);
    await region.getByRole("button", { name: "Descartar", exact: true }).click();
    await page.keyboard.press("Control+z");
    await expect(region.getByRole("article")).toHaveCount(1);
    expect(discarded).toBe(0);
    await region.getByRole("button", { name: "Descartar", exact: true }).click();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(9000);
    await expect.poll(() => discarded).toBe(1);
    await expect(region.getByRole("article")).toHaveCount(0);
  });
}
