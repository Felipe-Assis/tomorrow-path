# Dados do dia: fonte única para todas as telas

Todas as telas mostram o **mesmo sábado, 24 de outubro de 2026**. Esta tabela completa o apêndice
do brief de produto (`docs/plan/01-product-brief.md`) e resolve as divergências apontadas pelas
revisões B5 (`docs/brand/08-revisao-telas-v2-a.md` I1 e `-b.md` C1). Quando uma tela precisar de um
dado que não está aqui, invente-o **e acrescente-o aqui**, para a próxima tela usar o mesmo.

Revisão 10 (25/10/2026): as linhas que a iteração 4 tinha substituído (Pagar IPVA, Itaú, São Paulo,
freela de R$ 1.750) saíram da tabela "Fatos". Os dados da D4 (Investimentos), da D5 (Dias e Dinheiro),
da T2 (Volta, calendário do RJ) e as decisões da revisão 10 estão na seção "Ano, dinheiro e
investimentos", no fim.

D6 (iteração 5, 25/10/2026): a meta do Japão saiu de todas as telas (no lugar, a reserva de emergência),
a carteira passou a ser por tipo (B3, OKX com staking, conta internacional do Inter) e a OKX entra pela
chave só de leitura. A tabela de Investimentos da D4 foi trocada pela da D6, no fim. Valores fictícios.

## Hora de cada tela

| Tela | Hora |
|---|---|
| Hoje, Captura, Calendário, Fechamento, Metas, Ano, Salas, Investimentos | 08:40 |
| Importação | 08:31, antes de importar o lote de 24/10 (o Fechamento das 08:40 já mostra o lote importado, 4 para revisar) |
| Encerramento | 22:10 do mesmo dia |
| Semana | 08:40 (semana de seg 19 a dom 25; domingo pela frente) |
| Volta depois de dias sem abrir | 08:40, última abertura em 18/10 |

## Iteração 4: dados reais do dono (manda sobre o resto desta tabela)

| Assunto | Fato |
|---|---|
| Cidade | **Rio de Janeiro** (céu vivo e clima). Nascer e pôr do sol de 24/10 calculados para o Rio (lat −22,91, lon −43,17) pelo `ceu.js`. No app a cidade é fixa e não há seletor: a coluna `settings.sky_city` só aceita `Rio de Janeiro, RJ` (WP 2.11). São Paulo deixou de ser opção |
| Bancos | **Nubank** (conta e cartão; a fatura do exemplo é do Nubank: fecha dia 24 e vence dia 1, então em 24/10 fecha hoje e vence 01/11), **Inter** (conta e cartão), **Banco do Brasil** (conta). Nenhuma menção ao Itaú |
| Cripto | **OKX** (corretora): saldos, staking e lançamentos novos pela **chave só de leitura**, uma busca por dia (hoje às 08:38); histórico antigo pelo CSV em Mês › Importação (D6) |
| Meu Pluggy (Ajustes) | Banco do Brasil sem atualizar desde 20/10 (erro); Nubank atualizado hoje às 06:10, consentimento vence em 12/11; Inter atualizado hoje às 06:12; 3 de 5 conexões |
| IPVA | no RJ o IPVA vence entre janeiro e março, então **não aparece em outubro**. No lugar: tarefa **"Pagar a conta de luz"** (Dinheiro, 20 min, vence 30/10, R$ 286,40), paga às 10:02 no Encerramento |
| Calendário do ano no RJ | IPVA em 3 parcelas (jan, fev e mar) e IPTU do Rio em cota única (fev), **com valor nos números do Ano** (seção "Ano, dinheiro e investimentos") |
| Céu do Rio em 24/10 (T1) | o `ceu.js` dá sol nascendo às **05:13** e se pondo às **18:01** (a tela arredonda ao minuto) |
| Clima (T1) | Rio de Janeiro; às 08:40 vale a leitura das 08:00, céu limpo, 24°. No Encerramento (22:10) vale a **leitura das 22:00, céu limpo, 22°, com ícone de noite** (`i-clima-noite`, decisão 13) |
| OKX em Ajustes (D6, troca a T1) | **conectada, só leitura**, última busca **hoje às 08:38** (o mesmo em Ajustes e em Investimentos); o nó da OKX passa de "Neste PC" para "Na internet". O arquivo de 18/10 deixou de ser a fonte do dia |
| Área "Dinheiro" na casca | abre `investimentos.html` em todas as telas e no kit, até existir uma tela de contas (revisão 10, A1) |

