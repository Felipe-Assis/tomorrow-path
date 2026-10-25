# 14 — API da OKX: carteira, Earn e staking (teste somente leitura)

## Resumo

- **A chave do `.env` é só de leitura** (`perm = read_only`, conferido em 25/10/2026 antes de qualquer outra chamada). Sem IP fixo, ela não expira por falta de uso: a regra dos 14 dias só vale para chaves com Trade ou Withdraw.
- **Os GETs privados testados responderam.** As exceções: OKUSD e compra/venda fiat estão bloqueados na região, e dois arquivos (extrato mensal e arquivo trimestral) exigem um POST antes, que não fiz.
- **O patrimônio na OKX fica em três lugares**: conta de trading (13 moedas), **On-chain Earn** (103 ordens de staking ativas, 4 moedas, todas flexíveis) e funding (vazia). O staking **não entra** no saldo da conta de trading. Somar só `account/balance` deixaria uma parte grande de fora.
- **O histórico vem quase todo da funding**: `asset/bills-history` vai até fev/2021 e tem os tipos de staking, rendimento e Pix. Mas o rendimento do staking gera ~108 lançamentos por dia, e o primeiro carregamento leva minutos (1 pedido/s, 100 itens por página).
- **Ordens e execuções pela API só cobrem 3 meses.** Para negociações antigas, o CSV de Trading History continua necessário (ou um arquivo trimestral que exige POST, fora deste teste).
- **Cotação em BRL pela API pública existe, mas é recente**: velas diárias de BTC-BRL só a partir de 07/02/2024. Para datas anteriores, usar o par em USDT com USDT-BRL ou o PTAX.
- **Recomendação:** V1 com os CSVs (já baixados, trazem valor em BRL) e, logo depois, sincronização diária pela API: saldos, Earn e lançamentos novos. A API só tira a foto do dia e acrescenta o que é novo. Segredo no keyring do Windows, nunca no `.env`.

## Como ler este documento

- **(V)** verificado: li na documentação oficial ou vi na resposta da API em **25/10/2026**. **(I)** inferido: dedução minha. **(NV)** não consegui verificar.
- A documentação oficial é uma página única com ~5 MB de HTML. Baixei a página e li as seções citadas pelo título ([D1]).
- **Privacidade:** o teste registrou só o código de resposta, a quantidade de itens, os tipos de produto e de lançamento e os meses cobertos. Nenhum saldo, quantidade, preço pago, ID de ordem, endereço, uid ou nome da chave. Moedas aparecem como contagem. Os scripts ficaram em `docs/research/tmp-e1/` e foram apagados no fim.
- Complementa `12-investimentos.md` §1.1 (OKX) e §4 (modelo de dados). O E2 (`15-extratos-do-dono.md`) descreve os arquivos em detalhe; aqui só comparo a cobertura.

---

## 1. Autenticação, limites e permissões

### 1.1 Assinatura (V, [D1] "REST Authentication")

| Item | Regra |
|---|---|
| Cabeçalhos | `OK-ACCESS-KEY`, `OK-ACCESS-SIGN`, `OK-ACCESS-TIMESTAMP`, `OK-ACCESS-PASSPHRASE` |
| Texto assinado | `timestamp + MÉTODO + caminho + corpo`. Num GET, a query string faz parte do caminho e não há corpo |
| Assinatura | HMAC SHA256 com a secret key, em Base64 |
| Horário | ISO 8601 em UTC com milissegundos (`2020-12-08T09:08:57.715Z`). Diferença maior que **30 s** em relação ao servidor dá erro 50102. Hora local com fuso é "a causa mais comum" desse erro |
| Horário do servidor | `GET /api/v5/public/time`, público, 10 pedidos a cada 2 s |
| Passphrase | definida na criação da chave; a OKX guarda só o hash e não recupera |

