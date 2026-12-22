// Dados sintéticos e armazenamento isolado por contexto; sem banco ou rede externos.
import type { Page, TestInfo } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const DAY = "2026-10-29";
const EMPTY = { date: DAY, read_at: "2026-10-29T10:40:00Z", events: [], tasks: [], habits: [], upload_destinations: [] };
const HABIT = { id: 1, name: "Leitura sintética", minimum: "Ler uma página", result: null as "feito" | null, paused: false };

test("corrige e desfaz antes do envio, em voo e após recarregar o celular", async ({ page }) => {
  let offline = true, current: "feito" | "minimo" | null = null;
  type Mark = { client_id: string; previous_client_id?: string; result: typeof current };
  const sent: Mark[] = [];
  let release = () => {};
  const firstReply = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline, habits: [{ ...HABIT, result: current }] } }));
  await page.route("**/api/mobile/sync", async route => {
    const [item] = route.request().postDataJSON().items;
    sent.push(item);
    if (sent.length === 1) await firstReply;
    current = item.result;
    await route.fulfill({ json: { results: [{ client_id: item.client_id, status: "applied" }] } });
  });
  await page.goto("/m/hoje");
  const done = page.getByRole("button", { name: /Marcar feito/ }), minimum = page.getByRole("button", { name: /Marcar mínimo/ });
  const undo = page.getByRole("button", { name: /Desfazer marcação/ });
  const habit = page.getByRole("listitem").filter({ has: done });
  await expect(minimum).toBeVisible();
  await habit.evaluate(row => {
    const [done, minimum] = row.querySelectorAll<HTMLButtonElement>("button");
    done.click();
    minimum.click();
  });
  await expect(habit).toContainText("Mínimo feito · ◷ Pendente");
  await page.reload();
  await undo.click();
  await expect(habit).toContainText("Sem marca");
  await expect(done).toBeFocused();
  await expect(page.getByRole("heading", { name: /pendente de envio/ })).toHaveCount(0);
  expect(sent).toHaveLength(0);
  await minimum.click();
  offline = false;
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect.poll(() => sent.length).toBe(1);
  await done.click();
  await expect(habit).toContainText("Feito · ◷ Pendente");
  release();
  await expect.poll(() => current).toBe("feito");
  expect(sent[1].previous_client_id).toBe(sent[0].client_id);
  await expect(habit).not.toContainText("Pendente");

  offline = true;
  await page.reload();
  await expect(undo).toBeVisible();
  await habit.evaluate(row => {
    const [done, minimum] = row.querySelectorAll<HTMLButtonElement>("button");
    minimum.click();
    done.click();
  });
  await expect(habit).toContainText("Feito · ◷ Pendente");
  await undo.click();
  await expect(habit).toContainText("Sem marca");
  offline = false;
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[2]).toMatchObject({ result: null, previous_client_id: sent[1].client_id });
  await expect(habit).toContainText("Sem marca");
});

test("toques seguidos em hábitos distintos preservam as marcas e o foco ao desfazer", async ({ page }) => {
  const walking = { ...HABIT, id: 2, name: "Caminhada sintética", minimum: null };
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline: true, habits: [HABIT, walking] } }));
  await page.goto("/m/hoje");
  const done = page.getByRole("button", { name: /Marcar feito/ });
  const habits = page.getByRole("listitem").filter({ has: done });
  await expect(done).toHaveCount(2);
  await done.evaluateAll(buttons => buttons.forEach(button => (button as HTMLButtonElement).click()));
  await expect(habits.filter({ hasText: "Feito · ◷ Pendente" })).toHaveCount(2);

  const undo = page.getByRole("button", { name: /Desfazer marcação/ });
  await undo.evaluateAll(buttons => {
    for (const button of buttons as HTMLButtonElement[]) {
      button.focus();
      button.click();
    }
  });
  await expect(habits.filter({ hasText: "Sem marca" })).toHaveCount(2);
  await expect(done.last()).toBeFocused();
  await expect(page.getByRole("heading", { name: /pendentes? de envio/ })).toHaveCount(0);
});

async function captureThemes(page: Page, testInfo: TestInfo, state: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.fonts.ready);
  for (const [theme, name] of [["light", "dia"], ["dark", "noite"]]) {
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const control of await page.locator("button:visible, input:visible, select:visible, summary:visible").all()) {
      const box = await control.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: testInfo.outputPath(`${state}-${name}-390.png`), fullPage: true });
  }
}