## Regra do tempo

Uma tela das 08:40 **não mostra como feito nada que acontece depois das 08:40**. No sábado, até
as 08:40, só aconteceram o despertar às 07:30 (com o registro de sono às 07:32) e a sincronização da
agenda às 08:38. Caminhada (09:00), conta de luz paga (10:02), almoço, conserto e as saídas do dia
(R$ 909,00) são **planejados** nas telas das 08:40 e **feitos** só no Encerramento (22:10). A Semana
das 08:40 conta os feitos e as saídas até sexta, mais o que já aconteceu no sábado. O mesmo lote de
importação tem um só estado em todas as telas da mesma hora.

## Fatos

| Assunto | Fato |
|---|---|
| Agenda de 24/10 | janela 08:00–18:00; caminhada 09:00–09:45 (Saúde), almoço com a família 11:00–12:00 (Família), conserto do carro 15:00–16:30 (Casa), jogo do campeonato 20:00–22:00 (Hobbies, fora da janela) |
| Capacidade de 24/10 | Livre 4 h 43, Planejado 1 h 25, **Sobra 3 h 18** |
| Tarefas de 24/10 | Pagar a conta de luz (Dinheiro, 20 min), Responder orçamento do eletricista (Casa, 25 min), Separar livros para doar (Pessoal, 40 min) |
| Feito em 24/10 (visto só no Encerramento, às 22:10) | Caminhada (hábito) e **Pagar a conta de luz** (tarefa, às 10:02, bloco de 20 min encaixado depois da caminhada). Não existe "Comprar filtro de óleo". Nas telas das 08:40 os dois ainda são planejados |
| Pendências levadas no Encerramento | Responder orçamento do eletricista → amanhã; Separar livros para doar → outro dia |
| Domingo 25/10 | **sem compromisso na agenda**; 1 tarefa (orçamento do eletricista, 25 min); revisão da semana sugerida. A Semana diz "domingo sem agenda", não "domingo livre" |
| Conta de luz | R$ 286,40, vence 30/10; paga em 24/10 às 10:02. Nas telas das 08:40 aparece **a pagar**; no Encerramento, como paga |
| Fatura do cartão (Nubank) | **fecha hoje (24/10), vence 01/11**, ciclo de 25/09 a 24/10; atual R$ 4.312,80 (R$ 1.180,00 de parcelas antigas) |
| Outubro | **Importado, 4 para revisar** (o mesmo em Mês, Ano, Volta e Hoje). O botão da ação é "Revisar os 4 lançamentos" em todas as telas |
| Setembro | **Fechado** |
| Gastos de 24/10 | conserto do carro R$ 780,00 (Casa e manutenção) e almoço R$ 129,00 (Restaurantes): saídas do dia R$ 909,00 |
| Restaurantes | R$ 812,40 de R$ 600,00 (passou R$ 212,40) |
| Meta "Ler 24 livros em 2026" | 19 de 24, no ritmo, cerca de 4 h por semana |
| Meta "Reserva de emergência: 6 meses de custo de vida" | **R$ 38.400 guardados de R$ 60.000** (6 meses de R$ 10.000), R$ 1.400 por mês, sem prazo, no ritmo; nesse ritmo chega lá em **fevereiro de 2028**. Área **Dinheiro** em Metas. Substitui a meta do Japão em todas as telas (D6). Detalhe na seção do fim |
| Meta "Zerar 5 jogos do backlog de RPG" | 2 de 5, **sem prazo** (em todas as telas); com 4 h por semana leva 15 semanas em vez de 10 |
| Meta "Clássicos do Kurosawa" | 4 de 10 filmes, sem prazo |
| Hábitos | caminhada 72%, leitura antes de dormir 58%, violão 3× por semana pausado desde 02/10 |
| Salas | Reading Room **aberta** (Grande Sertão: Veredas, 62%); Gaming Room **fechada**, última consulta ontem às 22:10 (Hollow Knight: Silksong, 18 h, 41% das conquistas) |
| Google Agenda | última sincronização às 08:38 |
| Metas pedem por semana | 12 h (livros 4 h, japonês 2 h, RPG 6 h); livres para metas: 10 h; "Tempo: não cabe por 2 h" |
| Meta "Terminar o curso de japonês" | 12 de 30 aulas, atrás do ritmo por 3 aulas, até 31/03/2027 |
| Sobra de outubro até agora | R$ 2.529,65 (entradas R$ 12.400,00 − saídas R$ 9.870,35) |
| Entradas de outubro | salário R$ 10.400,00 em 07/10 e **freela de R$ 2.000,00 em 20/10** (o mesmo na Semana e no Calendário): R$ 12.400,00 |
| Semana de 19 a 25/10 | 25 h 40 planejadas, 15 feitos, saídas de R$ 1.751,23; domingo 25 min de Casa (orçamento do eletricista) |
| Semana às 08:40 de sábado | 13 feitos e saídas de R$ 842,23 **até agora** (os 15 feitos e R$ 1.751,23 são o fim do sábado) |
| Captura no celular | tarefa sendo digitada "Comprar lâmpada da varanda" (Casa, hoje, 30 min); fila guardada no celular: "Leitura antes de dormir marcada como feita · ontem, 23:10" e "Tarefa 'Ligar para a oficina', para hoje · hoje, 08:12" |
| Encerramento | "Separar livros para doar" vai para sábado 31/10; linha do dia sugerida "Carro no conserto até terça. O jogo valeu."; revisão da semana leva 15 min |
| Volta | 3 tarefas que ficaram: Marcar dentista, Revisar a proposta, Ligar para a tia (abertas em 20, 22 e 23/10, de 10 min a 1 h); período sem abrir de 18 a 23/10; clima do Rio às 08:40, céu limpo, 24°; "Fatura do Nubank" fecha hoje, vence 01/11, R$ 4.312,80 (o número do bloco "Enquanto o app ficou fechado" diz "hoje", sem contagem) |
| Reading Room | última consulta hoje às 08:12; "Ensaio sobre a Cegueira" terminado em 18/10 (gatilho da Prateleira) |
| Acontecimentos de 2026 | última parcela do sofá 05/03; notebook novo (meta de R$ 10.000) concluída em 28/03; Salvador de 10 a 15/07; Final Fantasy VI zerado em agosto |
| Ano | média de sobra **R$ 2.110** (era R$ 2.473 antes dos impostos do RJ); novembro com parcelas futuras de R$ 1.470; dezembro com 13º previsto; sofá em 12 parcelas, total R$ 4.920,00; reserva em 14 meses, R$ 715 por mês; Salvador em Lazer › Viagem; FF VI em 23 sessões; violão 5 de 12 músicas antes da pausa. Meses e totais na seção do fim |
| Google Agenda (agendas) | "Felipe" (principal) e "Feriados no Brasil" entram no Hoje; "Trabalho (compartilhada)" fica fora |
| Celular | `https://casa-01.yak-bebop.ts.net`; último acesso hoje às 07:40 |
| Claude (MCP) | desligado |
| Janela de sono | segunda a sexta 07:00–23:30; sábado e domingo 07:30–00:30 (as pontas da linha do horizonte no Hoje de sábado: acordar 07:30, dormir 00:30) |
| Dados | banco de 18,4 MB; cópia diária às 03:00, 7 guardadas, última hoje às 03:00 |
| Regras | "PAG*JOSEMARIA" → Restaurantes (6 lançamentos), "UBER" → Transporte (14), "OFICINA" → Casa e manutenção (2) |
| Horas da semana por classe | Trabalho 16 h 45, Família 1 h 30, Casa 3 h 10, Saúde 2 h 15, Pessoal 1 h 40, Dinheiro 20 min (total 25 h 40) |
| Sono de 24/10 | acordou às 07:30 (registro de um toque às 07:32), dentro da janela; 5 de 6 dias na semana; noite de 7 h; dormir dentro da janela em 4 de 6 noites |
| Força dos hábitos (4 semanas) | Caminhada 20 de 28 dias; Leitura 16 de 28; caminhada 21 feitos em 30 dias, 6 sem registro |
| Fatura atual, composição | compras do mês R$ 3.132,80 + parcelas antigas R$ 1.180,00; fecha hoje e vence em 8 dias |
| Meta de livros hoje | esperado 19,5 (não 20), faltam 5 em 68 dias; 6.672 páginas no ano; Grande Sertão começou em 11/10, 30 páginas por dia, faltam 228 páginas |
| Gaming Room | última sessão de Silksong ontem, 20:40–22:10 |
| Domingo 25/10 (exemplo da revisão agendada) | a revisão das 08:00 conta 17 feitos na semana (os 15 até sábado mais os 2 do domingo); rascunho pronto às 08:03 |
| Frase de marca | "Trace your path." (escolhida pelo dono) |