- No teste, o relógio do PC estava a **0,5 s** do servidor (V). (I) Mesmo assim, o app deve pedir `public/time` quando receber 50102 e corrigir a diferença, sem depender do relógio do Windows.
- Basta a biblioteca padrão do Python (`hmac`, `hashlib`, `base64`, `urllib`). O teste não usou SDK (V).

### 1.2 Domínio (V)

| Domínio | Para quem |
|---|---|
| `openapi.okx.com` | domínio indicado desde 20/05/2026, "funcionalmente idêntico" a `www.okx.com`, que continua funcionando [D2] |
| `us.okx.com` / `eea.okx.com` | contas registradas em app.okx.com (EUA, Austrália) e my.okx.com (UE); `openapi` não funciona para elas [D1] |

- A conta do dono respondeu em `openapi.okx.com` (V). (I) A OKX Brasil usa o domínio global.
- A documentação diz: **"usuários de algumas entidades (ex.: Brasil) só depositam na conta de trading"** [D1, "Get deposit address"] (V). Isso explica a conta de funding vazia.

### 1.3 Limites de requisição (V, [D1] "Rate Limits")

- O limite muda por endpoint (ver as tabelas da seção 2). Endpoints privados contam **por usuário**; públicos, **por IP**. Estourar o limite dá erro **50011**.
- (I) O app faz poucas chamadas por dia, e só o primeiro carregamento do histórico chega perto dos limites (§3.3).

### 1.4 Permissões e como conferir (V, [D1] "API key permissions", "Get account configuration")

| Permissão | O que libera |
|---|---|
| **Read** | ver dados da conta, como lançamentos e histórico de ordens |
| Trade | enviar e cancelar ordens, **transferir entre contas**, mudar configurações |
| Withdraw | sacar |

- **Como conferir:** `GET /api/v5/account/config` (5 pedidos a cada 2 s). O campo `perm` vale `read_only`, `trade` ou `withdraw`. O campo `ip` vem vazio quando não há IP ligado.
- (I) `perm` pode juntar mais de um valor separados por vírgula. A regra segura é aceitar só se o conjunto for exatamente `{read_only}`; qualquer outro valor bloqueia a sincronização.
- **Validade:** chave **sem IP e com Trade ou Withdraw** expira após 14 dias sem uso. A chave do dono, só leitura e sem IP, **não cai nessa regra** (V, [D1]). Isso esclarece a frase ambígua do FAQ citada em `12-investimentos.md` §1.1.
- Até 20 IPs por chave (V). (I) Internet doméstica costuma mudar de IP; ligar a chave a um IP pode quebrar a sincronização sem aviso.

---

## 2. Endpoints só de leitura

Todos são GET. "Página" significa `limit` de no máximo 100, com `after` (mais antigos) e `before` (mais novos), sempre do mais recente para o mais antigo. Limites e alcance são da documentação [D1] (V). A última coluna diz se respondeu no teste da §3.

### 2.1 Saldos

| Endpoint | O que retorna | Limite | Alcance | Teste |
|---|---|---|---|---|
| `account/balance` | Conta de trading: `totalEq` (USD) e, por moeda, `eq`, `cashBal`, `availBal`, `eqUsd`. Moeda com saldo zero não aparece | 10 / 2 s | agora | sim |
| `asset/balances` | Conta de funding: `bal`, `availBal`, `frozenBal` por moeda; só moedas com saldo | 6 / s | agora | sim (vazia) |
| `asset/asset-valuation?ccy=USD` | Valor total e por conta: `funding`, `trading`, `earn` (o `classic` está obsoleto). Unidades: BTC, USDT, USD, EUR e outras; **sem BRL** | 1 / s | agora | sim |
| `asset/non-tradable-assets` | Moedas que não se negociam mais na OKX, mas ainda estão na conta | 6 / s | agora | sim |

### 2.2 Earn e staking

