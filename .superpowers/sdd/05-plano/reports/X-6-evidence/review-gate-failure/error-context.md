# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ajustes.spec.ts >> preferências persistem mesmo com localStorage bloqueado
- Location: e2e\ajustes.spec.ts:281:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/semana$/
Received string:  "http://127.0.0.1:8806/ajustes"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    13 × locator resolved to <html lang="pt-BR" data-nav="full" data-theme="dark" data-nav-side="left">…</html>
       - unexpected value "http://127.0.0.1:8806/ajustes"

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
  - button "Noite" [pressed]
- main:
  - status
  - button "Anotar"
  - paragraph: Ajustes
  - heading "Suas fontes estão reunidas aqui." [level=1]
  - navigation "Seções de Ajustes":
    - link "Integrações":
      - /url: "#integracoes"
    - link "Google":
      - /url: "#google"
    - link "Meu Pluggy":
      - /url: "#pluggy"
    - link "OKX":
      - /url: "#okx"
    - link "Cotações":
      - /url: "#cotacoes"
    - link "Last.fm":
      - /url: "#lastfm"
    - link "Claude (MCP)":
      - /url: "#mcp"
    - link "Revisão agendada":
      - /url: "#revisao-agendada"
    - link "Sugestão de categoria":
      - /url: "#sugestao-categoria"
    - link "Horários":
      - /url: "#horarios"
    - link "Pulseira":
      - /url: "#pulseira"
    - link "Aparência":
      - /url: "#geral"
    - link "Exportar":
      - /url: "#exportar"
    - link "Sobre":
      - /url: "#sobre"
  - region "Integrações":
    - heading "Integrações" [level=2]
    - region "Neste PC":
      - heading "Neste PC" [level=3]
      - list:
        - listitem:
          - link "B3":
            - /url: "#integration-b3"
        - listitem:
          - link "Conta internacional do Inter":
            - /url: "#integration-inter"
    - region "Na internet":
      - heading "Na internet" [level=3]
      - list:
        - listitem:
          - link "Google Agenda":
            - /url: "#integration-google"
        - listitem:
          - link "OKX":
            - /url: "#integration-okx"
        - listitem:
          - link "Cotações":
            - /url: "#integration-quotes"
        - listitem:
          - link "Pulseira":
            - /url: "#integration-band"
        - listitem:
          - link "Claude (MCP)":
            - /url: "#integration-mcp"
    - article "B3":
      - heading "B3" [level=3]
      - paragraph: Leitura concluída
      - paragraph: Por arquivo da Área do Investidor
      - paragraph: Posição de 23/10
      - paragraph: Última leitura em 23/10 às 08:38
      - link "Importar um arquivo da B3":
        - /url: /dinheiro/importar
    - article "Conta internacional do Inter":
      - heading "Conta internacional do Inter" [level=3]
      - paragraph: Nenhum arquivo importado
      - paragraph: Saldo informado à mão
      - paragraph: Posição sem dado
      - paragraph: Nenhuma leitura registrada
      - link "Importar um arquivo do Inter":
        - /url: /dinheiro/importar
    - article:
      - heading "Google Agenda" [level=3]
      - paragraph: Só leitura · agendas escolhidas em Ajustes
      - link "Ver a conexão com o Google":
        - /url: "#google"
    - article "OKX":
      - heading "OKX" [level=3]
      - paragraph: Nenhum arquivo importado
      - paragraph: Histórico por arquivo CSV · API só de leitura
      - paragraph: Nenhuma leitura registrada
      - link "Importar um arquivo da OKX":
        - /url: /dinheiro/importar
      - link "Conectar e atualizar a OKX":
        - /url: /ajustes#okx
    - article:
      - heading "Cotações" [level=3]
      - paragraph: Desligada
      - paragraph: Nenhuma leitura registrada
      - link "Ver as cotações":
        - /url: "#cotacoes"
    - article "Pulseira":
      - heading "Pulseira" [level=3]
      - paragraph: Nenhum arquivo importado
      - paragraph: Nenhuma leitura registrada
      - paragraph: Por arquivo do Gadgetbridge
      - link "Configurar a pulseira":
        - /url: /ajustes#pulseira
    - article "Claude (MCP)":
      - heading "Claude (MCP)" [level=3]
      - paragraph: Desligado
      - link "Ver o acesso do Claude":
        - /url: "#mcp"
  - region "Google Agenda":
    - heading "Google Agenda" [level=2]
    - paragraph: Eventos das agendas escolhidas, só para leitura.
    - paragraph: Crie o projeto no Google Cloud, ative a Google Calendar API e crie um cliente do tipo Desktop app. Publique o app como In production, sem pedir verificação. Depois, cole os dois dados abaixo.
    - text: Client ID
    - textbox "Client ID"
    - text: Client Secret
    - textbox "Client Secret"
    - paragraph: Os dois dados ficam no cofre do Windows, neste PC. Cole os dados do cliente criado no Google Cloud.
    - button "Salvar dados do Google"
    - region "Google Tasks":
      - heading "Google Tasks" [level=3]
      - paragraph: Traz as tarefas abertas do Google Tasks para cá. Nada muda no Google.
      - status: Nenhuma importação ainda
      - paragraph: Conecte o Google Agenda acima antes de ligar a importação.
  - region "Meu Pluggy":
    - heading "Meu Pluggy" [level=2]
    - paragraph: Fonte opcional. Os arquivos continuam disponíveis.
    - paragraph: Configure até 5 bancos nos primeiros 15 dias.
    - paragraph: Meu Pluggy desligado
    - term: Conexões
    - definition: 0 de 5 bancos
    - text: Client ID
    - textbox "Client ID"
    - text: Client Secret
    - textbox "Client Secret"
    - button "Salvar credenciais"
  - region "OKX":
    - heading "OKX" [level=2]
    - paragraph: Saldos de trading, funding e Earn, com atualização diária. Só leitura.
    - paragraph: OKX desconectada
    - text: Chave da API
    - textbox "Chave da API"
    - text: Segredo da API
    - textbox "Segredo da API"
    - text: Passphrase
    - textbox "Passphrase"
    - button "Conectar OKX"
    - paragraph: A chave, o segredo e a passphrase ficam no cofre do Windows. Depois de conectar, apague as linhas da OKX do .env. Se deixar de usar o app, apague a chave na OKX.
  - region "Cotações":
    - heading "Cotações" [level=2]
    - paragraph: Fechamento diário dos EUA e PTAX de venda. Chaves no cofre do Windows.
    - article:
      - heading "Alpha Vantage" [level=3]
      - paragraph: "Desligada: falta a chave do Alpha Vantage."
      - paragraph: Nenhuma leitura registrada
      - text: Chave do Alpha Vantage
      - textbox "Chave do Alpha Vantage"
      - paragraph: Nenhuma chave salva.
      - button "Salvar chave do Alpha Vantage" [disabled]
      - button "Usar o Alpha Vantage como reserva"
      - paragraph: Fonte de reserva desligada.
    - article:
      - heading "CoinGecko" [level=3]
      - paragraph: Desligada
      - paragraph: Nenhuma leitura registrada
      - paragraph: Sem chave.
      - paragraph: Só para moeda sem par na OKX. Powered by CoinGecko.
    - article:
      - heading "Banco Central · PTAX de venda" [level=3]
      - paragraph: Desligada
      - paragraph: Nenhuma leitura registrada
      - paragraph: Sem chave.
    - article:
      - heading "Tiingo" [level=3]
      - paragraph: "Desligada: falta a chave do Tiingo."
      - paragraph: Nenhuma leitura registrada
      - text: Chave do Tiingo
      - textbox "Chave do Tiingo"
      - paragraph: Nenhuma chave salva.
      - button "Salvar chave do Tiingo" [disabled]
    - paragraph: Sábado e domingo não têm pregão nem PTAX. Vale o último dia útil, sempre com a data.
    - button "Atualizar cotações"
    - status
    - region "CDI e inflação":
      - heading "CDI e inflação" [level=3]
      - paragraph: Banco Central, sem chave. Depois de ligada, a fonte é lida uma vez por dia.
      - article:
        - heading "CDI" [level=4]
        - paragraph: Desligada
        - paragraph: Nenhuma leitura registrada
      - article:
        - heading "IPCA" [level=4]
        - paragraph: Desligada
        - paragraph: Nenhuma leitura registrada
      - button "Ligar CDI e inflação"
      - status
  - region "Last.fm":
    - heading "Last.fm" [level=2]
    - paragraph: Mostra no Ano o que você mais ouviu. Só leitura, com a chave no cofre do Windows.
    - paragraph: Last.fm desconectado
    - text: Usuário do Last.fm
    - textbox "Usuário do Last.fm"
    - paragraph: "O nome que aparece no seu perfil do Last.fm: letras, números, _ ou -."
    - text: Chave da API do Last.fm
    - textbox "Chave da API do Last.fm"
    - paragraph: Crie a chave em last.fm/api/account/create, com a sua conta do Last.fm.
    - button "Conectar o Last.fm"
  - region "Claude (MCP)":
    - heading "Claude (MCP)" [level=2]
    - paragraph: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.
    - paragraph: Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
    - paragraph: Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.
    - heading "Deixar o Claude ler o TomorrowPath" [level=3]
    - button "Deixar o Claude ler o TomorrowPath Desligado": Desligado
  - region "Revisão agendada":
    - heading "Revisão agendada" [level=2]
    - paragraph: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
    - heading "Preparar as revisões da semana e do mês" [level=3]
    - button "Preparar as revisões da semana e do mês Desligado": Desligado
    - paragraph: Domingo às 08:00 para a semana; dia 1 às 08:00 para o mês. Se o PC estiver desligado ou dormindo nesse horário, a revisão é preparada uns 10 minutos depois de você ligar.
    - paragraph: Nenhuma revisão automática registrada.
    - status
  - region "Sugestão de categoria":
    - heading "Sugestão de categoria" [level=2]
    - paragraph: Um modelo rodando neste PC sugere a categoria de um lançamento sem regra. Só o texto do lançamento e os nomes das categorias vão para ele, e nada é guardado. Você escolhe se usa a sugestão.
    - paragraph: Desligada
    - paragraph: Para ligar, aponte o endereço local em TOMORROW_PATH_LOCAL_LLM_URL e o modelo em TOMORROW_PATH_LOCAL_LLM_MODEL.
  - region "Horários":
    - heading "Horários" [level=2]
    - paragraph: O que muda as contas do Hoje e da Semana.
    - heading "Janela do dia" [level=3]
    - paragraph: Sem janela de sono, estes horários definem o começo e o fim do dia.
    - paragraph: Hora em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.
    - group "Janela do dia":
      - text: Janela do dia Começa
      - textbox "Começa":
        - /placeholder: hh:mm
      - text: Termina
      - textbox "Termina":
        - /placeholder: hh:mm
    - button "Ajustar dia a dia · Janela do dia": Ajustar dia a dia
    - text: Margem do dia
    - combobox "Margem do dia":
      - option "20%"
      - option "30%" [selected]
      - option "40%"
    - heading "Cidade do céu" [level=3]
    - paragraph: Rio de Janeiro, RJ
    - heading "Janela de sono" [level=3]
    - paragraph: Acordar e dormir viram as pontas da linha do Hoje.
    - button "Janela de sono Desligada": Desligada
    - paragraph: Nada sobre sono aparece nem é pedido no Hoje.
    - button "Salvar horários"
    - status
  - region "Pulseira":
    - heading "Pulseira" [level=2]
    - paragraph: Entram a hora de deitar e a de acordar e, se você ligar, os passos e a frequência de repouso do dia. O registro manual vence a pulseira.
    - text: Pasta do Gadgetbridge
    - textbox "Pasta do Gadgetbridge"
    - paragraph: Caminho completo da pasta que o Syncthing espelha, como C:\Sync\Gadgetbridge-export.
    - heading "Passos e frequência cardíaca de repouso" [level=3]
    - button "Passos e frequência cardíaca de repouso Desligado": Desligado
    - paragraph: Desligado por padrão. É um número por dia, só na Semana e no Ano, sem meta nem alerta. Ao desligar, os números guardados são apagados.
    - button "Salvar pulseira"
    - paragraph: Nenhuma leitura registrada
    - button "Ler agora" [disabled]
    - status
  - region "Aparência":
    - heading "Aparência" [level=2]
    - heading "Tema" [level=3]
    - group "Tema":
      - text: Tema
      - button "Dia"
      - button "Noite" [pressed]
    - heading "Barra lateral" [level=3]
    - group "Barra lateral":
      - text: Barra lateral
      - button "Completa" [pressed]
      - button "Trilho"
      - button "Oculta"
    - paragraph: No celular, a navegação fica no alto e no pé da tela.
    - heading "Lado" [level=3]
    - group "Lado":
      - text: Lado
      - button "Esquerda" [pressed]
      - button "Direita"
    - heading "Teclado" [level=3]
    - paragraph: As teclas 1, 2 e 3 levam a Hoje, Semana e Mês. A tecla [ recolhe a barra. Nunca dentro de um campo de texto.
    - 'button "Atalho de uma tecla : ligado" [pressed]'
  - region "Reserva de emergência":
    - heading "Reserva de emergência" [level=2]
    - paragraph: O valor alvo aparece em Investimentos. Deixe vazio se ainda não definiu um valor.
    - text: Valor alvo em reais
    - textbox "Valor alvo em reais"
    - button "Salvar valor alvo"
    - status
  - region "Exportar":
    - heading "Exportar" [level=2]
    - paragraph: Baixe os dados em CSV ou Excel. Senhas e chaves não entram no arquivo.
    - group "Formato da exportação":
      - text: Formato da exportação
      - button "CSV" [pressed]
      - button "Excel"
    - button "Exportar dados"
    - status
  - region "Sobre":
    - heading "Sobre" [level=2]
    - paragraph: TomorrowPath
    - paragraph:
      - text: "Sol e lua:"
      - link "SunCalc (BSD-2)":
        - /url: /licenses/suncalc.txt
      - text: ", calculados neste aparelho."
    - group "Demonstração do céu":
      - heading "Demonstração do céu" [level=3]
      - paragraph: "Mostra o céu do Hoje em outra hora e com outro tempo, para ver como ele muda. Só o céu muda: a sobra e a agenda continuam as de agora. No uso normal, a hora é a do relógio e o tempo vem da previsão."
      - text: Hora
      - status: 08:40
      - slider "Hora": "520"
      - group "Tempo":
        - text: Tempo
        - button "Limpo" [pressed]
        - button "Nublado"
        - button "Chuva"
        - button "Neblina"
        - button "Sem previsão"
      - link "Ver no Hoje":
        - /url: /hoje?h=08:40&clima=limpo
  - button "Atualizar ajustes"
```

# Test source

```ts
  197 |   await expect(section.getByText("Nenhuma leitura registrada", { exact: true })).toHaveCount(0);
  198 |   await expect(section.locator('.ajustes__state use')).toHaveAttribute("href", "#i-ajustes");
  199 | });
  200 | 
  201 | test("OKX confirma a remoção do cofre e cancelar ou Esc preserva a conexão", async ({ page }, info) => {
  202 |   let deletes = 0;
  203 |   let state = { enabled: true, status: "ok", last_success_at: "2026-10-26T11:38:00Z", error_code: null, warnings: [] };
  204 |   await page.route("**/api/okx", route => route.fulfill({ json: state }));
  205 |   await page.route("**/api/okx/credentials", async route => {
  206 |     deletes++;
  207 |     state = { ...state, enabled: false, status: "desligada" };
  208 |     await route.fulfill({ json: state });
  209 |   });
  210 |   await page.goto("/ajustes#okx");
  211 |   const section = page.getByRole("region", { name: "OKX", exact: true });
  212 |   const opener = section.getByRole("button", { name: "Desconectar", exact: true });
  213 |   await expect(opener).toHaveClass(/button--secondary/);
  214 |   await opener.click();
  215 |   const dialog = page.getByRole("dialog", { name: "Desconectar a OKX?" });
  216 |   await expect(dialog).toBeVisible();
  217 |   await expect(dialog).toContainText("A chave sai do cofre deste PC; o histórico continua.");
  218 |   expect(deletes).toBe(0);
  219 |   await page.keyboard.press("Escape");
  220 |   await expect(opener).toBeFocused();
  221 |   await opener.click();
  222 |   await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  223 |   await expect(opener).toBeFocused();
  224 |   expect(deletes).toBe(0);
  225 |   await opener.click();
  226 |   for (const theme of ["Dia", "Noite"]) {
  227 |     // O tema é aplicado antes de reabrir, sem atravessar o foco modal.
  228 |     if (theme === "Noite") {
  229 |       await page.keyboard.press("Escape");
  230 |       await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
  231 |       await opener.click();
  232 |     }
  233 |     expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  234 |     await page.screenshot({ path: info.outputPath(`okx-confirmacao-${theme}.png`) });
  235 |   }
  236 |   await dialog.getByRole("button", { name: "Desconectar", exact: true }).click();
  237 |   await expect(section.getByLabel("Chave da API", { exact: true })).toBeFocused();
  238 |   expect(deletes).toBe(1);
  239 | });
  240 | 
  241 | test("OKX mostra desligada após 503 e permite tentar limpar o cofre depois de recarregar", async ({ page }) => {
  242 |   await page.addInitScript(() => {
  243 |     const fetch = window.fetch.bind(window);
  244 |     window.fetch = async (input, init) => {
  245 |       const response = await fetch(input, init);
  246 |       return response.headers.get("x-mock-status") === "503"
  247 |         ? new Response(await response.text(), { status: 503, headers: { "Content-Type": "application/json" } })
  248 |         : response;
  249 |     };
  250 |   });
  251 |   let state = { enabled: true, status: "ok", last_success_at: null, error_code: null as string | null, warnings: [] };
  252 |   let settingsReads = 0;
  253 |   await page.route("**/api/settings", async route => { settingsReads++; await route.fallback(); });
  254 |   await page.route("**/api/okx", route => route.fulfill({ json: state }));
  255 |   await page.route("**/api/okx/credentials", async route => {
  256 |     state = { ...state, enabled: false, status: "desligada", error_code: "okx_vault_cleanup" };
  257 |     await route.fulfill({ headers: { "x-mock-status": "503" }, json: { code: "okx_vault", message: "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo." } });
  258 |   });
  259 |   await page.goto("/ajustes#okx");
  260 |   const section = page.getByRole("region", { name: "OKX", exact: true });
  261 |   await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toBeVisible();
  262 |   const before = settingsReads;
  263 |   await section.getByRole("button", { name: "Desconectar", exact: true }).click();
  264 |   const dialog = page.getByRole("dialog", { name: "Desconectar a OKX?" });
  265 |   await dialog.getByRole("button", { name: "Desconectar", exact: true }).click();
  266 |   await expect(section.getByRole("alert").filter({ hasText: "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo." }).first()).toBeVisible();
  267 |   await expect(section.getByText("OKX desconectada", { exact: true })).toBeVisible();
  268 |   await expect(section.getByRole("button", { name: "Atualizar agora", exact: true })).toHaveCount(0);
  269 |   await expect.poll(() => settingsReads).toBeGreaterThan(before);
  270 |   await page.reload();
  271 |   await expect(section.getByRole("button", { name: "Tentar limpar de novo", exact: true })).toBeVisible();
  272 |   await page.route("**/api/okx/credentials", async route => {
  273 |     state = { ...state, error_code: null };
  274 |     await route.fulfill({ json: state });
  275 |   });
  276 |   await section.getByRole("button", { name: "Tentar limpar de novo", exact: true }).click();
  277 |   await expect(section.getByRole("button", { name: "Tentar limpar de novo", exact: true })).toHaveCount(0);
  278 |   await expect(section.getByLabel("Chave da API", { exact: true })).toBeFocused();
  279 | });
  280 | 
  281 | test("preferências persistem mesmo com localStorage bloqueado", async ({ page }) => {
  282 |   await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("bloqueado"); } }));
  283 |   await page.goto("/ajustes");
  284 |   const keys = page.getByRole("button", { name: "Atalho de uma tecla" });
  285 |   await keys.click();
  286 |   await expect(keys).toHaveAttribute("aria-pressed", "false");
  287 |   await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: "Noite", exact: true }).click();
  288 |   await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  289 |   await page.reload();
  290 |   await expect(keys).toHaveAttribute("aria-pressed", "false");
  291 |   await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  292 |   await page.keyboard.press("2");
  293 |   await expect(page).toHaveURL(/\/ajustes$/);
  294 |   await keys.click();
  295 |   await expect(keys).toHaveAttribute("aria-pressed", "true");
  296 |   await page.keyboard.press("2");
