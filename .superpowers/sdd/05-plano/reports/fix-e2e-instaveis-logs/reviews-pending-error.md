# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: reviews.spec.ts >> Rascunho longo preserva o texto e só consome depois de encurtar e salvar
- Location: e2e\reviews.spec.ts:96:1

# Error details

```
Error: expect(locator).toBeDisabled() failed

Locator:  getByRole('button', { name: 'Seguir para planejar' })
Expected: disabled
Received: enabled
Timeout:  5000ms

Call log:
  - Expect "toBeDisabled" getByRole('button', { name: 'Seguir para planejar' }) with timeout 5000ms
  - waiting for getByRole('button', { name: 'Seguir para planejar' })
    13 × locator resolved to <button type="button" class="button button--primary">Seguir para planejar</button>
       - unexpected value "enabled"

```

```yaml
- button "Seguir para planejar"
```

# Test source

```ts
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
  97  |   // A conclusão fica no banco compartilhado pelo servidor. Cada repetição precisa de uma semana
  98  |   // própria: uma revisão já concluída não mostra mais o rascunho, mesmo com a rota simulada.
  99  |   const monday = new Date("2026-08-03T12:00:00Z");
  100 |   monday.setUTCDate(monday.getUTCDate() - info.repeatEachIndex * 14 - (info.project.name === "celular" ? 7 : 0));
  101 |   const period = monday.toISOString().slice(0, 10);
  102 |   const long = ["Uma reflexão sintética sobre a semana. ".repeat(6), "Outra reflexão sintética. ".repeat(8), "O próximo passo continua disponível. ".repeat(6)];
  103 |   let consumed = 0;
  104 |   let releaseUse: (() => void) | undefined;
  105 |   await page.route(`**/api/reviews/semana/${period}`, route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, frases: long } } }));
  106 |   await page.route(`**/api/reviews/semana/${period}/use`, async route => {
  107 |     consumed++;
  108 |     await new Promise<void>(resolve => { releaseUse = resolve; });
  109 |     await route.fulfill({ json: { ...ready, draft: { status: "usado" } } });
  110 |   });
  111 |   await page.goto(`/semana?inicio=${period}`);
  112 |   await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  113 |   const input = page.getByLabel("O que fica desta semana (opcional)");
  114 |   await expect(input).toHaveValue(long.join("\n\n"));
  115 |   await expect(page.getByRole("alert")).toContainText("500 caracteres");
  116 |   expect(consumed).toBe(0);
  117 |   await input.fill("A semana ficou reunida e pude escolher o próximo passo.");
  118 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  119 |   try {
  120 |     await expect.poll(() => consumed).toBe(1);
  121 |     // O consumo ainda faz parte do salvamento: um clique aqui não pode parecer aceito e se perder.
> 122 |     await expect(page.getByRole("button", { name: "Seguir para planejar" })).toBeDisabled();
      |                                                                              ^ Error: expect(locator).toBeDisabled() failed
  123 |   } finally { releaseUse?.(); }
  124 |   await page.getByRole("button", { name: "Seguir para planejar" }).click();
  125 |   await page.getByRole("button", { name: "Concluir a revisão" }).click();
  126 |   await expect(page.getByRole("heading", { name: "A revisão da semana está feita." })).toBeVisible();
  127 | });
  128 | 
  129 | test("Mês guarda a edição usada ao sair e voltar", async ({ page }) => {
  130 |   let state: object = ready;
  131 |   await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  132 |   await page.route("**/api/reviews/mes/2026-10/use", route => {
  133 |     state = { ...ready, draft: { status: "usado", texto: ready.draft.frases.join("\n\n") } };
  134 |     return route.fulfill({ json: state });
  135 |   });
  136 |   await page.route("**/api/reviews/mes/2026-10/text", route => {
  137 |     expect(route.request().method()).toBe("PUT");
  138 |     state = { ...ready, draft: { status: "usado", texto: route.request().postDataJSON().text } };
  139 |     return route.fulfill({ json: state });
  140 |   });
  141 |   await page.goto("/mes/2026-10/fechamento");
  142 |   await page.getByRole("button", { name: "Usar como ponto de partida" }).click();
  143 |   await expect(page.getByRole("textbox")).toHaveCount(1);
  144 |   await page.getByLabel("Seu ponto de partida").fill("Texto mensal editado e salvo.");
  145 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  146 |   await expect(page.getByRole("status").filter({ hasText: "Texto salvo." })).toBeVisible();
  147 |   await page.goto("/mes/2026-10/importacao");
  148 |   await page.goto("/mes/2026-10/fechamento");
  149 |   await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
  150 |   await page.reload();
  151 |   await expect(page.getByLabel("Seu ponto de partida")).toHaveValue("Texto mensal editado e salvo.");
  152 | });
  153 | 
  154 | test("Mês protege a edição enquanto o texto está sendo salvo", async ({ page }) => {
  155 |   let state = { ...ready, draft: { status: "usado", texto: "Texto já salvo." } };
  156 |   let release: (() => void) | undefined;
  157 |   await page.route("**/api/reviews/mes/2026-10", route => route.fulfill({ json: state }));
  158 |   await page.route("**/api/reviews/mes/2026-10/text", async route => {
  159 |     const text = route.request().postDataJSON().text;
  160 |     await new Promise<void>(resolve => { release = resolve; });
  161 |     state = { ...state, draft: { status: "usado", texto: text } };
  162 |     await route.fulfill({ json: state });
  163 |   });
  164 |   await page.goto("/mes/2026-10/fechamento");
  165 |   const field = page.getByLabel("Seu ponto de partida");
  166 |   await field.fill("Texto mensal conferido.");
  167 |   await page.getByRole("button", { name: "Salvar texto", exact: true }).click();
  168 |   await expect.poll(() => Boolean(release)).toBe(true);
  169 |   try {
  170 |     await expect(field).toBeDisabled();
  171 |     await expect(field).toHaveValue("Texto mensal conferido.");
  172 |   } finally { release?.(); }
  173 |   await expect(field).toBeEnabled();
  174 |   await page.reload();
  175 |   await expect(field).toHaveValue("Texto mensal conferido.");
  176 | });
  177 | 
  178 | for (const [route, api] of [["/semana?inicio=2026-10-19", "semana/2026-10-19"], ["/mes/2026-10/fechamento", "mes/2026-10"]]) {
  179 |   test(`Descartar mantém o foco no aviso (${route})`, async ({ page }) => {
  180 |     let discarded = false;
  181 |     await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: discarded ? { ...ready, draft: { status: "descartado" } } : ready }));
  182 |     await page.route(`**/api/reviews/${api}/discard`, intercepted => { discarded = true; return intercepted.fulfill({ json: { ...ready, draft: { status: "descartado" } } }); });
  183 |     await page.goto(route);
  184 |     await page.getByRole("button", { name: "Descartar", exact: true }).focus();
  185 |     await page.keyboard.press("Enter");
  186 |     await expect(page.getByText("Rascunho descartado.", { exact: true })).toBeFocused();
  187 |   });
  188 | }
  189 | 
  190 | test("Preparar acompanha o início atrasado até o rascunho ficar pronto", async ({ page }) => {
  191 |   let requested = false;
  192 |   let polls = 0;
  193 |   await page.route("**/api/reviews/semana/2026-10-19", route => {
  194 |     if (requested) polls++;
  195 |     return route.fulfill({ json: polls >= 4 ? ready : { ...ready, pending: true, busy: polls === 3, draft: { status: "ausente" } } });
  196 |   });
  197 |   await page.route("**/api/reviews/prepare", route => { requested = true; return route.fulfill({ status: 202, json: { status: "iniciado" } }); });
  198 |   await page.goto("/semana?inicio=2026-10-19");
  199 |   await page.getByRole("button", { name: "Preparar agora", exact: true }).click();
  200 |   await expect(page.getByText("Foram 15 tarefas feitas.", { exact: true })).toBeVisible({ timeout: 15000 });
  201 |   await expect(page.getByText(/Preparando a revisão/)).toHaveCount(0);
  202 | });
  203 | 
```