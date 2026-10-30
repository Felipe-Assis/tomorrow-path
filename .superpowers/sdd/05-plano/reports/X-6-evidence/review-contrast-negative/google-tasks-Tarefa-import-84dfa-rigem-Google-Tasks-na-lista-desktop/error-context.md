# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: google-tasks.spec.ts >> Tarefa importada mostra a origem Google Tasks na lista
- Location: e2e\google-tasks.spec.ts:105:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  -  1
+ Received  + 58

- Array []
+ Array [
+   Object {
+     "description": "Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds",
+     "help": "Elements must meet minimum color contrast ratio thresholds",
+     "helpUrl": "https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright",
+     "id": "color-contrast",
+     "impact": "serious",
+     "nodes": Array [
+       Object {
+         "all": Array [],
+         "any": Array [
+           Object {
+             "data": Object {
+               "bgColor": "#e8eeea",
+               "contrastRatio": 2.51,
+               "expectedContrastRatio": "4.5:1",
+               "fgColor": "#969696",
+               "fontSize": "9.6pt (12.8px)",
+               "fontWeight": "normal",
+               "messageKey": null,
+             },
+             "id": "color-contrast",
+             "impact": "serious",
+             "message": "Element has insufficient color contrast of 2.51 (foreground color: #969696, background color: #e8eeea, font size: 9.6pt (12.8px), font weight: normal). Expected contrast ratio of 4.5:1",
+             "relatedNodes": Array [
+               Object {
+                 "html": "<body>",
+                 "target": Array [
+                   "body",
+                 ],
+               },
+             ],
+           },
+         ],
+         "failureSummary": "Fix any of the following:
+   Element has insufficient color contrast of 2.51 (foreground color: #969696, background color: #e8eeea, font size: 9.6pt (12.8px), font weight: normal). Expected contrast ratio of 4.5:1",
+         "html": "<dt style=\"color: rgb(150, 150, 150);\">Origem</dt>",
+         "impact": "serious",
+         "none": Array [],
+         "target": Array [
+           "div:nth-child(1) > dt",
+         ],
+       },
+     ],
+     "tags": Array [
+       "cat.color",
+       "wcag2aa",
+       "wcag143",
+       "TTv5",
+       "TT13.c",
+       "EN-301-549",
+       "EN-9.1.4.3",
+       "ACT",
+       "RGAAv4",
+       "RGAA-3.2.1",
+     ],
+   },
+ ]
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
        - paragraph [ref=e67]: Tempo
        - heading "Tarefas" [level=1] [ref=e68]
      - region "Lista de tarefas" [ref=e69]:
        - generic [ref=e70]:
          - generic [ref=e71]:
            - generic [ref=e72]: Estado
            - combobox "Estado" [ref=e73]:
              - option "Todas" [selected]
              - option "Aberta"
              - option "Feita"
              - option "Deixada de lado"
          - generic [ref=e74]:
            - text: Planejada para
            - textbox "Planejada para" [ref=e75]
          - generic [ref=e76]:
            - text: Vencimento
            - textbox "Vencimento" [ref=e77]
          - button "Limpar filtros" [ref=e78] [cursor=pointer]
        - list [ref=e79]:
          - listitem [ref=e80]:
            - generic [ref=e81]:
              - heading "Tarefa importada sintética" [level=2] [ref=e82]
              - generic [ref=e83]: Aberta
            - generic [ref=e87]:
              - generic [ref=e88]:
                - term [ref=e89]: Origem
                - definition [ref=e90]: Google Tasks
              - generic [ref=e91]:
                - term [ref=e92]: Planejada para
                - definition [ref=e93]: Sem data
              - generic [ref=e94]:
                - term [ref=e95]: Vencimento
                - definition [ref=e96]: Sem data
              - generic [ref=e97]:
                - term [ref=e98]: Quanto tempo
                - definition [ref=e99]: Não sei
            - generic [ref=e100]:
              - button "Editar tarefa" [ref=e101] [cursor=pointer]
              - button "Marcar como feita" [ref=e102] [cursor=pointer]
              - button "Deixar de lado" [ref=e103] [cursor=pointer]
```

# Test source

```ts
  20  |   await opener.click();
  21  |   const dialog = page.getByRole("dialog", { name: "Ligar importação do Google Tasks", exact: true });
  22  |   await expect(dialog).toContainText("ler suas listas e tarefas");
  23  |   await expect(dialog).toContainText("Nada muda no Google");
  24  |   expect(connectedCalls).toBe(0);
  25  |   await expect(dialog.getByRole("button", { name: "Deixar para depois" })).toBeFocused();
  26  |   await page.keyboard.press("Escape");
  27  |   await expect(opener).toBeFocused();
  28  |   await opener.click();
  29  |   await dialog.getByRole("button", { name: "Continuar no Google" }).click();
  30  |   await expect.poll(() => connectedCalls).toBe(1);
  31  | });
  32  | 
  33  | test("Google Tasks importa, preserva a última data no erro e desliga sem apagar tarefas", async ({ page }, info) => {
  34  |   await page.addInitScript(() => {
  35  |     const fetch = window.fetch.bind(window);
  36  |     window.fetch = async (...args) => {
  37  |       const response = await fetch(...args);
  38  |       return response.headers.get("x-mock-status") === "503"
  39  |         ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
  40  |         : response;
  41  |     };
  42  |   });
  43  |   let state = { connected: true, enabled: true, last_success_at: null as string | null,
  44  |     last_error_code: null as string | null, new_count: 0, existing_count: 0 };
  45  |   let imports = 0;
  46  |   await page.route("**/api/time/calendar/status", route => route.fulfill({ json: {
  47  |     configured: true, connected: true, status: "ok", last_success_at: null,
  48  |     list_allowed: true, calendars: [],
  49  |   } }));
  50  |   await page.route("**/api/time/google-tasks/status", route => route.fulfill({ json: state }));
  51  |   await page.route("**/api/time/google-tasks/import", async route => {
  52  |     imports++;
  53  |     if (imports === 2) {
  54  |       state = { ...state, last_error_code: "unavailable" };
  55  |       return route.fulfill({ headers: { "x-mock-status": "503" }, json: {
  56  |         code: "google_unavailable", message: "Não foi possível importar as tarefas. As tarefas de antes continuam aqui. Tente de novo.",
  57  |       } });
  58  |     }
  59  |     state = { ...state, last_success_at: "2026-10-29T12:00:00Z", last_error_code: null, new_count: 2, existing_count: 1 };
  60  |     await route.fulfill({ json: state });
  61  |   });
  62  |   await page.route("**/api/time/google-tasks/connection", async route => {
  63  |     expect(route.request().method()).toBe("DELETE");
  64  |     state = { ...state, enabled: false };
  65  |     await route.fulfill({ json: state });
  66  |   });
  67  |   await page.goto("/ajustes");
  68  |   await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Google", exact: true }).click();
  69  |   const section = page.getByRole("region", { name: "Google Tasks", exact: true });
  70  |   await expect(section).toContainText("Nenhuma importação ainda");
  71  |   await section.getByRole("button", { name: "Importar agora", exact: true }).click();
  72  |   await expect(section).toContainText("Última importação em 29/10/2026");
  73  |   await expect(section).toContainText("2 novas, 1 já estava aqui");
  74  |   await section.getByRole("button", { name: "Importar agora", exact: true }).click();
  75  |   await expect(section.getByRole("alert")).toContainText("As tarefas de antes continuam aqui");
  76  |   await expect(section).toContainText("Última importação em 29/10/2026");
  77  |   for (const [label, theme] of [["Dia", "light"], ["Noite", "dark"]]) {
  78  |     await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
  79  |     expect((await new AxeBuilder({ page }).include("#google-tasks").analyze()).violations).toEqual([]);
  80  |     await section.screenshot({ path: info.outputPath(`google-tasks-${label}.png`) });
  81  |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  82  |     if (info.project.name === "celular") for (const button of await section.getByRole("button").all()) {
  83  |         const bounds = (await button.boundingBox())!;
  84  |         expect(bounds.height).toBeGreaterThanOrEqual(44);
  85  |         expect(bounds.width).toBeGreaterThanOrEqual(44);
  86  |       }
  87  |   }
  88  |   await section.getByRole("button", { name: "Desligar importação", exact: true }).click();
  89  |   await expect(section.getByRole("button", { name: "Ligar importação do Google Tasks", exact: true })).toBeVisible();
  90  | });
  91  | 
  92  | test("Google Tasks orienta reconectar e permitir a lista de agendas após erro de identidade", async ({ page }) => {
  93  |   await page.route("**/api/time/google-tasks/status", route => route.fulfill({ json: {
  94  |     connected: true, enabled: true, last_success_at: "2026-10-29T12:00:00Z",
  95  |     last_error_code: "tasks_identity", new_count: 2, existing_count: 1,
  96  |   } }));
  97  |   await page.goto("/ajustes#google");
  98  |   const section = page.getByRole("region", { name: "Google Tasks", exact: true });
  99  |   await expect(section.getByRole("alert")).toContainText("Reconecte o Google e permita ver a lista de agendas");
  100 |   await expect(section).toContainText("Última importação em 29/10/2026");
  101 |   await expect(section).toContainText("2 novas, 1 já estava aqui");
  102 |   await expect(section.getByRole("button", { name: "Ligar importação do Google Tasks", exact: true })).toBeVisible();
  103 | });
  104 | 
  105 | test("Tarefa importada mostra a origem Google Tasks na lista", async ({ page, request }, testInfo) => {
  106 |   const created = await request.post("/api/time/tasks", { headers: { "X-TomorrowPath": "1" }, data: { title: "Tarefa importada sintética" } });
  107 |   expect(created.ok()).toBe(true);
  108 |   const task = await created.json();
  109 |   await page.route("**/api/time/tasks?**", route => route.fulfill({ json: {
  110 |     items: [{ ...task, source: "google_tasks" }], total: 1, limit: 50, offset: 0,
  111 |   } }));
  112 |   await page.goto("/tempo/tarefas");
  113 |   const item = page.getByRole("listitem").filter({ hasText: "Tarefa importada sintética" });
  114 |   const origin = item.locator(".tasks__facts > div").filter({ has: page.locator("dt", { hasText: /^Origem$/ }) });
  115 |   await origin.locator("dt").evaluate(element => { element.style.color = "rgb(150, 150, 150)"; });
  116 |   for (const [label, theme] of [["Dia", "light"], ["Noite", "dark"]]) {
  117 |     await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
  118 |     await expect(origin.locator("dt")).toHaveText("Origem");
  119 |     await expect(origin.locator("dd")).toHaveText("Google Tasks");
> 120 |     expect((await new AxeBuilder({ page }).include(`#${await item.getAttribute("id")}`).analyze()).violations).toEqual([]);
      |                                                                                                                ^ Error: expect(received).toEqual(expected) // deep equality
  121 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  122 |     const itemBox = (await item.boundingBox())!;
  123 |     const originBox = (await origin.boundingBox())!;
  124 |     expect(originBox.x).toBeGreaterThanOrEqual(itemBox.x);
  125 |     expect(originBox.x + originBox.width).toBeLessThanOrEqual(itemBox.x + itemBox.width);
  126 |     expect(await origin.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  127 |     await item.screenshot({ path: testInfo.outputPath(`google-tasks-origem-${label}.png`) });
  128 |   }
  129 | });
  130 | 
```