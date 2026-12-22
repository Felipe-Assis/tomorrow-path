import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

type Payload = { client_id: string; title: string; planned_on: string | null; due_on?: string | null; estimate_min: number | null; area_id?: number | null };
const NOON = "2026-10-26T15:00:00Z"; // segunda-feira, meio-dia em São Paulo

async function openSheet(page: Page, path = "/semana") {
  await page.goto(path);
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
  return { dialog, field: dialog.getByLabel("Tarefa", { exact: true }) };
}
/** Guarda os pedidos de criação sem gravar no banco compartilhado do e2e. */
async function holdPosts(page: Page, answer: (n: number) => { status: number; body: string } | null = () => null) {
  const sent: Payload[] = [];
  await page.route("**/api/time/tasks", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const payload = route.request().postDataJSON() as Payload;
    sent.push(payload);
    const special = answer(sent.length);
    await route.fulfill(special ? { ...special, contentType: "application/json" } : { status: 201, json: { id: sent.length, ...payload } });
  });
  return sent;
}
async function paste(field: Locator, text: string) {
  await field.focus();
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}
async function stored(request: APIRequestContext, tag: string) {
  for (let offset = 0; ; offset += 100) {
    const page = await (await request.get(`/api/time/tasks?limit=100&offset=${offset}`)).json();
    const found = page.items.find((task: Payload) => task.title.includes(tag));
    if (found || offset + 100 >= page.total) return found;
  }
}

const shot = (page: Page, name: string) => process.env.TOMORROW_PATH_CAPTURAS ? page.screenshot({ path: `${process.env.TOMORROW_PATH_CAPTURAS}/${name}.png` }) : undefined;
async function fitsAndPassesAxe(page: Page, dialog: Locator) {
  expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
}

test("o dia da frase é um botão: um toque aplica, outro desfaz, e o título é o que foi escrito", async ({ page, request }, info) => {
  await page.clock.setFixedTime(new Date(NOON));
  const { dialog, field } = await openSheet(page);
  const tag = `frase ${info.project.name}`;
  await field.fill(`Estudar prova ${tag} sexta`);
  const offer = dialog.getByRole("button", { name: "Planejar para sex 30", exact: true });
  await expect(offer).toHaveAttribute("aria-pressed", "false");
  await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
  await fitsAndPassesAxe(page, dialog);
  await shot(page, `sugestao-${info.project.name}`);
  await offer.click();
  await expect(offer).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("button", { name: "sex 30", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(field).toHaveValue(`Estudar prova ${tag} sexta`);
  await fitsAndPassesAxe(page, dialog);
  await shot(page, `sugestao-usada-${info.project.name}`);
  await offer.click();
  await expect(dialog.getByRole("button", { name: "Guardar tarefa", exact: true })).toBeVisible();
  await offer.click();
  await dialog.getByRole("button", { name: "Guardar em sex 30", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("Tarefa guardada em sex 30.", { exact: true })).toBeAttached();
  expect(await stored(request, tag)).toMatchObject({ title: `Estudar prova ${tag} sexta`, planned_on: "2026-10-30", due_on: null });
});

test("no teclado, Enter guarda sem aplicar, e a sugestão é o próximo Tab", async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOON));
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await field.fill("pagar diarista sexta");
  await page.keyboard.press("Enter");
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await field.fill("pagar diarista sexta");
  await page.keyboard.press("Tab");
  const offer = dialog.getByRole("button", { name: "Planejar para sex 30", exact: true });
  await expect(offer).toBeFocused();
  await page.keyboard.press("Space");
  await expect(offer).toBeFocused();
  await expect(offer).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+Tab");
  await expect(field).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).not.toBeVisible();
  expect(sent.map((item) => [item.title, item.planned_on])).toEqual([["pagar diarista sexta", "2026-10-26"], ["pagar diarista sexta", "2026-10-30"]]);
});

test("o prazo é um botão; trocar o dia mantém o prazo e avisa se passar dele", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date(NOON));
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await field.fill("pagar a luz até quinta");
  await dialog.getByRole("button", { name: "Prazo qui 29", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Guardar em qui 29", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "sex 30", exact: true }).click();
  await expect(dialog.getByText("O dia fica depois do prazo, qui 29.")).toBeVisible();
  await fitsAndPassesAxe(page, dialog);
  await shot(page, `depois-do-prazo-${info.project.name}`);
  await dialog.getByRole("button", { name: "Amanhã", exact: true }).click();
  await expect(dialog.getByText(/depois do prazo/)).toHaveCount(0);
  await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent[0]).toMatchObject({ title: "pagar a luz até quinta", planned_on: "2026-10-27", due_on: "2026-10-29", estimate_min: null });
});

