# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: shell.spec.ts >> toda rota do MVP: estado vazio, axe e celular sem rolagem lateral (light)
- Location: e2e\shell.spec.ts:44:3

# Error details

```
Error: /tempo/habitos

expect(locator).toBeVisible() failed

Locator: locator('.empty-state')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - /tempo/habitos locator('.empty-state') with timeout 5000ms
  - waiting for locator('.empty-state')

```

```yaml
- link "Pular para o conteúdo":
  - /url: "#conteudo"
- navigation "Áreas e ajustes":
  - list:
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
    - listitem:
      - link "Ajustes":
        - /url: /ajustes
- main:
  - status
  - button "Anotar"
  - paragraph: Tempo quinta-feira, 29 de outubro
  - heading "Hoje teve Hábito offline sintético." [level=1]
  - paragraph: Hábito offline sintético 5%
  - region "Começar um hábito novo":
    - heading "Começar um hábito novo" [level=2]
    - paragraph: Um nome, o que vem antes e o mínimo que ainda conta.
    - button "Criar hábito"
  - region "Hábitos de hoje, 29/10":
    - heading "Hábitos de hoje, 29/10" [level=2]
    - list:
      - listitem:
        - heading "Hábito offline sintético" [level=3]
        - paragraph: todo dia
        - paragraph: força 5%
        - list "Últimos 7 dias de Hábito offline sintético":
          - listitem:
            - button "sexta-feira, 23 de outubro, antes do início" [disabled]
          - listitem:
            - button "sábado, 24 de outubro, antes do início" [disabled]
          - listitem:
            - button "domingo, 25 de outubro, antes do início" [disabled]
          - listitem:
            - button "segunda-feira, 26 de outubro, antes do início" [disabled]
          - listitem:
            - button "terça-feira, 27 de outubro, antes do início" [disabled]
          - listitem:
            - button "quarta-feira, 28 de outubro, antes do início" [disabled]
          - listitem:
            - button "quinta-feira, 29 de outubro, feito" [pressed]
        - button "Feito hoje, Hábito offline sintético" [pressed]: Feito hoje
        - button "Pausar Hábito offline sintético": Pausar
        - button "Editar Hábito offline sintético": Editar
    - list "Legenda dos dias":
      - listitem: feito
      - listitem: versão mínima
      - listitem: sem registro
      - listitem: pausado
- navigation "Períodos":
  - list:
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
```

# Test source