| Endpoint | O que retorna | Limite | Alcance | Teste |
|---|---|---|---|---|
| `finance/staking-defi/orders-active` | **On-chain Earn** (staking): uma linha por ordem com `ccy`, `protocolType` (`defi`), `state` (1 rendendo, 2 resgatando, 8 pendente, 9 on-chain, 13 cancelando), `term` (0 = flexível), `apy`, `investData[].amt`, `earningData[].earnings`, `purchasedTime`. Sem paginação | 3 / s | ordens ativas | sim |
| `finance/staking-defi/orders-history` | Ordens encerradas; página por `ordId` | 3 / s | não informado | sim |
| `finance/staking-defi/offers` | Produtos disponíveis (APY, prazo) | 3 / s | — | não chamado |
| `finance/staking-defi/eth/balance` | ETH staking: saldo de **BETH** "na conta inteira", somando trading, funding e o que está em resgate; `totalInterestAccrual` | 6 / s | agora | sim |
| `finance/staking-defi/eth/purchase-redeem-history` | Compras e resgates de ETH staking; página por horário | 6 / s | não informado | sim (vazio) |
| `finance/staking-defi/sol/balance` e `sol/purchase-redeem-history` | O mesmo para SOL (**OKSOL**) | 6 / s | idem | sim |
| `finance/savings/balance` | Simple Earn flexível (poupança/empréstimo): `amt`, `earnings`, `loanAmt`, `pendingAmt`, `rate` | 6 / s | agora | sim (vazio) |
| `finance/savings/lending-history` | Rendimento do empréstimo | 6 / s | **1 mês** | sim (vazio) |
| `finance/stable-rewards/balance` | Stable Rewards (stablecoins), com ganho acumulado | 5 / 2 s | agora | sim |
| `finance/okusd/account` | OKUSD | 2 / 2 s | agora | **bloqueado na região** (51773) |
| `finance/flexible-loan/loan-info` | Empréstimo com garantia | 5 / 2 s | agora | sim (vazio) |
| `finance/sfp/dcd/order-history` | Dual Investment | 1 / s | não informado | sim (vazio) |

**Auto Earn** (V, [O10], atualizado em 27/08/2026): o dinheiro fica na conta de trading e rende por empréstimo (USDT, USDC, pago de hora em hora) ou staking (ETH, SOL, DOT, TRX, ADA, pagos em dias diferentes por moeda). A API mostra isso em `account/balance` com `autoLendStatus` e `autoLendMtAmt` (V, [D1]). O teste também recebeu um campo `autoStakingStatus` que **não está na documentação** (V na resposta, NV na doc).

### 2.3 Lançamentos, depósitos e saques

| Endpoint | O que retorna | Limite | Alcance | Teste |
|---|---|---|---|---|
| `asset/bills` | Lançamentos da funding: `ccy`, `balChg`, `bal`, `type`, `ts`, `billId` | 6 / s | **1 mês** | sim |
| `asset/bills-history` | O mesmo, **desde 01/02/2021**; atualiza a cada ~30 s | **1 / s** | desde fev/2021 | sim |
| `account/bills` | Lançamentos da trading: `type`, `subType`, `balChg`, `bal`, `fee`, `pnl`, `ordId`, `ts`; filtros `begin`/`end` | 5 / s | **7 dias** | sim |
| `account/bills-archive` | Idem | 5 / 2 s | **3 meses** | sim |
| `account/bills-history-archive` | Arquivo trimestral desde fev/2021, sem o trimestre atual. Precisa de um **POST** antes; o arquivo fica pronto em ~2 h e o link vale 5 h 30. O POST passou a 1 pedido a cada 10 s em 11/06/2026 [D2] | GET 10 / 2 s | desde fev/2021 | só GET: "faça o pedido antes" (51604) |
| `asset/deposit-history` | Depósitos de cripto: `ccy`, `amt`, `state`, `txId`, `ts` | 6 / s | 100 mais recentes por padrão, com página | sim |
| `asset/withdrawal-history` | Saques de cripto | 6 / s | idem | sim |
| `fiat/deposit-order-history` | **Depósitos em reais** (método `PIX`) | não lido | não informado | sim |
| `fiat/withdrawal-order-history` | Saques em reais | não lido | não informado | sim |
| `fiat/buy-sell/history` | Compra e venda fiat | — | — | **bloqueado na região** (50051) |
| `asset/monthly-statement` | Extrato mensal; precisa de POST antes | 10 / 2 s | último ano | só GET: 51604 |