test("dois sentidos mostram dois botões, e mudar o trecho derruba a escolha", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date(NOON));
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await field.fill("reunião segunda");
  await expect(dialog.getByRole("button", { name: /^Planejar para/ })).toHaveText(["Planejar para seg 26", "Planejar para seg 2/11"]);
  await shot(page, `dois-sentidos-${info.project.name}`);
  await dialog.getByRole("button", { name: "Planejar para seg 2/11", exact: true }).click();
  await field.fill("reunião dia 10");
  await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Planejar para ter 10/11", exact: true }).click();
  await field.fill("reunião dia 10 de dezembro");
  await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("button", { name: "Planejar para qui 10/12", exact: true })).toHaveAttribute("aria-pressed", "false");
  await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent[0]).toMatchObject({ title: "reunião dia 10 de dezembro", planned_on: "2026-10-26" });
});

test("duração escrita só entra com um toque, e continua no título", async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOON));
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await field.fill("ler 45 min");
  await expect(dialog.getByRole("button", { name: "Não sei", exact: true })).toHaveAttribute("aria-pressed", "true");
  const use = dialog.getByRole("button", { name: "Usar “45 min” como tempo" });
  await use.click();
  await expect(use).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent[0]).toMatchObject({ title: "ler 45 min", estimate_min: 45 });
});

