# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: dinheiro.spec.ts >> categorias: erro sem dado e leitura desatualizada
- Location: e2e\dinheiro.spec.ts:559:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('alert')
Expected substring: "desatualizad"
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByRole('alert') with timeout 5000ms
  - waiting for getByRole('alert')

```

```yaml
- link "Pular para o conteúdo":
  - /url: "#conteudo"
- navigation "Navegação principal":
  - link "TomorrowPath":
    - /url: /hoje
  - list "Períodos":
    - listitem:
      - link "Hoje":
        - /url: /hoje
    - listitem:
      - link "Semana":
        - /url: /semana
    - listitem:
      - link "Mês":
        - /url: /mes
    - listitem:
      - link "Ano":
        - /url: /ano
  - paragraph: Áreas
  - list "Áreas":
    - listitem:
      - link "Dinheiro":
        - /url: /dinheiro/contas
    - listitem:
      - link "Tempo":
        - /url: /tempo/agenda
    - listitem:
      - link "Metas":
        - /url: /metas
    - listitem:
      - link "Salas":
        - /url: /salas
  - button "Recolher barra" [expanded]: Recolher
  - link "Ajustes":
    - /url: /ajustes
  - button "Noite"
- main:
  - status
  - button "Anotar"
  - paragraph: Dinheiro
  - heading "8 categorias em uso." [level=1]
  - navigation "Telas de dinheiro":
    - list:
      - listitem:
        - link "Contas":
          - /url: /dinheiro/contas
      - listitem:
        - link "Lançamentos":
          - /url: /dinheiro/lancamentos
      - listitem:
        - link "Categorias":
          - /url: /dinheiro/categorias
      - listitem:
        - link "Regras":
          - /url: /dinheiro/regras
      - listitem:
        - link "Limites":
          - /url: /dinheiro/limites
      - listitem:
        - link "Investimentos":
          - /url: /dinheiro/investimentos
  - region "Adicionar uma categoria":
    - heading "Adicionar uma categoria" [level=2]
    - paragraph: Categoria nova vale para os próximos lançamentos. Arquivar preserva os anteriores.
    - status
    - button "Adicionar categoria"
  - region "Saídas":
    - heading "Saídas" [level=2]
    - list:
      - listitem:
        - text: Casa e manutenção
        - button "Editar Casa e manutenção": Editar
      - listitem:
        - text: Lazer
        - button "Editar Lazer": Editar
      - listitem:
        - text: Mercado
        - button "Editar Mercado": Editar
      - listitem:
        - text: Moradia
        - list "Dentro de Moradia":
          - listitem:
            - text: Aluguel
            - button "Editar Aluguel": Editar
        - button "Editar Moradia": Editar
      - listitem:
        - text: Restaurantes
        - button "Editar Restaurantes": Editar
      - listitem:
        - text: Transporte
        - button "Editar Transporte": Editar
  - region "Entradas":
    - heading "Entradas" [level=2]
    - list:
      - listitem:
        - text: Salário
        - button "Editar Salário": Editar
  - group: 1 categoria arquivada