Tipos de lançamento da funding que importam ao TomorrowPath (V, [D1] "Asset bills details"):

| Código | Significado | Uso no modelo |
|---|---|---|
| 1 / 2 | Depósito / saque | entrada / retirada de dinheiro |
| 80 / 82 | Assinatura / resgate de DeFi ou staking | movimento interno (não muda o "guardado") |
| 83 | Rendimento de staking | rendimento |
| 89 | Rendimento de depósito | rendimento |
| 130 / 131 | Vindo da / indo para a conta de trading | movimento interno |
| 137 / 138 / 139 | ETH staking: assinatura, troca, rendimento | interno / rendimento |
| 75 / 76 | Simple Earn flexível: assinatura, resgate | interno |
| 116–118 | Fiat: ordem criada, concluída, cancelada | entrada em reais |

### 2.4 Ordens, execuções e conversões

| Endpoint | O que retorna | Limite | Alcance | Teste |
|---|---|---|---|---|
| `trade/orders-history` | Ordens concluídas; filtros `instType`, `begin`, `end` | 40 / 2 s | 7 dias | não chamado |
| `trade/orders-history-archive` | Idem | 20 / 2 s | **3 meses** | sim |
| `trade/fills` / `trade/fills-history` | Execuções: preço, quantidade, taxa | 60 / 2 s · 10 / 2 s | 3 dias · **3 meses** | sim |
| `asset/convert/history` | Conversões ("Convert") | 6 / s | não informado | sim |
| `trade/easy-convert-history` | Conversão de saldos pequenos | não lido | não informado | sim (vazio) |

### 2.5 Cotações (públicas, sem chave)

| Endpoint | O que retorna | Limite | Alcance | Teste |
|---|---|---|---|---|
| `market/ticker?instId=BTC-BRL` | Último preço e volume de 24 h | 20 / 2 s por IP | agora | sim (BTC, ETH, SOL e USDT em BRL) |
| `market/tickers?instType=SPOT` | Todos os pares de uma vez | 20 / 2 s | agora | não chamado |
| `market/history-candles` | Velas (1D etc.), até 300 por pedido | 20 / 2 s | "anos recentes". **BTC-BRL diário só desde 07/02/2024**; BTC-USDT tem 2021 | sim |
| `market/index-tickers?quoteCcy=USD` | Índices em USD/USDT/BTC/USDC; **sem BRL** | 20 / 2 s | agora | sim (1.264 índices) |
| `market/exchange-rate` | Só `usdCny`, média de 2 semanas | 1 / 2 s | — | sim; **inútil para BRL** |

- (I) Para valor em reais: usar o par `XXX-BRL` quando ele existir na data. Fora disso, usar `XXX-USDT` × `USDT-BRL`. Antes de fev/2024, usar `XXX-USDT` × PTAX, marcado como estimado. É a regra de `12-investimentos.md` §2, agora com a data de corte.

---

## 3. Teste real, somente leitura (25/10/2026)

### 3.1 Como foi feito

1. Script em Python só com a biblioteca padrão. O `.env` foi lido em memória e nenhum valor foi impresso, gravado ou enviado.
2. Primeira chamada privada: `account/config`. **Resultado: `perm = read_only`**, conta principal, modo de conta 1 (Spot), sem IP ligado (V).
3. Com isso confirmado, só GETs, com pausa entre as chamadas. Nenhum POST, nenhum pedido de arquivo.
4. A saída do script era um resumo por endpoint (código, contagem, tipos, meses), nunca a resposta crua. Uma conferência de dupla contagem comparou valores **em memória** e imprimiu só verdadeiro ou falso, com as moedas trocadas por letras.