test("a data aceita não muda na virada do dia, e o reenvio incerto repete o pedido", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-27T02:59:00Z") }); // 23:59 de segunda em São Paulo
  const sent = await holdPosts(page, (n) => n === 1 ? { status: 200, body: "resposta cortada" } : null);
  const { dialog, field } = await openSheet(page);
  await field.fill("Regar plantas depois de amanhã");
  const offer = dialog.getByRole("button", { name: "Planejar para qua 28", exact: true });
  await offer.click();
  await expect(dialog.getByRole("button", { name: "qua 28", exact: true })).toBeVisible();
  await page.clock.runFor(80_000);
  // Já é terça: quarta passou a ser amanhã e a escolha continua na mesma data.
  await expect(dialog.getByRole("button", { name: "Amanhã", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(offer).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Guardar em qua 28", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeFocused();
  await expect(field).toBeDisabled();
  await page.clock.fastForward(24 * 3_600_000);
  await dialog.getByRole("button", { name: /^Guardar / }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[0]).toMatchObject({ title: "Regar plantas depois de amanhã", planned_on: "2026-10-28" });
});

test("sugestão aceita que ficou no passado vai para hoje, à vista antes de guardar", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-27T02:59:00Z") }); // 23:59 de segunda em São Paulo
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await field.fill("pagar a luz até hoje");
  await dialog.getByRole("button", { name: "Prazo seg 26", exact: true }).click();
  await page.clock.runFor(80_000);
  await expect(dialog.getByRole("button", { name: "Hoje", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText("O dia fica depois do prazo, seg 26/10.")).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar para hoje", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await paste(field, "jantar hoje\ncomprar pão");
  await dialog.getByRole("button", { name: "Planejar para ter 27 na tarefa 1" }).click();
  await page.clock.fastForward(24 * 3_600_000);
  await expect(dialog.getByRole("button", { name: "Planejar para qua 28 na tarefa 1" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByLabel("Dia da tarefa 1")).toHaveValue("2026-10-28");
  await dialog.getByRole("button", { name: "Guardar 2 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent.map((item) => [item.planned_on, item.due_on])).toEqual([["2026-10-27", "2026-10-26"], ["2026-10-28", null], ["2026-10-28", null]]);
});

test("rascunho do celular reaberto dias depois mostra hoje e guarda hoje", async ({ page }, info) => {
  test.skip(info.project.name !== "celular");
  await page.clock.install({ time: new Date(NOON) });
  const items: Record<string, unknown>[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/mobile/sync") items.push(...request.postDataJSON().items); });
  const { dialog, field } = await openSheet(page, "/m/hoje");
  await field.fill("regar plantas sintéticas amanhã");
  await dialog.getByRole("button", { name: "Planejar para ter 27", exact: true }).tap();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await page.clock.fastForward(3 * 24 * 3_600_000);
  await page.getByRole("button", { name: "Anotar", exact: true }).tap();
  await expect(field).toHaveValue("regar plantas sintéticas amanhã");
  await expect(dialog.getByRole("button", { name: "Planejar para qui 29", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Guardar para hoje", exact: true }).tap();
  await expect.poll(() => items.map((item) => item.planned_on)).toContain("2026-10-29");
});

test("lista colada: cada linha com o seu botão e um para usar todos", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date(NOON));
  const sent = await holdPosts(page);
  const { dialog, field } = await openSheet(page);
  await paste(field, "dentista terça 15h\npagar a luz até sexta\ncomprar pão\nregar plantas quinta");
  for (const n of [1, 2, 3, 4]) await expect(dialog.getByLabel(`Dia da tarefa ${n}`)).toHaveValue("2026-10-26");
  await fitsAndPassesAxe(page, dialog);
  await shot(page, `lista-${info.project.name}`);
  await dialog.getByLabel("Dia da tarefa 4").selectOption("");
  const all = dialog.getByRole("button", { name: "Usar os dias sugeridos", exact: true });
  await all.click();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await shot(page, `lista-usada-${info.project.name}`);
  await expect(dialog.getByLabel("Dia da tarefa 1")).toHaveValue("2026-10-27");
  await expect(dialog.getByLabel("Dia da tarefa 2")).toHaveValue("2026-10-30");
  await expect(dialog.getByLabel("Dia da tarefa 4")).toHaveValue("");
  await dialog.getByRole("button", { name: "Planejar para ter 27 na tarefa 1" }).click();
  await expect(dialog.getByLabel("Dia da tarefa 1")).toHaveValue("2026-10-26");
  await dialog.getByRole("button", { name: "Amanhã", exact: true }).click();
  await expect(dialog.getByLabel("Dia da tarefa 3")).toHaveValue("2026-10-27");
  await expect(dialog.getByRole("button", { name: "Guardar 4 tarefas" })).toBeInViewport();
  await fitsAndPassesAxe(page, dialog);
  await dialog.getByRole("button", { name: "Guardar 4 tarefas" }).click();
  await expect(dialog).not.toBeVisible();
  expect(sent.map((item) => [item.title, item.planned_on, item.due_on])).toEqual([
    ["dentista terça 15h", "2026-10-27", null], ["pagar a luz até sexta", "2026-10-30", "2026-10-30"], ["comprar pão", "2026-10-27", null], ["regar plantas quinta", null, null],
  ]);
});

test("no celular o prazo também é um botão e vai para o PC; trocar o dia mantém o prazo", async ({ page, request }, info) => {
  test.skip(info.project.name !== "celular");
  await page.clock.setFixedTime(new Date(NOON));
  const items: Record<string, unknown>[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/mobile/sync") items.push(...request.postDataJSON().items); });
  const { dialog, field } = await openSheet(page, "/m/hoje");
  await field.fill("pagar gás sintético até sexta");
  await expect(dialog.getByRole("button", { name: /^Planejar para/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Prazo sex 30", exact: true }).tap();
  await expect(dialog.getByRole("button", { name: "Guardar em sex 30", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Amanhã", exact: true }).tap();
  // Os ícones existem nesta página, que não tem a casca do PC.
  await expect(page.locator("symbol#i-chevron")).toHaveCount(1);
  await fitsAndPassesAxe(page, dialog);
  await shot(page, "fila-celular");
  await dialog.getByRole("button", { name: "Guardar tarefa", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect.poll(() => items.length).toBeGreaterThan(0);
  expect(items[0]).toEqual({ kind: "task", client_id: expect.any(String), title: "pagar gás sintético até sexta", planned_on: "2026-10-27", due_on: "2026-10-30", estimate_min: null });
  await expect.poll(async () => (await stored(request, "pagar gás sintético até sexta"))?.due_on).toBe("2026-10-30");
  // Lista colada: o prazo vai na linha dele, e a linha sem prazo mantém o corpo de antes.
  await page.getByRole("button", { name: "Anotar", exact: true }).click();
  await paste(field, "entregar fichas sintéticas até quinta\ncomprar pão sintético");
  await dialog.getByRole("button", { name: "Usar os dias sugeridos", exact: true }).click();
  await dialog.getByRole("button", { name: "Guardar 2 tarefas" }).click();
  await expect.poll(async () => (await stored(request, "entregar fichas sintéticas"))?.due_on).toBe("2026-10-29");
  expect(items.find((item) => item.title === "comprar pão sintético")).not.toHaveProperty("due_on");
});
