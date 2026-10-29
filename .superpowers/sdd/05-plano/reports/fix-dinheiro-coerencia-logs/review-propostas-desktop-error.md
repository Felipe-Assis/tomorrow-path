# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: propostas.spec.ts >> Descartar permite desfazer sem POST: tarefa
- Location: e2e\propostas.spec.ts:281:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "console.error",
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
      - region [ref=e69]:
        - heading "Proposta do Claude" [level=2] [ref=e70]
        - status [active] [ref=e71]: Proposta descartada.
      - region "Lista de tarefas" [ref=e72]:
        - generic [ref=e73]:
          - generic [ref=e74]:
            - generic [ref=e75]: Estado
            - combobox "Estado" [ref=e76]:
              - option "Todas" [selected]
              - option "Aberta"
              - option "Feita"
              - option "Deixada de lado"
          - generic [ref=e77]:
            - text: Planejada para
            - textbox "Planejada para" [ref=e78]
          - generic [ref=e79]:
            - text: Vencimento
            - textbox "Vencimento" [ref=e80]
          - button "Limpar filtros" [ref=e81] [cursor=pointer]
        - list [ref=e82]:
          - listitem [ref=e83]:
            - generic [ref=e84]:
              - heading "Anúncio desktop" [level=2] [ref=e85]
              - generic [ref=e86]: Aberta
            - generic [ref=e90]:
              - generic [ref=e91]:
                - term [ref=e92]: Planejada para
                - definition [ref=e93]: 29/10/2026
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
          - listitem [ref=e104]:
            - generic [ref=e105]:
              - heading "Hoje sem agenda desktop 1793296083367" [level=2] [ref=e106]
              - generic [ref=e107]: Aberta
            - generic [ref=e111]:
              - generic [ref=e112]:
                - term [ref=e113]: Planejada para
                - definition [ref=e114]: 29/10/2026
              - generic [ref=e115]:
                - term [ref=e116]: Vencimento
                - definition [ref=e117]: Sem data
              - generic [ref=e118]:
                - term [ref=e119]: Quanto tempo
                - definition [ref=e120]: 30 min
            - generic [ref=e121]:
              - button "Editar tarefa" [ref=e122] [cursor=pointer]
              - button "Marcar como feita" [ref=e123] [cursor=pointer]
              - button "Deixar de lado" [ref=e124] [cursor=pointer]
```

# Test source

```ts
  1  | import { test as base, expect } from "@playwright/test";
  2  | 
  3  | export const test = base.extend<{ guard: void }>({
  4  |   guard: [async ({ context, baseURL }, use) => {
  5  |     const violations: string[] = [];
  6  |     const origin = new URL(baseURL!).origin;
  7  |     await context.route("**/*", async (route) => {
  8  |       if (new URL(route.request().url()).origin !== origin) {
  9  |         violations.push("Requisição externa bloqueada.");
  10 |         await route.abort();
  11 |       } else await route.continue();
  12 |     });
  13 |     await context.routeWebSocket("**/*", (socket) => {
  14 |       violations.push("WebSocket não previsto no esqueleto.");
  15 |       socket.close();
  16 |     });
  17 |     context.on("page", (page) => {
  18 |       page.on("console", (message) => { if (message.type() === "error") violations.push("console.error"); });
  19 |       page.on("pageerror", () => violations.push("pageerror"));
  20 |     });
  21 |     await use();
> 22 |     expect(violations).toEqual([]);
     |                        ^ Error: expect(received).toEqual(expected) // deep equality
  23 |   }, { auto: true }],
  24 | });
  25 | export { expect };
  26 | 
```