test("resposta perdida conserva o envio original e a correção depois de recarregar", async ({ page }) => {
  let offline = false, result: "feito" | "minimo" | null = null;
  const sent: { client_id: string; result: string; previous_client_id?: string }[] = [];
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline, habits: [{ ...HABIT, result }] } }));
  await page.route("**/api/mobile/sync", async route => {
    const [item] = route.request().postDataJSON().items;
    sent.push(item);
    result = item.result;
    if (sent.length === 1) {
      offline = true;
      return route.fulfill({ contentType: "application/json", body: '{"results":' }); // resposta interrompida após a gravação
    }
    return route.fulfill({ json: { results: [{ client_id: item.client_id, status: sent.length === 2 ? "duplicate" : "applied" }] } });
  });
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: /Marcar feito/ }).click();
  await expect(page.getByRole("alert")).not.toBeEmpty();
  await page.getByRole("button", { name: /Marcar mínimo/ }).click();
  // A tela só mostra a correção depois do commit na fila; recarregar antes disso interrompe a gravação.
  await expect(page.getByText("✓ Mínimo feito · ◷ Pendente de envio")).toBeVisible();
  await page.reload();
  await expect(page.getByText("✓ Mínimo feito · ◷ Pendente de envio")).toBeVisible();
  offline = false;
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect(page.getByText("✓ Mínimo feito", { exact: true })).toBeVisible();
  expect(sent).toHaveLength(3);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[2]).toMatchObject({ previous_client_id: sent[0].client_id, result: "minimo" });
});

test("uma marca já existente sem recibo deste aparelho e dia fica no PC", async ({ page }) => {
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, habits: [{ ...HABIT, result: "feito" }] } }));
  await page.goto("/m/hoje");
  await seedQueue(page, [{ kind: "habit", habit_id: 1, day: "2026-10-28", result: "feito", phase: "settled", client_id: "00000000-0000-4000-8000-000000000001" }]);
  await page.reload();
  await expect(page.getByRole("button", { name: /Marcar mínimo/ })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: /Desfazer marcação/ })).toHaveCount(0);
});

async function seedQueue(page: Page, items: object[]) {
  await page.evaluate(async items => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("tomorrowpath-mobile", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("queue", { keyPath: "client_id" });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("queue", "readwrite");
      for (const item of items) tx.objectStore("queue").add(item);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  }, items);
}

test("a fila avança além de 100 rejeições e permite remover cada marca recusada", async ({ page }) => {
  await page.route("**/api/rituals/today", route => route.fulfill({ json: EMPTY }));
  const sent: { kind: string; client_id: string; title?: string }[][] = [];
  await page.route("**/api/mobile/sync", route => {
    const items = route.request().postDataJSON().items;
    sent.push(items);
    return route.fulfill({ json: { results: items.map((item: { kind: string; client_id: string }) => ({ client_id: item.client_id, status: item.kind === "habit" ? "rejected" : "applied", code: item.kind === "habit" ? "habit_archived" : null })) } });
  });
  await page.goto("/m/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhuma tarefa para hoje.");
  const marks = Array.from({ length: 100 }, (_, i) => ({ kind: "habit", client_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, habit_id: i + 1, day: DAY, result: "feito" }));
  await seedQueue(page, [...marks, { kind: "task", client_id: "ffffffff-ffff-4fff-8fff-ffffffffffff", title: "Captura após as rejeições", planned_on: DAY, estimate_min: null }]);
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect.poll(() => sent.flat().filter(i => i.title === "Captura após as rejeições").length).toBe(1);
  const refused = page.getByRole("region", { name: "Não foi enviado" });
  await expect(refused.getByText("O hábito foi arquivado no PC. Esta marcação não entrou.", { exact: true })).toHaveCount(100);
  await expect(page.getByRole("heading", { name: /pendentes? de envio/ })).toHaveCount(0);
  expect(sent.map(items => items.length)).toEqual([100, 1]);
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect(page.getByRole("button", { name: "Atualizar e enviar pendentes" })).toBeEnabled();
  expect(sent).toHaveLength(2);
  await page.reload();
  await expect(refused.getByRole("button", { name: "Remover marcação", exact: true })).toHaveCount(100);
  expect(sent).toHaveLength(2);
  await refused.getByRole("button", { name: "Remover marcação", exact: true }).first().click();
  await expect(refused.getByRole("button", { name: "Remover marcação", exact: true })).toHaveCount(99);
  await page.reload();
  await expect(refused.getByRole("button", { name: "Remover marcação", exact: true })).toHaveCount(99);
});