## Saídas de outubro por dia (1 a 23/10)

Fonte do Calendário (`mes-calendario.html`), acertada na P2. Soma **R$ 9.870,35**, a mesma do
Fechamento; o sábado 24 fica de fora, porque às 08:40 nada foi gasto (R$ 909,00 previstos). Antes, a
soma dava R$ 8.961,35: o total do mês contava o conserto e o almoço do dia 24 como saídas. Para fechar,
entraram R$ 909,00 antes do dia 19 (a Semana segue com R$ 842,23 de 19 a 23), e cada categoria agora
bate com o Fechamento. Restaurantes passa do limite de R$ 600,00 no dia 21, como antes.

| Dia | Saídas | O que mudou na P2 |
|---|---|---|
| 01 qui | R$ 280,00 | |
| 02 sex | R$ 86,00 | |
| 03 sáb | R$ 504,73 | |
| 04 dom | R$ 64,00 | |
| 05 seg | R$ 745,90 | |
| 06 ter | R$ 485,00 | era R$ 165,00; + Dedetização R$ 320,00 (Casa e manutenção) |
| 07 qua | — | salário |
| 08 qui | R$ 76,40 | |
| 09 sex | R$ 315,90 | era R$ 186,90; + Açougue R$ 129,00 (Mercado) |
| 10 sáb | R$ 3.200,00 | contas fixas |
| 11 dom | R$ 462,00 | |
| 12 seg | R$ 522,80 | |
| 13 ter | R$ 573,52 | era R$ 113,52; + Conserto da máquina de lavar R$ 460,00 (Casa e manutenção) |
| 14 qua | R$ 498,47 | |
| 15 qui | R$ 289,90 | |
| 16 sex | R$ 68,90 | |
| 17 sáb | R$ 589,60 | |
| 18 dom | R$ 265,00 | |
| 19 seg | R$ 240,23 | |
| 20 ter | R$ 59,99 | freela de R$ 2.000,00 entra neste dia |
| 21 qua | R$ 180,30 | |
| 22 qui | R$ 111,11 | |
| 23 sex | R$ 250,60 | mesmo total; Supermercado R$ 121,60 + Jantar com amigos R$ 129,00 (Restaurantes), era só Supermercado R$ 250,60 |
| **Total** | **R$ 9.870,35** | |