### 3.2 O que respondeu

| Área | Endpoint | Resultado (sem valores) |
|---|---|---|
| Config | `account/config` | só leitura; conta principal; sem IP |
| Trading | `account/balance` | **13 moedas** |
| Funding | `asset/balances` | vazia |
| Total | `asset/asset-valuation` | há saldo nas contas **trading** e **earn**; o valor da trading bate com `totalEq` |
| Não negociáveis | `asset/non-tradable-assets` | 1 moeda |
| **Staking** | `staking-defi/orders-active` | **103 ordens ativas**, todas `defi` (On-chain Earn), **flexíveis**, estado "rendendo"; **4 moedas**, 3 produtos; compradas entre 2024-07 e 2026-10. Muitas ordens por moeda (1, 10, 45 e 47): cada compra vira uma ordem |
| Staking encerrado | `staking-defi/orders-history` | 14 ordens, de 2024-08 a 2026-04 |
| ETH / SOL staking | `eth/balance`, `sol/balance` e históricos | sem posição; históricos vazios |
| Simple Earn | `savings/balance`, `lending-history` | vazios |
| Stable Rewards | `stable-rewards/balance` | 1 moeda listada |
| Empréstimo, Dual Investment | `flexible-loan/loan-info`, `sfp/dcd/order-history` | vazios |
| OKUSD | `okusd/account` | HTTP 403, 51773 "Feature not available in your region" |
| Depósitos cripto | `asset/deposit-history` | 7, de 2022-04 a 2025-06 |
| Saques cripto | `asset/withdrawal-history` | 0 |
| **Pix** | `fiat/deposit-order-history` | 45 depósitos, todos `PIX`, 1 moeda (BRL), de 2024-04 a 2026-10 |
| Pix (saída) | `fiat/withdrawal-order-history` | 3, `PIX`, de 2026-01 a 2026-09 |
| Fiat compra/venda | `fiat/buy-sell/history` | 50051 "compliance restrictions in your country or region" |
| Funding (lançamentos) | `asset/bills` (1 mês) | 100 na 1ª página, tipos 89 e 131 |
| Funding (histórico) | `asset/bills-history` | 40 páginas (4.000 itens) cobrem só **37 dias** (19/09 a 25/10/2026). Tipos: 89 (~50%), 131 (~50%), 130, 80, 82, 137, 1, 2. Há dados antes de 2025-01 (2024-10 a 2024-12) e antes de 2023-01 (2 itens de 2022-04) |
| Trading (lançamentos) | `account/bills`, `bills-archive` | 100 por página, todos tipo 1 (transferência), subtipo 11; 100 itens = 3 dias |
| Ordens | `orders-history-archive` SPOT | 26 ordens limitadas, 3 pares, de 2025-11 a 2026-10 |
| Execuções | `fills-history` SPOT | 9, de 2026-07 a 2026-10 |
| Conversões | `asset/convert/history` | 4, todas de 2024-04 |
| Arquivos | `monthly-statement`, `bills-history-archive` | 51604 "faça o pedido antes" (exigem POST; não feito) |
| Cotações | `ticker` BTC/ETH/SOL/USDT-BRL e BTC-USDT | todos responderam |

### 3.3 O que isso ensina