for (const when of ["Hoje", "Amanhã", "Sem data"] as const) {
  test(`captura para ${when} reconhece a pendência sem contar outro dia`, async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date("2026-10-29T12:00:00-03:00"));
    await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline: true } }));
    await page.goto("/m/hoje");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhuma tarefa para hoje.");
    await page.getByRole("button", { name: "Anotar", exact: true }).click();
    await page.getByLabel("Tarefa", { exact: true }).fill(`Captura sintética para ${when}`);
    await page.getByRole("button", { name: when, exact: true }).click();
    if (when === "Hoje") await captureThemes(page, testInfo, "captura-aberta");
    await page.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
    if (when === "Hoje") {
      await expect(page.getByRole("region", { name: /pendentes? de envio/ })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Tarefas de hoje", exact: true }).getByText("◷ Pendente de envio", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 tarefa para hoje.");
      await expect(page.getByRole("heading", { name: "Nenhuma tarefa para hoje", exact: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 2, name: "Captura sintética para Hoje", exact: true })).toBeVisible();
      await captureThemes(page, testInfo, "pendente");
    } else {
      const pending = page.getByRole("region", { name: "1 pendente de envio", exact: true });
      await expect(pending.getByRole("listitem")).toHaveCount(1);
      await expect(pending.getByText(`Captura sintética para ${when}`, { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhuma tarefa para hoje.");
      await expect(page.getByRole("heading", { name: "Anotar tarefa", exact: true })).toBeVisible();
    }
    await expect(page.getByText("Próximo passo", { exact: true })).toHaveCount(0);
  });
}

test("a seção de pendências conta só os itens que ainda não aparecem nas tarefas de hoje", async ({ page }) => {
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline: true } }));
  await page.goto("/m/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhuma tarefa para hoje.");
  // Totalmente vazio: uma linha diz que a configuração é no PC.
  const welcome = page.getByText("Configure as contas e a rotina no PC; aqui ficam o dia e a captura.", { exact: true });
  await expect(welcome).toBeVisible();
  await seedQueue(page, [
    { kind: "task", client_id: "00000000-0000-4000-8000-000000000001", title: "Tarefa sintética de hoje", planned_on: DAY, estimate_min: null },
    { kind: "task", client_id: "00000000-0000-4000-8000-000000000002", title: "Tarefa sintética sem data", planned_on: null, estimate_min: null },
  ]);
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect(page.getByRole("region", { name: "Tarefas de hoje", exact: true }).getByText("Tarefa sintética de hoje", { exact: true })).toBeVisible();
  await expect(welcome).toHaveCount(0);
  const pending = page.getByRole("region", { name: "1 pendente de envio", exact: true });
  await expect(pending.getByRole("listitem")).toHaveCount(1);
  await expect(pending.getByText("Tarefa sintética sem data", { exact: true })).toBeVisible();
});

for (const state of ["carregando", "erro", "acesso recusado"] as const) {
  test(`${state} não afirma que os dados estão vazios`, async ({ page }, testInfo) => {
    await page.addInitScript(state => {
      const original = window.fetch.bind(window);
      window.fetch = (input, init) => {
        if (String(input) !== "/api/rituals/today") return original(input, init);
        if (state === "carregando") return new Promise<Response>(() => {});
        return Promise.resolve(new Response(JSON.stringify({ code: state === "erro" ? "unavailable" : "not_owner", message: state === "erro" ? "Não foi possível ler o Hoje." : "Este endereço só abre para a conta do Tailscale do dono do TomorrowPath." }), { status: state === "erro" ? 503 : 403, headers: { "Content-Type": "application/json" } }));
      };
    }, state);
    await page.goto("/m/hoje");
    if (state === "carregando") await expect(page.getByRole("status").filter({ hasText: "Carregando o Hoje…" })).toBeVisible();
    else await expect(page.getByRole("alert").filter({ hasText: state === "erro" ? "Não foi possível ler o Hoje" : "Este endereço só abre" })).toBeVisible();
    await expect(page.getByText("Nenhuma tarefa para hoje", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Nenhum hábito ainda. Crie os hábitos no PC.", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Anotar tarefa", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
    if (state === "erro") await captureThemes(page, testInfo, "erro");
  });
}

for (const online of [false, true]) {
  test(`marcar hábito mantém foco e anuncia o resultado ${online ? "online" : "offline"}`, async ({ page }, testInfo) => {
    let marked = false;
    await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline: !online, habits: [{ ...HABIT, result: marked ? "feito" : null }] } }));
    await page.route("**/api/mobile/sync", route => {
      marked = true;
      return route.fulfill({ json: { results: route.request().postDataJSON().items.map((i: { client_id: string }) => ({ client_id: i.client_id, status: "applied", code: null })) } });
    });
    await page.goto("/m/hoje");
    const button = page.getByRole("button", { name: "Marcar feito · Leitura sintética", exact: true });
    await expect(button).toBeVisible();
    if (!online) await captureThemes(page, testInfo, "habito-antes");
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: online ? "1 item do celular entrou." : "Hábito “Leitura sintética” marcado como feito neste celular. Pendente de envio." })).toBeVisible();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    if (!online) await expect(page.getByRole("heading", { name: "1 pendente de envio", exact: true })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Marcar mínimo de Leitura sintética · Ler uma página", exact: true })).toBeFocused();
    await button.focus();
    if (!online) await captureThemes(page, testInfo, "habito-depois");
  });
}

