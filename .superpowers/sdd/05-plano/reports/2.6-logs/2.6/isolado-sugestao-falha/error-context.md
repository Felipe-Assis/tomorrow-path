# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: dinheiro.spec.ts >> X-7: a sugestão não desloca o campo nem as ações da fila
- Location: e2e\dinheiro.spec.ts:651:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 2
+ Received  + 2

@@ -4,14 +4,14 @@
      "width": 167.890625,
      "x": 311,
      "y": 763.3125,
    },
    "field": Object {
-     "height": 33,
+     "height": 32,
      "width": 352,
      "x": 311,
-     "y": 741.3125,
+     "y": 715.3125,
    },
    "review": Object {
      "height": 32,
      "width": 206.6875,
      "x": 311,
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - link "Pular para o conteúdo" [ref=e3] [cursor=pointer]:
    - /url: "#conteudo"
  - generic [ref=e4]:
    - navigation "Navegação principal" [ref=e5]:
      - link "TomorrowPath" [ref=e6] [cursor=pointer]:
        - /url: /hoje
      - list "Períodos" [ref=e9]:
        - listitem [ref=e10]:
          - link "Hoje" [ref=e11] [cursor=pointer]:
            - /url: /hoje
            - text: Hoje
            - generic [aria-hidden] [ref=e14]: "1"
        - listitem [ref=e15]:
          - link "Semana" [ref=e16] [cursor=pointer]:
            - /url: /semana
            - text: Semana
            - generic [aria-hidden] [ref=e19]: "2"
        - listitem [ref=e20]:
          - link "Mês" [ref=e21] [cursor=pointer]:
            - /url: /mes
            - text: Mês
            - generic [aria-hidden] [ref=e24]: "3"
        - listitem [ref=e25]:
          - link "Ano" [ref=e26] [cursor=pointer]:
            - /url: /ano
            - text: Ano
            - generic [aria-hidden] [ref=e29]: "4"
      - paragraph [ref=e30]: Áreas
      - list "Áreas" [ref=e31]:
        - listitem [ref=e32]:
          - link "Dinheiro" [ref=e33] [cursor=pointer]:
            - /url: /dinheiro/contas
        - listitem [ref=e36]:
          - link "Tempo" [ref=e37] [cursor=pointer]:
            - /url: /tempo/agenda
        - listitem [ref=e40]:
          - link "Metas" [ref=e41] [cursor=pointer]:
            - /url: /metas
        - listitem [ref=e44]:
          - link "Salas" [ref=e45] [cursor=pointer]:
            - /url: /salas
      - generic [ref=e48]:
        - button "Recolher barra" [expanded] [ref=e49] [cursor=pointer]:
          - generic [ref=e52]: Recolher
          - generic [aria-hidden] [ref=e53]: "["
        - link "Ajustes" [ref=e54] [cursor=pointer]:
          - /url: /ajustes
        - button "Noite" [ref=e57] [cursor=pointer]
    - main [ref=e60]:
      - generic [ref=e62]:
        - status
        - button "Anotar" [ref=e63] [cursor=pointer]
      - generic [ref=e66]:
        - paragraph [ref=e67]: Dinheiro · outubro de 2026
        - heading "Faltam 4 lançamentos de outubro para revisar." [level=1] [ref=e68]
        - paragraph [ref=e69]: Entradas revisadas R$ 12.400,00 · Saídas revisadas R$ 9.870,35 · R$ 200,27 para revisar
      - generic [ref=e70]:
        - navigation "Telas de dinheiro" [ref=e71]:
          - list [ref=e72]:
            - listitem [ref=e73]:
              - link "Contas" [ref=e74] [cursor=pointer]:
                - /url: /dinheiro/contas
            - listitem [ref=e75]:
              - link "Lançamentos" [ref=e76] [cursor=pointer]:
                - /url: /dinheiro/lancamentos
            - listitem [ref=e77]:
              - link "Categorias" [ref=e78] [cursor=pointer]:
                - /url: /dinheiro/categorias
            - listitem [ref=e79]:
              - link "Regras" [ref=e80] [cursor=pointer]:
                - /url: /dinheiro/regras
            - listitem [ref=e81]:
              - link "Limites" [ref=e82] [cursor=pointer]:
                - /url: /dinheiro/limites
            - listitem [ref=e83]:
              - link "Investimentos" [ref=e84] [cursor=pointer]:
                - /url: /dinheiro/investimentos
        - generic [ref=e85]:
          - button "Mês anterior" [ref=e86] [cursor=pointer]: ‹
          - heading "outubro de 2026" [level=2] [ref=e87]
          - button "Próximo mês" [ref=e88] [cursor=pointer]: ›
        - region [ref=e89]:
          - generic [ref=e90]:
            - heading "Para revisar" [level=2] [ref=e91]
            - generic [ref=e92]:
              - generic [ref=e93]: Para revisar
              - generic [ref=e96]: 1 de 4
            - heading "PAG*JOSEMARIA" [level=3] [ref=e97]
            - paragraph [ref=e98]:
              - generic [ref=e99]:
                - generic [ref=e102]: Saída de R$ 38,00
                - generic [aria-hidden] [ref=e103]: −R$ 38,00
            - paragraph [ref=e104]:
              - generic [ref=e105]: 21/10
              - generic [ref=e106]:
                - generic [ref=e107]: Sem categoria
                - generic [ref=e108]: Cartão Nubank
            - generic [ref=e109]:
              - generic [ref=e110]:
                - generic [ref=e111]: Categoria
                - combobox "Categoria" [ref=e112]:
                  - option "Sem categoria" [selected]
                  - option "Aluguel"
                  - option "Casa e manutenção"
                  - option "Lazer"
                  - option "Mercado"
                  - option "Moradia"
                  - option "Restaurantes"
                  - option "Transporte"
              - generic [ref=e113]:
                - button "Sugerir categoria" [active] [ref=e114] [cursor=pointer]
                - status [ref=e115]: "Sugestão do modelo local: Restaurantes. Nada foi salvo."
                - button "Usar Restaurantes" [ref=e116] [cursor=pointer]
              - generic [ref=e117]:
                - button "Marcar como revisado" [ref=e118] [cursor=pointer]
                - button "Pular por agora" [ref=e119] [cursor=pointer]
            - status
        - region [ref=e120]:
          - heading "Todos os lançamentos" [level=2] [ref=e121]
          - generic [ref=e122]:
            - generic [ref=e123]:
              - generic [ref=e124]: Situação
              - combobox "Situação" [ref=e125]:
                - option "Todos" [selected]
                - option "Para revisar"
                - option "Revisados"
            - generic [ref=e126]:
              - generic [ref=e127]: Conta
              - combobox "Conta" [ref=e128]:
                - option "Todas" [selected]
                - option "Cartão Nubank"
                - option "Conta Nubank"
                - option "Conta Inter"
                - option "Banco do Brasil"
                - option "Carteira antiga"
            - generic [ref=e129]:
              - generic [ref=e130]: Categoria
              - combobox "Categoria" [ref=e131]:
                - option "Todas" [selected]
                - option "Academia"
                - option "Aluguel"
                - option "Casa e manutenção"
                - option "Lazer"
                - option "Mercado"
                - option "Moradia"
                - option "Restaurantes"
                - option "Salário"
                - option "Transporte"
          - table [ref=e133]:
            - caption [ref=e134]: Lançamentos de outubro
            - rowgroup [ref=e135]:
              - row [ref=e136]:
                - columnheader "Data" [ref=e137]
                - columnheader "Lançamento" [ref=e138]
                - columnheader "Situação" [ref=e139]
                - columnheader "Valor" [ref=e140]
                - columnheader "Ação" [ref=e141]
            - rowgroup [ref=e143]:
              - row [ref=e144]:
                - cell "21/10" [ref=e145]
                - cell "PAG*JOSEMARIA Sem categoria Cartão Nubank" [ref=e146]:
                  - generic [ref=e147]: PAG*JOSEMARIA
                  - generic [ref=e148]:
                    - generic [ref=e149]: Sem categoria
                    - generic [ref=e150]: Cartão Nubank
                - cell "Para revisar" [ref=e151]
                - cell "Saída de R$ 38,00" [ref=e155]:
                  - generic [ref=e156]:
                    - generic [ref=e159]: Saída de R$ 38,00
                    - generic [aria-hidden] [ref=e160]: −R$ 38,00
                - cell [ref=e161]:
                  - button "Revisar PAG*JOSEMARIA" [ref=e162] [cursor=pointer]: Revisar
              - row [ref=e163]:
                - cell "20/10" [ref=e164]
                - cell "ESTORNO MERCADO LIVRE Casa e manutenção · por regra Cartão Nubank Estorno, reduz as saídas" [ref=e165]:
                  - generic [ref=e166]: ESTORNO MERCADO LIVRE
                  - generic [ref=e167]:
                    - generic [ref=e168]: Casa e manutenção · por regra
                    - generic [ref=e169]: Cartão Nubank
                    - generic [ref=e170]: Estorno, reduz as saídas
                - cell "Para revisar" [ref=e173]
                - cell "Estorno de R$ 64,90" [ref=e177]:
                  - generic [ref=e178]:
                    - generic [ref=e181]: Estorno de R$ 64,90
                    - generic [aria-hidden] [ref=e182]: +R$ 64,90
                - cell [ref=e183]:
                  - button "Revisar ESTORNO MERCADO LIVRE" [ref=e184] [cursor=pointer]: Revisar
              - row [ref=e185]:
                - cell "18/10" [ref=e186]
                - cell "IOF COMPRA INTERNACIONAL Lazer · por regra Cartão Nubank" [ref=e187]:
                  - generic [ref=e188]: IOF COMPRA INTERNACIONAL
                  - generic [ref=e189]:
                    - generic [ref=e190]: Lazer · por regra
                    - generic [ref=e191]: Cartão Nubank
                - cell "Para revisar" [ref=e192]
                - cell "Saída de R$ 4,37" [ref=e196]:
                  - generic [ref=e197]:
                    - generic [ref=e200]: Saída de R$ 4,37
                    - generic [aria-hidden] [ref=e201]: −R$ 4,37
                - cell [ref=e202]:
                  - button "Revisar IOF COMPRA INTERNACIONAL" [ref=e203] [cursor=pointer]: Revisar
              - row [ref=e204]:
                - cell "12/10" [ref=e205]
                - cell "AMAZON MARKETPLACE Sem categoria Cartão Nubank Parcela de compra parcelada" [ref=e206]:
                  - generic [ref=e207]: AMAZON MARKETPLACE
                  - generic [ref=e208]:
                    - generic [ref=e209]: Sem categoria
                    - generic [ref=e210]: Cartão Nubank
                    - generic [ref=e211]: Parcela de compra parcelada
                - cell "Para revisar" [ref=e214]
                - cell "Saída de R$ 157,90" [ref=e218]:
                  - generic [ref=e219]:
                    - generic [ref=e222]: Saída de R$ 157,90
                    - generic [aria-hidden] [ref=e223]: −R$ 157,90
                - cell [ref=e224]:
                  - button "Revisar AMAZON MARKETPLACE" [ref=e225] [cursor=pointer]: Revisar
              - row [ref=e226]:
                - cell "18/10" [ref=e227]
                - cell "STEAMGAMES.COM Lazer Cartão Nubank US$ 19,99 → R$ 109,15 (cotação R$ 5,46)" [ref=e228]:
                  - generic [ref=e229]: STEAMGAMES.COM
                  - generic [ref=e230]:
                    - generic [ref=e231]: Lazer
                    - generic [ref=e232]: Cartão Nubank
                    - generic [ref=e233]: US$ 19,99 → R$ 109,15 (cotação R$ 5,46)
                - cell "Revisado" [ref=e236]
                - cell "Saída de R$ 109,15" [ref=e240]:
                  - generic [ref=e241]:
                    - generic [ref=e244]: Saída de R$ 109,15
                    - generic [aria-hidden] [ref=e245]: −R$ 109,15
                - cell [ref=e246]:
                  - button "Editar STEAMGAMES.COM" [ref=e247] [cursor=pointer]: Editar
              - row [ref=e248]:
                - cell "07/10" [ref=e249]
                - cell "SALARIO Salário Conta Nubank" [ref=e250]:
                  - generic [ref=e251]: SALARIO
                  - generic [ref=e252]:
                    - generic [ref=e253]: Salário
                    - generic [ref=e254]: Conta Nubank
                - cell "Revisado" [ref=e255]
                - cell "Entrada de R$ 10.400,00" [ref=e259]:
                  - generic [ref=e260]:
                    - generic [ref=e263]: Entrada de R$ 10.400,00
                    - generic [aria-hidden] [ref=e264]: +R$ 10.400,00
                - cell [ref=e265]:
                  - button "Editar SALARIO" [ref=e266] [cursor=pointer]: Editar
              - row [ref=e267]:
                - cell "01/10" [ref=e268]
                - cell "PAGAMENTO FATURA Transferência Conta Nubank" [ref=e269]:
                  - generic [ref=e270]: PAGAMENTO FATURA
                  - generic [ref=e271]:
                    - generic [ref=e272]: Transferência
                    - generic [ref=e273]: Conta Nubank
                - cell "Revisado" [ref=e274]
                - cell "Transferência de R$ 3.964,10" [ref=e278]:
                  - generic [ref=e279]:
                    - generic [ref=e282]: Transferência de R$ 3.964,10
                    - generic [aria-hidden] [ref=e283]: R$ 3.964,10
                - cell [ref=e284]:
                  - button "Editar PAGAMENTO FATURA" [ref=e285] [cursor=pointer]: Editar
```

# Test source

```ts
  564 |     await page.goto(`/dinheiro/${screen}?mes=2026-10`);
  565 |     await expect(page.getByRole("alert")).toContainText("Não foi possível carregar");
  566 |     options.fail = undefined;
  567 |     await page.getByRole("button", { name: "Tentar de novo" }).click();
  568 |     await expect(page.getByRole("alert")).toHaveCount(0);
  569 |     // O alerta some durante a carga; a leitura válida precisa terminar antes da nova falha.
  570 |     await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
  571 |     options.fail = "/money/";
  572 |     await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  573 |     await expect(page.getByRole("alert")).toContainText("desatualizad");
  574 |     await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("");
  575 |   });
  576 | }
  577 | 
  578 | for (const theme of ["light", "dark"] as const) {
  579 |   for (const screen of screens) {
  580 |     test(`${screen}: acessibilidade, texto, rolagem e alvos no tema ${theme}`, async ({ page }, info) => {
  581 |       await mockMoney(page);
  582 |       await page.route("**/api/settings", (route) => route.fulfill({ json: { ...investmentSettings, theme } }));
  583 |       await page.goto(`/dinheiro/${screen}?mes=2026-10`);
  584 |       await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/Carregando/);
  585 |       await expect(page.locator("main [aria-busy='true']")).toHaveCount(0);
  586 |       expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  587 |       expect(await page.locator("main").innerText()).not.toMatch(FORBIDDEN);
  588 |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  589 |       if (info.project.name === "celular") {
  590 |         for (const element of await page.locator("main button:visible, main a:visible, main summary:visible, main select:visible, main input:visible").all()) {
  591 |           const box = await element.boundingBox();
  592 |           expect(box!.width).toBeGreaterThanOrEqual(44);
  593 |           expect(box!.height).toBeGreaterThanOrEqual(44);
  594 |         }
  595 |       }
  596 |       await page.screenshot({ path: info.outputPath(`dinheiro-${screen}-${theme}.png`), fullPage: true });
  597 |     });
  598 |   }
  599 | }
  600 | 
  601 | test("X-7: sugestão do modelo local só preenche o campo; salvar é com o botão da revisão", async ({ page }, info) => {
  602 |   test.skip(info.project.name === "celular", "no celular o botão não existe: ver o teste de IA no celular");
  603 |   const writes = await mockMoney(page, { llm: true });
  604 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  605 |   const queue = page.getByRole("region", { name: "Para revisar" });
  606 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  607 |   await expect(queue).toContainText("Sugestão do modelo local: Restaurantes. Nada foi salvo.");
  608 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  609 |   await expect(queue.getByLabel("Categoria")).toHaveValue("");
  610 |   await queue.getByRole("button", { name: "Usar Restaurantes" }).click();
  611 |   await expect(queue.getByLabel("Categoria")).toHaveValue("5");
  612 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  613 |   await queue.getByRole("button", { name: "Marcar como revisado" }).click();
  614 |   await expect.poll(() => writes.filter((w) => w.method === "PATCH")).toHaveLength(1);
  615 |   expect(writes.find((w) => w.method === "PATCH")?.body).toMatchObject({ category_id: 5 });
  616 | });
  617 | 
  618 | test("X-7: sem o modelo local ligado não há botão de sugestão", async ({ page }) => {
  619 |   await mockMoney(page);
  620 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  621 |   await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  622 |   await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
  623 | });
  624 | 
  625 | const pendingRows = (...names: string[]) => names.map((name, index) => ({ ...transactions().find((row) => row.id === 11)!, id: 21 + index, description_original: name, description_normalized: name }));
  626 | 
  627 | test("X-7: no layout de celular o botão de sugestão não aparece, mesmo com o modelo ligado", async ({ page }) => {
  628 |   await mockMoney(page, { llm: true });
  629 |   await page.setViewportSize({ width: 390, height: 844 });
  630 |   const status = page.waitForResponse("**/api/money/category-suggestions/status");
  631 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  632 |   await status;
  633 |   await expect(page.getByRole("button", { name: "Marcar como revisado" })).toBeVisible();
  634 |   await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  635 |   await expect(page.getByRole("button", { name: "Sugerir categoria" })).toHaveCount(0);
  636 | });
  637 | 
  638 | test("X-7: falha do modelo aparece como alerta com ícone e diz o que fazer", async ({ page }, info) => {
  639 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  640 |   const writes = await mockMoney(page, { llm: true, suggest: "unavailable" });
  641 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  642 |   const queue = page.getByRole("region", { name: "Para revisar" });
  643 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  644 |   const alert = queue.getByRole("alert");
  645 |   await expect(alert).toHaveText("O modelo local não respondeu. Nada foi salvo. Confira se o Ollama está aberto e tente de novo.");
  646 |   await expect(alert.locator("svg")).toHaveCount(1);
  647 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  648 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  649 | });
  650 | 
  651 | test("X-7: a sugestão não desloca o campo nem as ações da fila", async ({ page }, info) => {
  652 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  653 |   await mockMoney(page, { llm: true });
  654 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  655 |   const queue = page.getByRole("region", { name: "Para revisar" });
  656 |   const geometry = async () => ({
  657 |     field: await queue.getByLabel("Categoria").boundingBox(),
  658 |     review: await queue.getByRole("button", { name: "Marcar como revisado" }).boundingBox(),
  659 |     ask: await queue.getByRole("button", { name: /Sugerir categoria|Pedindo sugestão/ }).boundingBox(),
  660 |   });
  661 |   const before = await geometry();
  662 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  663 |   await expect(queue.getByRole("button", { name: "Usar Restaurantes" })).toBeVisible();
> 664 |   expect(await geometry()).toEqual(before);
      |                            ^ Error: expect(received).toEqual(expected) // deep equality
  665 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  666 |   await page.screenshot({ path: info.outputPath("dinheiro-sugestao.png"), fullPage: true });
  667 | });
  668 | 
  669 | test("X-7: resposta atrasada de um lançamento não aparece nem é aceita no seguinte", async ({ page }, info) => {
  670 |   test.skip(info.project.name === "celular", "o botão só existe no desktop");
  671 |   const writes = await mockMoney(page, { llm: true, rows: pendingRows("Compra A", "Compra B") });
  672 |   let release!: () => void;
  673 |   const gate = new Promise<void>((resolve) => { release = resolve; });
  674 |   let asked = 0;
  675 |   await page.route("**/api/money/transactions/*/suggest-category", async (route) => {
  676 |     asked += 1;
  677 |     await gate;
  678 |     await route.fulfill({ json: { category_id: 5, category_name: "Restaurantes" } });
  679 |   });
  680 |   await page.goto("/dinheiro/lancamentos?mes=2026-10");
  681 |   const queue = page.getByRole("region", { name: "Para revisar" });
  682 |   await expect(queue.getByRole("heading", { name: "Compra A" })).toBeVisible();
  683 |   await queue.getByRole("button", { name: "Sugerir categoria" }).click();
  684 |   await expect.poll(() => asked).toBe(1);
  685 |   await queue.getByRole("button", { name: "Pular por agora" }).click();
  686 |   await expect(queue.getByRole("heading", { name: "Compra B" })).toBeVisible();
  687 |   release();
  688 |   await page.waitForTimeout(300);
  689 |   await expect(queue.getByRole("button", { name: "Usar Restaurantes" })).toHaveCount(0);
  690 |   await expect(queue).not.toContainText("Sugestão do modelo local");
  691 |   await expect(queue.getByRole("button", { name: "Sugerir categoria" })).toBeVisible();
  692 |   await expect(queue.getByLabel("Categoria")).toHaveValue("");
  693 |   expect(writes.filter((w) => w.method === "PATCH")).toHaveLength(0);
  694 | });
  695 | 
```