# 15 — Extratos reais do dono: o que serve para ver o progresso dos investimentos

## Resumo

- **Principal: Relatório Consolidado mensal da B3** (85 Excel, nov/2019 a set/2026): foto do fim de cada mês
  com valor por ativo. Sozinho, dá a linha de patrimônio da parte B3 desde set/2021, sem calcular nada.
- **Úteis:** Movimentação (B3) e Funding History (OKX) para guardado e rendimento; Negociação (B3) e Trading
  History (OKX) para compras e vendas. **Redundantes:** PDFs de Movimentação e Negociação, consolidado anual.
  **Não servem:** relatórios de IR da OKX e informes de empréstimo da B3.
- **Armadilhas:** ação emprestada só aparece na aba de empréstimos; o mês no nome do consolidado pode estar
  errado; 99% das 24 mil linhas do Funding History são rendimento de hora em hora; `Order id` da OKX perde
  dígitos se lido como número; UTC-3 no CSV e UTC no extrato.
- **Faltam:** Caixinhas, posição de staking em arquivo estruturado e negociações da OKX antes de out/2023.
- **EUA (§10):** o extrato mensal da DriveWealth dá posição e dividendos em dólar; o imposto retido vem como
  `DIVNRA`; o custo das posições vindas da Apex aparece 0,00 e os REITs não são marcados.

## Como ler este documento

- **(V)** visto no arquivo em 25/10/2026 com um script que só conta linhas, tipos de coluna e categorias.
  **(I)** inferido. **(NV)** não consegui verificar.
- **Privacidade:** nenhum valor, saldo, quantidade, número de conta, de contrato, UID ou ID de ordem foi
  escrito aqui. Os ativos da B3 aparecem só como contagem por tipo. As moedas da OKX aparecem pelo código,
  sem quantidade, porque a escolha da fonte de cotação depende delas. Os nomes dos CSV da OKX terminam num
  hash, que troquei por `<hash>`.
- A pasta `C:/Users/Felipe/Documents/Extratos` foi lida e não alterada. Nada foi copiado para o repositório.
  Os scripts de inspeção ficaram em `docs/research/tmp-e2/` e foram apagados no fim.
- As fixtures em `docs/research/fixtures-extratos/` são **sintéticas** (§8).
- Modelo de dados de referência: `docs/research/12-investimentos.md` §4.

---

## 1. Inventário

| Pasta | Arquivos | Formato | Período coberto | Veredito |
|---|---|---|---|---|
| B3 › Relatorio Consolidado | 85 mensais (82 meses distintos) + 6 anuais | xlsx | mensais nov/2019 a set/2026; anuais 2020 a 2025 | **útil, principal** |
| B3 › Movimentação | 6 xlsx + 6 pdf (um por ano) | xlsx, pdf | 23/09/2021 a 21/10/2026 | **útil** (xlsx); pdf redundante |
| B3 › Negociação | 5 xlsx + 5 pdf (2022 a 2026) | xlsx, pdf | 05/01/2022 a 21/10/2026 | **útil** (xlsx); pdf redundante |
| B3 › Informe Emprestimo | 2 pdf (ano-base 2024 e 2025) | pdf, 1 página | anual | não serve |
| OKX › Funding History | 1 csv | csv | nome diz 01/02/2021; dados de 01/04/2022 a 23/10/2026 | **útil** |
| OKX › Trading History | 1 csv | csv | nome diz 23/10/2023; dados de 27/10/2023 a 08/10/2026 | **útil** |
| OKX › Account Statement (set/2026) | 1 pdf, 2 páginas | pdf | foto de 01/10/2026 00:00 UTC | conferência |
| OKX › Relatório para IR 2024 e 2025 | 2 pdf, 2 páginas cada | pdf | posição em 31/12 | não serve |
| DriveWealth › extrato mensal (set/2026) | 1 pdf, 11 páginas | pdf | 01 a 30/09/2026 | **útil** (§10) |
| DriveWealth › relatório auxiliar de IR 2025 | 1 pdf, 5 páginas | pdf | dez/2024 e dez/2025 | uso único (§10) |

---

## 2. B3 (Área do Investidor)

### 2.1 Relatório Consolidado (mensal e anual)

Um arquivo por mês, com uma aba por classe de ativo. Cada aba tem cabeçalho na linha 1, uma linha por
ativo (ou por lote, na renda fixa), uma linha vazia e uma linha "Total". (V)

| Aba | Em quantos arquivos | Colunas | Uso |
|---|---|---|---|
| Posição - Ações | 58 | Produto, Instituição, **Conta**, Código de Negociação, CNPJ da Empresa, Código ISIN / Distribuição, Tipo (ON, PN, PNA), Escriturador, Quantidade, Quantidade Disponível, Quantidade Indisponível, Motivo, Preço de Fechamento, Valor Atualizado | posição e valor |
| Posição - Empréstimos | 29 (desde jul/2024) | Produto, Instituição, Natureza (sempre "Doador"), **Número de Contrato**, Modalidade (D1, Registro), OPA, Liquidação antecipada, Taxa, Comissão, Data de registro, Data de vencimento, Quantidade, Preço de Fechamento, Valor Atualizado | ações emprestadas: **somar à posição** |
| Posição - Fundos | 56 | igual a Ações, com CNPJ do Fundo e Administrador; Tipo "Cotas" | FIIs e ETFs |
| Posição - BDR | 19 (2021 a 2023) | igual a Ações, sem CNPJ | BDR |
| Posição - Renda Fixa | 57 | Produto ("CDB - EMISSOR"), Instituição, Emissor, Código, Indexador (DI, IPCA), Tipo de regime (DEPOSITADO, REGISTRADO), Data de Emissão, Vencimento, Quantidade, Quantidade Disponível, Quantidade Indisponível, Motivo, Contraparte, Preço Atualizado MTM, Valor Atualizado MTM, Preço Atualizado CURVA, Valor Atualizado CURVA, mais 2 colunas sem nome | CDBs |
| Posição - Tesouro Direto | 66 | Produto ("Tesouro IPCA+ 2035"), Instituição, Código ISIN, Indexador (IPCA, prefixado), Vencimento, Quantidade, Quantidade Disponível, Quantidade Indisponível, Motivo, **Valor Aplicado**, Valor bruto, Valor líquido, Valor Atualizado | Tesouro: guardado e valor |
| Proventos Recebidos | 58 | Produto, Pagamento, Tipo de Evento (Rendimento, Juros Sobre Capital Próprio, Dividendo, Reembolso, Juros, Restituição de Capital, Amortização), Instituição, Quantidade, Preço unitário, Valor líquido. Nos anuais: só Produto, Tipo de Evento, Valor líquido | redundante com Movimentação |
| Reembolsos de Empréstimo | 28 | mesmas colunas da Movimentação; nos anuais, 3 colunas | redundante com Movimentação |
| Negociações | 55 (só mensais) | Código de Negociação, Período (Inicial), Período (Final), Instituição, Quantidade (Compra/Venda/Líquida), Preço Médio (Compra/Venda) | redundante com Negociação |