test("recusa substitui o anúncio de pendência pelo motivo sem reenviar a marca", async ({ page }) => {
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, habits: [HABIT] } }));
  await page.route("**/api/mobile/sync", route => route.fulfill({ json: { results: route.request().postDataJSON().items.map((i: { client_id: string }) => ({ client_id: i.client_id, status: "rejected", code: "habit_not_found" })) } }));
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Marcar feito · Leitura sintética", exact: true }).click();
  await expect(page.getByRole("region", { name: "Não foi enviado" }).getByText("O hábito não existe mais no PC. Esta marcação não entrou.", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "1 item não entrou. Confira abaixo o motivo." })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Pendente de envio" })).toHaveCount(0);
});

for (const change of [
  { name: "arquivado", code: "habit_archived", habits: [], result: "rejected", reason: "O hábito foi arquivado no PC. Esta marcação não entrou." },
  { name: "removido", code: "habit_not_found", habits: [], result: "rejected", reason: "O hábito não existe mais no PC. Esta marcação não entrou." },
  { name: "pausado", code: null, habits: [{ ...HABIT, paused: true, result: "feito" }], result: "applied", reason: null },
] as const) {
  for (const timing of ["antes do envio", "depois do envio"] as const) {
    test(`hábito ${change.name} no PC ${timing} transfere foco e anuncia a mudança da lista`, async ({ page }, testInfo) => {
      let changed = false, synced = false;
      let release = () => {};
      const afterTab = new Promise<void>(resolve => { release = resolve; });
      await page.route("**/api/rituals/today", async route => {
        const habits = changed ? change.habits : [HABIT];
        // A releitura que segue o envio fica aberta até o Tab: é quando o botão de atualizar não podia receber o foco.
        if (synced && timing === "antes do envio") await afterTab;
        await route.fulfill({ json: { ...EMPTY, habits } });
      });
      await page.route("**/api/mobile/sync", route => {
        changed = synced = true;
        return route.fulfill({ json: { results: route.request().postDataJSON().items.map((i: { client_id: string }) => ({ client_id: i.client_id, status: change.result, code: change.code })) } });
      });
      await page.goto("/m/hoje");
      const button = page.getByRole("button", { name: "Marcar feito · Leitura sintética", exact: true });
      await expect(button).toBeVisible();
      await button.focus();
      if (timing === "antes do envio") changed = true;
      await page.keyboard.press("Enter");
      await expect(button).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Hábitos", exact: true })).toBeFocused();
      const status = page.getByRole("status").filter({ hasText: "A lista de hábitos mudou no PC." });
      await expect(status).toContainText(change.result === "rejected" ? "1 item não entrou. Confira abaixo o motivo." : "1 item do celular entrou.");
      if (change.reason) await expect(page.getByRole("region", { name: "Não foi enviado" }).getByText(change.reason, { exact: true })).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: change.reason ? "Remover marcação" : "Atualizar e enviar pendentes", exact: true })).toBeFocused();
      release();
      if (timing === "antes do envio") await captureThemes(page, testInfo, `habito-${change.name}`);
    });
  }
}

