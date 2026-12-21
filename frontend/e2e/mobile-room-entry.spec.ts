import { expect, test } from "@playwright/test";
import { content, Pc, stored } from "./escrita-salas-pc";

const today = {
  date: "2026-10-26", read_at: "2026-10-26T12:00:00Z", events: [], habits: [], upload_destinations: [],
  tasks: Array.from({ length: 30 }, (_, i) => ({ id: i + 1, title: `Tarefa sintética ${i + 1}`, state: "aberta" })),
};

for (const width of [320, 390]) {
  test(`abre a escrita uma vez, pelo topo do Hoje de ${width} px`, async ({ page }, info) => {
    test.skip(info.project.name !== "celular");
    await page.setViewportSize({ width, height: 740 });
    const pc = new Pc();
    await pc.attach(page);
    await page.route("**/api/rituals/today", route => route.fulfill({ json: today }));
    const editorFiles: string[] = [];
    page.on("request", request => {
      if (/\/assets\/RoomWriting-/.test(request.url())) editorFiles.push(request.url());
    });

    await page.goto("/m");
    await expect(page.getByText("Tarefa sintética 30 · Aberta")).toBeAttached();
    const capture = page.getByRole("button", { name: "Anotar", exact: true });
    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await expect(shortcut).toHaveAttribute("aria-expanded", "false");
    expect((await shortcut.boundingBox())?.height).toBe(44);
    expect((await capture.boundingBox())?.height).toBe(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(editorFiles).toEqual([]);
    expect(pc.asks).toBe(0);
    await expect.poll(() => stored(page)).toEqual({ owner: null, rows: null });
    await page.screenshot({ path: info.outputPath(`hoje-${width}.png`) });

    await capture.focus();
    await page.keyboard.press("Tab");
    await expect(shortcut).toBeFocused();
    await page.keyboard.press("Enter");
    const writing = page.getByRole("region", { name: "Escrever para as salas", exact: true });
    await expect(writing.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(writing.getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
    await writing.getByRole("button", { name: "Fechar", exact: true }).tap();
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport({ ratio: 1 });

    await shortcut.tap();
    await expect(writing).toBeInViewport();
    await expect(writing.getByText("Nenhuma sala liberou a escrita pelo celular.")).toBeVisible();
  });

  test(`reencontra o cartão em ${width} px sem envio automático para a sala`, async ({ page }, info) => {
    test.skip(info.project.name !== "celular");
    await page.setViewportSize({ width, height: 740 });
    const pc = new Pc(content());
    await pc.attach(page);
    let offline = false;
    await page.route("**/api/rituals/today", route => route.fulfill({ json: { ...today, offline } }));

    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    const writing = page.getByRole("region", { name: "Escrever para as salas", exact: true });
    await page.goto("/m/hoje");
    await shortcut.tap();
    await writing.getByRole("button", { name: /^Pauta/ }).tap();
    await writing.getByRole("button", { name: "Guardar neste celular", exact: true }).tap();
    await writing.getByLabel("Título").fill("Pauta sintética");
    await writing.getByRole("button", { name: "Guardar pauta", exact: true }).tap();
    await expect(writing.getByText("Ainda não enviada", { exact: true })).toBeVisible();
    const checks = pc.asks;
    const editorFiles: string[] = [];
    page.on("request", request => {
      if (/\/assets\/RoomWriting-/.test(request.url())) editorFiles.push(request.url());
    });

    offline = true;
    await page.reload();
    await expect(page.getByText(/^Sem conexão com o PC\. Mostrando o Hoje/)).toBeVisible();
    await expect(page.getByText("Tarefa sintética 30 · Aberta")).toBeAttached();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await expect(writing).toHaveCount(0);
    expect(editorFiles).toEqual([]);
    expect(pc.asks).toBe(checks);
    await shortcut.tap();
    const row = writing.getByRole("button", { name: /^Pauta/ });
    await expect(row).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(writing.getByRole("button", { name: "Voltar ao Hoje" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(writing.getByRole("heading", { level: 2 })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(row).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(writing.getByText("Pauta sintética", { exact: true })).toBeVisible();
    await expect(writing.getByText("Ainda não enviada", { exact: true })).toBeVisible();
    expect(pc.asks).toBe(checks);
    await writing.screenshot({ path: info.outputPath(`pauta-offline-${width}.png`) });

    const refresh = page.getByRole("button", { name: "Atualizar e enviar pendentes", exact: true });
    await expect(refresh).toHaveAccessibleDescription("Tarefas e hábitos são enviados automaticamente quando o PC responde. Textos das salas só vão quando você toca em Enviar.");
    offline = false;
    await refresh.tap();
    await expect.poll(() => pc.asks).toBeGreaterThan(checks);
    expect(pc.saves).toHaveLength(0);
    await writing.getByRole("button", { name: "Enviar pauta", exact: true }).tap();
    await expect(writing.getByText("Recebida", { exact: true })).toBeVisible();
    expect(pc.saves).toHaveLength(1);
  });
}

test.describe("app instalado", () => {
  test.use({ serviceWorkers: "allow" });

  test("abre o convite pela primeira vez sem rede", async ({ page, context }, info) => {
    test.skip(info.project.name !== "celular");
    await page.goto("/m/hoje");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const shortcut = page.getByRole("button", { name: "Escrever nas salas", exact: true });
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await context.setOffline(true);
    await page.reload();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    const chunk = page.waitForResponse(response => /\/assets\/RoomWriting-.*\.js$/.test(response.url()));
    await shortcut.tap();
    await expect(page.getByText(/Na primeira vez, o celular precisa falar com ele/)).toBeVisible();
    expect((await chunk).fromServiceWorker()).toBe(true);
  });
});
