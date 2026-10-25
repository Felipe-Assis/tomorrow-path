# Crítica D6 (iteração 5): a carteira por tipo nas telas, e a meta do Japão fora

Worker D6, 25/10/2026. Brief: `docs/orquestracao/briefs/d6-carteira-nas-telas.md`.

## Resumo

- `investimentos.html` v2 mostra a carteira por tipo: Tesouro Direto, ações e ETFs no Brasil, CDB do Inter,
  ações e ETFs nos EUA pela **conta internacional do Inter** (em dólar, com PTAX) e cripto na OKX com uma
  parte em **staking**. Cada tipo diz de onde vem o número e a data.
- O staking aparece como rendimento separado ("rendeu R$ 23,80 em outubro e R$ 214,60 em 2026, pagos em
  mais moeda"), fora do guardado. A reserva de emergência é a meta ligada.
- Manchete, protagonista (gráfico) e próximo passo ficam. O próximo passo agora é "Conferir o extrato de
  setembro da conta internacional", com folha que valida o valor e responde no lugar.
- A meta do Japão saiu de Metas, Ano, Prateleira, Investimentos, Salas e Detalhe da meta. No lugar,
  "Reserva de emergência: 6 meses de custo de vida", R$ 38.400 de R$ 60.000, numa área nova **Dinheiro**.
- Ajustes › Integrações ganhou quatro blocos: OKX (chave só de leitura, com staking), B3 (arquivo), conta
  internacional do Inter (extrato) e Cotações. O mapa e Privacidade acompanham.
- **Todos os valores são fictícios.** Não abri `C:/Users/Felipe/Documents/Extratos` nem o `.env`.
- Conferido: 7 telas × 9 larguras (320 a 1920) × 2 temas, sem erro de console, sem requisição externa,
  sem rolagem horizontal, sem `<use>` órfão. 52 PNG refeitos.

## 1. O que mudou, tela por tela

| Tela | Mudança |
|---|---|
| `investimentos.html` | Reescrita do corpo (a casca e o gráfico ficam). Manchete "O que você guardou já rendeu R$ 10.684,72." Subtítulo: vale hoje, guardado ao todo, distância do CDI. "Onde está o dinheiro" por tipo, com a fonte e a data em cada linha. Seções novas: "Reserva de emergência" (meta ligada), "Cripto na OKX" (conta de trading e staking em grupos separados, rendimento do staking), "Ações e ETFs nos EUA" (US$, PTAX, reais, guardado pelas remessas, dividendo líquido). "De onde vêm os números" com B3, OKX, conta internacional e Banco Central, e um link para Ajustes. A folha da Caixinha deu lugar à folha "Extrato de setembro" |
| `ajustes.html` | OKX sai de "Neste PC" e vai para "Na internet" com "Só leitura · hoje, 08:38". Nós novos: B3 e conta internacional do Inter (neste PC) e Cotações (internet). Integrações: OKX (acesso, o que lê, última busca, chave no cofre, aviso de que o staking fica fora do saldo de trading, botão "Buscar na OKX agora" com estado sincronizando), B3, conta internacional do Inter (custódia DriveWealth desde 15/07/2025, antes APEX) e Cotações (B3, OKX, Banco Central e Tiingo, cada uma com estado e data). Privacidade: OKX e Cotações dizem o que sai e quando. "Apagar dados" cita as chaves da OKX e do Tiingo |
| `metas.html` | A linha do Japão vira a reserva, numa área **Dinheiro** (a área Pessoal ficou sem meta e saiu). Dica, folha (com "Ver os investimentos") e tabela do palco trocadas. A dica do "12 h" diz "A reserva e o Kurosawa não pedem horas" |
| `ano.html` | Manchete "19 livros lidos e R$ 12.370 guardados em 2026." (o guardado do ano, o mesmo do Ano › Dinheiro). Número do ano "Reserva de emergência R$ 38.400". Lista de metas com a reserva. **Itálico falso corrigido**: `.capa__tag` passa a `font-style: normal`, porque só o Newsreader romano está nas fontes |
| `ano-prateleira.html` | Lista de metas com a reserva |
| `salas.html` | "Japonês para a viagem" vira "Curso de japonês" |
| `metas-detalhe.html` | "Depois dos R$ 1.400,00 da viagem" vira "da reserva de emergência" |
| `dados-do-dia.md` | Linhas da OKX e da meta trocadas; a tabela de Investimentos da D4 foi substituída pela da D6 (seção 3 abaixo) e há uma tabela das integrações |

**Detalhe da meta:** ficou o de livros. É o melhor exemplo de meta de tempo (ritmo, horas por semana,
Reading Room), e a meta de dinheiro já tem o seu lugar na seção "Reserva de emergência" de Investimentos
e na folha de Metas. Fazer um segundo detalhe só para a reserva seria tela nova sem pedido.

**Hoje e Semana:** não citavam a meta do Japão. Nada mudou nelas.

## 2. Decisões e por quê

| Decisão | Por quê |
|---|---|
| "Conta internacional do Inter", nunca "APEX", na tela | pedido do coordenador; a custódia é da DriveWealth desde 15/07/2025 (`12-investimentos.md` §8.2). A APEX só aparece em Ajustes, como "antes era a APEX", para o dono reconhecer a conta |
| Próximo passo: conferir o extrato de setembro | o extrato chega por e-mail e não tem planilha nem API; é a única fonte da carteira que depende de uma ação do dono no mês. A folha pede só o dividendo líquido (os 30% retidos vêm em linha separada, §8.2) e manda a correção de quantidades para Ajustes |
| Dividendo e staking contam como rendimento, não como guardado | regra "guardado = o real que saiu" (§8.5, regra 1). A dica do guardado diz isso |
| Staking em grupo separado dentro da cripto | a OKX deixa o On-chain Earn fora do saldo de trading (`14-okx-api.md`); a tela mostra os dois e diz que soma |
| Guardado em 2026 continua R$ 12.370 | os aumentos mês a mês da D4 foram mantidos e a série subiu inteira, para o Ano › Dinheiro não mudar |
| Reserva na área Dinheiro, não em Pessoal | é dinheiro; o token `vida-dinheiro` já existe no kit |
| Nome da meta com dois-pontos | é o nome que o coordenador deu ("Reserva de emergência: 6 meses de custo de vida"), tratado como título escrito pelo dono. Nas manchetes não há dois-pontos |
| Pílula da OKX "Só leitura" | "Conectada, só leitura" saía da caixa do nó a 1440 |

## 3. Valores fictícios

| Item | Valor | Conta |
|---|---|---|
| Vale hoje | R$ 88.684,72 | soma dos cinco tipos |
| Tesouro Direto | R$ 29.354,15 | Selic 2029 (reserva) R$ 22.480,00 + IPCA+ 2035 R$ 6.874,15 |
| Ações e ETFs no Brasil | R$ 19.640,50 | guardado R$ 16.500,00 |
| CDB do Inter (reserva) | R$ 16.700,00 | guardado R$ 16.400,00 |
| Ações e ETFs nos EUA | R$ 12.493,50 | US$ 2.480,00 × R$ 5,0377 (PTAX de venda de 23/10); guardado R$ 10.300,00 |
| Cripto na OKX | R$ 10.496,57 | trading R$ 7.010,40 (bitcoin R$ 6.120,40, USDT R$ 890,00) + staking R$ 3.486,17 (ether R$ 2.306,17, solana R$ 1.180,00); guardado R$ 6.800,00 |
| Guardado ao todo | R$ 78.000,00 | R$ 63.400,00 até out/2025 + R$ 15.575,00 em 12 meses − R$ 975,00 em julho |
| Rendeu | R$ 10.684,72 | 88.684,72 − 78.000,00 |
| Guardado em 2026 | R$ 12.370,00 | de R$ 65.630,00 para R$ 78.000,00 |
| No CDI, 12 meses | R$ 89.951,79, R$ 1.267,07 acima | começa em R$ 65.800,00, mesmas entradas, 13,65% ao ano |
| Guardado corrigido pela inflação | R$ 81.103,54, R$ 7.581,18 abaixo do valor de hoje | IPCA de 4,58% em 12 meses |
| Staking | R$ 23,80 em outubro, R$ 214,60 em 2026 | rendimento, fora do guardado |
| Dividendos EUA | agosto US$ 5,90; setembro US$ 6,30 (ao conferir) | líquidos, 30% retidos |
| Depois de conferir setembro | US$ 2.486,30, R$ 12.525,23; rendeu R$ 10.716,45; CDI R$ 1.235,34 acima | conferido no navegador |
| Reserva de emergência | R$ 38.400 de R$ 60.000, vale R$ 39.180,00, rendeu R$ 780,00 | faltam R$ 21.600, 16 meses de R$ 1.400, fevereiro de 2028 |
| Fontes | B3 de 23/10; OKX hoje às 08:38; extrato de agosto conferido em 09/09, setembro chegou em 08/10; Banco Central e Tiingo de 23/10 | |

A série do gráfico mês a mês está em `dados-do-dia.md`.

## 4. Conferência

Chromium 1243 com `playwright-core` 1.63 do cache do npx; servidor `python -m http.server` em
`127.0.0.1:8799`, aberto só para a conferência e fechado no fim. Movimento reduzido.

| Conferência | Resultado |
|---|---|
| `investimentos`, `ajustes`, `metas`, `metas-detalhe`, `ano`, `ano-prateleira`, `salas` a 320, 375, 390, 640, 768, 1024, 1280, 1440 e 1920, claro e escuro | 0 erro ou aviso de console, 0 exceção, 0 requisição fora de 127.0.0.1, 0 resposta ≥ 400, `scrollWidth` ≤ janela, 0 `<use>` sem símbolo, 1 `h1` |
| Rolagem a 320 (achada e corrigida) | o subtítulo "R$ 1.267,07 abaixo do CDI em 12 meses" estava em `nowrap` e alargava a página em 11 px. Agora quebra |
| Folha do extrato | foco vai ao título; "6.x" mostra o erro com `aria-invalid`; "6,30" fecha, devolve o foco ao botão e atualiza manchete, subtítulo, EUA, fonte e próximo passo |
| Gráfico pelo teclado | três setas à esquerda abrem a dica de julho; Enter abre a folha; Esc devolve o foco à coluna |
| OKX em Ajustes | "Buscar na OKX agora" passa por "Sincronizando" e volta a "Só leitura", com 08:40 no nó e no texto |
| Botão primário | 1 visível em Investimentos |
| Layout do apoio | a 1024+ "Onde está o dinheiro" ocupa duas linhas ao lado da reserva e da comparação; cripto e EUA ficam lado a lado (com três linhas, sobrava um buraco à esquerda) |

**Capturas refeitas (52)**, cada tela na convenção de quem a fez por último:

| Tela | Arquivos |
|---|---|
| Investimentos (janela, como a D4) | os seis, `-detalhe` (dica de julho pelo teclado), `-390-folha` (folha do extrato) |
| Ajustes (janela, como a T1) | os seis, `-detalhe` (folha do Claude sobre o mapa novo) |
| Metas (página inteira de 768 a 1920, como a T2) | os seis, `-detalhe` (dica do RPG), `-dica` (dica do "12 h") |
| Detalhe da meta, Prateleira, Salas | os seis; `-detalhe` da Prateleira (Duna) e de Salas (Reading Room) |
| Ano | os seis, `-detalhe` (FF VI), `-folha`, `-390-folha` |

Não refeitas, porque não mostram nada que mudou: `metas-aviso`, `metas-folha-390`,
`metas-detalhe-detalhe`, `metas-detalhe-folha-390`, `ano-dias-*`, `ano-dinheiro-*`.

## 5. Pendências

| Pendência | Para quem |
|---|---|
| `design-system/tomorrow-path/ui-kit.html` linha ~1095 ainda diz "Guardado para o Japão R$ 7.200". Não editei o kit | coordenador (trocar por "Reserva de emergência R$ 38.400") |
| O brief pede "cotações (fontes sem chave)", mas ações americanas precisam do Tiingo, com chave gratuita só de cotação (`12-investimentos.md` §8.3). A tela mostra três fontes sem chave e o Tiingo com a chave dito às claras | coordenador / dono (pergunta 4 de §8.8) |
| A meta concluída "Juntar R$ 10.000 de reserva" (28/03, R$ 715 por mês) convive com a reserva de R$ 38.400. Lê-se como etapa anterior, mas a conta não fecha se alguém somar | coordenador: renomear para "primeira etapa da reserva" ou aceitar |
| Rendimento da reserva (R$ 780 sobre R$ 38.400) é baixo para Selic e CDB num ano. Veio da tabela do coordenador e ficou | coordenador, se quiser realismo |
| "Corrigir quantidades" da conta internacional é só texto em Ajustes; não há tela de edição por ativo | fase de produto |
| Tickers e quantidades dos EUA não aparecem de propósito (privacidade): só "5 ativos" | — |

Temporários: scripts e capturas de revisão ficaram na pasta de rascunho da sessão, fora do repositório.
Nada em `docs/design/drafts/tmp-d6/`. Nenhum servidor, navegador ou dependência ficou de pé.

## 6. Recaptura P5 (Notebook no lugar da reserva, kit sem Japão)

Worker P5, 25/10/2026. Só conferência e capturas, depois da troca de texto do coordenador.

- Conferido `ano.html`, `ano-prateleira.html` e `ui-kit.html` a 320, 390, 768, 1024, 1440 e 1920, Dia e
  Noite (36 aberturas): 0 erro ou aviso de console, 0 exceção, 0 requisição fora de 127.0.0.1, 0 resposta
  ≥ 400, sem rolagem horizontal. Servidor Node local em porta livre, fechado no fim.
- O rótulo "Notebook" não encosta em Sofá, Salvador nem nos valores. A 768 o "k" tocava a subida da colina
  de abril; a única edição foi a haste da bandeira em `ano.html` (`--pole` de 14px para 30px). Depois disso,
  a conferência inteira passou de novo.
- Refeitas 19 capturas, com os mesmos tamanhos: `ano` (base, `-noite`, `-1920`, `-1024`, `-768`, `-390`,
  `-detalhe`, `-folha`, `-390-folha`), `ano-prateleira` (os seis e `-detalhe`) e `specimen-light`,
  `specimen-dark` e `specimen-mobile`. O `specimen-mobile` cresceu 19 px (40.293) com o texto novo.
- `docs/design/drafts/tmp-p5/` foi apagada.