Por categoria, de 1 a 23/10 (igual ao Fechamento e ao Ano › Dinheiro): Moradia R$ 3.200,00; Mercado
R$ 1.480,22; Casa e manutenção R$ 1.123,13; Educação R$ 890,00; Restaurantes R$ 812,40; Transporte
R$ 640,00; Presentes R$ 600,00; Saúde R$ 520,00; Lazer R$ 389,90; Assinaturas R$ 214,70. No
Encerramento (22:10), com o conserto e o almoço feitos, outubro chega a R$ 10.779,35, Restaurantes a
R$ 941,40 e Casa e manutenção a R$ 1.903,13; nenhuma tela mostra esses totais hoje.

## Ano, dinheiro e investimentos (revisão 10)

### Palavras

| Palavra | Quer dizer | Exemplo |
|---|---|---|
| guardado, guardou | dinheiro que **você pôs**, sem o rendimento, sempre com o destino ou o período | "R$ 38.400 guardados na reserva", "Guardado em 2026 R$ 12.370", "Guardado ao todo R$ 35.250,00" |
| vale hoje | o que o dinheiro guardado vale hoje, com o rendimento | "Hoje ela vale R$ 7.410,00, porque rendeu R$ 210,00" |
| rendeu | vale hoje menos guardado | "O que você guardou já rendeu R$ 3.569,92." |

### Meses de 2026

Entradas de R$ 12.400 por mês, e R$ 14.150 em julho (R$ 1.750 a mais). Os impostos do RJ entram nas
saídas de janeiro a março, na categoria **Impostos** do Ano › Dinheiro.

