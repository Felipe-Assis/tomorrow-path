# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: reviews.spec.ts >> Rascunho longo preserva o texto e só consome depois de encurtar e salvar
- Location: e2e\reviews.spec.ts:96:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Concluir a revisão' })

```

# Page snapshot

```yaml
- generic [ref=e2]:
  - link "Pular para o conteúdo" [ref=e3] [cursor=pointer]:
    - /url: "#conteudo"
  - generic [ref=e4]:
    - navigation "Áreas e ajustes" [ref=e5]:
      - list [ref=e6]:
        - listitem [ref=e7]:
          - link "Dinheiro" [ref=e8] [cursor=pointer]:
            - /url: /dinheiro/contas
        - listitem [ref=e11]:
          - link "Tempo" [ref=e12] [cursor=pointer]:
            - /url: /tempo/agenda
        - listitem [ref=e15]:
          - link "Metas" [ref=e16] [cursor=pointer]:
            - /url: /metas
        - listitem [ref=e19]:
          - link "Salas" [ref=e20] [cursor=pointer]:
            - /url: /salas
        - listitem [ref=e23]:
          - link "Ajustes" [ref=e24] [cursor=pointer]:
            - /url: /ajustes
    - main [ref=e27]:
      - generic [ref=e29]:
        - status
        - button "Anotar" [ref=e30] [cursor=pointer]
      - generic [ref=e33]:
        - paragraph [ref=e34]:
          - generic [ref=e35]: Semana · 28/09 a 04/10
          - generic [ref=e36]:
            - button "Semana anterior" [ref=e37] [cursor=pointer]
            - button "Esta semana" [ref=e38] [cursor=pointer]
        - heading "Nenhuma tarefa feita na semana." [level=1] [ref=e39]
        - paragraph [ref=e40]:
          - generic [ref=e41]: 0 min planejadas
          - text: ·
          - generic [ref=e42]: R$ 0,00 de saídas
      - region [ref=e43]:
        - heading "Planejado por dia" [level=2] [ref=e44]
        - paragraph [ref=e45]: Nenhuma tarefa planejada nesta semana. As setas passam de um dia ao outro, e Enter abre o detalhe.
        - generic [ref=e46]:
          - list "Janelas da semana, de Segunda, 28 de setembro a Domingo, 4 de outubro" [ref=e47]:
            - listitem [ref=e48]:
              - 'button "Segunda, 28: 0 min planejadas." [ref=e49] [cursor=pointer]':
                - generic [aria-hidden] [ref=e50]: —
              - generic [aria-hidden] [ref=e52]:
                - text: seg
                - generic [ref=e53]: "28"
            - listitem [ref=e54]:
              - 'button "Terça, 29: 0 min planejadas." [ref=e55] [cursor=pointer]':
                - generic [aria-hidden] [ref=e56]: —
              - generic [aria-hidden] [ref=e58]:
                - text: ter
                - generic [ref=e59]: "29"
            - listitem [ref=e60]:
              - 'button "Quarta, 30: 0 min planejadas." [ref=e61] [cursor=pointer]':
                - generic [aria-hidden] [ref=e62]: —
              - generic [aria-hidden] [ref=e64]:
                - text: qua
                - generic [ref=e65]: "30"
            - listitem [ref=e66]:
              - 'button "Quinta, 1: 0 min planejadas." [ref=e67] [cursor=pointer]':
                - generic [aria-hidden] [ref=e68]: —
              - generic [aria-hidden] [ref=e70]:
                - text: qui
                - generic [ref=e71]: "1"
            - listitem [ref=e72]:
              - 'button "Sexta, 2: 0 min planejadas." [ref=e73] [cursor=pointer]':
                - generic [aria-hidden] [ref=e74]: —
              - generic [aria-hidden] [ref=e76]:
                - text: sex
                - generic [ref=e77]: "2"
            - listitem [ref=e78]:
              - 'button "Sábado, 3: 0 min planejadas." [ref=e79] [cursor=pointer]':
                - generic [aria-hidden] [ref=e80]: —
              - generic [aria-hidden] [ref=e82]:
                - text: sáb
                - generic [ref=e83]: "3"
            - listitem [ref=e84]:
              - 'button "Domingo, 4: 0 min planejadas." [ref=e85] [cursor=pointer]':
                - generic [aria-hidden] [ref=e86]: —
              - generic [aria-hidden] [ref=e88]:
                - text: dom
                - generic [ref=e89]: "4"
          - paragraph [ref=e90]: Nenhuma tarefa planejada nesta semana.
        - generic [ref=e91]:
          - paragraph [ref=e92]:
            - text: A agenda do Google ainda não está conectada. Por enquanto, o planejado conta só as tarefas.
            - link "Ver em Ajustes" [ref=e93] [cursor=pointer]:
              - /url: /ajustes
          - group [ref=e94]:
            - generic "Ver em tabela" [ref=e95] [cursor=pointer]
      - generic [ref=e96]:
        - region [ref=e97]:
          - generic [ref=e98]:
            - list "Revisão da semana" [ref=e99]:
              - listitem [ref=e100]:
                - text: 1 Limpar
                - generic [ref=e104]: 5 min
                - generic [ref=e105]: ", feito"
              - listitem [ref=e106]:
                - text: 2 Rever
                - generic [ref=e110]: 5 a 10 min
              - listitem [ref=e111]:
                - text: 3 Planejar
                - generic [ref=e114]: 5 a 10 min
            - heading "Nenhuma categoria passou do limite." [level=2] [ref=e115]
            - paragraph [ref=e116]: R$ 0,00 de saídas e 0 min planejadas na semana.
            - region [ref=e117]:
              - heading "Rascunho do Claude" [level=2] [ref=e118]
              - paragraph [ref=e119]: Rascunho da revisão, preparado pelo Claude 25/10/2026, 08:04. Os números foram conferidos.
              - paragraph [ref=e120]: Uma reflexão sintética sobre a semana. Uma reflexão sintética sobre a semana. Uma reflexão sintética sobre a semana. Uma reflexão sintética sobre a semana. Uma reflexão sintética sobre a semana. Uma reflexão sintética sobre a semana.
              - paragraph [ref=e121]: Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética. Outra reflexão sintética.
              - paragraph [ref=e122]: O próximo passo continua disponível. O próximo passo continua disponível. O próximo passo continua disponível. O próximo passo continua disponível. O próximo passo continua disponível. O próximo passo continua disponível.
              - list [ref=e123]:
                - listitem [ref=e124]:
                  - link "Rever a próxima semana." [ref=e125] [cursor=pointer]:
                    - /url: /tempo/tarefas
              - generic [ref=e126]:
                - button "Usar como ponto de partida" [ref=e127] [cursor=pointer]
                - button "Descartar" [ref=e128] [cursor=pointer]
              - status
            - generic [ref=e129]:
              - generic [ref=e130]: O que fica desta semana (opcional)
              - textbox "O que fica desta semana (opcional)" [active] [ref=e131]: A semana ficou reunida e pude escolher o próximo passo.
          - generic [ref=e132]:
            - button "Seguir para planejar" [ref=e133] [cursor=pointer]
            - button "Versão de 5 min" [ref=e134] [cursor=pointer]
            - generic [ref=e135]: 15 a 25 min, sem pressa
          - status [ref=e136]
        - region [ref=e137]:
          - heading "Logo ali" [level=2] [ref=e138]
          - paragraph [ref=e139]: Nada fecha nem vence até 11/10.
      - generic [ref=e140]:
        - region [ref=e141]:
          - heading "Em números" [level=2] [ref=e142]
          - list [ref=e143]:
            - listitem [ref=e144]:
              - generic [ref=e147]: Feitos na semana
              - generic [ref=e148]: "0"
            - listitem [ref=e149]:
              - generic [ref=e152]: Saídas na semana
              - generic [ref=e153]: R$ 0,00
        - region [ref=e154]:
          - heading "Hábitos" [level=2] [ref=e155]
          - paragraph [ref=e156]:
            - text: Nenhum hábito ainda.
            - link "Criar um hábito" [ref=e157] [cursor=pointer]:
              - /url: /tempo/habitos
        - region [ref=e158]:
          - heading "Semana que vem" [level=2] [ref=e159]
          - list [aria-hidden] [ref=e160]:
            - listitem [ref=e161]: "05"
            - listitem [ref=e163]: "06"
            - listitem [ref=e165]: "07"
            - listitem [ref=e167]: "08"
            - listitem [ref=e169]: "09"
            - listitem [ref=e171]: "10"
            - listitem [ref=e173]: "11"
          - paragraph [ref=e175]: Nada planejado ainda.
          - paragraph [ref=e176]:
            - text: Falta informar o tempo de 2 metas. Falta conectar o Google Agenda para comparar com o tempo disponível.
            - link "Ver em Metas" [ref=e177] [cursor=pointer]:
              - /url: /metas
  - navigation "Períodos" [ref=e178]:
    - list [ref=e179]:
      - listitem [ref=e180]:
        - link "Hoje" [ref=e181] [cursor=pointer]:
          - /url: /hoje
      - listitem [ref=e184]:
        - link "Semana" [ref=e185] [cursor=pointer]:
          - /url: /semana
      - listitem [ref=e188]:
        - link "Mês" [ref=e189] [cursor=pointer]:
          - /url: /mes
      - listitem [ref=e192]:
        - link "Ano" [ref=e193] [cursor=pointer]:
          - /url: /ano
