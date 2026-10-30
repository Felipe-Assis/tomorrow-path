# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ceu.spec.ts >> céu das 05:45 (limpo): fase, nome, nascer e pôr, contraste e acessibilidade
- Location: e2e\ceu.spec.ts:105:3

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator:  locator('.live-sky__tick').first()
Expected: "nasce 05:13"
Received: ""
Timeout:  5000ms

Call log:
  - Expect "toHaveText" locator('.live-sky__tick').first() with timeout 5000ms
  - waiting for locator('.live-sky__tick').first()
    14 × locator resolved to <span aria-hidden="true" class="live-sky__tick">…</span>
       - unexpected value ""

```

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
      - list "Períodos" [ref=e11]:
        - listitem [ref=e12]:
          - link "Hoje" [ref=e13] [cursor=pointer]:
            - /url: /hoje
            - text: Hoje1
        - listitem [ref=e16]:
          - link "Semana" [ref=e17] [cursor=pointer]:
            - /url: /semana
            - text: Semana2
        - listitem [ref=e20]:
          - link "Mês" [ref=e21] [cursor=pointer]:
            - /url: /mes
            - text: Mês3
        - listitem [ref=e24]:
          - link "Ano" [ref=e25] [cursor=pointer]:
            - /url: /ano
            - text: Ano4
      - paragraph [ref=e28]: Áreas
      - list "Áreas" [ref=e29]:
        - listitem [ref=e30]:
          - link "Dinheiro" [ref=e31] [cursor=pointer]:
            - /url: /dinheiro/contas
        - listitem [ref=e34]:
          - link "Tempo" [ref=e35] [cursor=pointer]:
            - /url: /tempo/agenda
        - listitem [ref=e38]:
          - link "Metas" [ref=e39] [cursor=pointer]:
            - /url: /metas
        - listitem [ref=e42]:
          - link "Salas" [ref=e43] [cursor=pointer]:
            - /url: /salas
      - generic [ref=e46]:
        - button "Recolher barra" [expanded] [ref=e47]: Recolher[
        - link "Ajustes" [ref=e50] [cursor=pointer]:
          - /url: /ajustes
        - button "Noite" [ref=e53]
    - button "Menu" [ref=e56]
    - navigation "Áreas e ajustes" [ref=e57]:
      - list [ref=e58]:
        - listitem [ref=e59]:
          - link "Dinheiro" [ref=e60] [cursor=pointer]:
            - /url: /dinheiro/contas
        - listitem [ref=e63]:
          - link "Tempo" [ref=e64] [cursor=pointer]:
            - /url: /tempo/agenda
        - listitem [ref=e67]:
          - link "Metas" [ref=e68] [cursor=pointer]:
            - /url: /metas
        - listitem [ref=e71]:
          - link "Salas" [ref=e72] [cursor=pointer]:
            - /url: /salas
        - listitem [ref=e75]:
          - link "Ajustes" [ref=e76] [cursor=pointer]:
            - /url: /ajustes
    - main [ref=e79]:
      - generic:
        - generic:
          - status
      - generic [ref=e80]:
        - paragraph [ref=e81]:
          - generic [ref=e82]:
            - text: Hoje · sábado, 24 de outubro
            - generic [ref=e83]: sáb, 24/10
            - text: · 05:45
          - generic "Céu limpo, leitura das 08:00" [ref=e84]:
            - generic [ref=e88]: Céu limpo · 24°
            - text: 24°
            - generic [ref=e89]: ", leitura das 08:00"
          - button "Anotar" [ref=e90]
        - heading "Hoje sobram 3 h 18." [level=1] [ref=e93]
        - paragraph [ref=e94]: Livre 4 h 43 · Planejado 1 h 25
      - region [ref=e95]:
        - heading "O dia" [level=2] [ref=e96]
        - generic [ref=e97]:
          - 'img "Céu às 05:45 no Rio de Janeiro: dia, sol 7° acima do horizonte, céu limpo. Sol nasce 05:13 e se põe 18:01." [ref=e98]'
          - img "Linha do dia, das 05:00 à 01:00. Agora 05:45. Janela das 08:00 às 18:00. 4 compromissos, listados em Agenda em lista." [ref=e172]:
            - generic [ref=e173]: Caminhada
            - generic [ref=e174]: Almoço com a família
            - generic [ref=e175]: Conserto do carro
            - generic [ref=e176]: Jogo do campeonato (TV)
            - generic [ref=e183]: agora 05:45
        - list [aria-hidden] [ref=e185]:
          - listitem [ref=e186]: "05"
          - listitem [ref=e187]: "07"
          - listitem [ref=e188]: "09"
          - listitem [ref=e189]: "11"
          - listitem [ref=e190]: "13"
          - listitem [ref=e191]: "15"
          - listitem [ref=e192]: "17"
          - listitem [ref=e193]: "19"
          - listitem [ref=e194]: "21"
          - listitem [ref=e195]: "23"
          - listitem [ref=e196]: "01"
        - generic [ref=e197]:
          - group [ref=e198]:
            - generic "Agenda em lista" [ref=e199]
          - group [ref=e200]:
            - generic "Céu de hoje" [ref=e201]
      - region [ref=e202]:
        - generic [ref=e203]:
          - heading "Caminhada às 09:00, em 3 h 15" [level=2] [ref=e204]
          - paragraph [ref=e205]: Depois ficam 1 h 15 livres para pagar a conta de luz e responder orçamento do eletricista.
      - generic [ref=e206]:
        - region [ref=e207]:
          - heading "Tarefas" [level=2] [ref=e208]
          - list [ref=e209]:
            - listitem [ref=e210]:
              - button "Pagar a conta de luz20 min" [ref=e211]
            - listitem [ref=e212]:
              - button "Responder orçamento do eletricista20 min" [ref=e213]
          - generic [ref=e214]:
            - paragraph [ref=e215]: Planejado 1 h 25 de 4 h 43 livres.
            - group [ref=e216]:
              - generic "Como calculamos" [ref=e217]
          - link "Ver todas as tarefas" [ref=e218] [cursor=pointer]:
            - /url: /tempo/tarefas
        - region [ref=e219]:
          - heading "Hábitos" [level=2] [ref=e220]
          - paragraph [ref=e221]: Nenhum hábito ainda.
          - link "Criar um hábito" [ref=e222] [cursor=pointer]:
            - /url: /tempo/habitos
        - generic [ref=e223]:
          - region [ref=e224]:
            - heading "Dinheiro" [level=2] [ref=e225]
            - paragraph [ref=e226]: Nenhuma fatura fecha ou vence nestes dias.
            - link "Ver o mês" [ref=e227] [cursor=pointer]:
              - /url: /mes/2026-10
          - region [ref=e228]:
            - heading "Salas" [level=2] [ref=e229]
            - list [ref=e230]:
              - listitem [ref=e231]:
                - link "Sem leitura do Reading Room ainda., Reading Room, Sala com erro. Abrir Salas" [ref=e232] [cursor=pointer]:
                  - /url: /salas
                  - generic [ref=e233]:
                    - text: Sem leitura do Reading Room ainda.
                    - generic [ref=e234]:
                      - generic [ref=e235]: ", Reading Room"
                      - generic [ref=e236]: ", Sala com erro"
                  - text: . Abrir Salas
              - listitem [ref=e239]:
                - link "Sem leitura do Gaming Room ainda., Gaming Room, Sala com erro. Abrir Salas" [ref=e240] [cursor=pointer]:
                  - /url: /salas
                  - generic [ref=e241]:
                    - text: Sem leitura do Gaming Room ainda.
                    - generic [ref=e242]:
                      - generic [ref=e243]: ", Gaming Room"
                      - generic [ref=e244]: ", Sala com erro"
                  - text: . Abrir Salas
      - status
  - navigation "Períodos" [ref=e247]:
    - list [ref=e248]:
      - listitem [ref=e249]:
        - link "Hoje" [ref=e250] [cursor=pointer]:
          - /url: /hoje
      - listitem [ref=e253]:
        - link "Semana" [ref=e254] [cursor=pointer]:
          - /url: /semana
      - listitem [ref=e257]:
        - link "Mês" [ref=e258] [cursor=pointer]:
          - /url: /mes
      - listitem [ref=e261]:
        - link "Ano" [ref=e262] [cursor=pointer]:
          - /url: /ano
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