```ts
  1   | import AxeBuilder from "@axe-core/playwright";
  2   | import type { Page } from "@playwright/test";
  3   | import { test, expect } from "./fixtures";
  4   | import { settings as defaults } from "../tests/settings-data";
  5   | 
  6   | test.beforeEach(async ({ page }) => {
  7   |   let saved: typeof defaults | undefined;
  8   |   await page.route("**/api/settings", async route => {
  9   |     saved ??= { ...defaults, theme: await page.evaluate(() => { try { return localStorage.getItem("tp.theme") === "dark" ? "dark" : "light"; } catch { return "light"; } }) };
  10  |     if (route.request().method() === "PATCH") {
  11  |       const { expected_revision, ...changes } = route.request().postDataJSON();
  12  |       expect(expected_revision).toBe(saved.revision);
  13  |       saved = { ...saved, ...changes, revision: saved.revision + 1 };
  14  |     }
  15  |     await route.fulfill({ json: saved });
  16  |   });
  17  | });
  18  | 
  19  | // Uma URL por rota do MVP (03 §7), com parâmetros sintéticos.
  20  | const ROTAS = [
  21  |   "/hoje", "/hoje/encerrar", "/semana", "/mes/2026-10",
  22  |   "/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/faturas/7", "/dinheiro/importar",
  23  |   "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites",
  24  |   "/tempo/agenda", "/tempo/tarefas", "/tempo/habitos",
  25  |   "/metas", "/metas/7", "/metas/areas", "/listas/7", "/salas", "/ajustes",
  26  | ];
  27  | 
  28  | async function graves(page: Page) {
  29  |   const { violations } = await new AxeBuilder({ page }).analyze();
  30  |   return violations.filter((item) => item.impact === "serious" || item.impact === "critical").map((item) => item.id);
  31  | }
  32  | 
  33  | async function hojeVazioANoite(page: Page) {
  34  |   await page.clock.setFixedTime(new Date("2026-10-24T23:50:00-03:00"));
  35  |   await page.route("**/api/rituals/today", (route) => route.fulfill({ json: {
  36  |     date: "2026-10-24", window: null, sleep_enabled: false, night: null,
  37  |     margin_pct: 30, margin_offer: false, calendar_coverage: false, calendar_connected: false,
  38  |     capacity: null, events: [], tasks: [], carried: [], invoices: [], previous_open_on: null, close_state: null,
  39  |   } }));
  40  |   await page.route("**/api/rituals/today/visit", (route) => route.fulfill({ json: { previous_open_on: null } }));
  41  | }
  42  | 
  43  | for (const tema of ["light", "dark"] as const) {
  44  |   test(`toda rota do MVP: estado vazio, axe e celular sem rolagem lateral (${tema})`, async ({ page }, info) => {
  45  |     test.setTimeout(120_000);
  46  |     await page.route("**/api/time/tasks?*", (route) => route.fulfill({ json: { items: [], total: 0, limit: 50, offset: 0 } }));
  47  |     // Metas e listas leem o banco do e2e, que outros testes enchem (a reserva da 3.9): aqui, vazio.
  48  |     for (const lista of ["**/api/goals", "**/api/goals/areas", "**/api/lists"]) await page.route(lista, (route) => route.fulfill({ json: [] }));
  49  |     // Noite só por escolha explícita: aqui a escolha lembrada (tp.theme) já está gravada.
  50  |     if (tema === "dark") await page.addInitScript(() => localStorage.setItem("tp.theme", "dark"));
  51  |     for (const rota of ROTAS) {
  52  |       await page.goto(rota);
  53  |       if (rota === "/salas") {
  54  |         await expect(page.getByRole("article", { name: "Reading Room" })).toBeVisible();
  55  |         await expect(page.getByRole("article", { name: "Gaming Room" })).toBeVisible();
  56  |       } else if (rota === "/ajustes") await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nenhum arquivo importado.");
  57  |       // Hoje e Encerramento (2.5) e Semana (2.7) mostram o período sem tarefas, não o estado vazio genérico.
  58  |       else if (rota.startsWith("/hoje") || rota === "/semana") await expect(page.locator(".next-step"), rota).toBeVisible();
  59  |       // Telas de Dinheiro da 1.10 leem o banco do e2e, que outros testes já podem ter preenchido (contas,
  60  |       // e as categorias padrão da migração): vale o estado vazio ou a tela com dados, nunca o carregando.
  61  |       else if (["/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites"].includes(rota)) {
  62  |         await expect(page.locator(".empty-state, .money > .next-step, .money > .stage").first(), rota).toBeVisible();
  63  |       }
  64  |       // Importar (1.10): com ou sem conta de investimento no banco do e2e, a área do arquivo aparece.
  65  |       else if (rota === "/dinheiro/importar") await expect(page.getByRole("region", { name: "Arquivo" })).toBeVisible();
> 66  |       else await expect(page.locator(".empty-state"), rota).toBeVisible();
      |                                                             ^ Error: /tempo/habitos
  67  |       // WCAG 2.4.2: o título do documento diz em que tela se está, como nos drafts.
  68  |       await expect(page, rota).toHaveTitle(`${await page.locator("h1").textContent()} · TomorrowPath`);
  69  |       await expect(page.locator("html"), rota).toHaveAttribute("data-theme", tema);
  70  |       expect(await graves(page), rota).toEqual([]);
  71  |       if (info.project.name !== "celular") continue;
  72  |       const largura = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  73  |       expect(largura[0], `${rota}: rolagem horizontal`).toBeLessThanOrEqual(largura[1]);
  74  |       const pequenos = await page.evaluate(() =>
  75  |         [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")]
  76  |           .filter((el) => el.checkVisibility() && el.getClientRects().length > 0)
  77  |           .map((el) => ({ el, box: el.getBoundingClientRect() }))
  78  |           .filter(({ box }) => box.width < 44 || box.height < 44)
  79  |           .map(({ el, box }) => `${el.textContent?.trim() || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`),
  80  |       );
  81  |       expect(pequenos, `${rota}: alvo menor que 44 × 44`).toEqual([]);
  82  |     }
  83  |   });
  84  | }
  85  | 
  86  | test("a raiz abre o Hoje e o Mês abre o mês atual", async ({ page }) => {
  87  |   await hojeVazioANoite(page);
  88  |   await page.goto("/");
  89  |   await expect(page).toHaveURL(/\/hoje$/);
  90  |   await expect(page.getByRole("heading", { level: 1, name: "Nenhuma tarefa ficou aberta hoje.", exact: true })).toBeVisible();
  91  |   await page.goto("/mes");
  92  |   await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
  93  | });
  94  | 
  95  | test("rota fora do MVP mostra o aviso e leva de volta ao Hoje", async ({ page }) => {
  96  |   await page.goto("/ano-que-vem");
  97  |   await expect(page.getByRole("alert")).toContainText("Este endereço não leva a nenhuma tela");
  98  |   await page.getByRole("link", { name: "Ir para Hoje" }).click();
  99  |   await expect(page).toHaveURL(/\/hoje$/);
  100 | });
  101 | 
  102 | test("barra lateral a partir de 720 px, completa a partir de 1024; barra inferior no celular", async ({ page }, info) => {
  103 |   await page.goto("/hoje");
  104 |   const lateral = page.getByRole("navigation", { name: "Navegação principal" });
  105 |   const inferior = page.locator("nav.bottom-nav");
  106 |   if (info.project.name === "celular") {
  107 |     await expect(lateral).toBeHidden();
  108 |     await expect(inferior).toBeVisible();
  109 |     await expect(inferior.getByRole("link")).toHaveText(["Hoje", "Semana", "Mês", "Ano"]);
  110 |     await expect(page.getByRole("navigation", { name: "Áreas e ajustes" }).getByRole("link"))
  111 |       .toHaveText(["Dinheiro", "Tempo", "Metas", "Salas", "Ajustes"]);
  112 |     return;
  113 |   }
  114 |   await expect(lateral).toBeVisible();
  115 |   await expect(inferior).toBeHidden();
  116 |   await expect(page.getByRole("list", { name: "Períodos" }).getByRole("link")).toHaveText(["Hoje1", "Semana2", "Mês3", "Ano4"]);
  117 |   expect((await lateral.boundingBox())!.width).toBe(232);
  118 |   await page.setViewportSize({ width: 1024, height: 768 });
  119 |   expect((await lateral.boundingBox())!.width).toBe(232);
  120 |   await page.setViewportSize({ width: 768, height: 1024 });
  121 |   await expect.poll(async () => (await lateral.boundingBox())!.width).toBe(84);
  122 |   await page.setViewportSize({ width: 719, height: 900 });
  123 |   await expect(lateral).toBeHidden();
  124 |   await expect(inferior).toBeVisible();
  125 | });
  126 | 
  127 | test("atalhos 1, 2, 3 e 4 levam a Hoje, Semana, Mês e Ano, fora de campo de texto", async ({ page }) => {
  128 |   await page.goto("/hoje");
  129 |   await page.keyboard.press("2");
  130 |   await expect(page).toHaveURL(/\/semana$/);
  131 |   await page.keyboard.press("3");
  132 |   await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
  133 |   await page.keyboard.press("4");
  134 |   await expect(page).toHaveURL(/\/ano\/\d{4}$/);
  135 |   await page.keyboard.press("1");
  136 |   await expect(page).toHaveURL(/\/hoje$/);
  137 |   // A URL muda antes de o efeito da navegação levar o foco ao título.
  138 |   // Desde a 2.5 o h1 do Hoje é a manchete do dia, não a palavra "Hoje".
  139 |   await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  140 |   await page.evaluate(() => {
  141 |     const campo = document.createElement("input");
  142 |     campo.setAttribute("aria-label", "Campo de teste");
  143 |     document.querySelector("main")!.append(campo);
  144 |     campo.focus();
  145 |   });
  146 |   const campo = page.getByRole("textbox", { name: "Campo de teste" });
  147 |   await expect(campo).toBeFocused();
  148 |   await page.keyboard.press("2");
  149 |   await expect(campo).toHaveValue("2");
  150 |   await expect(page).toHaveURL(/\/hoje$/);
  151 | });
  152 | 
  153 | test("o primeiro Tab chega ao link de pular para o conteúdo", async ({ page }) => {
  154 |   await page.goto("/hoje");
  155 |   await page.keyboard.press("Tab");
  156 |   await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
  157 | });
  158 | 
  159 | test("Noite só por escolha explícita: o sistema escuro não troca o tema", async ({ page }, info) => {
  160 |   await page.emulateMedia({ colorScheme: "dark" });
  161 |   await page.goto("/hoje");
  162 |   await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  163 |   test.skip(info.project.name === "celular", "No celular a escolha fica em Ajustes › Aparência (1.17).");
  164 |   const noite = page.getByRole("button", { name: "Noite" });
  165 |   await expect(noite).toHaveAttribute("aria-pressed", "false");
  166 |   await noite.click();
```