```

# Test source

```ts
  12  |       let mutations = 0;
  13  |       let used = false;
  14  |       await page.route("**/api/settings", async intercepted => {
  15  |         const response = await intercepted.fetch();
  16  |         await intercepted.fulfill({ json: { ...await response.json(), theme } });
  17  |       });
  18  |       await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: used ? { ...ready, draft: { ...ready.draft, status: "usado", texto: ready.draft.frases.join("\n\n") } } : ready }));
  19  |       await page.route(`**/api/reviews/${api}/use`, async intercepted => {
  20  |         mutations++;
  21  |         used = true;
  22  |         expect(intercepted.request().postDataJSON()).toEqual({ digest: ready.digest });
  23  |         await intercepted.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado", texto: ready.draft.frases.join("\n\n") } } });
  24  |       });
  25  |       await page.goto(route);
  26  |       const section = page.getByRole("region", { name: route.startsWith("/mes") ? "Rascunho do Claude: outubro" : "Rascunho do Claude", exact: true });
  27  |       await expect(section).toContainText("Os números foram conferidos.");
  28  |       await expect(section).toContainText("Foram 15 tarefas feitas.");
  29  |       expect(mutations).toBe(0);
  30  |       await section.getByRole("button", { name: "Usar como ponto de partida", exact: true }).click();
  31  |       await expect.poll(() => mutations).toBe(1);
  32  |       await expect(page.getByRole("textbox").filter({ hasNot: page.locator("[readonly]") }).first()).toHaveValue(/15 tarefas/);
  33  |       expect((await new AxeBuilder({ page }).include(".rascunho").analyze()).violations).toEqual([]);
  34  |       expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  35  |       await section.screenshot({ path: info.outputPath(`rascunho-${theme}.png`) });
  36  |     });
  37  |   }
  38  | }
  39  | 
  40  | test("Número divergente descarta o texto e oferece preparar de novo", async ({ page }) => {
  41  |   await page.route("**/api/reviews/semana/*", route => route.fulfill({ json: { ...ready, pending: true, digest: null, draft: { status: "invalido", frases: [], sugestoes: [], gerado_em: null, message: "O rascunho da revisão tinha um número que não confere. Ele foi descartado." } } }));
  42  |   await page.goto("/semana?inicio=2026-10-19");
  43  |   const section = page.locator(".notice").filter({ hasText: "tinha um número que não confere" });
  44  |   await expect(section).toContainText("tinha um número que não confere");
  45  |   await expect(section).not.toContainText("1.751,23");
  46  |   await expect(section.getByRole("button", { name: "Preparar agora", exact: true })).toBeVisible();
  47  | });
  48  | 
  49  | test("Usar o rascunho salva uma única resposta e mantém depois de recarregar", async ({ page }, info) => {
  50  |   const period = info.project.name === "celular" ? "2026-09-07" : "2026-09-14";
  51  |   let saves = 0;
  52  |   await page.route("**/api/rituals/weeks/*", async route => {
  53  |     if (route.request().method() === "PUT") saves++;
  54  |     await route.fallback();
  55  |   });
  56  |   await page.route(`**/api/reviews/semana/${period}`, route => route.fulfill({ json: ready }));
  57  |   await page.route(`**/api/reviews/semana/${period}/use`, route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado" } } }));
  58  |   await page.goto(`/semana?inicio=${period}&etapa=rever`);
  59  |   const section = page.getByRole("region", { name: "Rascunho do Claude", exact: true });
  60  |   await section.getByRole("button", { name: "Usar como ponto de partida" }).click();
  61  |   await expect(page.getByLabel("O que fica desta semana (opcional)")).toHaveValue(/15 tarefas/);
  62  |   await expect.poll(() => saves).toBe(1);
  63  |   await expect(page.getByRole("textbox")).toHaveCount(1);
  64  |   await expect(page.getByLabel("O que fica desta semana (opcional)")).toBeFocused();
  65  |   await page.getByLabel("O que fica desta semana (opcional)").fill("Minha reflexão editada.");
  66  |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  67  |   await expect.poll(() => saves).toBe(2);
  68  |   await page.reload();
  69  |   await expect(page.getByLabel("O que fica desta semana (opcional)")).toHaveValue("Minha reflexão editada.");
  70  | });
  71  | 
  72  | for (const route of ["/semana?inicio=2026-10-19", "/mes/2026-10/fechamento"]) {
  73  |   test(`Rascunho fica depois do palco (${route})`, async ({ page }, info) => {
  74  |     await page.route("**/api/reviews/**", intercepted => intercepted.fulfill({ json: ready }));
  75  |     if (route.startsWith("/mes")) await page.route("**/api/rituals/months/2026-10", async intercepted => {
  76  |       const response = await intercepted.fetch();
  77  |       await intercepted.fulfill({ json: { ...await response.json(), state: "revisado" } });
  78  |     });
  79  |     await page.goto(route);
  80  |     const draft = page.getByRole("region", { name: route.startsWith("/mes") ? "Rascunho do Claude: outubro" : "Rascunho do Claude", exact: true });
  81  |     await expect(draft).toBeVisible();
  82  |     const order = await page.evaluate(() => {
  83  |       const header = document.querySelector("h1")!;
  84  |       const stage = document.querySelector(".stage")!;
  85  |       const draft = document.querySelector(".rascunho")!;
  86  |       return [Boolean(header.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING), Boolean(stage.compareDocumentPosition(draft) & Node.DOCUMENT_POSITION_FOLLOWING)];
  87  |     });
  88  |     expect(order).toEqual([true, true]);
  89  |     const stageBox = await page.locator(".stage").boundingBox();
  90  |     const draftBox = await draft.boundingBox();
  91  |     expect(draftBox!.y).toBeGreaterThan(stageBox!.y);
  92  |     await page.screenshot({ path: info.outputPath("rascunho-ordem.png"), fullPage: true });
  93  |   });
  94  | }
  95  | 
  96  | test("Rascunho longo preserva o texto e só consome depois de encurtar e salvar", async ({ page }, info) => {
  97  |   const period = info.project.name === "celular" ? "2026-09-28" : "2026-10-05";
  98  |   const long = ["Uma reflexão sintética sobre a semana. ".repeat(6), "Outra reflexão sintética. ".repeat(8), "O próximo passo continua disponível. ".repeat(6)];
  99  |   let consumed = 0;
  100 |   await page.route(`**/api/reviews/semana/${period}`, route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, frases: long } } }));
  101 |   await page.route(`**/api/reviews/semana/${period}/use`, route => { consumed++; return route.fulfill({ json: { ...ready, draft: { status: "usado" } } }); });
  102 |   await page.goto(`/semana?inicio=${period}`);
  103 |   await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  104 |   const input = page.getByLabel("O que fica desta semana (opcional)");
  105 |   await expect(input).toHaveValue(long.join("\n\n"));
  106 |   await expect(page.getByRole("alert")).toContainText("500 caracteres");
  107 |   expect(consumed).toBe(0);
  108 |   await input.fill("A semana ficou reunida e pude escolher o próximo passo.");
  109 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  110 |   await expect.poll(() => consumed).toBe(1);
  111 |   await page.getByRole("button", { name: "Seguir para planejar" }).click();