| Mês | Saídas | Sobra | Impostos do mês |
|---|---|---|---|
| Janeiro | R$ 11.730,40 | R$ 670 | IPVA, 1ª parcela, R$ 750,00 em 23/01 |
| Fevereiro | R$ 11.351,10 | R$ 1.049 | IPTU do Rio em cota única, R$ 1.386,00 em 06/02, e IPVA, 2ª parcela, R$ 750,00 em 20/02 |
| Março | R$ 10.390,75 | R$ 2.009 | IPVA, 3ª parcela, R$ 750,00 em 20/03 |
| Abril | R$ 11.302,00 | R$ 1.098 | pesaram dentista e revisão do carro (Transporte R$ 1.620,00 e Saúde R$ 1.180,00, pela tabela do Ano › Dinheiro) |
| Maio | R$ 9.488,30 | R$ 2.912 | |
| Junho | R$ 10.125,60 | R$ 2.274 | |
| Julho | R$ 10.760,20 | R$ 3.390 | Salvador, Lazer R$ 3.800,00 |
| Agosto | R$ 9.904,15 | R$ 2.496 | |
| Setembro | R$ 9.731,90 | R$ 2.668 | |
| Outubro, até 24/10 | R$ 9.870,35 | R$ 2.530 | |
| **Até agora** | **R$ 104.654,75** | **R$ 21.095,25** | IPVA R$ 2.250,00 e IPTU R$ 1.386,00, total R$ 3.636,00 |

- Entradas do ano: R$ 125.750,00. Sobra do ano na tela: **R$ 21.095** (9 meses fechados R$ 18.565 e
  outubro até agora R$ 2.530). Média por mês: **R$ 2.110**. Antes dos impostos eram R$ 24.731 e R$ 2.473.
- Saídas por categoria no ano: Moradia R$ 32.000,00; Mercado R$ 13.945,82; Casa e manutenção
  R$ 12.809,03; Educação R$ 8.900,00; Lazer R$ 8.845,90; Transporte R$ 7.340,00; Restaurantes
  R$ 5.770,00; Presentes R$ 4.999,00; Saúde R$ 4.310,00; Impostos R$ 3.636,00; Assinaturas R$ 2.099,00.
- O Ano › Dinheiro destaca Moradia, Mercado, Casa e manutenção e Impostos. As outras 7 ficam juntas em
  "Outras 7" (R$ 42.263,90). As categorias de cada mês na folha do Ano (Meses) saem da mesma tabela.
- Comparação com 2025 (D5, ilustrativa): Moradia R$ 30.000 → R$ 32.000; Restaurantes R$ 4.100 →
  R$ 5.770; Educação R$ 6.000 → R$ 8.900. O ano de 2025 é contado como 10 meses.
- Ano › Dias (D5): uma célula por dia, saídas de cada mês somam o total do mês. Escala de gastos com o
  zero separado e cinco faixas fixas (abaixo de R$ 100, de R$ 100 a R$ 250, de R$ 250 a R$ 500, de
  R$ 500 a R$ 1.000 e R$ 1.000 ou mais). "Tudo" é a média arredondada dos quatro níveis e não é
  nota de produtividade. A tela abre em Gastos. Todo dia 10 tem R$ 3.200 de contas fixas; até 24/10
  são 296 dias, 34 deles sem saída.

### Investimentos (D6, `critica-d6-v5.md`; troca a tabela da D4)

**Todos os valores são fictícios.** Nenhum número, quantidade, ativo ou data dos extratos reais entra
aqui; a estrutura (tipos, fontes, frequência) segue `docs/research/12-investimentos.md` §8,
`14-okx-api.md` e `15-extratos-do-dono.md`.

