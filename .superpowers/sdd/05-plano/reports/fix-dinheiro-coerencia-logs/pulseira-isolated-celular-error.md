# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ajustes.spec.ts >> Pulseira: no estado de erro o ícone fica na linha do texto
- Location: e2e\ajustes.spec.ts:489:1

# Error details

```
Error: expect(received).toBeLessThan(expected)

Expected: < 8273.9375
Received:   10505.9375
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
        - paragraph [ref=e34]: Ajustes
        - heading "Suas fontes estão reunidas aqui." [level=1] [ref=e35]
      - generic [ref=e36]:
        - navigation "Seções de Ajustes" [ref=e37]:
          - link "Integrações" [ref=e38] [cursor=pointer]:
            - /url: "#integracoes"
          - link "Meu Pluggy" [ref=e39] [cursor=pointer]:
            - /url: "#pluggy"
          - link "OKX" [ref=e40] [cursor=pointer]:
            - /url: "#okx"
          - link "Cotações" [ref=e41] [cursor=pointer]:
            - /url: "#cotacoes"
          - link "Last.fm" [ref=e42] [cursor=pointer]:
            - /url: "#lastfm"
          - link "Claude (MCP)" [ref=e43] [cursor=pointer]:
            - /url: "#mcp"
          - link "Revisão agendada" [ref=e44] [cursor=pointer]:
            - /url: "#revisao-agendada"
          - link "Sugestão de categoria" [ref=e45] [cursor=pointer]:
            - /url: "#sugestao-categoria"
          - link "Horários" [ref=e46] [cursor=pointer]:
            - /url: "#horarios"
          - link "Pulseira" [ref=e47] [cursor=pointer]:
            - /url: "#pulseira"
          - link "Aparência" [ref=e48] [cursor=pointer]:
            - /url: "#geral"
          - link "Exportar" [ref=e49] [cursor=pointer]:
            - /url: "#exportar"
          - link "Sobre" [ref=e50] [cursor=pointer]:
            - /url: "#sobre"
        - generic [ref=e51]:
          - region [ref=e52]:
            - heading "Integrações" [level=2] [ref=e53]
            - generic [ref=e54]:
              - region "Neste PC" [ref=e55]:
                - heading "Neste PC" [level=3] [ref=e56]
                - list [ref=e57]:
                  - listitem [ref=e58]:
                    - link "B3" [ref=e59] [cursor=pointer]:
                      - /url: "#integration-b3"
                  - listitem [ref=e60]:
                    - link "Conta internacional do Inter" [ref=e61] [cursor=pointer]:
                      - /url: "#integration-inter"
              - region "Na internet" [ref=e62]:
                - heading "Na internet" [level=3] [ref=e63]
                - list [ref=e64]:
                  - listitem [ref=e65]:
                    - link "Google Agenda" [ref=e66] [cursor=pointer]:
                      - /url: "#integration-google"
                  - listitem [ref=e67]:
                    - link "OKX" [ref=e68] [cursor=pointer]:
                      - /url: "#integration-okx"
                  - listitem [ref=e69]:
                    - link "Cotações" [ref=e70] [cursor=pointer]:
                      - /url: "#integration-quotes"
                  - listitem [ref=e71]:
                    - link "Pulseira" [ref=e72] [cursor=pointer]:
                      - /url: "#integration-band"
                  - listitem [ref=e73]:
                    - link "Claude (MCP)" [ref=e74] [cursor=pointer]:
                      - /url: "#integration-mcp"
            - article [ref=e75]:
              - heading "B3" [level=3] [ref=e76]
              - paragraph [ref=e77]: Leitura concluída
              - paragraph [ref=e80]: Por arquivo da Área do Investidor
              - paragraph [ref=e81]: Posição de 23/10
              - paragraph [ref=e82]: Última leitura em 23/10 às 08:38
              - link "Importar um arquivo da B3" [ref=e83] [cursor=pointer]:
                - /url: /dinheiro/importar
            - article [ref=e84]:
              - heading "Conta internacional do Inter" [level=3] [ref=e85]
              - paragraph [ref=e86]: Nenhum arquivo importado
              - paragraph [ref=e89]: Saldo informado à mão
              - paragraph [ref=e90]: Posição sem dado
              - paragraph [ref=e91]: Nenhuma leitura registrada
              - link "Importar um arquivo do Inter" [ref=e92] [cursor=pointer]:
                - /url: /dinheiro/importar
            - article [ref=e93]:
              - heading "Google Agenda" [level=3] [ref=e94]
              - paragraph [ref=e95]: Ainda não disponível
              - paragraph [ref=e98]: Nenhuma leitura registrada
            - article [ref=e99]:
              - heading "OKX" [level=3] [ref=e100]
              - paragraph [ref=e101]: Nenhum arquivo importado
              - paragraph [ref=e104]: Histórico por arquivo CSV · API só de leitura
              - paragraph [ref=e105]: Nenhuma leitura registrada
              - link "Importar um arquivo da OKX" [ref=e106] [cursor=pointer]:
                - /url: /dinheiro/importar
              - link "Conectar e atualizar a OKX" [ref=e107] [cursor=pointer]:
                - /url: /ajustes#okx
            - article [ref=e108]:
              - heading "Cotações" [level=3] [ref=e109]
              - paragraph [ref=e110]: Desligada
              - paragraph [ref=e113]: Nenhuma leitura registrada
              - link "Ver as cotações" [ref=e114] [cursor=pointer]:
                - /url: "#cotacoes"
            - article [ref=e115]:
              - heading "Pulseira" [level=3] [ref=e116]
              - paragraph [ref=e117]: Nenhum arquivo importado
              - paragraph [ref=e120]: Nenhuma leitura registrada
              - paragraph [ref=e121]: Por arquivo do Gadgetbridge
              - link "Configurar a pulseira" [ref=e122] [cursor=pointer]:
                - /url: /ajustes#pulseira
            - article [ref=e123]:
              - heading "Claude (MCP)" [level=3] [ref=e124]
              - paragraph [ref=e125]: Desligado
              - link "Ver o acesso do Claude" [ref=e128] [cursor=pointer]:
                - /url: "#mcp"
          - region [ref=e129]:
            - heading "Meu Pluggy" [level=2] [ref=e130]
            - paragraph [ref=e131]: Fonte opcional. Os arquivos continuam disponíveis.
            - paragraph [ref=e132]: Configure até 5 bancos nos primeiros 15 dias.
            - paragraph [ref=e133]: Meu Pluggy desligado
            - generic [ref=e136]:
              - term [ref=e137]: Conexões
              - definition [ref=e138]: 0 de 5 bancos
            - generic [ref=e139]:
              - generic [ref=e140]: Client ID
              - textbox "Client ID" [ref=e141]
              - generic [ref=e142]: Client Secret
              - textbox "Client Secret" [ref=e143]
              - button "Salvar credenciais" [ref=e144] [cursor=pointer]
          - region [ref=e145]:
            - heading "OKX" [level=2] [ref=e146]
            - paragraph [ref=e147]: Saldos de trading, funding e Earn, com atualização diária. Só leitura.
            - paragraph [ref=e148]: OKX desconectada
            - generic [ref=e151]:
              - generic [ref=e152]:
                - text: Chave da API
                - textbox "Chave da API" [ref=e153]
              - generic [ref=e154]:
                - text: Segredo da API
                - textbox "Segredo da API" [ref=e155]
              - generic [ref=e156]:
                - text: Passphrase
                - textbox "Passphrase" [ref=e157]
              - button "Conectar OKX" [ref=e158] [cursor=pointer]
            - paragraph [ref=e159]: A chave, o segredo e a passphrase ficam no cofre do Windows. Depois de conectar, apague as linhas da OKX do .env. Se deixar de usar o app, apague a chave na OKX.
          - region [ref=e160]:
            - heading "Cotações" [level=2] [ref=e161]
            - paragraph [ref=e162]: Fechamento diário dos EUA e PTAX de venda. Chaves no cofre do Windows.
            - article [ref=e163]:
              - heading "Alpha Vantage" [level=3] [ref=e164]
              - paragraph [ref=e165]: "Desligada: falta a chave do Alpha Vantage."
              - paragraph [ref=e168]: Nenhuma leitura registrada
              - generic [ref=e169]:
                - generic [ref=e170]: Chave do Alpha Vantage
                - textbox "Chave do Alpha Vantage" [ref=e171]
                - paragraph [ref=e172]: Nenhuma chave salva.
                - button "Salvar chave do Alpha Vantage" [disabled] [ref=e173]
              - button "Usar o Alpha Vantage como reserva" [ref=e174] [cursor=pointer]
              - paragraph [ref=e175]: Fonte de reserva desligada.
            - article [ref=e176]:
              - heading "CoinGecko" [level=3] [ref=e177]
              - paragraph [ref=e178]: Desligada
              - paragraph [ref=e181]: Nenhuma leitura registrada
              - paragraph [ref=e182]: Sem chave.
              - paragraph [ref=e183]: Só para moeda sem par na OKX. Powered by CoinGecko.
            - article [ref=e184]:
              - heading "Banco Central · PTAX de venda" [level=3] [ref=e185]
              - paragraph [ref=e186]: Desligada
              - paragraph [ref=e189]: Nenhuma leitura registrada
              - paragraph [ref=e190]: Sem chave.
            - article [ref=e191]:
              - heading "Tiingo" [level=3] [ref=e192]
              - paragraph [ref=e193]: "Desligada: falta a chave do Tiingo."
              - paragraph [ref=e196]: Nenhuma leitura registrada
              - generic [ref=e197]:
                - generic [ref=e198]: Chave do Tiingo
                - textbox "Chave do Tiingo" [ref=e199]
                - paragraph [ref=e200]: Nenhuma chave salva.
                - button "Salvar chave do Tiingo" [disabled] [ref=e201]
            - paragraph [ref=e202]: Sábado e domingo não têm pregão nem PTAX. Vale o último dia útil, sempre com a data.
            - button "Atualizar cotações" [ref=e204] [cursor=pointer]
            - status
            - region [ref=e205]:
              - heading "CDI e inflação" [level=3] [ref=e206]
              - paragraph [ref=e207]: Banco Central, sem chave. Depois de ligada, a fonte é lida uma vez por dia.
              - article [ref=e208]:
                - heading "CDI" [level=4] [ref=e209]
                - paragraph [ref=e210]: Desligada
                - paragraph [ref=e213]: Nenhuma leitura registrada
              - article [ref=e214]:
                - heading "IPCA" [level=4] [ref=e215]
                - paragraph [ref=e216]: Desligada
                - paragraph [ref=e219]: Nenhuma leitura registrada
              - button "Ligar CDI e inflação" [ref=e221] [cursor=pointer]
              - status
          - region [ref=e222]:
            - heading "Last.fm" [level=2] [ref=e223]
            - paragraph [ref=e224]: Mostra no Ano o que você mais ouviu. Só leitura, com a chave no cofre do Windows.
            - paragraph [ref=e225]: Last.fm desconectado
            - generic [ref=e228]:
              - generic [ref=e229]: Usuário do Last.fm
              - textbox "Usuário do Last.fm" [ref=e230]
              - paragraph [ref=e231]: "O nome que aparece no seu perfil do Last.fm: letras, números, _ ou -."
              - generic [ref=e232]: Chave da API do Last.fm
              - textbox "Chave da API do Last.fm" [ref=e233]
              - paragraph [ref=e234]: Crie a chave em last.fm/api/account/create, com a sua conta do Last.fm.
              - button "Conectar o Last.fm" [ref=e235] [cursor=pointer]
          - region [ref=e236]:
            - heading "Claude (MCP)" [level=2] [ref=e237]
            - paragraph [ref=e238]: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.
            - paragraph [ref=e239]: Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
            - paragraph [ref=e240]: Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.
            - generic [ref=e241]:
              - heading "Deixar o Claude ler o TomorrowPath" [level=3] [ref=e242]
              - button "Deixar o Claude ler o TomorrowPath Desligado" [ref=e243] [cursor=pointer]:
                - generic [ref=e245]: Desligado
          - region [ref=e246]:
            - heading "Revisão agendada" [level=2] [ref=e247]
            - paragraph [ref=e248]: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
            - generic [ref=e249]:
              - heading "Preparar as revisões da semana e do mês" [level=3] [ref=e250]
              - button "Preparar as revisões da semana e do mês Desligado" [ref=e251] [cursor=pointer]:
                - generic [ref=e253]: Desligado
            - paragraph [ref=e254]: Domingo às 08:00 para a semana; dia 1 às 08:00 para o mês. Se o PC estiver desligado ou dormindo nesse horário, a revisão é preparada uns 10 minutos depois de você ligar.
            - paragraph [ref=e255]: Nenhuma revisão automática registrada.
            - status
          - region [ref=e256]:
            - heading "Sugestão de categoria" [level=2] [ref=e257]
            - paragraph [ref=e258]: Um modelo rodando neste PC sugere a categoria de um lançamento sem regra. Só o texto do lançamento e os nomes das categorias vão para ele, e nada é guardado. Você escolhe se usa a sugestão.
            - generic [ref=e259]:
              - paragraph [ref=e260]: Desligada
              - paragraph [ref=e263]: Para ligar, aponte o endereço local em TOMORROW_PATH_LOCAL_LLM_URL e o modelo em TOMORROW_PATH_LOCAL_LLM_MODEL.
          - region [ref=e264]:
            - heading "Horários" [level=2] [ref=e265]
            - paragraph [ref=e266]: O que muda as contas do Hoje e da Semana.
            - generic [ref=e267]:
              - generic [ref=e268]:
                - heading "Janela do dia" [level=3] [ref=e269]
                - paragraph [ref=e270]: Sem janela de sono, estes horários definem o começo e o fim do dia.
                - paragraph [ref=e271]: Hora em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.
                - generic [ref=e272]:
                  - generic [ref=e274]:
                    - group "Janela do dia" [ref=e275]:
                      - generic [ref=e277]:
                        - generic [ref=e278]: Começa
                        - textbox "Começa" [ref=e279]:
                          - /placeholder: hh:mm
                      - generic [ref=e280]:
                        - generic [ref=e281]: Termina
                        - textbox "Termina" [ref=e282]:
                          - /placeholder: hh:mm
                    - button "Ajustar dia a dia · Janela do dia" [ref=e283] [cursor=pointer]: Ajustar dia a dia
                  - generic [ref=e284]:
                    - generic [ref=e285]: Margem do dia
                    - combobox "Margem do dia" [ref=e286]:
                      - option "20%"
                      - option "30%" [selected]
                      - option "40%"
              - generic [ref=e287]:
                - heading "Cidade do céu" [level=3] [ref=e288]
                - paragraph [ref=e289]: Rio de Janeiro, RJ
              - generic [ref=e290]:
                - heading "Janela de sono" [level=3] [ref=e291]
                - paragraph [ref=e292]: Acordar e dormir viram as pontas da linha do Hoje.
                - button "Janela de sono Desligada" [ref=e293] [cursor=pointer]:
                  - generic [ref=e295]: Desligada
                - paragraph [ref=e296]: Nada sobre sono aparece nem é pedido no Hoje.
              - button "Salvar horários" [ref=e297] [cursor=pointer]
              - status
          - region [ref=e298]:
            - heading "Pulseira" [level=2] [ref=e299]
            - paragraph [ref=e300]: Entram a hora de deitar e a de acordar e, se você ligar, os passos e a frequência de repouso do dia. O registro manual vence a pulseira.
            - generic [ref=e301]:
              - generic [ref=e302]: Pasta do Gadgetbridge
              - textbox "Pasta do Gadgetbridge" [ref=e303]: C:/Sync/Gadgetbridge-export
              - paragraph [ref=e304]: Caminho completo da pasta que o Syncthing espelha, como C:\Sync\Gadgetbridge-export.
              - generic [ref=e305]:
                - heading "Passos e frequência cardíaca de repouso" [level=3] [ref=e306]
                - button "Passos e frequência cardíaca de repouso Desligado" [ref=e307] [cursor=pointer]:
                  - generic [ref=e309]: Desligado
              - paragraph [ref=e310]: Desligado por padrão. É um número por dia, só na Semana e no Ano, sem meta nem alerta. Ao desligar, os números guardados são apagados.
              - button "Salvar pulseira" [ref=e311] [cursor=pointer]
            - paragraph [ref=e312]:
              - generic [ref=e315]: Não consegui ler o arquivo do Gadgetbridge de 25/10. As noites continuam pelo registro manual.
            - paragraph [ref=e316]: Última leitura em 26/10 às 08:00
            - generic [ref=e317]:
              - button "Ler agora" [ref=e318] [cursor=pointer]
              - button "Desfazer a última leitura (2 noites)" [ref=e319] [cursor=pointer]
            - status
          - region [ref=e320]:
            - heading "Aparência" [level=2] [ref=e321]
            - generic [ref=e322]:
              - heading "Tema" [level=3] [ref=e323]
              - group "Tema" [ref=e324]:
                - button "Dia" [pressed] [ref=e326] [cursor=pointer]
                - button "Noite" [ref=e327] [cursor=pointer]
            - generic [ref=e328]:
              - heading "Barra lateral" [level=3] [ref=e329]
              - group "Barra lateral" [ref=e330]:
                - button "Completa" [pressed] [ref=e332] [cursor=pointer]
                - button "Trilho" [ref=e333] [cursor=pointer]
                - button "Oculta" [ref=e334] [cursor=pointer]
              - paragraph [ref=e335]: No celular, a navegação fica no alto e no pé da tela.
            - generic [ref=e336]:
              - heading "Lado" [level=3] [ref=e337]
              - group "Lado" [ref=e338]:
                - button "Esquerda" [pressed] [ref=e340] [cursor=pointer]
                - button "Direita" [ref=e341] [cursor=pointer]
            - generic [ref=e342]:
              - heading "Teclado" [level=3] [ref=e343]
              - paragraph [ref=e344]: As teclas 1, 2 e 3 levam a Hoje, Semana e Mês. A tecla [ recolhe a barra. Nunca dentro de um campo de texto.
              - 'button "Atalho de uma tecla : ligado" [pressed] [ref=e345] [cursor=pointer]':
                - text: Atalho de uma tecla
                - generic [aria-hidden] [ref=e346]: ": ligado"
          - region [ref=e347]:
            - heading "Reserva de emergência" [level=2] [ref=e348]
            - paragraph [ref=e349]: O valor alvo aparece em Investimentos. Deixe vazio se ainda não definiu um valor.
            - generic [ref=e350]:
              - generic [ref=e351]: Valor alvo em reais
              - textbox "Valor alvo em reais" [ref=e352]
              - button "Salvar valor alvo" [ref=e353] [cursor=pointer]
              - status
          - region [ref=e354]:
            - heading "Exportar" [level=2] [ref=e355]
            - paragraph [ref=e356]: Baixe os dados em CSV ou Excel. Senhas e chaves não entram no arquivo.
            - group "Formato da exportação" [ref=e357]:
              - button "CSV" [pressed] [ref=e359] [cursor=pointer]
              - button "Excel" [ref=e360] [cursor=pointer]
            - button "Exportar dados" [ref=e361] [cursor=pointer]
            - status
          - region [ref=e362]:
            - heading "Sobre" [level=2] [ref=e363]
            - paragraph [ref=e364]: TomorrowPath
            - paragraph [ref=e365]:
              - text: "Sol e lua:"
              - link "SunCalc (BSD-2)" [ref=e366] [cursor=pointer]:
                - /url: /licenses/suncalc.txt
              - text: ", calculados neste aparelho."
            - group [ref=e367]:
              - heading "Demonstração do céu" [level=3] [ref=e368]
              - paragraph [ref=e369]: "Mostra o céu do Hoje em outra hora e com outro tempo, para ver como ele muda. Só o céu muda: a sobra e a agenda continuam as de agora. No uso normal, a hora é a do relógio e o tempo vem da previsão."
              - generic [ref=e370]:
                - generic [ref=e371]:
                  - generic [ref=e372]: Hora
                  - status [ref=e373]: 08:40
                - slider "Hora" [ref=e374]: "520"
              - group "Tempo" [ref=e375]:
                - button "Limpo" [pressed] [ref=e377] [cursor=pointer]
                - button "Nublado" [ref=e378] [cursor=pointer]
                - button "Chuva" [ref=e379] [cursor=pointer]
                - button "Neblina" [ref=e380] [cursor=pointer]
                - button "Sem previsão" [ref=e381] [cursor=pointer]
              - link "Ver no Hoje" [ref=e383] [cursor=pointer]:
                - /url: /hoje?h=08:40&clima=limpo
          - button "Atualizar ajustes" [ref=e386] [cursor=pointer]
  - navigation "Períodos" [ref=e387]:
    - list [ref=e388]:
      - listitem [ref=e389]:
        - link "Hoje" [ref=e390] [cursor=pointer]:
          - /url: /hoje
      - listitem [ref=e393]:
        - link "Semana" [ref=e394] [cursor=pointer]:
          - /url: /semana
      - listitem [ref=e397]:
        - link "Mês" [ref=e398] [cursor=pointer]:
          - /url: /mes
      - listitem [ref=e401]:
        - link "Ano" [ref=e402] [cursor=pointer]:
          - /url: /ano
```