Tipos de ativo vistos nas posições (V): ações (ON, PN, PNA), cotas de fundos listados (FIIs e ETFs, sem
distinção no arquivo), um BDR (até 2023), CDBs de três emissores (indexados ao DI e ao IPCA), títulos do
Tesouro IPCA+ e Prefixado, e ações emprestadas.

**Armadilhas (V, salvo marcação):**

| Armadilha | Detalhe | O que o leitor faz |
|---|---|---|
| Ação emprestada some da aba Ações | Em set/2026, de 10 ativos emprestados, 7 não estão em "Posição - Ações" | Posição = Ações + Empréstimos, por código. (I) As quantidades de um mesmo código nas duas abas se somam; conferir com um mês real antes de escrever o leitor |
| Arquivo sem nenhuma aba | 25 arquivos (todos os mensais de nov/2019 a ago/2021 e o anual 2020) têm só `workbook.xml`; o openpyxl devolve zero abas | Tratar como "sem posição neste mês", não como erro |
| Mês do nome errado | Não há data de referência dentro do arquivo. `2024-outubro.xlsx` tem proventos e negociações de **setembro**/2024; o outubro real é `2024-outubro(1).xlsx`. Não existe arquivo com nome de set/2024. jul/2021 aparece 3 vezes (sem abas) | Tirar o mês do nome, conferir com as datas de "Proventos Recebidos" e "Negociações"; se não bater, perguntar na prévia |
| Rodapé dentro da tabela | Linha vazia + linha com "Total" na coluna anterior ao valor, e "-" nas outras | Parar na primeira linha vazia; nunca somar a linha "Total" |
| Renda fixa por lote | De jun a nov/2025 a aba tem de 71 a 98 linhas, uma por aplicação | Agrupar por (Emissor, Indexador, Vencimento) ou por Código para a tela; guardar os lotes |
| MTM vazio | Em CDB, as colunas MTM vêm "-"; só a CURVA tem valor | Usar "Valor Atualizado CURVA" |
| Quantidade como texto | Na aba Proventos, Quantidade é texto: "1.000" (ponto de milhar), "12,5" (vírgula decimal) ou vazio | Converter com regra pt-BR; nas outras abas é número |
| "-" no lugar de vazio | Campos numéricos vazios vêm como o texto "-" | Ler "-" como nulo, nunca como zero |
| Datas em texto | Todas as datas são texto `dd/mm/aaaa`, não data do Excel | Converter explicitamente |
| Dados pessoais | Coluna **Conta** (número da conta na corretora) e **Número de Contrato** | Descartar na leitura; nunca gravar em log |
| Mesmo cabeçalho, nome de aba como chave | Os cabeçalhos não mudaram de 2021 a 2026 (uma variante por aba, salvo os anuais) | Identificar a aba pelo nome e conferir o cabeçalho; falhar se mudar |

O relatório anual repete a foto de dezembro com proventos do ano somados. (I) Redundante com o mensal de
dezembro.

### 2.2 Movimentação

Uma aba "Movimentação", cabeçalho na linha 1, sem rodapé, sem cabeçalho repetido. Colunas (V):
`Entrada/Saída` (Credito, Debito), `Data` (texto dd/mm/aaaa), `Movimentação`, `Produto` ("CÓDIGO - NOME",
"Tesouro IPCA+ 2035" ou "CDB - EMISSOR"), `Instituição`, `Quantidade` (número), `Preço unitário`,
`Valor da Operação` (número ou "-").

| Ano | Linhas |
|---|---|
| 2021 | 3 |
| 2022 | 376 |
| 2023 | 451 |
| 2024 | 684 |
| 2025 | 1.107 |
| 2026 (até 21/10) | 1.939 |

Instituições (V): Inter DTVM (com duas grafias, "INTER DISTRIBUIDORA DE TITULOS E VALORES MOBILIARIOS LTDA"
e "INTER DTVM LTDA"), Banco Inter, Banco do Brasil (desde 2025) e Nu Invest (2021 e 2023).

Tipos de movimentação, em todas as linhas de 2021 a 2026 (V):

| Grupo | Tipos (linhas) | Tem valor? |
|---|---|---|
| Empréstimo de ações | Empréstimo (1.328) | 543 com valor, 785 sem (NV: se o valor é a remuneração ou o valor do contrato) |
| Liquidação de compra e venda | Transferência - Liquidação (1.124) | 798 com preço e valor, 326 sem |
| Custódia | Transferência (719), RETIRADA DE CUSTODIA (2) | sem valor |
| Proventos | Rendimento (679), Juros Sobre Capital Próprio (112), Dividendo (87), Reembolso (71), Juros (4), Restituição de Capital (2), Dividendo - Transferido (2), Amortização (1) | com valor |
| Compra e venda | Compra (100), Venda (99), COMPRA / VENDA (6) | Tesouro com valor; futuros sem valor |
| Renda fixa | APLICAÇÃO (27), RESGATE ANTECIPADO/ (56) | com valor |
| Custo | Cobrança de Taxa Semestral (16, Tesouro) | com valor |
| Eventos societários | Atualização (19), Desdobro (2), Grupamento (2), Bonificação em Ativos (2), Incorporação (1), Fração em Ativos (3), Leilão de Fração (3), Resgate de Cotas (2) | quase sempre sem valor |
| Subscrição | Direito de Subscrição, Direitos de Subscrição - Exercido / Não Exercido, Cessão de Direitos (- Solicitada), Recibo de Subscrição, Solicitação de Subscrição, Direito Sobras de Subscrição (- Não Exercido): 91 no total | quase sempre sem valor |

Tipos de ativo (linhas / ativos distintos) (V): ações 3.264 / 24; códigos de final 11 (FIIs, ETFs ou
units) 878 / 21; direitos e recibos de subscrição 101 / 14; CDB 89; Tesouro Direto 69 / 10 títulos; mini
contratos futuros de índice e de dólar 150 / 2 (só 2022); BDR 3 / 1; uma LIG; um fundo de final 31.

**Armadilhas (V, salvo marcação):**

- **Liquidação duplica a negociação.** Uma compra de ação aparece em Negociação (data do pregão) e de novo
  aqui como "Transferência - Liquidação" (data da liquidação). (I) Somar as duas duplica a compra.
