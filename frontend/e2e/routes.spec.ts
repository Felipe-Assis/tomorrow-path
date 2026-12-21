import { test, expect } from "./fixtures";

test("rotas sob demanda abrem com o título correto por link direto", async ({ page }) => {
  const title = page.getByRole("heading", { level: 1 });
  // O servidor é compartilhado. Assim como em ano.spec.ts, 2021 não recebe lançamentos.
  for (const [url, heading] of [
    ["/mes/2021-10", /outubro/i],
    ["/mes/2021-10/fechamento", "Fechamento de outubro"],
    ["/mes/2021-10/importacao", "Extratos e faturas de outubro entram por aqui."],
    ["/ajustes", "Ajustes"],
    ["/ajustes/horarios", "Horários"],
    ["/ajustes#geral", "Aparência e reserva"],
    ["/ajustes/nao-existe", "Página não encontrada"],
    ["/dinheiro/investimentos", "Investimentos"],
    ["/dinheiro/transferencias", /transferência/i],
  ] as const) {
    await page.goto(url);
    await expect(title).toHaveText(heading);
    if (url === "/ajustes/nao-existe") await expect(page.getByRole("link", { name: "Ir para Hoje" })).toBeVisible();
    await expect.poll(async () => title.evaluate(element =>
      document.title === `${element.textContent} · TomorrowPath`,
    ), { message: url }).toBe(true);
  }

  await page.goto("/ano/2021");
  await expect(title).toHaveText("Nenhum lançamento em 2021 ainda.");
  await expect(page.getByRole("heading", { name: "2021 começa pelo primeiro extrato" })).toBeVisible();
  await expect(page).toHaveTitle(`${await title.textContent()} · TomorrowPath`);
});

test("Hoje abre antes do código do Ano e o atalho permite voltar", async ({ page }) => {
  const yearAsset = /\/assets\/Ano-[\w-]+\.js$/;
  let requested = false;
  let release: () => void = () => {};
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(yearAsset, async route => {
    requested = true;
    await blocked;
    await route.continue();
  });

  try {
    await page.goto("/hoje");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await expect(title).not.toHaveText("Hoje");
    const todayTitle = await title.innerText();
    expect(requested).toBe(false);

    await page.keyboard.press("4");
    await expect.poll(() => requested).toBe(true);
    release();
    await expect(page).toHaveURL(/\/ano\/\d{4}$/);
    await expect(page.getByRole("navigation", { name: "Visão do ano" })).toBeVisible();
    await expect(title).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(title).toHaveText(todayTitle);

    await page.keyboard.press("n");
    await expect(page.getByRole("dialog", { name: "Anotar tarefa" })).toBeVisible();
  } finally {
    release();
  }
});

test("o atalho de Hoje interrompe a abertura de um Ano que ainda está carregando", async ({ page }) => {
  const yearAsset = /\/assets\/Ano-[\w-]+\.js$/;
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(yearAsset, async route => {
    await blocked;
    await route.continue();
  });

  try {
    await page.goto("/hoje");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await expect(title).not.toHaveText("Hoje");
    const todayTitle = await title.textContent();

    await page.keyboard.press("n");
    const dialog = page.getByRole("dialog", { name: "Anotar tarefa" });
    const task = dialog.getByLabel("Tarefa", { exact: true });
    await expect(task).toBeFocused();
    await page.keyboard.press("4");
    await expect(task).toHaveValue("4");
    await expect(page).toHaveURL(/\/hoje$/);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();

    const request = page.waitForRequest(yearAsset);
    await page.keyboard.press("4");
    await request;
    await expect(page).toHaveURL(/\/ano\/\d{4}$/);

    await page.keyboard.press("1");
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(title).toHaveText(todayTitle!);

    // Com o mesmo módulo pendente, envie as duas teclas antes de o React renderizar.
    const paths = await page.evaluate(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true }));
      const afterYear = location.pathname;
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
      return { afterYear, afterToday: location.pathname };
    });
    expect(paths).toEqual({ afterYear: "/ano", afterToday: "/hoje" });

    const response = page.waitForResponse(yearAsset);
    release();
    expect(await (await response).finished()).toBeNull();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(title).toHaveText(todayTitle!);
    await expect(page).toHaveTitle(`${todayTitle} · TomorrowPath`);
  } finally {
    release();
  }
});

test("uma falha ao carregar a tela permite tentar de novo", async ({ page }) => {
  await page.route(/\/assets\/Ano-[\w-]+\.js$/, route => route.fulfill({
    contentType: "text/javascript",
    body: 'throw new Error("Módulo indisponível no teste.");',
  }), { times: 1 });

  await page.goto("/hoje");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Hoje");
  await page.keyboard.press("4");
  await expect(page.getByRole("alert").getByRole("heading")).toHaveText("A tela não carregou");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle("Não foi possível abrir esta tela · TomorrowPath");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page).toHaveURL(/\/ano\/\d{4}$/);
  await expect(page.getByRole("navigation", { name: "Visão do ano" })).toBeVisible();
  const title = await page.getByRole("heading", { level: 1 }).innerText();
  await expect(page).toHaveTitle(`${title.replaceAll("\u00a0", " ")} · TomorrowPath`);
});

test("uma rota atrasada não toma título nem foco da navegação seguinte", async ({ page }) => {
  const settingsAsset = /\/assets\/Ajustes-[\w-]+\.js$/;
  let release: () => void = () => {};
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(settingsAsset, async route => {
    await blocked;
    await route.continue();
  });

  try {
    await page.goto("/hoje");
    const title = page.getByRole("heading", { level: 1 });
    const request = page.waitForRequest(settingsAsset);
    await page.getByRole("link", { name: "Ajustes", exact: true }).filter({ visible: true }).click();
    await request;
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await expect(page.locator(".next-step")).toBeVisible();
    const weekTitle = await title.textContent();

    const response = page.waitForResponse(settingsAsset);
    release();
    expect(await (await response).finished()).toBeNull();
    await expect(page).toHaveTitle(`${weekTitle} · TomorrowPath`);
    await expect(title).toHaveText(weekTitle!);

    await page.goBack();
    await expect(page).toHaveTitle("Ajustes · TomorrowPath");
    await expect(title).toBeFocused();
  } finally {
    release();
  }
});