> 112 |   await page.getByRole("button", { name: "Concluir a revisão" }).click();
      |                                                                  ^ Error: locator.click: Test timeout of 30000ms exceeded.
  113 |   await expect(page.getByRole("heading", { name: "A revisão da semana está feita." })).toBeVisible();
  114 | });
  115 | 
  116 | test("Mês guarda a edição usada ao sair e voltar", async ({ page }) => {
  117 |   let state: object = ready;
  118 |   await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  119 |   await page.route("**/api/reviews/mes/2026-10/use", route => {
  120 |     state = { ...ready, draft: { status: "usado", texto: ready.draft.frases.join("\n\n") } };
  121 |     return route.fulfill({ json: state });
  122 |   });
  123 |   await page.route("**/api/reviews/mes/2026-10/text", route => {
  124 |     expect(route.request().method()).toBe("PUT");
  125 |     state = { ...ready, draft: { status: "usado", texto: route.request().postDataJSON().text } };
  126 |     return route.fulfill({ json: state });
  127 |   });
  128 |   await page.goto("/mes/2026-10/fechamento");
  129 |   await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  130 |   await expect(page.getByRole("textbox")).toHaveCount(1);
  131 |   await page.getByLabel("Seu ponto de partida").fill("Texto mensal editado e salvo.");
  132 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  133 |   await expect(page.getByRole("status").filter({ hasText: "Texto salvo." })).toBeVisible();
  134 |   await page.goto("/mes/2026-10/importacao");
  135 |   await page.goto("/mes/2026-10/fechamento");
  136 |   await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
  137 |   await page.reload();
  138 |   await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
  139 | });
  140 | 
  141 | test("Mês protege a edição enquanto o texto está sendo salvo", async ({ page }) => {
  142 |   let state = { ...ready, draft: { status: "usado", texto: "Texto já salvo." } };
  143 |   let release: (() => void) | undefined;
  144 |   await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  145 |   await page.route("**/api/reviews/mes/2026-10/text", async route => {
  146 |     const text = route.request().postDataJSON().text;
  147 |     await new Promise<void>(resolve => { release = resolve; });
  148 |     state = { ...state, draft: { status: "usado", texto: text } };
  149 |     await route.fulfill({ json: state });
  150 |   });
  151 |   await page.goto("/mes/2026-10/fechamento");
  152 |   const field = page.getByLabel("Seu ponto de partida");
  153 |   await field.fill("Texto mensal conferido.");
  154 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  155 |   await expect.poll(() => Boolean(release)).toBe(true);
  156 |   try {
  157 |     await expect(field).toBeDisabled();
  158 |     await expect(field).toHaveValue("Texto mensal conferido.");
  159 |   } finally { release?.(); }
  160 |   await expect(field).toBeEnabled();
  161 |   await page.reload();
  162 |   await expect(field).toHaveValue("Texto mensal conferido.");
  163 | });
  164 | 
  165 | for (const [route, api] of [["/semana?inicio=2026-10-19", "semana/2026-10-19"], ["/mes/2026-10/fechamento", "mes/2026-10"]]) {
  166 |   test(`Descartar mantém o foco no aviso (${route})`, async ({ page }) => {
  167 |     let discarded = false;
  168 |     await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: discarded ? { ...ready, draft: { status: "descartado" } } : ready }));
  169 |     await page.route(`**/api/reviews/${api}/discard`, intercepted => { discarded = true; return intercepted.fulfill({ json: { ...ready, draft: { status: "descartado" } } }); });
  170 |     await page.goto(route);
  171 |     await page.getByRole("button", { name: "Descartar", exact: true }).focus();
  172 |     await page.keyboard.press("Enter");
  173 |     await expect(page.getByText("Rascunho descartado.", { exact: true })).toBeFocused();
  174 |   });
  175 | }
  176 | 
  177 | test("Preparar acompanha o início atrasado até o rascunho ficar pronto", async ({ page }) => {
  178 |   let requested = false;
  179 |   let polls = 0;
  180 |   await page.route("**/api/reviews/semana/2026-10-19", route => {
  181 |     if (requested) polls++;
  182 |     return route.fulfill({ json: polls >= 4 ? ready : { ...ready, pending: true, busy: polls === 3, draft: { status: "ausente" } } });
  183 |   });
  184 |   await page.route("**/api/reviews/prepare", route => { requested = true; return route.fulfill({ status: 202, json: { status: "iniciado" } }); });
  185 |   await page.goto("/semana?inicio=2026-10-19");
  186 |   await page.getByRole("button", { name: "Preparar agora", exact: true }).click();
  187 |   await expect(page.getByText("Foram 15 tarefas feitas.", { exact: true })).toBeVisible({ timeout: 15000 });
  188 |   await expect(page.getByText(/Preparando a revisão/)).toHaveCount(0);
  189 | });
  190 | 
```