- **Dupla contagem (V, teste em memória):** nas 4 moedas em staking, o valor aplicado é **maior** que o saldo da mesma moeda na conta de trading. O staking On-chain Earn **não está** dentro de `eq`; ele aparece separado no balde `earn` de `asset-valuation`, que não é desprezível. Patrimônio na OKX = trading + funding + Earn.
- (I) O padrão "89 + 131" de hora em hora é o rendimento pago na funding e logo levado para a trading. São ~108 lançamentos por dia que, para o TomorrowPath, viram **um rendimento por dia por moeda** (somar ao importar).
- (I) **Custo do primeiro carregamento:** a ~108 itens por dia desde meados de 2024, são dezenas de milhares de lançamentos. A 1 pedido/s com 100 itens, dá na ordem de 10 a 20 minutos. Depois, a sincronização diária pede 1 ou 2 páginas.
- **A API não substitui o CSV de negociações:** ordens e execuções só cobrem 3 meses. O arquivo trimestral (`bills-history-archive`) cobriria tudo, mas exige POST, e a regra deste teste era só GET (I: o POST só pede a geração de um arquivo, não mexe na conta; testar numa próxima rodada, com o aval do dono).
- **ETH e SOL "liquid staking":** o CSV de funding tem eventos "Liquid Staking" (ver §4), mas hoje não há BETH nem OKSOL. (I) Foi uma posição antiga, já desfeita.

---

## 4. API × CSV × PDF

Arquivos em `C:/Users/Felipe/Documents/Extratos/Extratos OKX` (só os cabeçalhos e os nomes de tipo foram lidos aqui; o detalhe está no E2).

| Fonte | O que cobre | Período | Valor em BRL? | Limitação |
|---|---|---|---|---|
| **CSV Funding History** | Lançamentos da funding: 8 colunas (`id`, `Time`, `Type`, `Amount`, saldo antes e depois, `Symbol`, `Amount-BRL`); 14 tipos (Deposit, Withdrawal, Buy, Sell, Convert, Stake, Redeem staking, Deposit yield, Liquid Staking…, To/From unified trading account, Received); 17 símbolos; 24.409 linhas | 01/02/2021 a 23/10/2026 (no nome do arquivo) | **sim**, por linha | exportação manual; D+1 |
| **CSV Trading History** | Execuções spot e conversões: 22 colunas, com preço, taxa e saldo, **e as versões em BRL**; 16 pares (BRL, USDT e `-CONVERT`); 372 linhas | 23/10/2023 a 23/10/2026 (o download vai até 3 anos) | **sim** | manual; só spot |
| **PDF do extrato mensal** | Resumo do mês (detalhe no E2) | um mês | (NV aqui) | PDF; ruim para importar |
| **PDF de IR 2024/2025** | Relatório anual para a Receita | um ano | — | fora do escopo (o app não calcula imposto) |
| **API: saldos e Earn** | Foto de hoje: trading, funding, Earn por ordem | agora | não (USD/USDT) | não guarda histórico de posição |
| **API: `asset/bills-history`** | Os mesmos eventos do CSV de funding | desde 01/02/2021 | **não** | 1 pedido/s; sem `Amount-BRL` |
| **API: ordens e execuções** | Negociações | **3 meses** | não | histórico curto |
| **API: Pix** | Depósitos e saques em reais | desde 2024-04 no teste | é BRL | — |

**Qual usar para cada coisa** (I):

| Pergunta do app | Fonte |
|---|---|
| "Quanto tenho hoje na OKX?" | API: `account/balance` + `asset/balances` + `staking-defi/orders-active` (+ `savings`, `stable-rewards`, `eth`/`sol` se tiverem saldo). Conferir com o total de `asset-valuation` |
| "Quanto guardei?" (entradas − retiradas) | API `fiat/deposit-order-history` e `withdrawal-order-history` (Pix, já em reais) + depósitos e saques de cripto. Para o passado, o CSV de funding (`Deposit`, `Withdrawal`) |
| "Quanto rendeu o staking?" | Tipos 83/89/139 da funding (API daqui para frente; CSV para o passado), somados por dia |
| Custo em reais de cada compra antiga | **CSV de Trading History** (`Filled_price-BRL`, `Fee-BRL`); a API não guarda isso por mais de 3 meses |
| Carga inicial do passado | **CSVs** (já baixados, com BRL). A API completa só o período depois da data final do arquivo |
| Extrato mensal em PDF | Não importar. Serve só para o dono conferir |

