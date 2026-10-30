# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ajustes-design.spec.ts >> salvar Tema mantém foco e bloqueia envio duplicado
- Location: e2e\ajustes-design.spec.ts:67:3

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
        - heading "Nenhum arquivo importado." [level=1] [ref=e35]
        - paragraph [ref=e36]: Importe um arquivo da B3, do Inter ou da OKX em Importação.
      - generic [ref=e37]:
        - navigation "Seções de Ajustes" [ref=e38]:
          - link "Integrações" [ref=e39] [cursor=pointer]:
            - /url: "#integracoes"
          - link "Google" [ref=e40] [cursor=pointer]:
            - /url: "#google"
          - link "Meu Pluggy" [ref=e41] [cursor=pointer]:
            - /url: "#pluggy"
          - link "OKX" [ref=e42] [cursor=pointer]:
            - /url: "#okx"
          - link "Cotações" [ref=e43] [cursor=pointer]:
            - /url: "#cotacoes"
          - link "Last.fm" [ref=e44] [cursor=pointer]:
            - /url: "#lastfm"
          - link "Claude (MCP)" [ref=e45] [cursor=pointer]:
            - /url: "#mcp"
          - link "Revisão agendada" [ref=e46] [cursor=pointer]:
            - /url: "#revisao-agendada"
          - link "Sugestão de categoria" [ref=e47] [cursor=pointer]:
            - /url: "#sugestao-categoria"
          - link "Horários" [ref=e48] [cursor=pointer]:
            - /url: "#horarios"
          - link "Pulseira" [ref=e49] [cursor=pointer]:
            - /url: "#pulseira"
          - link "Aparência" [ref=e50] [cursor=pointer]:
            - /url: "#geral"
          - link "Exportar" [ref=e51] [cursor=pointer]:
            - /url: "#exportar"
          - link "Sobre" [ref=e52] [cursor=pointer]:
            - /url: "#sobre"
        - generic [ref=e53]:
          - region [ref=e54]:
            - heading "Integrações" [level=2] [ref=e55]
            - generic [ref=e56]:
              - region "Neste PC" [ref=e57]:
                - heading "Neste PC" [level=3] [ref=e58]
                - list [ref=e59]:
                  - listitem [ref=e60]:
                    - link "B3" [ref=e61] [cursor=pointer]:
                      - /url: "#integration-b3"
                  - listitem [ref=e62]:
                    - link "Conta internacional do Inter" [ref=e63] [cursor=pointer]:
                      - /url: "#integration-inter"
              - region "Na internet" [ref=e64]:
                - heading "Na internet" [level=3] [ref=e65]
                - list [ref=e66]:
                  - listitem [ref=e67]:
                    - link "Google Agenda" [ref=e68] [cursor=pointer]:
                      - /url: "#integration-google"
                  - listitem [ref=e69]:
                    - link "OKX" [ref=e70] [cursor=pointer]:
                      - /url: "#integration-okx"
                  - listitem [ref=e71]:
                    - link "Cotações" [ref=e72] [cursor=pointer]:
                      - /url: "#integration-quotes"
                  - listitem [ref=e73]:
                    - link "Pulseira" [ref=e74] [cursor=pointer]:
                      - /url: "#integration-band"
                  - listitem [ref=e75]:
                    - link "Claude (MCP)" [ref=e76] [cursor=pointer]:
                      - /url: "#integration-mcp"
            - article [ref=e77]:
              - heading "B3" [level=3] [ref=e78]
              - paragraph [ref=e79]: Nenhum arquivo importado
              - paragraph [ref=e82]: Por arquivo da Área do Investidor
              - paragraph [ref=e83]: Posição sem dado
              - paragraph [ref=e84]: Nenhuma leitura registrada
              - link "Importar um arquivo da B3" [ref=e85] [cursor=pointer]:
                - /url: /dinheiro/importar
            - article [ref=e86]:
              - heading "Conta internacional do Inter" [level=3] [ref=e87]
              - paragraph [ref=e88]: Nenhum arquivo importado
              - paragraph [ref=e91]: Saldo informado à mão
              - paragraph [ref=e92]: Posição sem dado
              - paragraph [ref=e93]: Nenhuma leitura registrada
              - link "Importar um arquivo do Inter" [ref=e94] [cursor=pointer]:
                - /url: /dinheiro/importar
            - article [ref=e95]:
              - heading "Google Agenda" [level=3] [ref=e96]
              - paragraph [ref=e97]: Só leitura · agendas escolhidas em Ajustes
              - link "Ver a conexão com o Google" [ref=e98] [cursor=pointer]:
                - /url: "#google"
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
            - heading "Google Agenda" [level=2] [ref=e130]
            - paragraph [ref=e131]: Eventos das agendas escolhidas, só para leitura.
            - paragraph [ref=e132]: Crie o projeto no Google Cloud, ative a Google Calendar API e crie um cliente do tipo Desktop app. Publique o app como In production, sem pedir verificação. Depois, cole os dois dados abaixo.
            - generic [ref=e133]:
              - generic [ref=e134]: Client ID
              - textbox "Client ID" [ref=e135]
              - generic [ref=e136]: Client Secret
              - textbox "Client Secret" [ref=e137]
              - paragraph [ref=e138]: Os dois dados ficam no cofre do Windows, neste PC. Cole os dados do cliente criado no Google Cloud.
              - button "Salvar dados do Google" [ref=e139] [cursor=pointer]
          - region [ref=e140]:
            - heading "Meu Pluggy" [level=2] [ref=e141]
            - paragraph [ref=e142]: Fonte opcional. Os arquivos continuam disponíveis.
            - paragraph [ref=e143]: Configure até 5 bancos nos primeiros 15 dias.
            - paragraph [ref=e144]: Meu Pluggy desligado
            - generic [ref=e147]:
              - term [ref=e148]: Conexões
              - definition [ref=e149]: 0 de 5 bancos
            - generic [ref=e150]:
              - generic [ref=e151]: Client ID
              - textbox "Client ID" [ref=e152]
              - generic [ref=e153]: Client Secret
              - textbox "Client Secret" [ref=e154]
              - button "Salvar credenciais" [ref=e155] [cursor=pointer]
          - region [ref=e156]:
            - heading "OKX" [level=2] [ref=e157]
            - paragraph [ref=e158]: Saldos de trading, funding e Earn, com atualização diária. Só leitura.
            - paragraph [ref=e159]: OKX desconectada
            - generic [ref=e162]:
              - generic [ref=e163]:
                - text: Chave da API
                - textbox "Chave da API" [ref=e164]
              - generic [ref=e165]:
                - text: Segredo da API
                - textbox "Segredo da API" [ref=e166]
              - generic [ref=e167]:
                - text: Passphrase
                - textbox "Passphrase" [ref=e168]
              - button "Conectar OKX" [disabled] [ref=e169]
            - paragraph [ref=e170]: A chave, o segredo e a passphrase ficam no cofre do Windows. Depois de conectar, apague as linhas da OKX do .env. Se deixar de usar o app, apague a chave na OKX.
          - region [ref=e171]:
            - heading "Cotações" [level=2] [ref=e172]
            - paragraph [ref=e173]: Fechamento diário dos EUA e PTAX de venda. Chaves no cofre do Windows.
            - article [ref=e174]:
              - heading "Alpha Vantage" [level=3] [ref=e175]
              - paragraph [ref=e176]: "Desligada: falta a chave do Alpha Vantage."
              - paragraph [ref=e179]: Nenhuma leitura registrada
              - generic [ref=e180]:
                - generic [ref=e181]: Chave do Alpha Vantage
                - textbox "Chave do Alpha Vantage" [ref=e182]
                - paragraph [ref=e183]: Nenhuma chave salva.
                - button "Salvar chave do Alpha Vantage" [disabled] [ref=e184]
              - button "Usar o Alpha Vantage como reserva" [ref=e185] [cursor=pointer]
              - paragraph [ref=e186]: Fonte de reserva desligada.
            - article [ref=e187]:
              - heading "CoinGecko" [level=3] [ref=e188]
              - paragraph [ref=e189]: Desligada
              - paragraph [ref=e192]: Nenhuma leitura registrada
              - paragraph [ref=e193]: Sem chave.
              - paragraph [ref=e194]: Só para moeda sem par na OKX. Powered by CoinGecko.
            - article [ref=e195]:
              - heading "Banco Central · PTAX de venda" [level=3] [ref=e196]
              - paragraph [ref=e197]: Desligada
              - paragraph [ref=e200]: Nenhuma leitura registrada
              - paragraph [ref=e201]: Sem chave.
            - article [ref=e202]:
              - heading "Tiingo" [level=3] [ref=e203]
              - paragraph [ref=e204]: "Desligada: falta a chave do Tiingo."
              - paragraph [ref=e207]: Nenhuma leitura registrada
              - generic [ref=e208]:
                - generic [ref=e209]: Chave do Tiingo
                - textbox "Chave do Tiingo" [ref=e210]
                - paragraph [ref=e211]: Nenhuma chave salva.
                - button "Salvar chave do Tiingo" [disabled] [ref=e212]
            - paragraph [ref=e213]: Sábado e domingo não têm pregão nem PTAX. Vale o último dia útil, sempre com a data.
            - button "Atualizar cotações" [ref=e215] [cursor=pointer]
            - status
            - region [ref=e216]:
              - heading "CDI e inflação" [level=3] [ref=e217]
              - paragraph [ref=e218]: Banco Central, sem chave. Depois de ligada, a fonte é lida uma vez por dia.
              - article [ref=e219]:
                - heading "CDI" [level=4] [ref=e220]
                - paragraph [ref=e221]: Desligada
                - paragraph [ref=e224]: Nenhuma leitura registrada
              - article [ref=e225]:
                - heading "IPCA" [level=4] [ref=e226]
                - paragraph [ref=e227]: Desligada
                - paragraph [ref=e230]: Nenhuma leitura registrada
              - button "Ligar CDI e inflação" [ref=e232] [cursor=pointer]
              - status
          - region [ref=e233]:
            - heading "Last.fm" [level=2] [ref=e234]
            - paragraph [ref=e235]: Mostra no Ano o que você mais ouviu. Só leitura, com a chave no cofre do Windows.
            - paragraph [ref=e236]: Last.fm desconectado
            - generic [ref=e239]:
              - generic [ref=e240]: Usuário do Last.fm
              - textbox "Usuário do Last.fm" [ref=e241]
              - paragraph [ref=e242]: "O nome que aparece no seu perfil do Last.fm: letras, números, _ ou -."
              - generic [ref=e243]: Chave da API do Last.fm
              - textbox "Chave da API do Last.fm" [ref=e244]
              - paragraph [ref=e245]: Crie a chave em last.fm/api/account/create, com a sua conta do Last.fm.
              - button "Conectar o Last.fm" [ref=e246] [cursor=pointer]
          - region [ref=e247]:
            - heading "Claude (MCP)" [level=2] [ref=e248]
            - paragraph [ref=e249]: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso.
            - paragraph [ref=e250]: Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
            - paragraph [ref=e251]: Deixa o Claude ler suas fichas de semana e mês, metas e lançamentos mascarados. Nada muda seus dados. Sono, chaves e senhas ficam de fora.
            - generic [ref=e252]:
              - heading "Deixar o Claude ler o TomorrowPath" [level=3] [ref=e253]
              - button "Deixar o Claude ler o TomorrowPath Desligado" [ref=e254] [cursor=pointer]:
                - generic [ref=e256]: Desligado
          - region [ref=e257]:
            - heading "Revisão agendada" [level=2] [ref=e258]
            - paragraph [ref=e259]: Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos.
            - generic [ref=e260]:
              - heading "Preparar as revisões da semana e do mês" [level=3] [ref=e261]
              - button "Preparar as revisões da semana e do mês Desligado" [ref=e262] [cursor=pointer]:
                - generic [ref=e264]: Desligado
            - paragraph [ref=e265]: Domingo às 08:00 para a semana; dia 1 às 08:00 para o mês. Se o PC estiver desligado ou dormindo nesse horário, a revisão é preparada uns 10 minutos depois de você ligar.
            - paragraph [ref=e266]: Nenhuma revisão automática registrada.
            - status
          - region [ref=e267]:
            - heading "Sugestão de categoria" [level=2] [ref=e268]
            - paragraph [ref=e269]: Um modelo rodando neste PC sugere a categoria de um lançamento sem regra. Só o texto do lançamento e os nomes das categorias vão para ele, e nada é guardado. Você escolhe se usa a sugestão.
            - generic [ref=e270]:
              - paragraph [ref=e271]: Desligada
              - paragraph [ref=e274]: Para ligar, aponte o endereço local em TOMORROW_PATH_LOCAL_LLM_URL e o modelo em TOMORROW_PATH_LOCAL_LLM_MODEL.
          - region [ref=e275]:
            - heading "Horários" [level=2] [ref=e276]
            - paragraph [ref=e277]: O que muda as contas do Hoje e da Semana.
            - generic [ref=e278]:
              - generic [ref=e279]:
                - heading "Janela do dia" [level=3] [ref=e280]
                - paragraph [ref=e281]: Sem janela de sono, estes horários definem o começo e o fim do dia.
                - paragraph [ref=e282]: Hora em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.
                - generic [ref=e283]:
                  - generic [ref=e285]:
                    - group "Janela do dia" [ref=e286]:
                      - generic [ref=e288]:
                        - generic [ref=e289]: Começa
                        - textbox "Começa" [ref=e290]:
                          - /placeholder: hh:mm
                      - generic [ref=e291]:
                        - generic [ref=e292]: Termina
                        - textbox "Termina" [ref=e293]:
                          - /placeholder: hh:mm
                    - button "Ajustar dia a dia · Janela do dia" [ref=e294] [cursor=pointer]: Ajustar dia a dia
                  - generic [ref=e295]:
                    - generic [ref=e296]: Margem do dia
                    - combobox "Margem do dia" [ref=e297]:
                      - option "20%"
                      - option "30%" [selected]
                      - option "40%"
              - generic [ref=e298]:
                - heading "Cidade do céu" [level=3] [ref=e299]
                - paragraph [ref=e300]: Rio de Janeiro, RJ
              - generic [ref=e301]:
                - heading "Janela de sono" [level=3] [ref=e302]
                - paragraph [ref=e303]: Acordar e dormir viram as pontas da linha do Hoje.
                - button "Janela de sono Desligada" [ref=e304] [cursor=pointer]:
                  - generic [ref=e306]: Desligada
                - paragraph [ref=e307]: Nada sobre sono aparece nem é pedido no Hoje.
              - button "Salvar horários" [ref=e308] [cursor=pointer]
              - status
          - region [ref=e309]:
            - heading "Pulseira" [level=2] [ref=e310]
            - paragraph [ref=e311]: Entram a hora de deitar e a de acordar e, se você ligar, os passos e a frequência de repouso do dia. O registro manual vence a pulseira.
            - generic [ref=e312]:
              - generic [ref=e313]: Pasta do Gadgetbridge
              - textbox "Pasta do Gadgetbridge" [ref=e314]
              - paragraph [ref=e315]: Caminho completo da pasta que o Syncthing espelha, como C:\Sync\Gadgetbridge-export.
              - generic [ref=e316]:
                - heading "Passos e frequência cardíaca de repouso" [level=3] [ref=e317]
                - button "Passos e frequência cardíaca de repouso Desligado" [ref=e318] [cursor=pointer]:
                  - generic [ref=e320]: Desligado
              - paragraph [ref=e321]: Desligado por padrão. É um número por dia, só na Semana e no Ano, sem meta nem alerta. Ao desligar, os números guardados são apagados.
              - button "Salvar pulseira" [ref=e322] [cursor=pointer]
            - paragraph [ref=e323]: Nenhuma leitura registrada
            - button "Ler agora" [disabled] [ref=e325]
            - status
          - region [ref=e326]:
            - heading "Aparência" [level=2] [ref=e327]
            - generic [ref=e328]:
              - heading "Tema" [level=3] [ref=e329]
              - group "Tema" [ref=e330]:
                - button "Dia" [ref=e332] [cursor=pointer]
                - button "Noite" [active] [pressed] [ref=e333] [cursor=pointer]
            - generic [ref=e334]:
              - heading "Barra lateral" [level=3] [ref=e335]
              - group "Barra lateral" [ref=e336]:
                - button "Completa" [pressed] [ref=e338] [cursor=pointer]
                - button "Trilho" [ref=e339] [cursor=pointer]
                - button "Oculta" [ref=e340] [cursor=pointer]
              - paragraph [ref=e341]: No celular, a navegação fica no alto e no pé da tela.
            - generic [ref=e342]:
              - heading "Lado" [level=3] [ref=e343]
              - group "Lado" [ref=e344]:
                - button "Esquerda" [pressed] [ref=e346] [cursor=pointer]
                - button "Direita" [ref=e347] [cursor=pointer]
            - generic [ref=e348]:
              - heading "Teclado" [level=3] [ref=e349]
              - paragraph [ref=e350]: As teclas 1, 2 e 3 levam a Hoje, Semana e Mês. A tecla [ recolhe a barra. Nunca dentro de um campo de texto.
              - 'button "Atalho de uma tecla : ligado" [pressed] [ref=e351] [cursor=pointer]':
                - text: Atalho de uma tecla
                - generic [aria-hidden] [ref=e352]: ": ligado"
          - region [ref=e353]:
            - heading "Reserva de emergência" [level=2] [ref=e354]
            - paragraph [ref=e355]: O valor alvo aparece em Investimentos. Deixe vazio se ainda não definiu um valor.
            - generic [ref=e356]:
              - generic [ref=e357]: Valor alvo em reais
              - textbox "Valor alvo em reais" [ref=e358]
              - button "Salvar valor alvo" [ref=e359] [cursor=pointer]
              - status
          - region [ref=e360]:
            - heading "Exportar" [level=2] [ref=e361]
            - paragraph [ref=e362]: Baixe os dados em CSV ou Excel. Senhas e chaves não entram no arquivo.
            - group "Formato da exportação" [ref=e363]:
              - button "CSV" [pressed] [ref=e365] [cursor=pointer]
              - button "Excel" [ref=e366] [cursor=pointer]
            - button "Exportar dados" [ref=e367] [cursor=pointer]
            - status
          - region [ref=e368]:
            - heading "Sobre" [level=2] [ref=e369]
            - paragraph [ref=e370]: TomorrowPath
            - paragraph [ref=e371]:
              - text: "Sol e lua:"
              - link "SunCalc (BSD-2)" [ref=e372] [cursor=pointer]:
                - /url: /licenses/suncalc.txt
              - text: ", calculados neste aparelho."
            - group [ref=e373]:
              - heading "Demonstração do céu" [level=3] [ref=e374]
              - paragraph [ref=e375]: "Mostra o céu do Hoje em outra hora e com outro tempo, para ver como ele muda. Só o céu muda: a sobra e a agenda continuam as de agora. No uso normal, a hora é a do relógio e o tempo vem da previsão."
              - generic [ref=e376]:
                - generic [ref=e377]:
                  - generic [ref=e378]: Hora
                  - status [ref=e379]: 08:40
                - slider "Hora" [ref=e380]: "520"
              - group "Tempo" [ref=e381]:
                - button "Limpo" [pressed] [ref=e383] [cursor=pointer]
                - button "Nublado" [ref=e384] [cursor=pointer]
                - button "Chuva" [ref=e385] [cursor=pointer]
                - button "Neblina" [ref=e386] [cursor=pointer]
                - button "Sem previsão" [ref=e387] [cursor=pointer]
              - link "Ver no Hoje" [ref=e389] [cursor=pointer]:
                - /url: /hoje?h=08:40&clima=limpo
          - button "Atualizar ajustes" [ref=e392] [cursor=pointer]
  - navigation "Períodos" [ref=e393]:
    - list [ref=e394]:
      - listitem [ref=e395]:
        - link "Hoje" [ref=e396] [cursor=pointer]:
          - /url: /hoje
      - listitem [ref=e399]:
        - link "Semana" [ref=e400] [cursor=pointer]:
          - /url: /semana
      - listitem [ref=e403]:
        - link "Mês" [ref=e404] [cursor=pointer]:
          - /url: /mes
      - listitem [ref=e407]:
        - link "Ano" [ref=e408] [cursor=pointer]:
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