- **"Empréstimo" não é compra nem venda.** A ação emprestada continua sendo do dono. As 1.328 linhas não
  podem mexer na posição nem no guardado.
- **"Reembolso"** é o provento pago por quem pegou a ação emprestada (I, pelo par com a aba "Reembolsos de
  Empréstimo"). Conta como provento.
- **Tipos com grafia irregular:** "RESGATE ANTECIPADO/" com barra no fim, "APLICAÇÃO" em maiúsculas,
  "Credito" e "Debito" sem acento. Comparar por texto exato, numa tabela de tipos versionada.
- **2021 não tem arquivo de Negociação.** As compras de 2021 só existem aqui.
- Duas grafias da mesma instituição (acima): normalizar.

### 2.3 Negociação

Uma aba "Negociação". Colunas (V): `Data do Negócio` (texto), `Tipo de Movimentação` (Compra, Venda),
`Mercado` (Mercado à Vista, Mercado Fracionário, Futuro), `Prazo/Vencimento` ("-" ou data, só nos
futuros), `Instituição`, `Código de Negociação`, `Quantidade`, `Preço`, `Valor`.

| Ano | Linhas | Instituições |
|---|---|---|
| 2022 | 274 | Inter DTVM |
| 2023 | 136 | Inter DTVM, Nu Invest |
| 2024 | 91 | Inter DTVM |
| 2025 | 105 | Inter DTVM |
| 2026 (até 21/10) | 78 | Inter DTVM |

**Armadilhas (V):**

- **Fracionário tem outro código:** o mesmo ativo aparece como `XXXX3` no lote padrão e `XXXX3F` no
  fracionário (178 linhas). Tirar o "F" final antes de ligar ao ativo.
- **Futuros (156 linhas, só 2022):** mini-índice e mini-dólar. Não são posição; o resultado (ajuste
  diário) não está em nenhum destes arquivos. (I) O TomorrowPath ignora e avisa na prévia.
- O PDF tem também "Total Compra" e "Total Venda" por página; o Excel não. (I) Não fazem falta.

### 2.4 PDFs de Movimentação e Negociação

Mesmo conteúdo do Excel, paginado (Movimentação 2026: 150 páginas; Negociação 2026: 15), com um bloco de
"Filtros aplicados" (datas, tipo, instituição) e uma linha com o nome do titular. (V) **Redundantes.**
Ler PDF de tabela quebra mais; o leitor usa só o Excel.

### 2.5 Informe de empréstimo

PDF de uma página no modelo do Informe de Rendimentos Financeiros da Receita, emitido pela B3 como fonte
pagadora: quadros de rendimentos tributáveis, isentos, exclusivos, saldos e um detalhamento de renda fixa.
(V) Serve para a declaração de IR. **Não serve** para o TomorrowPath, que não faz imposto
(`12-investimentos.md` §3.5).

---

## 3. OKX

### 3.1 Funding History (CSV)

| Item | O que vi (V) |
|---|---|
| Encoding | UTF-8 com BOM; quebras CRLF |
| Linha 1 | Não é o cabeçalho: três células `UID:…`, `Account Type:…`, `Time Zone:UTC-3`, cada uma com um **BOM no meio da linha** |
| Cabeçalho (linha 2) | `id`, `Time`, `Type`, `Amount`, `Before Balance`, `After Balance`, `Symbol`, `Amount-BRL` (o `id` também começa com BOM) |
| Linhas de dados | 24.409, todas com 8 colunas, ordem **da mais nova para a mais antiga** |
| Período real | 01/04/2022 a 23/10/2026, embora o nome do arquivo diga 01/02/2021. (I) Não havia movimento antes |
| Linhas por ano | 2022: 2; 2023: 2; 2024: 295; 2025: 3.677; 2026: 20.433 |
| `Time` | `aaaa-mm-dd hh:mm:ss`, em UTC-3, sem fuso no valor; 6.593 horários com mais de uma linha |
| Números | ponto decimal, até 18 casas, sem separador de milhar, sem notação científica |
| `id` | texto de 10 a 13 caracteres |
| `Amount-BRL` | vazio em 141 linhas, todas de rendimento de uma moeda sem par em reais |

Tipos de lançamento, com sinal e moedas (V):

| `Type` | Linhas | Sinal | Moedas | Primeiro mês |
|---|---|---|---|---|
| Deposit yield | 12.064 | + | ARB, AVAX, BABY, COMP, EIGEN, ETH, POL, SOL, SOLV, USDT | 2024-08 |
| To unified trading account | 12.005 | − | todas, inclusive BRL | 2022-04 |
| From unified trading account | 138 | + | ADA, BNB, BRL, BTC, DOGE, ETH, POL, SOL, USDT, XRP | 2024-02 |
| Stake | 88 | − | BTC, ETH, POL, SOL, USDT | 2024-08 |
| Deposit | 52 | + | BRL, BTC, POL, USDT, XRP | 2022-04 |
| Liquid Staking subscription | 29 | − | ETH | 2024-07 |
| Redeem staking | 13 | + | BTC, ETH, USDT | 2024-08 |
| Convert | 8 | + e − | ADA, BTC, DOGE, USDT, XRP | 2024-04 |
| Withdrawal | 3 | − | BRL | 2026-01 |
| Received | 3 | + | NIGHT | 2025-12 |
| Buy / Sell | 2 / 2 | + / − | BRL, BTC, SOL | 2024-04 |
| Liquid Staking swapping / earnings | 1 / 1 | + | ETH | 2026-07 |

O que isso diz (I):

- **Há staking e Earn.** "Stake" e "Redeem staking" são entradas e saídas de produtos de rendimento;
  "Liquid Staking" é o staking líquido de ETH; "Deposit yield" é o juro do Earn, pago de hora em hora.
- **99% das linhas são rendimento.** "Deposit yield" e "To unified trading account" andam em par, no mesmo
  horário: o juro cai e é movido para a conta de negociação. O leitor deve **agrupar o rendimento por dia e
  por moeda** em vez de criar 24 mil movimentações.
- **Dinheiro guardado em reais:** `Deposit` e `Withdrawal` em BRL (45 depósitos e 3 saques). Depósitos de
  cripto vindos de fora (BTC, POL, USDT, XRP) também são dinheiro guardado, avaliado pelo `Amount-BRL`.
- **O CSV não mostra o saldo em staking.** `Before Balance` e `After Balance` são da conta de funding. O
  saldo aplicado seria a soma de Stake e Redeem, frágil. A posição vem do extrato mensal (§3.3) ou da API
  (E1, `docs/research/14-okx-api.md`).

### 3.2 Trading History (CSV)

| Item | O que vi (V) |
|---|---|
| Encoding e linha 1 | iguais ao Funding History (BOM, CRLF, linha de UID e fuso antes do cabeçalho) |
| Cabeçalho | `id`, `Order id`, `Time`, `Trade Type`, `Symbol`, `Action`, `Amount`, `Trading Unit`, `Filled Price`, `PnL`, `Fee`, `Fee Unit`, `Position Change`, `Position Balance`, `Balance Change`, `Balance`, `Balance Unit`, `Filled_price-BRL`, `Pnl-BRL`, `Fee-BRL`, `Balance-BRL`, `Balance_change-BRL` |
| Linhas | 372, todas com 22 colunas, da mais nova para a mais antiga |
| Período | 27/10/2023 a 08/10/2026 (2023: 72; 2024: 114; 2025: 102; 2026: 84) |
| `Trade Type` | sempre Spot; `PnL` e `Position Change` sempre zero |
| Pares | ETH-BRL, BTC-BRL, BTC-USDT, ETH-USDT, XRP-USDT, SOL-USDT, SOL-BRL, USDT-BRL, BNB-USDT, ADA-USDT, DOGE-USDT e conversões `XXX-BRL-CONVERT` (ETH, BTC, SOL, XRP, BNB) |

**Armadilhas (V):**

- **Uma ordem, várias linhas.** Cada linha é uma perna: uma na moeda comprada e outra na moeda paga
  (`Balance Unit`). 124 ordens têm 2 linhas, 23 têm 4, 2 têm 6 e 2 têm 10 (execuções parciais). Agrupar por
  `Order id`.
- **`Order id` com 18 ou 19 dígitos** e `id` com 19 ou 20: passam de 2^53, então ler como número de
  ponto flutuante (ou abrir no Excel) arredonda e junta ordens diferentes. Ler sempre como texto.
- **Conversões sem `Action`.** Nas 18 linhas `-CONVERT`, a direção vem do sinal de `Balance Change`.
- **Taxa** negativa, na moeda recebida (`Fee Unit`), com o equivalente em `Fee-BRL`.
- **Buraco de histórico:** o arquivo cobre só os últimos 3 anos. O funding começa em abr/2022, então
  negociações entre abr/2022 e out/2023, se houve, faltam (NV). A ajuda da OKX diz que o download vai até
  28/01/2021 (`12-investimentos.md` §1.1); vale baixar de novo em partes.

### 3.3 Account Statement mensal (PDF)

Duas páginas (V): User ID, "Record date" (01/10/2026 00:00:00 UTC+0, ou seja, 30/09 às 21h em Brasília) e
uma tabela "Asset summary" com `Equity balance`, `Closing price in BRL` e `Equity value in BRL` por moeda
(ETH, BTC, SOL, BABY, EIGEN, COMP, POL, NIGHT, ARB, AVAX, USDT, BRL) e o total em reais. O rodapé diz que o
saldo **inclui as contas de funding, de negociação e de "finance"** (Earn e staking).

- É a única fonte em arquivo com a **posição completa, staking incluso, já em reais**. (I) Boa para
  conferir, uma vez por mês, o patrimônio calculado pelo CSV ou pela API.
- A OKX só gera os últimos 12 meses (`12-investimentos.md` §1.1). Ler PDF é frágil.
- **Fuso diferente do CSV** (UTC contra UTC-3): a foto "de setembro" é de 21h do dia 30.

### 3.4 Relatórios para IR (2024 e 2025)

Emitidos pela OKX Serviços Digitais Ltda. Tabela "Seus ativos": ativo, quantidade, custo médio em reais,
situação em 31/12 do ano anterior e do ano. Notas: tokens de campanha ou de Earn entram com custo zero;
tokens anteriores ao lançamento da OKX no Brasil usam a cotação de uma data fixa. (V)

**Não serve** para o progresso: é uma foto anual com custo fiscal. (I) Pode servir uma vez, para
conferir o custo médio, mas o TomorrowPath não faz imposto.

---

## 4. Armadilhas comuns aos arquivos

| Tema | B3 | OKX |
|---|---|---|
| Encoding | xlsx (UTF-8 interno); acentos nos nomes de aba e de coluna | UTF-8 com BOM, inclusive no meio da linha 1 |
| Separador | — | vírgula |
| Números | células numéricas, exceto "-" e a Quantidade de Proventos (texto pt-BR) | texto com ponto decimal, até 18 casas |
| Datas | texto `dd/mm/aaaa`, sem hora | `aaaa-mm-dd hh:mm:ss` em UTC-3 (CSV) ou UTC (extrato) |
| Cabeçalho | linha 1 | linha 2 (linha 1 traz UID e fuso) |
| Rodapé | linha vazia + "Total" no consolidado | nenhum |
| Ordem | data decrescente | data decrescente |
| Identificadores | nenhum ID por linha; há linhas idênticas legítimas (Movimentação 2026: 88; 2025: 4; Negociação: 7 no total) | `id` por linha; `Order id` agrupa pernas |
| Dados pessoais | Conta, Número de Contrato; nome do titular nos PDFs | UID na linha 1; User ID no PDF |

**Deduplicação na B3 (I):** sem ID por linha, a chave é (arquivo-tipo, data, movimentação, produto,
instituição, entrada/saída, quantidade, valor) mais um contador para linhas idênticas, que existem e não
são erro (V, contagem na tabela acima). Importar o ano inteiro de novo deve trocar o lote do ano, não somar
(lote versionado, como na ADR-05).

---

## 5. Relevância

| Arquivo | Para quê | Veredito |
|---|---|---|
| Relatório Consolidado mensal (xlsx) | Posição e valor no fim de cada mês, por ativo; Tesouro com "Valor Aplicado" | **Essencial.** Dá a linha mensal da B3 desde set/2021 |
| Movimentação (xlsx) | Proventos, renda fixa (aplicação/resgate), Tesouro (compra/venda/taxa), eventos societários | **Essencial** |
| Negociação (xlsx) | Compra e venda de ações e fundos com preço; base do "quanto guardei" em renda variável | **Útil** |
| Funding History (csv) | Depósitos e saques em reais, rendimento do Earn, entradas e saídas de staking | **Essencial** para a OKX |
| Trading History (csv) | Compras, vendas e conversões de cripto | **Útil** (incompleto antes de out/2023) |
| Account Statement mensal (pdf) | Posição total com staking, em reais | Conferência mensal; a API substitui |
| Relatório Consolidado anual | Foto de dezembro + proventos do ano | Redundante (= mensal de dezembro) |
| Abas Negociações, Proventos Recebidos, Reembolsos de Empréstimo do consolidado | — | Redundantes com Negociação e Movimentação. (I) Proventos Recebidos pode ser a fonte do valor **líquido** se o da Movimentação for bruto (NV) |
| PDFs de Movimentação e Negociação | — | Redundantes |
| Informes de empréstimo (pdf) | IR | Não servem |
| Relatórios de IR da OKX (pdf) | IR | Não servem |

---

## 6. Mapeamento para o modelo de dados (`12-investimentos.md` §4)

### 6.1 Contas (`account`, `kind = investimento`)

Proposta (I): **uma conta por custodiante**, não por ativo. "Inter Investimentos (B3)" para tudo na Inter DTVM,
"CDB Inter" para Banco Inter, "CDB BB", "Nu Invest" (encerrada, só histórico), "OKX". Instituição vem da
coluna `Instituição` normalizada. As ações e ETFs americanos ganham uma conta "Inter EUA" à parte
(E3), em dólar, com custódia na DriveWealth (§10.5).

### 6.2 Por arquivo

| Arquivo / aba | Entidade | Campos | Regra |
|---|---|---|---|
| Consolidado › Posição - Ações, Fundos, BDR | `position` | `as_of` = último dia do mês de referência (nome conferido com as datas, §2.1); quantidade; valor = Valor Atualizado; origem `arquivo`; qualidade `medida` | Somar com Empréstimos pelo código |
| Consolidado › Posição - Empréstimos | `position` | idem, mesmo `asset_id` da ação | Somar à posição; guardar "emprestada" como atributo do lote, não como ativo |
| Consolidado › Posição - Renda Fixa | `position` + `asset` | asset: kind `renda fixa`, emissor, indexador, vencimento; valor = CURVA | Agrupar lotes do mesmo asset |
| Consolidado › Posição - Tesouro Direto | `position` + `asset` | asset: kind `Tesouro`, ISIN, indexador, vencimento; valor = Valor Atualizado; **Valor Aplicado** guardado à parte | Tesouro já traz guardado e valor |
| Consolidado › colunas de preço | `price` | Preço de Fechamento, fonte `b3-consolidado`, data do fim do mês | Preenche a cotação histórica mensal sem baixar o COTAHIST |
| Movimentação › Rendimento, Dividendo, JCP, Juros, Reembolso, Amortização, Restituição de Capital | `investment_movement` | kind `rendimento ou provento`; valor em centavos | Nunca conta como guardado |
| Movimentação › APLICAÇÃO, Compra (Tesouro), COMPRA / VENDA (Crédito) | `investment_movement` | kind `compra` | Entra no guardado (ver 6.3) |
| Movimentação › RESGATE ANTECIPADO/, Venda (Tesouro), COMPRA / VENDA (Débito), RETIRADA DE CUSTODIA | `investment_movement` | kind `venda` ou `vencimento` | Sai do guardado |
| Movimentação › Cobrança de Taxa Semestral | `investment_movement` | kind `taxa` | — |
| Movimentação › Transferência - Liquidação | — | — | **Ignorar** quando houver Negociação do mesmo ano; usar só em 2021 |
| Movimentação › Empréstimo, Transferência | — | — | Ignorar (não muda a posição do dono) |
| Movimentação › eventos societários e subscrição | `investment_movement` | kind novo **`evento`** (desdobro, grupamento, bonificação, subscrição) | Só ajusta quantidade; a posição do consolidado corrige o resto |
| Negociação (Mercado à Vista e Fracionário) | `investment_movement` | kind `compra`/`venda`; quantidade; valor; código sem o "F" | Base do guardado em renda variável |
| Negociação (Futuro) | — | — | Ignorar e avisar na prévia |
| Funding › Deposit / Withdrawal (BRL) | `investment_movement` | kind `entrada de dinheiro` / `retirada`; ID externo = `id` | Guardado da OKX |
| Funding › Deposit / Received (cripto) | `investment_movement` | `entrada de dinheiro` com valor do `Amount-BRL` (Deposit); `airdrop` (Received; era `rendimento` até a N-5, 23/11/2026) | — |
| Funding › Deposit yield, Liquid Staking earnings | `investment_movement` | kind `rendimento`, **um por dia e moeda** | Agregar; `Amount-BRL` vazio fica nulo e marcado |
| Funding › Stake, Redeem staking, Liquid Staking subscription/swapping | `investment_movement` | kind novo **`aplicação interna`** (move entre "livre" e "rendendo" dentro da OKX) | Não muda guardado nem patrimônio |
| Funding › To/From unified trading account | — | — | Ignorar (transferência interna) |
| Funding › Convert, Buy, Sell | `investment_movement` | kind `conversão` | — |
| Trading History | `investment_movement` | kind `compra`/`venda`/`conversão`; uma movimentação por `Order id`; taxa em `Fee-BRL`; ID externo = `Order id` (texto) | — |
| Account Statement (PDF) | `position` | `as_of` = Record date; valor = Equity value in BRL; qualidade `medida` | Conferência; a API faz o mesmo |

### 6.3 O que muda no modelo

| Mudança | Por quê |
|---|---|
| `investment_movement.kind` ganha **`evento`** e **`aplicação interna`** | Desdobro e subscrição mudam quantidade sem dinheiro; staking move cripto dentro da OKX sem ser compra nem saque |
| `position` ganha **`situação`** opcional (livre, emprestada, em staking) | A mesma moeda ou ação pode estar parte livre, parte emprestada ou rendendo; a tela soma tudo e mostra "parte emprestada" no detalhe |
| "Guardado" na B3 = compras − vendas e resgates (pelo valor), não entradas de dinheiro | (I) A B3 não mostra o dinheiro que sai do banco para a corretora. Na OKX, o guardado continua sendo depósito − saque |
| `price.source` aceita **`b3-consolidado`** | O consolidado já traz o fechamento mensal |
| `asset.kind` aceita **`futuro`** e **`direito`** só para descartar com aviso | Evita "ativo desconhecido" na prévia |
| Dedup da B3 por chave composta + lote anual versionado | A B3 não tem ID por linha |

---

## 7. O que falta

| Lacuna | Efeito | Saída proposta |
|---|---|---|
| **Ações, ETFs e REITs americanos (DriveWealth, via Inter)** | Não estão na B3 | Extrato mensal da DriveWealth (§10); faltam os outros meses e as remessas em reais (§10.6) |
| Caixinhas do Nubank e contas remuneradas | Fora da B3 (`12-investimentos.md` §1.3) | Extrato da conta + saldo à mão |
| Posição em staking em arquivo estruturado | O CSV não dá o saldo aplicado | API da OKX (E1) ou extrato mensal |
| Negociações da OKX antes de out/2023 | Custo de compra incompleto | Baixar de novo desde 2021, em partes; ou a API `bills-history-archive` (E1) |
| Consolidado de out/2026 | Mês aberto | Baixar no início de novembro |
| Dinheiro que vai do banco para a corretora (B3) | Guardado só pelas compras | Extrato do Inter, já previsto no leitor de extratos |
| Valor líquido × bruto dos proventos na Movimentação | Pode haver diferença em JCP | Conferir com a aba Proventos Recebidos num mês real (NV) |
| Significado do valor nas linhas "Empréstimo" | Remuneração do aluguel ficaria de fora | Conferir com o informe de empréstimo de um ano (NV) |

---

## 8. Fixtures sintéticas

Em `docs/research/fixtures-extratos/`. **Todos os valores, códigos, IDs e nomes são inventados**
("ABCD3 - EMPRESA EXEMPLO S.A.", "CORRETORA EXEMPLO DTVM LTDA", UID com zeros). Reproduzem as colunas e as
armadilhas, não o conteúdo.

| Arquivo | Armadilhas incluídas |
|---|---|
| `okx-funding-history.sintetico.csv` | BOM no início e no meio da linha 1; linha de UID e fuso antes do cabeçalho; CRLF; ordem decrescente; 18 casas decimais; par Deposit yield + To unified no mesmo horário; `Amount-BRL` vazio; Stake, Redeem, Liquid Staking, Convert, Received, Deposit e Withdrawal em BRL |
| `okx-trading-history.sintetico.csv` | `Order id` com 18 e 19 dígitos; duas pernas por ordem; conversão sem `Action`; taxa negativa na moeda recebida |
| `b3-movimentacao.sintetico.xlsx` | data em texto; "-" no lugar de vazio; Empréstimo, Transferência - Liquidação, Rendimento, JCP, APLICAÇÃO, "RESGATE ANTECIPADO/", taxa semestral, compra de Tesouro |
| `b3-negociacao.sintetico.xlsx` | lote padrão e fracionário (código com "F"); um contrato futuro |
| `b3-relatorio-consolidado-mensal.sintetico.xlsx` | seis abas; linha vazia + "Total" no rodapé; ação só emprestada; CDB com MTM vazio e CURVA preenchida; Tesouro com Valor Aplicado; Quantidade de Proventos como texto ("1.000" e "12,5") |

| `drivewealth-extrato-mensal.sintetico.txt` | texto extraído do PDF mensal da DriveWealth (§10.7) |

Não fiz fixture dos PDFs da B3 e da OKX: a recomendação é não lê-los. O da DriveWealth é a exceção (§10).

---

## 9. Recomendação

O que eu faria, em ordem:

1. **Primeiro leitor: Relatório Consolidado mensal da B3.** Com os 85 arquivos mensais que o dono já tem, a tela de
   investimentos nasce com a linha mensal de patrimônio da B3 desde set/2021, valores medidos, sem cotação
   e sem cálculo de posição. É o maior ganho por linha de código.
2. **Segundo: Funding History da OKX**, agregando o rendimento por dia. Responde "quanto guardei na OKX" e
   "quanto o Earn e o staking renderam". A posição da OKX vem da API só de leitura (E1); enquanto não houver,
   do extrato mensal digitado à mão uma vez por mês.
3. **Terceiro: Movimentação e Negociação da B3**, para proventos do mês e guardado em renda variável.
   Movimentação sem as linhas de liquidação, empréstimo e transferência.
4. **Trading History da OKX por último:** só serve para custo de compra, e o arquivo atual tem um buraco.
5. **Não ler PDF nenhum.** Todos são redundantes ou de IR.
6. Antes de escrever cada leitor: abrir um arquivo real **no PC do dono**, conferir as hipóteses marcadas
   (I) e (NV) acima, e só então fixar a versão do leitor. Os testes usam as fixtures sintéticas.

Riscos:

| Risco | Mitigação |
|---|---|
| Esquecer a aba Empréstimos e mostrar patrimônio menor | Teste com a fixture (ação só emprestada) |
| Contar compra duas vezes (Negociação + Liquidação) | Regra 6.2; conferir a posição calculada com a do consolidado |
| Arredondar `Order id` | Ler o CSV como texto; teste com 19 dígitos |
| 24 mil linhas de rendimento na fila de revisão | Agregar por dia e moeda antes da prévia |
| Fuso UTC × UTC-3 empurrar um lançamento para o mês errado | Guardar o horário com fuso; data civil em America/Sao_Paulo |
| Conta, contrato, UID chegarem a log ou captura | Descartar as colunas na leitura; log só com contagens |

---

## 10. DriveWealth (conta internacional do Inter)

Acrescentado em **26/10/2026** (iteração 6, parte E4). Pasta `Extratos/Extratos DriveWealth`, dois PDFs.
Lidos só em memória, com scripts que trocavam dígitos e palavras desconhecidas por marcadores e contavam
linhas. Nada foi copiado; os scripts ficaram fora do repositório e foram apagados. Mesma legenda: (V), (I), (NV).
Nenhum símbolo, nome de empresa, quantidade, preço ou valor da carteira real aparece aqui.

### 10.0 Resumo

- **O extrato mensal confirma a DriveWealth** como custodiante e executora; o Inter aparece como corretora
  apresentadora ("Inter Co Securities LLC"). Moeda única: USD. (V)
- **Serve para a posição:** a seção Holdings traz, por ativo, quantidade, preço e valor de mercado no fim do
  mês. É a foto mensal da carteira americana, como o consolidado da B3 é para a brasileira.
- **O imposto retido vem como `DIVNRA`, não `DIVTAX`:** cada dividendo gera duas linhas no mesmo dia, `DIV`
  (bruto) e `DIVNRA` (retenção de não residente, com o percentual na descrição). (V)
- **O custo de compra não veio da Apex:** em 12 das 16 linhas de posição, custo unitário e custo total vêm
  0,00 e o ganho é igual ao valor de mercado. (V, contagem) O custo só aparece no relatório anual de IR.
- **REITs não são marcados:** ficam na seção Equity, junto das ações, e no relatório de IR entram como
  "Ações". O app precisa de uma etiqueta à mão (decisão 29).
- **Faltam:** os outros meses, as remessas em reais (extrato da conta corrente do Inter) e um mês com compra,
  venda, depósito e taxa, para conhecer esses códigos.

### 10.1 Inventário

| Arquivo (IDs trocados) | O que é | Formato | Período | Veredito |
|---|---|---|---|---|
| `<id>_2025_file.pdf` | "Relatório Auxiliar de Imposto de Renda" do Inter, ano-calendário 2025 | PDF de 5 páginas, A4 retrato, impresso pelo Chromium; texto em pt-BR | situação em dez/2024 e dez/2025, mais os totais do ano | **uso único**: custo inicial |
| `Stmt_ITER_001_<conta>_Sep2026.pdf` | "Account Statement" mensal da DriveWealth | PDF de 11 páginas, carta paisagem, gerado pelo SQL Server Reporting Services; texto em inglês | 01 a 30/09/2026 | **útil**: posição e proventos do mês |

Os dois têm camada de texto e não precisam de OCR. (V) O nome do mensal traz o número da conta e o do anual um
identificador numérico: o leitor não copia o nome do arquivo para log.

### 10.2 Extrato mensal (Account Statement)

Toda página repete o cabeçalho (corretora, endereço, e-mail de atendimento, **número da conta** e **nome do
titular**) e o rodapé legal ("Clearing and execution services provided by DriveWealth, LLC…", "Page N of M"). (V)

| Páginas | Seção | Conteúdo (V) |
|---|---|---|
| 1 | **Account Summary** | Linhas `Beginning Account Value`, `Deposits`, `Dividend & Interest`, `Withdrawals`, `Other Activity`, `Net Change in Portfolio Value`, `Ending Account Value`; colunas `This Period` e `This Year` |
| 1 | **Asset Allocation Summary** | Linhas `Cash & Cash Equivalents`, `Equities`, `Options`, `Fixed Income`, `Mutual Funds`, `Other Assets`; colunas do período anterior e deste |
| 2 a 6 | Disclosures | Texto legal. Diz que o extrato sai todo mês com movimento e, sem movimento, pelo menos uma vez por trimestre, e que a atividade vem em ordem de data |
| 7 | **Balances** › Balance Summary | `Cash Balance`, `Margin Balance`, `Short Balance`, com `Trade Date Balance` e `Settlement Date Balance`; tabela por moeda (`Currency`, saldos, `Exchange Rate`, `USD Equivalent`) vazia, só com "Totals" |
| 8 | **Holdings** › Equity | `Description`, `Symbol`, `Quantity`, `Unit Cost`, `Total Cost`, `Market Price`, `Market Value`, `Gain/ (Loss)`, `A/C Type`. 15 linhas |
| 8 | **Holdings** › MoneyMarket funds | Mesmas colunas; 1 linha, o "Bank Sweep" (o dólar parado, depositado em bancos parceiros) |
| 8 | **Activity** | `Trade Date`, `Settle Date`, `Currency`, `Activity Type`, `Symbol / Description`, `Quantity`, `Price`, `Amount`. 6 linhas |
| 9 | **Sweep Activity** | Mesmas colunas; 3 linhas |
| 9 | Current Month Aggregate Interest Accrued | `Start Date`, `End Date`, `Average Rate`, `Accrued Interest Amounts`: só cabeçalho |
| 9 | Bank Balance Allocation | `Bank Name`, `Currency`, `Amount`: em que banco está o sweep |
| 9 | Fully Paid Securities Lending Interest Supplemental Report | `Loan Date`, `Symbol`, `Cusip`, `Quantity`, `Accrued Interest`, `Collateral`: só cabeçalho (não há aluguel de ações) |
| 9 a 11 | Avisos | Mudança regulatória (ações coletivas), novo banco no sweep, "Important Information", "End of Statement" |

**Tipos de evento vistos em set/2026 (V):**

| `Activity Type` | Seção | Linhas | Descrição | Sinal do `Amount` |
|---|---|---|---|---|
| `DIV` | Activity | 3 | nome do ativo + código `DIV:<SÍMBOLO>(<valor>/sh):TAXCD:A` | positivo |
| `DIVNRA` | Activity | 3 | nome do ativo + código `DIVNRA:<SÍMBOLO>(<valor>/sh):NRA` + `withholding @NN.NN%` | negativo, entre parênteses |
| `BUY` | Sweep Activity | 3 | o Bank Sweep, com o texto "Debit Sweep Program" | negativo, entre parênteses |

- Nas linhas de dividendo, `Quantity` vem 0 e `Price` é o valor por ação. Data de negócio igual à de
  liquidação nas 9 linhas. (V)
- Cada `DIV` tem o seu `DIVNRA` no mesmo dia e para o mesmo ativo. (V) A alíquota esperada é 30%
  (`12-investimentos.md` §8.2) (I).
- Neste mês não houve compra ou venda de ações, depósito, saque, taxa nem provento de REIT: os códigos desses
  eventos não estão na amostra (NV). Na API da DriveWealth o imposto separado se chama `DIVTAX` [U5]; no
  extrato, `DIVNRA` (V).

**Classes de ativo em Holdings** (contagem V; classe pelo código, I): 10 ações (2 delas ADRs de empresas
estrangeiras), 2 REITs, 3 ETFs (um deles de commodities) e 1 linha de sweep. Nenhuma linha diz "REIT"; a
palavra só aparece nos avisos legais. Só 2 descrições dizem "ETF". `A/C Type` é sempre `M`. Nada em opções,
renda fixa, fundos mútuos ou "Other Assets".

### 10.3 Relatório Auxiliar de IR (anual)

| Bloco | Conteúdo (V) |
|---|---|
| Cabeçalho | título, ano, nome do titular e um número |
| Rendimentos isentos e não tributáveis | Tipo 99 – Outros: variação cambial positiva de conta não remunerada; CNPJ e nome da fonte pagadora "N/A" |
| Bens e direitos › Saldo em conta | Grupo 06, Código 01 (depósito em conta corrente), País 249 – Estados Unidos; situação em dez/24 e dez/25 em R$; saldo em US$; **número da conta DriveWealth** |
| Bens e direitos › Ações | Grupo 03 (Participações societárias), Código 01 (Ações). Um bloco por ativo: `Cód.`, `Empresa`, `Qtde`, `Custo de aquisição` (US$), `Ptax de` (compra), `Situação em` dez/24 e dez/25 (R$); depois `Aplicação financeira › Rendimento ou Perda`, `Lucros e dividendos › Valor recebido`, `Imposto pago no exterior`, `Imposto pago no Brasil`. 12 blocos; os 2 REITs estão aqui |
| Bens e direitos › ETFs | Grupo 07 (Fundos), Código 99 (Outros fundos), mesmo bloco. 3 blocos |
| Avisos | o código do ativo pode mudar; o relatório pode não refletir migração de custódia, cancelamentos e eventos societários; ações transferidas por cancelamento têm como custo o **valor de mercado** na data, não o custo original |

- **É o único arquivo com custo das posições vindas da Apex** (V: o mensal traz 0,00). O aviso diz que, nas
  transferidas, esse custo pode ser o valor de mercado na migração. (I) Serve como "guardado desde a
  migração", não como custo histórico.
- Valores em R$ no formato brasileiro e em US$ no americano, no mesmo arquivo (V, pela forma dos números).
  Datas como `dez/25`.

### 10.4 Como ler o PDF

| Item | Recomendação |
|---|---|
| Biblioteca | `pdfplumber`, `page.extract_text()`, linha a linha. `find_tables()` acha só parte das tabelas do mensal e nenhuma no anual: não confiar nela (V) |
| Seções | localizar pelos títulos em maiúsculas (`HOLDINGS`, `ACTIVITY`, `SWEEP ACTIVITY`, `BALANCES`) e pelas linhas de cabeçalho de coluna, que são fixas; pular cabeçalho e rodapé repetidos em cada página |
| Linha de posição | ler **da direita para a esquerda**: os 8 últimos campos são `Symbol`, 6 números e `A/C Type`; o que sobra à esquerda é a descrição, que tem espaços |
| Linha de atividade | começa com duas datas, moeda e tipo; os 3 últimos campos são quantidade, preço e valor; o símbolo sai do código `TIPO:SÍMBOLO(...)` da descrição, mais confiável que o texto livre |
| Números | milhar com vírgula, ponto decimal; negativo **entre parênteses**; `$` só no resumo; quantidade com até 8 casas (frações de ação) |
| Datas | `mm/dd/aaaa`, padrão americano (09/03 é 3 de setembro) |
| Quebra de linha | a descrição longa do sweep continua na linha seguinte; juntar à anterior a linha sem números |
| Símbolos | há símbolo com ponto (classe de ação) e ADR de 5 letras; (I) o Tiingo usa hífen no lugar do ponto |
| Dados pessoais | conta e nome em toda página: descartar na leitura, nunca em log nem no nome do arquivo guardado |
| Fragilidade | layout de relatório (SSRS) que pode mudar sem aviso; o leitor confere títulos e cabeçalhos e falha com mensagem clara se mudarem |

### 10.5 Mapeamento para o modelo de dados (`12-investimentos.md` §4 e §8.5)

| Origem | Entidade | Regra |
|---|---|---|
| Conta | `account` | "Inter EUA", `currency = USD`, `custodian = DriveWealth`, instituição Inter |
| Holdings › Equity | `position` | `as_of` = último dia do período; quantidade; valor em US$ = `Market Value`; origem `arquivo`; qualidade `medida`; em R$ = valor × PTAX de venda do `as_of`, marcado estimado |
| Holdings › `Market Price` | `price` | fonte nova `drivewealth-extrato`, data do fim do período; preenche fins de mês sem chamar o Tiingo |
| Holdings › `Unit Cost`, `Total Cost` | — | **ignorar** quando 0,00; o custo vem do relatório anual ou das remessas em reais |
| Holdings › MoneyMarket funds (Bank Sweep) | `position` | ativo do tipo moeda (USD), `situação = livre`: o "dólar parado" |
| Activity › `DIV` | `investment_movement` | kind `rendimento ou provento`, valor em US$, ativo pelo símbolo do código; chave de dedup = (data, tipo, símbolo, valor) |
| Activity › `DIVNRA` | `investment_movement` | kind `imposto retido`, ligado ao `DIV` do mesmo dia e símbolo; a tela mostra o líquido |
| Sweep Activity › `BUY` (e a saída correspondente, NV) | — | ignorar: o dólar vai para o sweep dentro da mesma conta |
| Account Summary | `month_close.snapshot_json` | `Ending Account Value` confere a soma das posições; `Deposits` e `Withdrawals` em US$ conferem as remessas |
| Asset Allocation Summary | — | ignorar: o app calcula a alocação pela própria classificação |
| Relatório anual › `Custo de aquisição` | `investment_movement` (uma vez) | kind `entrada de dinheiro` "saldo inicial" por ativo, na data da migração, em US$ com o PTAX do relatório; `brl_quality = estimado` |
| Relatório anual › resto | — | não serve (imposto) |

**O que muda no modelo** (I): `asset.kind` ganha **`REIT`**, porque nenhum arquivo diz qual ativo é REIT e a
alocação separa REIT de ação (decisão 29); `price.source` aceita `drivewealth-extrato`.

### 10.6 O que falta para acompanhar o progresso

| Lacuna | Efeito | Saída proposta |
|---|---|---|
| Só um mês (set/2026) | Sem linha mensal | Baixar pelo app os últimos 12 meses (out/2025 a set/2026); antes disso, só o que estiver no e-mail |
| Guardado em reais | O extrato tem depósitos em US$, não o real que saiu | Remessas no extrato da conta corrente do Inter (taxa efetiva, `12-…` §8.5 regra 1) |
| Custo das posições vindas da Apex | 12 de 16 linhas com custo 0,00 | Relatório anual (custo na migração) ou os extratos da Apex até jul/2025, se o dono tiver |
| REIT × ação × ETF | O extrato não distingue | Etiqueta à mão por ativo, uma vez; ETF pela descrição quando houver |
| Códigos de compra, venda, depósito, saque e taxa | Leitor incompleto | Um extrato de mês com compra ou remessa; até lá, linha de tipo desconhecido vai para a prévia, sem importar |
| Provento de REIT | (I) Pode vir como `DIV` e ser reclassificado em parte como devolução de capital no informe fiscal americano | Tratar como provento; não corrigir depois (o app não faz imposto) |
| Juros do sweep e aluguel de ações | Tabelas vazias neste mês | Ler se aparecerem, como `rendimento ou provento` |

### 10.7 Fixture sintética

`docs/research/fixtures-extratos/drivewealth-extrato-mensal.sintetico.txt`: o **texto como o pdfplumber
extrai** as seções úteis (resumo, posição, atividade, sweep), com símbolos, nomes, conta e valores
**inventados**. Inclui: cabeçalho repetido com conta fictícia; descrição do sweep quebrada em duas linhas;
custo 0,00 com ganho igual ao valor; símbolo com ponto; quantidade com 8 casas; par `DIV` + `DIVNRA`; negativo
entre parênteses; milhar com vírgula; data `mm/dd/aaaa`. Não há fixture do relatório anual: é de uso único e
pode ser digitado.

### 10.8 Recomendação

1. **Posição americana pelo extrato mensal**, não à mão, assim que houver os 12 meses: o leitor de Holdings
   é pequeno (uma tabela de 9 colunas, lida pela direita) e dá a linha mensal em dólar sem cotação.
2. **Dividendo e imposto por `DIV` + `DIVNRA`**, com o código da descrição como chave.
3. **Custo inicial pelo relatório anual**, digitado uma vez e marcado como estimado.
4. **REIT como etiqueta do ativo**, definida pelo dono na primeira importação.
5. Antes de escrever o leitor: um segundo extrato, com compra e remessa, para fechar a tabela de códigos.