| Tipo | Onde | Vale em 24/10 | Guardado | Origem e data |
|---|---|---|---|---|
| Tesouro Direto | Tesouro Selic 2029 (reserva) R$ 22.480,00 e Tesouro IPCA+ 2035 R$ 6.874,15 | R$ 29.354,15 | R$ 22.000,00 + R$ 6.000,00 | arquivo da B3, posição de 23/10 |
| Ações e ETFs no Brasil | B3 | R$ 19.640,50 | R$ 16.500,00 | arquivo da B3 de 23/10, preço de fechamento de 23/10 |
| CDB do Inter | reserva | R$ 16.700,00 | R$ 16.400,00 | arquivo da B3 de 23/10 |
| Ações e ETFs nos EUA | conta internacional do Inter, US$ 2.480,00, 5 ativos | R$ 12.493,50 | R$ 10.300,00 (reais das remessas) | quantidades do extrato de agosto (conferido em 09/09), fechamento de 23/10 (Tiingo), PTAX de venda de 23/10, R$ 5,0377 |
| Cripto | OKX: trading R$ 7.010,40 (bitcoin R$ 6.120,40, USDT R$ 890,00) e staking R$ 3.486,17 (ether R$ 2.306,17, solana R$ 1.180,00) | R$ 10.496,57 | R$ 6.800,00 | chave só de leitura, hoje às 08:38 |
| **Total** | | **R$ 88.684,72** | **R$ 78.000,00** | |

- Rendeu: **R$ 10.684,72** (reserva R$ 780,00, IPCA+ R$ 874,15, ações no Brasil R$ 3.140,50, EUA
  R$ 2.193,50, cripto R$ 3.696,57).
- Guardado: R$ 63.400,00 até out/2025, R$ 15.575,00 nos últimos 12 meses, R$ 975,00 retirados em julho
  (Salvador). **Guardado em 2026: R$ 12.370,00** (de R$ 65.630,00 no fim de 2025 para R$ 78.000,00), o
  mesmo do Ano › Dinheiro. Os aumentos mês a mês são os da D4.
- Por mês, desde junho: R$ 1.800,00 = R$ 1.400,00 (reserva) + R$ 300,00 (cripto) + R$ 100,00 (ações no
  Brasil). As remessas para os EUA são avulsas.
- Série do gráfico, fim de cada mês de out/2025 a 24/10/2026 (vale / guardado / no CDI):
  65.800 / 63.400 / 65.800 · 67.530 / 64.515 / 67.620,36 · 70.000 / 65.630 / 69.460,24 ·
  70.290 / 66.745 / 71.319,84 · 72.285 / 67.860 / 73.199,38 · 72.170 / 68.975 / 75.099,06 ·
  73.540 / 69.375 / 76.304,11 · 74.645 / 69.775 / 77.522,08 · 77.845 / 71.775 / 80.353,10 ·
  79.935 / 72.600 / 82.039,47 · 81.765 / 74.400 / 84.718,92 · 85.385 / 76.200 / 87.427,09 ·
  88.684,72 / 78.000 / 89.951,79.
- No CDI, 12 meses: **R$ 89.951,79**, R$ 1.267,07 acima do valor de hoje. Guardado corrigido pela
  inflação: **R$ 81.103,54**, R$ 7.581,18 abaixo do valor de hoje. CDI de 13,65% ao ano e IPCA de 4,58% em
  12 meses, do Banco Central em 23/10 (simulados; mesmo método da D4).
- Staking: rendeu **R$ 23,80 em outubro e R$ 214,60 em 2026**, pago em mais moeda; conta como rendimento,
  não como guardado. Fica fora do saldo da conta de trading, e o app soma os dois.
- EUA: dividendos de agosto US$ 5,90 líquidos (30% retidos). O extrato de setembro chegou por e-mail em
  08/10 e **falta conferir** (próximo passo de Investimentos). Ao conferir, com US$ 6,30 de dividendos de
  setembro: US$ 2.486,30, R$ 12.525,23, rendeu R$ 10.716,45, CDI R$ 1.235,34 acima.
- Cripto em outubro: bitcoin +7,0% em dólar, dólar −0,8%, em reais +6,1% (igual à D4).
- **Reserva de emergência**: R$ 38.400 de R$ 60.000, no Tesouro Selic (R$ 22.480,00 hoje) e no CDB do
  Inter (R$ 16.700,00 hoje). Vale **R$ 39.180,00**, rendeu R$ 780,00. Faltam R$ 21.600 (16 meses de
  R$ 1.400, fevereiro de 2028). A meta conta o guardado. Só `investimentos.html` mostra o valor de hoje.
- Ano: a manchete passa a ser "19 livros lidos e R$ 12.370 guardados em 2026." e o número do ano
  "Reserva de emergência R$ 38.400, de R$ 60.000, com R$ 1.400 por mês".