# Test source

```ts
  394 | }
  395 | 
  396 | test("Cotações abre pelo sumário e salva a chave sem devolvê-la", async ({ page }, info) => {
  397 |   let quotes = { tiingo_configured: false, alpha_vantage_configured: false, fallback_enabled: false, sources: [
  398 |     { name: "tiingo", status: "atrasada", last_success_at: "2026-10-23T11:38:00Z", last_error_code: "unavailable", detail: null },
  399 |     { name: "ptax", status: "ok", last_success_at: "2026-10-23T11:38:00Z", last_error_code: null, detail: null },
  400 |     { name: "alpha_vantage", status: "desligada", last_success_at: null, last_error_code: null, detail: null },
  401 |   ] };
  402 |   await page.route("**/api/quotes", route => route.fulfill({ json: quotes }));
  403 |   await page.route("**/api/quotes/keys/tiingo", async route => {
  404 |     expect(route.request().method()).toBe("PUT");
  405 |     expect(route.request().postDataJSON()).toEqual({ key: "chave-ficticia-cotacoes" });
  406 |     quotes = { ...quotes, tiingo_configured: true };
  407 |     await route.fulfill({ json: quotes });
  408 |   });
  409 |   await page.goto("/ajustes");
  410 |   await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Cotações", exact: true }).click();
  411 |   await expect(page).toHaveURL(/#cotacoes$/);
  412 |   const section = page.locator("#cotacoes");
  413 |   await expect(section.getByRole("heading", { name: "Cotações", exact: true })).toBeVisible();
  414 |   await expect(section.getByText("Desligada: falta a chave do Tiingo.", { exact: true })).toBeVisible();
  415 |   await section.getByLabel("Chave do Tiingo", { exact: true }).fill("chave-ficticia-cotacoes");
  416 |   await section.getByRole("button", { name: "Salvar chave do Tiingo", exact: true }).click();
  417 |   await expect(section.getByLabel("Chave do Tiingo", { exact: true })).toHaveValue("");
  418 |   await expect(section.getByRole("button", { name: "Remover chave do Tiingo", exact: true })).toBeVisible();
  419 |   await expect(section.getByText("Sem atualização desde 23/10")).toBeVisible();
  420 |   await expect(section.getByRole("button", { name: "Usar o Alpha Vantage como reserva", exact: true })).toHaveAttribute("aria-pressed", "false");
  421 |   await page.route("**/api/quotes/keys/alpha_vantage", route => route.fulfill({ json: null }));
  422 |   await section.getByLabel("Chave do Alpha Vantage", { exact: true }).fill("chave-ficticia-reserva");
  423 |   await section.getByRole("button", { name: "Salvar chave do Alpha Vantage", exact: true }).click();
  424 |   await expect(section.getByRole("alert")).toHaveText("Não foi possível salvar a chave do Alpha Vantage. Tente de novo.");
  425 |   await expect(section.getByLabel("Chave do Alpha Vantage", { exact: true })).toHaveValue("chave-ficticia-reserva");
  426 |   expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  427 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  428 |   await section.screenshot({ path: info.outputPath("cotacoes.png") });
  429 | });
  430 | 
  431 | type BandMock = { folder: string | null; device_id: number | null; devices_seen: number[]; status: string; last_success_at: string | null; last_error_code: string | null; unreadable_file_date: string | null; last_night_date: string | null; daily_metrics_enabled: boolean; last_batch: { id: number; night_count: number; created_at: string } | null };
  432 | const bandMock = (extra: Partial<BandMock> = {}): BandMock => ({
  433 |   folder: "C:/Sync/Gadgetbridge-export", device_id: null, devices_seen: [], status: "ok", last_success_at: "2026-10-26T11:00:00Z", last_error_code: null,
  434 |   unreadable_file_date: null, last_night_date: "2026-10-26", daily_metrics_enabled: false, last_batch: { id: 1, night_count: 2, created_at: "2026-10-26T11:00:00Z" }, ...extra,
  435 | });
  436 | async function openPulseira(page: import("@playwright/test").Page, initial: BandMock, handle?: (method: string, url: string, body: unknown) => { status?: number; json: unknown } | undefined) {
  437 |   let band = initial;
  438 |   await page.route("**/api/time/band**", async route => {
  439 |     const request = route.request();
  440 |     const reply = handle?.(request.method(), request.url(), request.postDataJSON?.() ?? null);
  441 |     if (reply?.status && reply.status >= 400) return route.fulfill({ status: reply.status, json: reply.json });
  442 |     if (reply) band = reply.json as BandMock;
  443 |     await route.fulfill({ json: band });
  444 |   });
  445 |   await page.goto("/ajustes#pulseira");
  446 |   await expect(page.getByRole("heading", { name: "Pulseira", level: 2 })).toBeVisible();
  447 | }
  448 | 
  449 | test("Pulseira só pede o aparelho quando o arquivo tem mais de um, sem termo interno", async ({ page }) => {
  450 |   await openPulseira(page, bandMock({ devices_seen: [3, 7] }), (method, _url, body) => method === "PUT" ? { json: bandMock({ devices_seen: [3, 7], ...(body as object) }) } : undefined);
  451 |   await expect(page.getByText("device_id")).toHaveCount(0);
  452 |   const group = page.getByRole("group", { name: "Qual aparelho usar" });
  453 |   await expect(group).toBeVisible();
  454 |   await group.getByRole("radio", { name: "Aparelho 7" }).check();
  455 |   const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  456 |   await page.getByRole("button", { name: "Salvar pulseira" }).click();
  457 |   expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 7 });
  458 | });
  459 | 
  460 | test("Pulseira: passos e frequência começam desligados e só ligam ao salvar", async ({ page }) => {
  461 |   await openPulseira(page, bandMock({ devices_seen: [1], device_id: 1 }), (method, _url, body) => method === "PUT" ? { json: bandMock({ devices_seen: [1], device_id: 1, ...(body as object) }) } : undefined);
  462 |   const metrics = page.getByRole("button", { name: /Passos e frequência cardíaca de repouso/ });
  463 |   await expect(metrics).toHaveAttribute("aria-pressed", "false");
  464 |   await metrics.click();
  465 |   const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  466 |   await page.getByRole("button", { name: "Salvar pulseira" }).click();
  467 |   expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 1, daily_metrics_enabled: true });
  468 |   await expect(metrics).toHaveAttribute("aria-pressed", "true");
  469 | });
  470 | 
  471 | test("Pulseira com um aparelho só não mostra a escolha e guarda o aparelho que já tinha", async ({ page }) => {
  472 |   await openPulseira(page, bandMock({ devices_seen: [3], device_id: 3 }));
  473 |   await expect(page.getByRole("group", { name: "Qual aparelho usar" })).toHaveCount(0);
  474 |   await expect(page.getByLabel(/aparelho/i)).toHaveCount(0);
  475 |   const saved = page.waitForRequest(r => r.url().endsWith("/api/time/band") && r.method() === "PUT");
  476 |   await page.getByRole("button", { name: "Salvar pulseira" }).click();
  477 |   expect((await saved).postDataJSON()).toEqual({ folder: "C:/Sync/Gadgetbridge-export", device_id: 3 });
  478 | });
  479 | 
  480 | test("Pulseira: no desktop, Ler agora e Desfazer têm tamanho de botão, não de barra", async ({ page }) => {
  481 |   test.skip((page.viewportSize()?.width ?? 0) < 1000, "No celular a largura cheia é a regra.");
  482 |   await openPulseira(page, bandMock());
  483 |   for (const name of [/^Ler agora$/, /^Desfazer a última leitura/]) {
  484 |     const box = await page.getByRole("button", { name }).boundingBox();
  485 |     expect(box!.width).toBeLessThan(400);
  486 |   }
  487 | });
  488 | 
  489 | test("Pulseira: no estado de erro o ícone fica na linha do texto", async ({ page }) => {
  490 |   await openPulseira(page, bandMock({ status: "erro", last_error_code: "invalid_response", unreadable_file_date: "2026-10-25" }));
  491 |   const state = page.locator(".ajustes__state").filter({ hasText: "Não consegui ler o arquivo do Gadgetbridge de 25/10." });
  492 |   const icon = await state.locator("svg.icon").boundingBox();
  493 |   const text = await state.locator("span").first().boundingBox();
> 494 |   expect(text!.y).toBeLessThan(icon!.y + icon!.height);
      |                   ^ Error: expect(received).toBeLessThan(expected)
  495 |   expect(text!.x).toBeGreaterThan(icon!.x);
  496 | });
  497 | 
  498 | test("Pulseira diz o que a leitura trouxe e avisa quando a última noite tem três dias ou mais", async ({ page }) => {
  499 |   await openPulseira(page, bandMock({ last_night_date: "2026-10-22" }), (method, url) => {
  500 |     if (method === "POST" && url.endsWith("/read")) {
  501 |       return { json: bandMock({ last_night_date: "2026-10-22", last_batch: { id: 2, night_count: 2, created_at: "2026-10-26T12:00:00Z" } }) };
  502 |     }
  503 |     return undefined;
  504 |   });
  505 |   await expect(page.getByText("Nenhuma noite nova desde 22/10.")).toBeVisible();
  506 |   await page.getByRole("button", { name: "Ler agora" }).click();
  507 |   await expect(page.getByRole("status").filter({ hasText: "2 noites novas." })).toBeVisible();
  508 |   await page.getByRole("button", { name: "Ler agora" }).click();
  509 |   await expect(page.getByRole("status").filter({ hasText: "Nenhuma noite nova." })).toBeVisible();
  510 | });
  511 | 
  512 | test("Claude MCP abre pelo sumário e só liga por escolha explícita", async ({ page }, testInfo) => {
  513 |   await page.goto("/ajustes");
  514 |   await page.getByRole("navigation", { name: "Seções de Ajustes" }).getByRole("link", { name: "Claude (MCP)" }).click();
  515 |   const section = page.getByRole("region", { name: "Claude (MCP)", exact: true });
  516 |   await expect(section).toBeVisible();
  517 |   const toggle = section.getByRole("button", { name: "Deixar o Claude ler o TomorrowPath" });
  518 |   await expect(toggle).toHaveAttribute("aria-pressed", "false");
  519 |   await expect(section.getByLabel("Configurar no Claude Code")).toHaveCount(0);
  520 |   await expect(section).toContainText("Ligue só se quiser isso.");
  521 |   await toggle.click();
  522 |   await expect(toggle).toHaveAttribute("aria-pressed", "true");
  523 |   await page.reload();
  524 |   await expect(toggle).toHaveAttribute("aria-pressed", "true");
  525 |   await toggle.click();
  526 |   await expect(toggle).toHaveAttribute("aria-pressed", "false");
  527 |   await page.screenshot({ path: testInfo.outputPath("mcp.png") });
  528 | });
  529 | 
  530 | test("MCP usa interruptor compacto do sistema", async ({ page }) => {
  531 |   await page.goto("/ajustes#mcp");
  532 |   const section = page.locator("#mcp");
  533 |   const toggle = section.locator("button[aria-pressed]");
  534 |   await expect(toggle).toHaveClass(/\bswitch\b/);
  535 |   expect((await toggle.boundingBox())!.width).toBeLessThan((await section.boundingBox())!.width);
  536 |   await expect(toggle).toHaveAttribute("aria-pressed", "false");
  537 |   await toggle.click();
  538 |   await expect(toggle).toHaveAttribute("aria-pressed", "true");
  539 |   await expect(toggle).toContainText("Ligado");
  540 | });
  541 | 
  542 | test("MCP explica o envio sem repetir o aviso antigo", async ({ page }) => {
  543 |   await page.goto("/ajustes#mcp");
  544 |   const section = page.locator("#mcp");
  545 |   await expect(section.getByText("As respostas destas ferramentas são enviadas ao Claude quando ele as usa.", { exact: false })).toHaveCount(0);
  546 |   await expect(section).toContainText("Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.");
  547 |   await expect(section).toContainText("Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado.");
  548 | });
  549 | 
  550 | test("MCP informa o alcance e nomeia a decisão de acesso", async ({ page }) => {
  551 |   await page.goto("/ajustes#mcp");
  552 |   const section = page.locator("#mcp");
  553 |   await expect(section).toContainText("Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.");
  554 |   await expect(section.getByRole("button", { name: "Deixar o Claude ler o TomorrowPath" })).toBeVisible();
  555 |   await expect(page.locator("#integration-mcp").getByRole("link", { name: "Ver o acesso do Claude" })).toHaveAttribute("href", "#mcp");
  556 | });
  557 | 
  558 | for (const theme of ["Dia", "Noite"]) {
  559 |   test(`MCP mostra e copia o comando inteiro (${theme})`, async ({ page }, info) => {
  560 |     await page.goto("/ajustes#mcp");
  561 |     await page.getByRole("group", { name: "Tema", exact: true }).getByRole("button", { name: theme, exact: true }).click();
  562 |     const section = page.locator("#mcp");
  563 |     await section.locator("button[aria-pressed]").click();
  564 |     const command = section.locator("#mcp-command");
  565 |     await expect(command).toHaveValue(mcpCommand);
  566 |     expect(await command.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
  567 |     await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { document.documentElement.dataset.copiedCommand = text; } } }));
  568 |     await section.getByRole("button", { name: "Copiar comando" }).click();
  569 |     await expect(section.getByRole("status")).toHaveText("Comando copiado.");
  570 |     await expect(page.locator("html")).toHaveAttribute("data-copied-command", mcpCommand);
  571 |     expect((await new AxeBuilder({ page }).include("#mcp").analyze()).violations).toEqual([]);
  572 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  573 |     if (info.project.name === "celular") {
  574 |       const small = await section.locator("a, button, input, textarea, pre[tabindex]").evaluateAll(elements => elements.filter(el => {
  575 |         const rect = el.getBoundingClientRect();
  576 |         return el.checkVisibility() && (rect.width < 44 || rect.height < 44);
  577 |       }).map(el => el.textContent));
  578 |       expect(small).toEqual([]);
  579 |     }
  580 |     await section.screenshot({ path: info.outputPath(`mcp-${theme}.png`) });
  581 |   });
  582 | }
  583 | 
  584 | test("MCP mantém o comando selecionável se a cópia falhar", async ({ page }) => {
  585 |   await page.goto("/ajustes#mcp");
  586 |   const section = page.locator("#mcp");
  587 |   await section.locator("button[aria-pressed]").click();
  588 |   await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new DOMException("bloqueado", "NotAllowedError"); } } }));
  589 |   await section.getByRole("button", { name: "Copiar comando" }).click();
  590 |   await expect(section.getByRole("alert")).toHaveText("Não foi possível copiar o comando. Selecione o texto e copie.");
  591 |   await expect(section.locator("#mcp-command")).toHaveValue(mcpCommand);
  592 |   await expect(section.getByRole("status")).toBeEmpty();
  593 |   const command = section.getByLabel("Configurar no Claude Code");
  594 |   await command.focus();
```