```

# Test source

```ts
  471 |       await page.route("**/api/investments/imports/b3/preview?**", (route) => route.fulfill({ json: {
  472 |         ...b3Preview, parser_version: report.parser, month: "2025-09", years: report.years,
  473 |         positions: [], prices: [], requires_confirmation: true,
  474 |         warnings: ["b3_asset_mapping_required", "b3_asset_ambiguous", "b3_right_ignored", "b3_future_ignored", "b3_liquidation_ignored"],
  475 |         skipped_rows: [
  476 |           { line: 6, code: "b3_asset_mapping_required" }, { line: 7, code: "b3_asset_ambiguous" },
  477 |           { line: 8, code: "b3_right_ignored" }, { line: 9, code: "b3_future_ignored" },
  478 |           { line: 10, code: "b3_liquidation_ignored" },
  479 |         ],
  480 |       } }));
  481 |       await page.goto("/dinheiro/importar");
  482 |       await page.getByLabel("Mês do relatório").fill("2025-09");
  483 |       await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "anual.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
  484 |       await page.getByRole("button", { name: "Ver a prévia" }).click();
  485 |       const confirm = page.getByRole("button", { name: `Substituir ${report.period}`, exact: true });
  486 |       await expect(confirm).toBeVisible();
  487 |       await expect(page.getByText(report.precedence, { exact: true })).toBeVisible();
  488 |       await expect(page.getByText("As posições mensais serão preservadas.", { exact: true })).toBeVisible();
  489 |       const skipped = page.getByRole("table", { name: "Linhas não importadas" });
  490 |       await expect(skipped.getByRole("row")).toHaveCount(6);
  491 |       await expect(skipped.getByRole("row").filter({ hasText: "Sem cadastro correspondente" })).toContainText("6");
  492 |       await expect(skipped.getByRole("row").filter({ hasText: "Mais de um cadastro" })).toContainText("7");
  493 |       await expect(skipped).toContainText("Direito ou recibo de subscrição");
  494 |       await expect(skipped).toContainText("Contrato futuro");
  495 |       await expect(skipped).toContainText("Liquidação já coberta pela Negociação");
  496 |       await expect(skipped.getByText(/Importe o consolidado mensal para cadastrar o ativo/)).toBeVisible();
  497 |       await expect(page.getByLabel("O relatório é de setembro de 2025")).toHaveCount(0);
  498 |       await confirm.click();
  499 |       const checkbox = page.getByRole("checkbox", { name: `Substituir os movimentos de ${report.period} nesta conta`, exact: true });
  500 |       await expect(checkbox).toBeFocused();
  501 |       expect(writes.filter((w) => w.path.includes("/confirm"))).toHaveLength(0);
  502 |       expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  503 |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  504 |       await page.screenshot({ path: info.outputPath(`b3-anual-${report.parser}-${theme}.png`), fullPage: true });
  505 |       await checkbox.check();
  506 |       await confirm.click();
  507 |       await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Relatório de ${report.period} importado.`);
  508 |       const confirmed = writes.filter((w) => w.path.includes("/confirm"));
  509 |       expect(confirmed).toHaveLength(1);
  510 |       expect(confirmed[0].path).toContain(`preview_sha256=${"a".repeat(64)}`);
  511 |     });
  512 |   }
  513 | }
  514 | 
  515 | test("regressão X-1: nova prévia anual exige confirmar o alcance de novo", async ({ page }) => {
  516 |   const writes = await mockMoney(page);
  517 |   let year = 2026;
  518 |   await page.route("**/api/investments/imports/b3/preview?**", (route) => route.fulfill({ json: {
  519 |     ...b3Preview, parser_version: "b3-negociacao-v1", years: [year], positions: [], prices: [],
  520 |   } }));
  521 |   await page.route("**/api/investments/imports/b3/confirm?**", (route) => {
  522 |     writes.push({ method: "POST", path: route.request().url(), body: null });
  523 |     return route.fulfill({ headers: { "x-mock-status": "409" }, json: { code: "investment_preview_changed", message: "O arquivo ou os dados mudaram. Confira uma nova prévia." } });
  524 |   });
  525 |   await page.goto("/dinheiro/importar");
  526 |   await page.getByLabel("Arquivo do relatório").setInputFiles({ name: "anual.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("planilha sintética") });
  527 |   await page.getByRole("button", { name: "Ver a prévia" }).click();
  528 |   await page.getByRole("checkbox", { name: "Substituir os movimentos de 2026 nesta conta", exact: true }).check();
  529 |   await page.getByRole("button", { name: "Substituir 2026", exact: true }).click();
  530 |   await expect(page.getByRole("alert")).toContainText("Confira uma nova prévia");
  531 |   year = 2027;
  532 |   await page.getByRole("button", { name: "Ver a prévia" }).click();
  533 |   await expect(page.getByRole("checkbox", { name: "Substituir os movimentos de 2027 nesta conta", exact: true })).not.toBeChecked();
  534 |   await page.getByRole("button", { name: "Substituir 2027", exact: true }).click();
  535 |   await expect(page.getByText("Confirme a substituição dos movimentos de 2027 nesta conta.", { exact: true })).toBeVisible();
  536 |   expect(writes.filter((w) => w.path.includes("/confirm"))).toHaveLength(1);
  537 | });
  538 | 
  539 | test("lançamentos vazio: o OFX entra por Mês > Importação", async ({ page }) => {
  540 |   await mockMoney(page, { empty: true });
  541 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  542 |   const empty = page.locator(".empty-state");
  543 |   await expect(empty).toContainText("O OFX do banco entra por Mês > Importação.");
  544 |   await expect(empty).not.toContainText("ainda não está disponível");
  545 |   await expect(empty.getByRole("link", { name: "Importar o OFX do mês" })).toHaveAttribute("href", /^\/mes\/\d{4}-\d{2}\/importacao$/);
  546 | });
  547 | 
  548 | for (const screen of screens) {
  549 |   test(`${screen}: vazio, erro e desatualizado`, async ({ page }) => {
  550 |     await mockMoney(page, { empty: true });
  551 |     await page.goto(`/dinheiro/${screen}?mes=2026-10`);
  552 |     if (screen !== "importar") await expect(page.locator(".empty-state")).toBeVisible();
  553 |     else await expect(page.getByRole("region", { name: "Arquivo" })).toContainText("Cadastre a conta de investimento");
  554 |     expect(await page.locator("main").innerText()).not.toMatch(FORBIDDEN);
  555 |   });
  556 | }
  557 | 
  558 | for (const screen of screens.filter((item) => item !== "importar")) {
  559 |   test(`${screen}: erro sem dado e leitura desatualizada`, async ({ page }) => {
  560 |     // Uma rota só, com a falha ligada e desligada no lugar: trocar rotas com unrouteAll deixava
  561 |     // um pedido em voo cair no guard das fixtures ("Route is already handled").
  562 |     const options: { fail?: string } = { fail: "/money/" };
  563 |     await mockMoney(page, options);
  564 |     await page.goto(`/dinheiro/${screen}?mes=2026-10`);
  565 |     await expect(page.getByRole("alert")).toContainText("Não foi possível carregar");
  566 |     options.fail = undefined;
  567 |     await page.getByRole("button", { name: "Tentar de novo" }).click();
  568 |     await expect(page.getByRole("alert")).toHaveCount(0);
  569 |     options.fail = "/money/";
  570 |     await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
> 571 |     await expect(page.getByRole("alert")).toContainText("desatualizad");
      |                                           ^ Error: expect(locator).toContainText(expected) failed
  572 |     await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("");
  573 |   });
  574 | }
  575 | 
  576 | for (const theme of ["light", "dark"] as const) {
  577 |   for (const screen of screens) {
  578 |     test(`${screen}: acessibilidade, texto, rolagem e alvos no tema ${theme}`, async ({ page }, info) => {
  579 |       await mockMoney(page);
  580 |       await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, theme } }));
  581 |       await page.goto(`/dinheiro/${screen}?mes=2026-10`);
  582 |       await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/Carregando/);
  583 |       await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
  584 |       expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  585 |       expect(await page.locator("main").innerText()).not.toMatch(FORBIDDEN);
  586 |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  587 |       if (info.project.name === "celular") {
  588 |         for (const element of await page.locator("main button:visible, main a:visible, main summary:visible, main select:visible, main input:visible").all()) {
  589 |           const box = await element.boundingBox();
  590 |           expect(box!.width).toBeGreaterThanOrEqual(44);
  591 |           expect(box!.height).toBeGreaterThanOrEqual(44);
  592 |         }
  593 |       }
  594 |       await page.screenshot({ path: info.outputPath(`dinheiro-${screen}-${theme}.png`), fullPage: true });
  595 |     });
  596 |   }
  597 | }
  598 | 
  599 | test("X-7: sugestão do modelo local só preenche o campo; salvar é com o botão da revisão", async ({ page }, info) => {
  600 |   test.skip(info.project.name === "celular", "no celular o botão não existe: ver o teste de IA no celular");
  601 |   const writes = await mockMoney(page, { llm: true });
  602 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  603 |   const queue = page.getByRole("region", { name: "Para revisar" });
  604 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  605 |   await expect(queue).toContainText("Sugestão do modelo local: Restaurantes. Nada foi salvo.");
  606 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  607 |   await expect(queue.getByLabel("Categoria")).toHaveValue("");
  608 |   await queue.getByRole("button", { name: "Usar Restaurantes" }).click();
  609 |   await expect(queue.getByLabel("Categoria")).toHaveValue("5");
  610 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  611 |   await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  612 |   await expect.poll(() => writes.filter((w) => w.method === "PATCH")).toHaveLength(1);
  613 |   expect(writes.find((w) => w.method === "PATCH")?.body).toMatchObject({ category_id: 5 });
  614 | });
  615 | 
  616 | test("X-7: sem o modelo local ligado não há botão de sugestão", async ({ page }) => {
  617 |   await mockMoney(page);
  618 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  619 |   await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  620 |   await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
  621 | });
  622 | 
  623 | const pendingRows = (...names: string[]) => names.map((name, index) => ({ ...transactions().find((row) => row.id === 11)!, id: 21 + index, description_original: name, description_normalized: name }));
  624 | 
  625 | test("X-7: no layout de celular o botão de sugestão não aparece, mesmo com o modelo ligado", async ({ page }) => {
  626 |   await mockMoney(page, { llm: true });
  627 |   await page.setViewportSize({ width: 390, height: 844 });
  628 |   const status = page.waitForResponse("**/api/money/category-suggestions/status");
  629 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  630 |   await status;
  631 |   await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  632 |   await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  633 |   await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
  634 | });
  635 | 
  636 | test("X-7: falha do modelo aparece como alerta com ícone e diz o que fazer", async ({ page }, info) => {
  637 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  638 |   const writes = await mockMoney(page, { llm: true, suggest: "unavailable" });
  639 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  640 |   const queue = page.getByRole("region", { name: "Para revisar" });
  641 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  642 |   const alert = queue.getByRole("alert");
  643 |   await expect(alert).toHaveText("O modelo local não respondeu. Nada foi salvo. Confira se o Ollama está aberto e tente de novo.");
  644 |   await expect(alert.locator("svg")).toHaveCount(1);
  645 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  646 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  647 | });
  648 | 
  649 | test("X-7: a sugestão não desloca o campo nem as ações da fila", async ({ page }, info) => {
  650 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  651 |   await mockMoney(page, { llm: true });
  652 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  653 |   const queue = page.getByRole("region", { name: "Para revisar" });
  654 |   const geometry = async () => ({
  655 |     field: await queue.getByLabel("Categoria").boundingBox(),
  656 |     review: await queue.getByRole("button", { name: "Marcar como revisado" }).boundingBox(),
  657 |     ask: await queue.getByRole("button", { name: /Sugerir categoria|Pedindo sugestão/ }).boundingBox(),
  658 |   });
  659 |   const before = await geometry();
  660 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  661 |   await expect(queue.getByRole("button", { name: "Usar Restaurantes" })).toBeVisible();
  662 |   expect(await geometry()).toEqual(before);
  663 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  664 |   await page.screenshot({ path: info.outputPath("dinheiro-sugestao.png"), fullPage: true });
  665 | });
  666 | 
  667 | test("X-7: resposta atrasada de um lançamento não aparece nem é aceita no seguinte", async ({ page }, info) => {
  668 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  669 |   const writes = await mockMoney(page, { llm: true, rows: pendingRows("Compra A", "Compra B") });
  670 |   let release!: () => void;
  671 |   const gate = new Promise<void>((resolve) => { release = resolve; });
```