### Integrações de investimentos em Ajustes (D6)

| Integração | Estado | Datas |
|---|---|---|
| OKX | Só leitura (conectada), chave no cofre do Windows, sem IP fixo | última busca hoje às 08:38 |
| B3 | Por arquivo (Excel da Área do Investidor) | posição de 23/10, importada em 23/10; relatório de outubro no começo de novembro |
| Conta internacional do Inter | Por extrato (PDF por e-mail, quantidades conferidas à mão) | agosto conferido em 09/09; setembro chegou em 08/10, falta conferir; custódia DriveWealth desde 15/07/2025, antes APEX |
| Cotações | Em dia: B3 (fechamento de 23/10), OKX pública (08:38), Banco Central (PTAX, CDI e IPCA de 23/10), Tiingo (fechamento de 23/10, chave gratuita só de cotação) | hoje às 08:38 |

| Assunto | Fato |
|---|---|
| **Meta do Japão (substituída)** | a meta "Viagem ao Japão" **não existe** (dado de exemplo mal entendido). No lugar: **"Reserva de emergência: 6 meses de custo de vida"**, R$ 38.400 de R$ 60.000, no Tesouro Selic e num CDB do Inter, R$ 1.400 por mês; a tela de Investimentos mostra o valor de hoje com rendimento (R$ 39.180). Todos os valores são fictícios. Aplicado em todas as telas na D6; o "Japonês para a viagem" de Salas virou "Curso de japonês" |
| Carteira de exemplo (tipos) | ações e ETFs no Brasil (B3), Tesouro Direto, CDB do Inter, cripto na OKX com staking, ações e ETFs americanos pela **conta internacional do Inter** (custódia DriveWealth desde 15/07/2025; o dono conhece como APEX), em dólar com PTAX. Valores fictícios |
| Revisão do mês (exemplo de 1/11) | saídas de 25 a 31/10 de R$ 621,40; outubro fecha com R$ 11.400,75 de saídas (com o fim do mês) |
| **Fatura do Nubank (dados reais do ciclo, iteração 6)** | **fecha dia 24 e vence dia 1**. No sábado 24/10 a fatura **fecha hoje** (valor de exemplo R$ 4.312,80); vence em 01/11. Substitui "fecha 28/10, vence 05/11" em todas as telas |

### Fatura e vencimentos no calendário (D7, iteração 6)

Decisões 40 e 41 de `docs/plan/06-decisoes-pendentes.md`. Valores fictícios.

| Assunto | Fato |
|---|---|
| Ciclos da fatura do Nubank | fatura de outubro: compras de 25/09 a 24/10, fecha hoje, vence 01/11 (domingo). Fatura de novembro: de 25/10 a 24/11, vence 01/12. Compras até o fim do dia 24 ainda entram na de outubro |
| Fatura de setembro | R$ 3.964,10, fechou em 24/09 e venceu em **01/10**, paga por transferência (não conta de novo nas saídas). Antes ficava em 05/10; o dia 5 perdeu a marca |
| Calendário do mês | do dia 1 ao 31 (sem dias de setembro e novembro na grade). Filete liso sob os dias 1 a 24 (fatura de outubro) e tracejado sob 25 a 31 (fatura de novembro); marca "Fatura fecha" no dia 24 |
| Camada "Vencimentos" | desligada por padrão: contas fixas e faturas só como marcas, fora da escala e sem valor de gasto no dia 10. Ligada: valor no dia e a lista 01/10 fatura de setembro R$ 3.964,10 · 10/10 aluguel e condomínio R$ 3.200,00 (R$ 2.450,00 + R$ 750,00) · 30/10 conta de luz R$ 286,40, a pagar · 01/11 fatura de outubro R$ 4.312,80 até agora. `mes-calendario.html#vencimentos` abre com a camada ligada (link "Fatura vence" da Semana) |
| Semana às 08:40 | "Logo ali": fatura fecha hoje, vence 01/11; na "Semana que vem" a marca de vencimento fica no domingo 01 |
| Fechamento | "Fecha hoje · vence 01/11"; ao fechar outubro, "Outubro fechado até 24/10. A fatura fecha no fim do dia." |

## Onde o app já usa estes dados (28/10/2026, WPs 2.12 e 3.10)