---

## 5. Recomendação para o TomorrowPath

### 5.1 O que eu faria

1. **V1: CSVs primeiro.** O leitor de funding e o de trading, como já previsto em `12-investimentos.md` §5.2. Eles trazem o valor em reais, que a API não dá, e cobrem 2021 até hoje de uma vez.
2. **Logo depois: sincronização diária pela API, só leitura.** Uma vez por dia, ao abrir o app (o mesmo momento da cotação diária):
   - `account/config` → se `perm` não for exatamente `read_only`, **para** e avisa: "a chave da OKX tem permissão demais; crie outra só de leitura".
   - Saldos + Earn → uma `position` por moeda e por lugar (trading, funding, Earn), origem "API", qualidade "medida".
   - `asset/bills-history` com `before` = último `ts` importado → só os lançamentos novos. Os rendimentos de hora em hora viram um por dia.
   - Pix (`fiat/*-order-history`) → entradas e retiradas em reais.
   - `trade/fills-history` com `before` = última execução → compras e vendas novas (cabe na janela de 3 meses se o app abrir ao menos uma vez por trimestre; se não abrir, pedir um CSV novo).
3. **Deduplicação:** `billId` da API e `id` do CSV são fontes diferentes. (I) Na emenda, cortar por data: o CSV vale até a sua data final, e a API vale depois dela. A deduplicação por chave do lote de ADR-05 cobre o resto.
4. **Segredo:** API key, secret e passphrase no **keyring do Windows** (Windows Credential Locker), com nomes `okx.api_key`, `okx.secret_key` e `okx.passphrase`, como os outros segredos em `docs/plan/04-integracoes.md`. O app pede os três uma vez numa tela de Ajustes e não mostra mais. Depois disso, **apagar o `.env`**: o acordo da API pede chave cifrada, "nunca em texto puro em repositório ou log" [O6], e o `.env` hoje está em texto puro dentro da pasta do repositório (fora do Git pelo `.gitignore`, conferido).
5. **Sem IP fixo** (internet doméstica), aceitando que a chave não expira. Revisar a chave uma vez por ano e apagá-la na OKX se o app deixar de usá-la.

### 5.2 Mudanças no modelo de `12-investimentos.md` §4 (I)

| Ponto | Mudança |
|---|---|
| `account` | Uma conta "OKX" basta. O lugar dentro da OKX (trading, funding, Earn) vira um campo da `position` (`venue`), para somar sem contar duas vezes |
| `investment_movement.kind` | Rendimento de staking como `rendimento`, agregado por dia. Assinatura e resgate de staking e transferências entre trading e funding **não** viram movimentação visível: são internos |
| `position.origem` | `api` passa a existir. A foto diária da API vence a posição calculada pelos lançamentos |
| `price` | Guardar a fonte da conversão para BRL: par BRL, USDT × USDT-BRL ou USDT × PTAX (antes de 07/02/2024) |

### 5.3 Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Chave com mais permissão do que deveria | Uma chave vazada poderia transferir ou sacar | Conferir `perm` a cada sincronização e parar se não for `read_only` |
| Vazamento da chave só de leitura | Expõe a carteira inteira e o histórico de Pix | keyring, nunca em log; apagar o `.env`; apagar a chave na OKX se não usar mais |
| Earn fora do saldo | Patrimônio aparece bem menor que o real | Somar trading + funding + Earn e conferir com `asset-valuation` (diferença > 2% vira aviso na prévia) |
| Volume de lançamentos de rendimento | Banco e fila de revisão inundados | Agregar por dia e por moeda na importação; nunca mostrar lançamento de hora em hora |
| Primeiro carregamento lento (1 pedido/s) | Minutos de espera | Carga inicial pelo CSV; API só para o que vier depois |
| Janela de 3 meses para ordens | Buraco nas negociações se o app ficar parado | Avisar quando a última sincronização tiver mais de 60 dias; pedir CSV novo |
| Recursos bloqueados no Brasil (OKUSD, fiat buy-sell) | Erros 51773/50051 | Tratar como "não disponível na sua região", não como falha |
| Campos sem documentação (`autoStakingStatus`) e mudanças da API (domínio novo em 2026, Stable Rewards desativado em 07/2026 [D2]) | Leitor quebra sem aviso | Ler só os campos documentados; registrar a versão do leitor; testar com o changelog ao subir a V1 |
| Relógio do PC errado | Erro 50102 | Ajustar pela `public/time` |
| Termos da API | Uso fora do pessoal | Só leitura, só a própria conta, sem republicar cotação [O6] |