> 297 |   await expect(page).toHaveURL(/\/semana$/);
      |                      ^ Error: expect(page).toHaveURL(expected) failed
  298 | });
  299 | 
  300 | test("reserva usa centavos e exportação baixa o arquivo", async ({ page }) => {
  301 |   await page.goto("/ajustes");
  302 |   await page.getByLabel("Valor alvo em reais").fill("60.000,00");
  303 |   const saved = page.waitForRequest(r => r.url().endsWith("/api/settings") && r.method() === "PATCH");
  304 |   await page.getByRole("button", { name: "Salvar valor alvo" }).click();
  305 |   expect((await saved).postDataJSON().reserve_target_cents).toBe(6000000);
  306 |   await expect(page.getByRole("status").filter({ hasText: "Valor alvo salvo." })).toBeVisible();
  307 |   expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(["tp.keys", "tp.nav", "tp.navSide", "tp.theme"]);
  308 |   await page.reload();
  309 |   await expect(page.getByLabel("Valor alvo em reais")).toHaveValue("60.000,00");
  310 |   const download = page.waitForEvent("download");
  311 |   await page.getByRole("button", { name: "Exportar dados" }).click();
  312 |   expect((await download).suggestedFilename()).toBe("tomorrowpath.zip");
  313 | });
  314 | 
  315 | test("barra muda de lado, recolhe, oculta e recupera o foco", async ({ page }, info) => {
  316 |   test.skip(info.project.name === "celular", "Barra lateral só a partir de 720 px.");
  317 |   await page.goto("/ajustes");
  318 |   await page.getByRole("button", { name: "Direita", exact: true }).click();
  319 |   await expect(page.locator("html")).toHaveAttribute("data-nav-side", "right");
  320 |   const nav = page.getByRole("navigation", { name: "Navegação principal" });
  321 |   expect((await nav.boundingBox())!.x).toBeGreaterThan(1000);
  322 |   await page.getByRole("button", { name: "Recolher barra" }).click();
  323 |   await expect.poll(async () => (await nav.boundingBox())!.width).toBe(84);
  324 |   await page.getByRole("button", { name: "Ocultar barra" }).click();
  325 |   await expect(nav).toBeHidden();
  326 |   const menu = page.getByRole("button", { name: "Menu", exact: true });
  327 |   await expect(menu).toBeFocused();
  328 |   await menu.click();
  329 |   await expect(page.getByRole("button", { name: "Recolher barra" })).toBeFocused();
  330 |   await page.keyboard.press("[");
  331 |   await expect.poll(async () => (await nav.boundingBox())!.width).toBe(84);
  332 | });
  333 | 
  334 | test("trilho automático anuncia a barra recolhida em 768 px", async ({ page }, info) => {
  335 |   test.skip(info.project.name === "celular", "Trilho começa em 720 px.");
  336 |   await page.setViewportSize({ width: 768, height: 1024 });
  337 |   await page.goto("/ajustes");
  338 |   const collapse = page.getByRole("button", { name: "Ocultar barra" });
  339 |   await expect(collapse).toHaveAttribute("aria-expanded", "false");
  340 |   await collapse.click();
  341 |   await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeHidden();
  342 |   await page.getByRole("button", { name: "Menu", exact: true }).click();
  343 |   await expect(collapse).toBeFocused();
  344 | });
  345 | 
  346 | test("Pulseira abre pelo sumário, guarda a pasta e mostra o arquivo que não deu para ler", async ({ page }) => {
  347 |   let band = { folder: null as string | null, device_id: null as number | null, devices_seen: [] as number[], status: "desligada", last_success_at: null as string | null, last_error_code: null as string | null, unreadable_file_date: null as string | null, last_batch: null };
  348 |   await page.route("**/api/time/band**", async route => {
  349 |     const request = route.request();
  350 |     if (request.method() === "PUT") band = { ...band, ...request.postDataJSON(), status: "atrasada" };
  351 |     if (request.url().endsWith("/read")) band = { ...band, status: "erro", last_error_code: "invalid_response", unreadable_file_date: "2026-10-25" };
  352 |     await route.fulfill({ json: band });
  353 |   });
  354 |   await page.goto("/ajustes");
  355 |   await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Pulseira", exact: true }).click();
  356 |   await expect(page).toHaveURL(/#pulseira$/);
  357 |   await expect(page.getByRole("heading", { name: "Pulseira", level: 2 })).toBeVisible();
  358 |   await page.getByLabel("Pasta do Gadgetbridge").fill("C:/Sync/Gadgetbridge-export");
  359 |   const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  360 |   await page.getByRole("button", { name: "Salvar pulseira" }).click();
  361 |   expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: null });
  362 |   await page.getByRole("button", { name: "Ler agora" }).click();
  363 |   await expect(page.getByText("Não consegui ler o arquivo do Gadgetbridge de 25/10. As noites continuam pelo registro manual.")).toBeVisible();
  364 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  365 | });
  366 | 
  367 | for (const theme of ["Dia", "Noite"]) {
  368 |   test(`Ajustes tem fontes, datas, disponibilidade, axe e alvos de toque (${theme})`, async ({ page }, info) => {
  369 |     await page.goto("/ajustes");
  370 |     await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
  371 |     await expect(page.locator("html")).toHaveAttribute("data-theme", theme === "Dia" ? "light" : "dark");
  372 |     await expect(page.getByText("Posição de 23/10", { exact: true })).toBeVisible();
  373 |     await expect(page.getByText("Última leitura em 23/10 às 08:38", { exact: true })).toBeVisible();
  374 |     await expect(page.getByText("Ainda não disponível", { exact: true })).toHaveCount(0);
  375 |     await expect(page.locator("#integration-google").getByRole("link", { name: "Ver a conexão com o Google" })).toHaveAttribute("href", "#google");
  376 |     await expect(page.locator("#integration-mcp .ajustes__state")).toHaveText("Desligado");
  377 |     await expect(page.locator("#integration-quotes .ajustes__state")).toHaveText("Desligada");
  378 |     await expect(page.locator("#integration-band .ajustes__state")).not.toHaveText("Ainda não disponível");
  379 |     await expect(page.getByText("Histórico por arquivo CSV · API só de leitura", { exact: true })).toBeVisible();
  380 |     await expect(page.getByText("Demonstração do céu", { exact: true })).toBeVisible();
  381 |     expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  382 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  383 |     await page.evaluate(() => window.scrollTo(0, 0));
  384 |     await page.screenshot({ path: info.outputPath(`ajustes-${theme}.png`) });
  385 |     expect(await page.locator("main").innerText()).not.toMatch(/pede aten??o|com erro|\bfolga\b|\bmodo\b/i);
  386 |     if (info.project.name !== "celular") return;
  387 |     const small = await page.locator("main a, main button, main input, main select").evaluateAll(elements => elements.filter(el => {
  388 |       const r = el.getBoundingClientRect();
  389 |       return el.checkVisibility() && (r.width < 44 || r.height < 44);
  390 |     }).map(el => el.textContent));
  391 |     expect(small).toEqual([]);
  392 |     expect(await page.locator("main").innerText()).not.toMatch(/pede atenção|com erro|\bfolga\b|\bmodo\b/i);
  393 |   });
  394 | }
  395 | 
  396 | test("Cotações abre pelo sumário e salva a chave sem devolvê-la", async ({ page }, info) => {
  397 |   let quotes = { tiingo_configured: false, alpha_vantage_configured: false, fallback_enabled: false, sources: [
```