Estes dados continuam sendo a referência dos exemplos, das fixtures e dos e2e. Nem tudo que a tabela
descreve acontece no app ainda.

| Assunto | Estado |
|---|---|
| Agenda de 24/10 e a sincronização das 08:38 | Só nos drafts e nos testes. O app não tem a agenda do Google (WP 2.1, depende do passo P-G): o Hoje diz "Sem agenda conectada" e o teste do apêndice injeta a agenda simulada. |
| Sono de 24/10 (acordou às 07:30, registro às 07:32) e janela de sono | No app: Ajustes › Horários guarda a janela e o registro manual (WP 2.11). A janela de sono vem desligada e sem horários até o dono preencher; os horários do exemplo não são padrão. |
| Céu, sol e clima | O sol de 24/10 no Rio (05:13 e 18:01) é o que a SunCalc devolve no app (WP 2.10). O clima vem do Open-Meteo, com a leitura das 08:00 para as 08:40 e a das 22:00 para o Encerramento (WP 2.9). |
| Resumo das salas (Reading Room e Gaming Room) | O app lê o resumo v1 das duas salas (WP 3.5). O Hoje mostra o que está lendo e jogando, sem inventar horas de leitura. |
| Envio pelo celular e fila offline | Ainda não existem (WPs 1.11 e 2.6, passo P-T). |

## Onde o app já usa estes dados (fase 1, 28/10/2026, WP 1.19)

| Assunto | Estado |
|---|---|
| Fatura do Nubank (fecha dia 24, vence dia 1), parcelas, limites e saídas por dia | No app: contas, fatura, parcelas e limites (WPs 1.1, 1.6 e 1.8), telas de Dinheiro (1.10) e calendário com o ciclo da fatura e as contas fixas (1.18). Os valores deste arquivo são só de exemplo e de teste. |
| Revisão e fechamento de outubro | No app: Mês › Fechamento e Mês › Importação (WP 1.9b). Extrato e fatura entram só em OFX. CSV e PDF dos bancos ainda não são lidos (WPs 1.4 e 1.5 esperam os arquivos do passo T-1). |
| Carteira de exemplo (Tesouro, B3, CDB, EUA, cripto) | No app: Dinheiro › Investimentos (WP 1.16) lê a posição, o guardado e o valor de hoje do banco, com origem e data. Os números da tabela D6 aparecem só nas fixtures e nos testes. |
| B3 | Por arquivo: Relatório Consolidado mensal (WP 1.14) e Movimentação e Negociação do ano (X-1), em Dinheiro › Importar. |
| OKX | Por arquivo (CSVs, WP 1.15) e pela API só de leitura (V-7, Ajustes › OKX). A chave fica no cofre. A primeira leitura real ainda não foi conferida pelo dono. |
| Conta internacional do Inter (DriveWealth) | Por extrato em PDF (V-8) ou por saldo à mão. O PDF real ainda não foi conferido pelo dono. |
| Cotações | Tiingo e PTAX de venda (V-9, Ajustes › Cotações), com Alpha Vantage como reserva. Sem chave ou sem rede, o valor mantém a última cotação, com a data. |
| Meu Pluggy | Opcional e desligado (V-1, Ajustes › Meu Pluggy): a busca entra como prévia em Mês › Importação. O sinal do cartão ainda não foi conferido com dados reais. |
| Ano | No app (V-3), com Meses, Dias, Dinheiro e Prateleira. Os números do apêndice servem de exemplo e de fixture; o Ano mostra o que o banco tem. |
| Sono pela pulseira | Pelo Gadgetbridge (V-10, Ajustes › Pulseira), com passos e frequência de repouso opcionais (X-3). Nenhum dado de sono sai do PC nem vai ao MCP. A pulseira do dono ainda não foi ligada. |
| Humor | Três toques no Encerramento (X-10) e um bloco no Ano. Sem nota. |
| Last.fm | Artistas e faixas do ano no Ano (X-9), com a chave do dono no cofre. |
| Claude | MCP de leitura (V-4) e revisão agendada (V-6), ambos desligados até o dono ligar em Ajustes. Os números do rascunho vêm das fichas do app. |
| Integrações em Ajustes (D6) | No app: Integrações, Meu Pluggy, OKX e Cotações mostram o estado e a última leitura de cada fonte (WPs 1.17, V-1, V-7, V-9, V-10 e X-9). |