---

## 6. O que muda em `12-investimentos.md` (para o coordenador)

- §1.1 "Lançamentos da conta de funding e do Earn: NV" → **verificado**: `asset/bills` (1 mês, 6/s), `asset/bills-history` (desde fev/2021, 1/s), endpoints de staking e Earn da §2.2.
- §1.1 "Validade" → a chave só de leitura sem IP **não expira**; a regra dos 14 dias é só para Trade/Withdraw.
- §1.1 `bills-history-archive`: o limite de 1 pedido a cada 10 s é o do POST, e o arquivo exige POST.
- §2 "11 pares em BRL": a vela diária em BRL só existe desde 07/02/2024 (BTC-BRL).
- §5.4, risco "Cripto em Earn ou staking fora do saldo" → **confirmado** na conta do dono; a mitigação passa a ser somar o Earn pela API.
- §6, pergunta 3 ("há saldo em Earn ou staking?") → **sim**: On-chain Earn flexível em 4 moedas; sem ETH/SOL staking no momento.

---

## 7. Fontes

Todas acessadas em 25/10/2026.

| Ref | Fonte | URL | Leitura |
|---|---|---|---|
| D1 | OKX — API v5 docs (página única): Overview, REST Authentication, Rate Limits, Trading Account, Order Book Trading, Market Data, Public Data, Funding Account, Financial Product (On-chain earn, ETH/SOL staking, Stable Rewards, OKUSD, Simple earn flexible, Flexible loan, Dual investment) | https://www.okx.com/docs-v5/en/ | lida por seção (HTML baixado inteiro) |
| D2 | OKX — Changelog da API v5 (entradas de 2026: domínio `openapi.okx.com` em 20/05; `bills-history-archive` em 11/06; Stable Rewards em 14/07) | https://www.okx.com/docs-v5/log_en/ | trecho até mai/2026 lido; entradas posteriores por resumo |
| O6 | OKX — API Agreement (28/07/2026) | https://www.okx.com/en-sg/help/okx-api-agreement | citado de `12-investimentos.md` [O6] |
| O10 | OKX — Introduction to Trading Account Auto Earn and its rules (publicado 23/07/2025, atualizado 27/08/2026) | https://www.okx.com/en-us/help/introduction-to-trading-account-auto-earn-and-its-rules | lida |
| T1 | Teste somente leitura com a chave do dono (GETs da §3.2) | `https://openapi.okx.com/api/v5/...` | chamadas em 25/10/2026; registrados só contagens e tipos |
| T2 | API pública: `market/ticker`, `market/history-candles` (BTC-BRL a partir de 07/02/2024), `market/index-tickers`, `market/exchange-rate` | https://openapi.okx.com/api/v5/market/history-candles?instId=BTC-BRL&bar=1D | chamadas sem chave |
| X1 | Cabeçalhos dos CSVs de Funding History e Trading History do dono | arquivo local (não copiado) | lidos só cabeçalho, tipos e contagem de linhas |
| P1 | TomorrowPath — `docs/plan/04-integracoes.md` (keyring, Windows Credential Locker) | arquivo do repositório | lido |