test("durante a recarga, Atualizar continua no Tab, diz que está ocupado e não envia duas vezes", async ({ page }) => {
  let live = false, reads = 0;
  const sent: string[] = [];
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  // Sem o ciclo de 15 s, só os pedidos deste teste contam.
  await page.addInitScript(() => {
    const start = window.setInterval.bind(window);
    window.setInterval = ((run: TimerHandler, every?: number) => every === 15_000 ? 0 : start(run, every)) as typeof window.setInterval;
  });
  await page.route("**/api/rituals/today", async route => {
    if (!live) return route.fulfill({ json: { ...EMPTY, offline: true } });
    reads += 1;
    if (reads === 1) await held;
    return route.fulfill({ json: EMPTY });
  });
  await page.route("**/api/mobile/sync", route => {
    const { items } = route.request().postDataJSON();
    sent.push(...items.map((item: { client_id: string }) => item.client_id));
    return route.fulfill({ json: { results: items.map((item: { client_id: string }) => ({ client_id: item.client_id, status: "applied" })) } });
  });
  await page.goto("/m/hoje");
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Tarefa", { exact: true }).fill("Tarefa sintética");
  await page.keyboard.press("Enter");
  await expect(page.getByText("◷ Pendente de envio")).toBeVisible();
  const update = page.getByRole("button", { name: "Atualizar e enviar pendentes", exact: true });
  await expect(update).toBeEnabled();
  live = true;
  await update.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => reads).toBe(1);
  await expect(update).toHaveAttribute("aria-disabled", "true");
  await expect(update).toBeFocused();
  expect(await update.evaluate(element => Number(getComputedStyle(element).opacity) < 1 || getComputedStyle(element).cursor)).not.toBe("pointer");
  await page.keyboard.press("Enter");
  await update.evaluate((element: HTMLButtonElement) => element.click());
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(update).toBeFocused();
  release();
  await expect(page.getByRole("status").filter({ hasText: "1 item do celular entrou." })).toBeVisible();
  await expect(update).toBeEnabled();
  await expect(update).toBeFocused();
  expect(sent).toHaveLength(1);
  // Uma leitura do toque e outra depois do envio; os toques durante a recarga não abriram uma terceira.
  expect(reads).toBe(2);
});

test("a atualização dos hábitos preserva o foco se a pessoa já foi para outro controle", async ({ page }) => {
  let reads = 0;
  let release = () => {};
  const refreshed = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/rituals/today", async route => {
    if (++reads === 1) return route.fulfill({ json: { ...EMPTY, habits: [HABIT] } });
    await refreshed;
    return route.fulfill({ json: EMPTY });
  });
  await page.route("**/api/mobile/sync", route => route.fulfill({ json: { results: route.request().postDataJSON().items.map((i: { client_id: string }) => ({ client_id: i.client_id, status: "rejected", code: "habit_archived" })) } }));
  await page.goto("/m/hoje");
  const button = page.getByRole("button", { name: "Marcar feito · Leitura sintética", exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hábito “Leitura sintética” marcado como feito neste celular. Pendente de envio." })).toBeVisible();
  const capture = page.getByRole("button", { name: "Anotar", exact: true });
  await capture.focus();
  release();
  await expect(button).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "1 item não entrou." })).toBeVisible();
  await expect(capture).toBeFocused();
});

test("falha ao guardar hábito é anunciada e permite tentar com o mesmo foco", async ({ page }) => {
  await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...EMPTY, offline: true, habits: [HABIT] } }));
  await page.goto("/m/hoje");
  const button = page.getByRole("button", { name: "Marcar feito · Leitura sintética", exact: true });
  await expect(button).toBeVisible();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = original;
      throw new Error("Falha sintética de armazenamento");
    };
  });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Não foi possível guardar neste celular. Tente de novo.");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Hábito “Leitura sintética” marcado como feito neste celular. Pendente de envio." })).toBeVisible();
  await expect(button).toBeFocused();
  await expect(page.getByRole("alert")).toBeEmpty();
});

test("capturas do Hoje vazio, com dados e sem conexão nos dois temas", async ({ page }, testInfo) => {
  let state = { ...EMPTY, tasks: [] as object[], offline: false };
  await page.route("**/api/rituals/today", route => route.fulfill({ json: state }));
  await page.goto("/m/hoje");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhuma tarefa para hoje.");
  await captureThemes(page, testInfo, "vazio");
  state = { ...state, tasks: [{ id: 1, title: "Separar livros sintéticos", state: "aberta", planned_on: DAY, due_on: null, estimate_min: 15 }] };
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 tarefa para hoje.");
  await captureThemes(page, testInfo, "com-dados");
  state = { ...state, offline: true };
  await page.getByRole("button", { name: "Atualizar e enviar pendentes" }).click();
  await expect(page.getByText(/Sem conexão com o PC. Mostrando o Hoje das/)).toBeVisible();
  await captureThemes(page, testInfo, "sem-conexao");
});
