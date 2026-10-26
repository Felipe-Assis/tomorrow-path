# R10 — Investimentos: o que dá para importar e como mostrar o progresso

## Resumo final por classe de ativo

Consolida este documento com `14-okx-api.md` (API da OKX) e `15-extratos-do-dono.md` (arquivos reais).
Detalhe por classe na §8.4.

| Classe | Fonte | Frequência | Fase |
|---|---|---|---|
| Ações, ETFs e FIIs no Brasil | **Relatório Consolidado mensal da B3** (posição e valor); Movimentação e Negociação da B3 (proventos, compras e vendas); fechamento diário pelo COTAHIST | arquivo mensal; cotação diária | MVP à mão; V1 com o leitor |
| Ações emprestadas | aba "Posição - Empréstimos" do mesmo consolidado, somada à posição | mensal | V1 |
| Tesouro Direto | consolidado da B3 (Valor Aplicado e Valor Atualizado); reserva: extrato do Selic | mensal | MVP à mão; V1 com o leitor |
| CDBs | consolidado da B3 (Valor Atualizado CURVA); aplicação e resgate também no extrato do banco | mensal | MVP à mão; V1 com o leitor |
| Cripto na OKX (conta de trading) | carga inicial pelos CSVs (Trading e Funding History, com valor em BRL); depois API só de leitura | diária | MVP à mão; V1 com os CSVs, logo depois a API |
| Staking e Earn na OKX | posição só pela API (`staking-defi/orders-active`), fora do saldo de trading; rendimento pelo Funding History, agregado por dia | diária | MVP à mão (extrato mensal da OKX); V1 pela API |
| Ações e ETFs nos EUA (Inter, custódia DriveWealth) | posição à mão, conferida no extrato mensal por e-mail; cotação Tiingo + PTAX | posição mensal; cotação diária | MVP à mão; V1 por ativo |
| Dólar parado na conta americana | extrato mensal do Inter | mensal | MVP à mão |

## Resumo

- **A B3 dá a linha de patrimônio do Brasil:** o Relatório Consolidado mensal (Excel; com dados desde
  set/2021) traz posição e valor por ativo de ações, FIIs, ETFs, Tesouro e CDBs. Sem API para pessoa física.
- **OKX:** CSVs com valor em BRL para o passado e API só de leitura para o dia a dia. O staking (On-chain
  Earn) **fica fora do saldo de trading** e só a API dá a posição; o Funding History é quase todo rendimento.
- **Ações americanas pelo Inter:** custódia na **DriveWealth** desde 15/07/2025 (antes, Apex); extrato
  mensal por e-mail, sem planilha nem API.
- **Cotação sem custo:** OKX (cripto), COTAHIST da B3, SGS e PTAX do BC sem chave; Tiingo (chave grátis) para os EUA.
- **Progresso sem virar app de investimento:** patrimônio por mês, guardado × valor em R$ e "no CDI,
  seria R$ X". Sem recomendação, sem imposto, sem cotação ao vivo.
- **Fases:** MVP com saldo à mão e a meta "Reserva de emergência" lendo esse saldo; V1 com o Excel da B3,
  CSVs e API da OKX e cotação diária. Pluggy fica fora dos investimentos.

## Como ler este documento

- **(V)** verificado: li na fonte citada ou chamei a API pública em **25/10/2026**. **(V\*)** li só um
  resumo ou uma fonte secundária. **(I)** inferido: dedução minha. **(NV)** não consegui verificar.
- Referências entre colchetes apontam para a seção 7. Só chamei endpoints públicos, sem chave e
  sem conta. Não criei chave de API e não abri nenhuma conta do dono. O teste com a chave só de leitura
  do dono e a leitura dos arquivos reais estão em `14-okx-api.md` e `15-extratos-do-dono.md`; as
  correções que eles trouxeram já estão aplicadas aqui.
- Documentos do projeto usados: `docs/research/01-financas.md` §3.5 (B3 e consolidadores),
  `docs/plan/03-arquitetura.md` §4 (modelo de dados), `docs/research/08-financas-no-brasil-e-comportamento.md`
  (SGS já usado para IPCA), `docs/brand/04-revisao-de-marca-telas.md` M9 ("aporte" é jargão),
  `docs/plan/06-decisoes-pendentes.md` (bancos do dono, item 2).
- Vocabulário: "aporte" aparece aqui como termo técnico do modelo de dados. Na interface, a revisão de
  marca M9 já trocou por "dinheiro guardado", "guardei R$ 1.400". Este documento segue essa regra nas
  sugestões de texto.

---

## 1. Fontes de dados do dono

### 1.1 OKX (cripto)

**Exportação por arquivo**

| O quê | Como e até quando | Formato | Marca |
|---|---|---|---|
| Histórico de negociações (trading history) | Assets › Order center › Trading history › Download; escolhe ativo e período. Na tela, só 90 dias; no download, de **28/01/2021** até hoje [O2] | CSV ou PDF [O2] | V |
| Histórico de ordens e de posições | Mesmo caminho; desde 28/01/2021. "Position snapshot" diário desde 01/12/2022, um dia por vez, só na web [O2] | CSV ou PDF | V |
| Funding history (depósitos, saques, staking, rendimento, transferências internas) | Funding history › Download; "a data mais antiga é 1º de fevereiro de 2021" [O1] | CSV com `Amount-BRL` por linha (`15-…` §3.1) | V |
| Depósitos e saques | Página de depósito ou de saque › Export [O1] | não informado | V |
| Extrato mensal da conta | Account statement; os últimos 12 meses [O1] | não informado | V |
| Extrato por período | Na web, até **2 anos** para trás; no app, só 12 meses e sem período livre [O1] | não informado | V |
| Disponibilidade | Arquivos só a partir de D+1 [O1]. Link copiado expira em 1 hora [O2] | — | V |
| Limite por exportação | Ferramentas de imposto dizem "3 meses por arquivo" [O9]. Os arquivos do dono mostram outra coisa: o Funding History veio num arquivo só, de 2021 até hoje; o Trading History cobre **3 anos** (`14-…` §4, `15-…` §3) | — | V |

- As páginas de ajuda lidas são da OKX global (en-us). A entidade brasileira é a **OKX Serviços Digitais
  Ltda**, que recebe Pix em reais [O7]. Os menus da versão brasileira podem ter outro nome (NV).
- Para o TomorrowPath bastam dois arquivos: **trading history** (compras, vendas e conversões, com preço e
  taxa em BRL) e **funding history**. No arquivo do dono, 99% das linhas do funding são **rendimento do Earn
  e do staking** pago de hora em hora e logo levado para a conta de trading; depósitos e saques em reais são
  poucas dezenas (`15-…` §3.1) (V). O leitor agrupa o rendimento por dia e por moeda.
- O funding history **não mostra o saldo em staking** (V, `15-…` §3.1): a posição vem da API.
- Faltam negociações entre abr/2022 e out/2023, se houve: o Trading History só vai 3 anos para trás (V, `15-…` §3.2).
  Baixar de novo em partes, se fizer falta.

**API com chave só de leitura**

| Tema | O que a fonte diz | Marca |
|---|---|---|
| Permissões | Read, Trade, Withdraw. Read lê dados da conta e não envia ordens [O5] | V |
| Validade | Só chave **sem IP fixo e com Trade ou Withdraw** some após 14 dias sem uso. Chave só de leitura sem IP **não expira** (a frase ambígua do FAQ [O5] foi esclarecida pela documentação da API, `14-…` §1.4) | V |
| IP fixo | Até 20 IPs por chave [O3][O5]. (I) Internet doméstica costuma ter IP que muda; ligar a chave ao IP pode quebrar a sincronização | V / I |
| Saldo da conta de negociação | `GET /api/v5/account/balance`: 10 pedidos a cada 2 s [O3] | V |
| Saldo da conta de funding | `GET /api/v5/asset/balances`: 6 pedidos por segundo [O3] | V\* |
| Lançamentos | `account/bills`: 7 dias, 5/s. `account/bills-archive`: 3 meses, 5 a cada 2 s [O3] | V |
| Histórico antigo | `bills-history-archive`: desde **01/02/2021**, por trimestre, **sem o trimestre corrente**; o arquivo **exige um POST antes** (o GET sozinho responde 51604); gera um CSV em cerca de 2 h; link vale 5 h 30; só conta unificada [O3]. O limite de 1 pedido a cada 10 s, desde 11/06/2026, é o **do POST** [O4] (`14-…` §2.3) | V |
| Lançamentos da conta de funding | `asset/bills`: 1 mês, 6/s. `asset/bills-history`: **desde 01/02/2021**, 1/s, com os tipos de staking, rendimento e Pix (`14-…` §2.3) | V |
| Earn e staking | `finance/staking-defi/orders-active` (On-chain Earn, uma linha por ordem), ETH/SOL staking, Simple Earn, Stable Rewards; todos GET só de leitura (`14-…` §2.2) | V |
| Cotação pública | `market/ticker` e `market/history-candles` respondem **sem chave** [O8]. Há **11 pares em reais**: BTC, ETH, SOL, XRP, USDT, USDC e outros [O8]. A vela diária em BRL é recente: **BTC-BRL só desde 07/02/2024** (`14-…` §2.5) | V |
| Termos | Licença para uso pessoal e para gerir a própria conta. Proíbe revender ou redistribuir dados de mercado, mesmo os públicos. Exige MFA, permissão mínima e chave guardada cifrada, "nunca em texto puro em repositório ou log" (versão de 28/07/2026) [O6] | V |

- (I) Uso pessoal, só leitura e só para a própria conta está dentro dos termos. O app não pode
  publicar nem repassar cotações.
- (I) A chave fica no cofre do Windows (keyring), como o `clientSecret` da Pluggy em
  `docs/plan/04-integracoes.md`. Só leitura limita o estrago se ela vazar, mas expõe toda a carteira.

### 1.2 Inter

| Documento | Como pedir | Entrega | Marca |
|---|---|---|---|
| Extrato por ativo ("Notas") | Super App › Invest › Carteira de investimentos › categoria › ativo › Notas › período | e-mail cadastrado [B1] | V |
| **Extrato de movimentações** (aplicações, resgates, vencimentos, transferências) | Super App › Invest › lupa › "Extrato de movimentações" | e-mail [B1] | V |
| **Informe de posições** (saldo consolidado) | Super App › Invest › lupa › "Informe de posições" › Solicitar | e-mail [B1] | V |
| Extrato detalhado no computador | Site › Investir › Extrato | tela (formato NV) [B3] | V\* |
| Informe de rendimentos (IR) | App › Todos › Informe de Rendimentos › ano › Gerar demonstrativo [B2] | PDF (I) | V\* |
| Ações e ETFs nos EUA: extrato mensal ("Resumo da conta") | Super App › Investir › Investimentos EUA › engrenagem › Resumo da conta; **custódia na DriveWealth desde 15/07/2025** (antes, Apex) [U1][U3] | e-mail, (I) PDF; sem planilha nem API | V\* (detalhe na §8.2) |

- A ajuda do Inter não diz o formato do arquivo enviado por e-mail [B1]. (I) Provavelmente PDF.
- Os CDBs e as ações brasileiras compradas pelo Inter aparecem no Relatório Consolidado da B3 (V, `15-…` §2),
  então os extratos do Inter só fazem falta para as ações americanas.
- Título vencido some da carteira no dia do vencimento, segundo resposta do Inter numa reclamação
  (V\*). (I) O histórico precisa vir do extrato
  de movimentações, não de uma foto da carteira.
- Há reclamações de clientes que não acham o extrato de investimento [B3] (V\*).

### 1.3 Nubank

| Documento | O que traz | Formato | Marca |
|---|---|---|---|
| Informe de rendimentos unificado (Nubank + Nu Invest) | Saldo em 31/12 de cada produto; Caixinhas em RDB entram em "RDB e Conta do Nubank" [N1][N2] | PDF por e-mail [N2] | V\* |
| Extrato da conta | Mostra cada aplicação e resgate de Caixinha RDB como lançamento [N3] | PDF, OFX e CSV por e-mail [N3] | V\* |
| Histórico da Caixinha | Na tela da Caixinha: entradas, saídas, rendimentos e imposto [N4] | só na tela | V\* |
| Extrato próprio da Caixinha | Não existe opção no app; o suporte mandou por e-mail como cortesia [N3] | — | V\* |
| Nu Invest (corretora) | Notas de corretagem e extrato | NV | NV |

- (I) Para uma Caixinha, o melhor dado é o extrato da conta, que o leitor de extrato do TomorrowPath já vai
  ler. Aplicação e resgate de Caixinha viram **transferência para uma conta de investimento**, não gasto
  (regra que já está em `01-financas.md` §4.3). O saldo atual vem da tela, à mão, ou do Pluggy.
- A B3 não mostra Caixinhas nem contas remuneradas ("cofrinhos") [B3c] (V).

### 1.4 Banco do Brasil

| Fonte | O que traz | Exporta? | Marca |
|---|---|---|---|
| App Investimentos BB | "Evolução" mês a mês, "Rentabilidade" comparada a índices, agregador com Open Finance e Carteira B3 [BB1] | não menciona exportação [BB1] | V |
| Extrato de conta corrente | Mostra aplicações e resgates como lançamentos | OFX pelo internet banking [BB2] | V\* (2020) |
| Extrato de investimentos em arquivo | Não achei caminho oficial | NV | NV |

- (I) No BB, o caminho prático é o mesmo do Nubank: aplicações e resgates pelo extrato da conta, e
  saldo pela B3 (se for CDB, LCI ou LCA registrado lá) ou à mão.

### 1.5 B3, Área do Investidor

| Tema | O que a fonte diz | Marca |
|---|---|---|
| O que mostra | Posição por classe e instituição, movimentações, proventos, eventos e relatório para IR. Cobre ações, ETFs, FIIs, BDRs, Tesouro Direto, CDB, LCI e LCA [B3a][B3b] | V |
| Exportação | "Todas as telas da área logada permitem a extração de dados para arquivos em PDF ou Excel"; histórico desde **novembro de 2019** [B3a] | V (texto de 2021) |
| Renda fixa | Em 2025 a B3 integrou "todos os investimentos de renda fixa"; ficam fora as contas remuneradas de fintechs e os cofrinhos [B3c] | V |
| Acesso | Gratuito, com CPF e senha [B3b] | V |
| API | Existem APIs de Posição, Movimentação, Eventos e Negociação, mas só para instituições que contratam uma licença com a B3, com autorização do investidor [B3d] | V |
| Colunas do Excel | Lidas nos arquivos do dono: Relatório Consolidado (uma aba por classe), Movimentação e Negociação (`15-…` §2) | V |

- **Pessoa física não tem API da B3** (V). O caminho é baixar o Excel à mão.
- Para o dono, a B3 é o **arquivo mais valioso** (V, `15-…` §5): o **Relatório Consolidado mensal** é uma
  foto do fim de cada mês com valor por ativo e dá a linha de patrimônio desde set/2021 sem calcular nada.
  Movimentação e Negociação completam proventos, compras e vendas. Tudo isso cobre os CDBs do Inter e do BB,
  o Tesouro e as ações e FIIs, sem um leitor por banco.
- Armadilhas que o leitor precisa tratar (V, `15-…` §2.1): ação emprestada só aparece na aba de
  empréstimos; o mês no nome do arquivo pode estar errado; linha "Total" dentro da tabela; "-" no lugar de vazio.
- (I) Consolidadores como Kinvo e Gorila usam a API licenciada e quebram com frequência
  (`01-financas.md` [S20]). O arquivo manual é mais lento, mas não quebra sozinho.

### 1.6 Tesouro Direto

| Fonte | O que traz | Marca |
|---|---|---|
| Área do Investidor da B3 | Posição e movimentação de Tesouro, junto com o resto [B3b] | V |
| Extrato do Selic (Banco Central) | Desde 18/06/2026 mostra a custódia do Tesouro Direto: título, saldo, preço unitário e valor, na tela ou em **PDF**; dados desde 04/11/2025; entra com gov.br [T1] | V |
| App e portal do Tesouro Direto | Menu "Meu Tesouro e Extrato" com posição, custos e rentabilidade [T1] | V\* |
| Preços e taxas diárias (dados abertos) | Conjunto "Taxas dos títulos ofertados pelo Tesouro Direto" no Tesouro Transparente, licença ODbL [T2]; arquivo de centenas de MB, segundo a brapi [T3] | V\* (o portal recusou meu acesso com HTTP 429) |

- Não vale baixar o CSV de preços do Tesouro no MVP nem na V1: o consolidado da B3 já traz **Valor
  Aplicado** e **Valor Atualizado** de cada título (V, `15-…` §2.1). O extrato do Selic fica de reserva.

### 1.7 Resumo das fontes

| Instituição | Melhor arquivo | Estruturado? | Automático? |
|---|---|---|---|
| OKX | CSVs de trading history e funding history (passado); API só de leitura (saldos, staking, lançamentos novos) | sim | API diária (V1) |
| Inter, Brasil (ações, FIIs, CDB) | Relatório Consolidado mensal da B3 + Movimentação e Negociação | sim | não |
| Inter, EUA (DriveWealth) | Extrato mensal por e-mail | não, (I) PDF | não |
| Nubank | Extrato da conta (aplicação/resgate de Caixinha) + saldo à mão | extrato sim (CSV/OFX) | Pluggy (NV) |
| BB | Consolidado da B3 (CDB) + extrato da conta | sim | não |
| Tesouro | Consolidado da B3 | sim | não |

**Open Finance via Pluggy.** A API de investimentos da Pluggy devolve renda fixa (CDB, LCI, LCA,
Tesouro…), fundos, previdência, ações e ETFs, com saldo líquido (`balance`), valor bruto (`amount`),
quantidade, valor da cota, taxa contratada ("100% do CDI") e movimentações [P1] (V). Pelos conectores
de Open Finance, os campos de rentabilidade vêm vazios e a taxa é a contratada, não a obtida [P1] (V).
Se Nubank, Inter e BB entregam investimentos por esse caminho, eu não consegui verificar (NV). Para a
carteira do dono, isso deixou de importar: as classes brasileiras estão todas no consolidado da B3, e o
Pluggy sai do caminho dos investimentos (§8.1, §8.6).

---

## 2. Cotações gratuitas

| Fonte | Cobre | Chave | Limite | Termos | Marca |
|---|---|---|---|---|---|
| **OKX, API pública** | cripto da OKX; 11 pares em BRL (vela diária em BRL só desde 07/02/2024), os demais em USDT [O8] | não | por IP; números não lidos | uso pessoal; não redistribuir [O6] | V |
| **CoinGecko, Demo** | quase toda cripto, em BRL [C4] | `x-cg-demo-api-key`, grátis [C2]; respondeu sem chave em 25/10 [C4] | 10 mil chamadas por mês, 100 por minuto, 1 ano de histórico diário [C1]. Busca secundária diz 30 por minuto [C1] | exibir "Powered by CoinGecko"; guardar em cache é desaconselhado e, se guardar, atualizar a cada 24 h e cifrar [C3] | V |
| **Arquivo diário da B3 (COTAHIST)** | fechamento de ações, ETFs, BDRs, FIIs e Fiagro, desde 1986 [B3e] | não | um ZIP diário (~500 kB em 23/10/2026) e um anual [B3e] | dado público da B3; licença não lida (NV) | V |
| **brapi.dev, grátis** | cotação de ações e FIIs, 30 min de atraso, 3 meses de histórico [R1][R3] | **sim**: sem token, só PETR4, MGLU3, VALE3, ITUB4 [R1][R5] | 15 mil chamadas por mês, 1 ativo por chamada [R1][R2] | proíbe revender ou redistribuir; "como está" (07/06/2025) [R4] | V |
| brapi.dev, pago | Tesouro (só Pro), inflação, câmbio, cripto [R2][T3] | sim | Startup R$ 99,99/mês, Pro R$ 116,66/mês (anual) [R2] | idem | V |
| **API SGS do Banco Central** | CDI, Selic, IPCA, dólar | não | séries diárias: janela de no máximo 10 anos e `dataInicial` obrigatória (mensagem de erro da API) [S1]; "últimos N" até 20 valores [S3] | dados abertos | V / V\* |
| **PTAX (Olinda, BCB)** | dólar oficial do dia | não | — | dados abertos | V [S2] |

**Séries SGS úteis** (todas respondem sem chave em 25/10/2026 [S1]):

| Código | Série | Último valor lido |
|---|---|---|
| 12 | CDI diário (% ao dia) | 0,050788% em 22/10/2026 |
| 4389 | CDI anualizado (% ao ano) | 13,65% em 22/10/2026 |
| 11 | Selic diária (% ao dia) | 0,050788% em 23/10/2026 |
| 433 | IPCA mensal (%) | 0,82% em set/2026 |
| 13522 | IPCA de 12 meses (%) | 4,58% em set/2026 |
| 1 | Dólar comercial, venda (R$) | 5,0377 em 23/10/2026 |

O PTAX de 23/10/2026 deu compra 5,0371 e venda 5,0377 [S2]. No mesmo momento, o USDT-BRL da OKX estava em
5,0111 [O8]. (I) **USDT não é dólar**: a diferença foi de cerca de 0,5%. Para cripto cotada em USDT, usar
o par USDT-BRL da própria OKX, não o PTAX. Antes de 07/02/2024 não há vela em BRL: usar `XXX-USDT` × PTAX,
marcado como estimado (`14-…` §2.5).

**Minha escolha** (I):

- **Cripto:** a OKX pública. É a corretora do dono, tem par em reais, não pede chave nem atribuição.
  CoinGecko só para moeda que não esteja na OKX, com o "Powered by CoinGecko" junto do número.
- **Ações, FIIs e ETFs:** o arquivo diário da B3. Oficial, sem chave e sem terceiro; basta o
  fechamento. A brapi com token gratuito fica de reserva (10 ativos por dia dão 300 chamadas por mês, longe das 15 mil).
- **Tesouro, CDB, LCI, LCA, Caixinha:** sem cotação. O valor vem do arquivo (B3, extrato) ou à mão.
- **CDI, IPCA, dólar:** SGS. O projeto já chama a série 433 (`08-financas…` §6.5).
- **Frequência:** uma cotação por dia, de fechamento. Sem preço ao vivo, sem atualização a cada minuto.

---

## 3. Como medir progresso sem virar app de investimento

### 3.1 As perguntas que o dono faz

| Pergunta | Como responder | Fase |
|---|---|---|
| "Quanto tenho?" | Patrimônio investido hoje, em R$, com a data do dado mais antigo usado | MVP |
| "Estou guardando?" | Dinheiro guardado no mês e no ano (entradas menos retiradas) | MVP |
| "O dinheiro rendeu?" | Resultado em R$ = valor de hoje − (guardado − retirado) | V1 |
| "Rendeu bem?" | "Se tivesse ficado no CDI, seria R$ X" e "acima / abaixo da inflação" | V1 |
| "Onde está?" | Alocação por tipo (renda fixa, Tesouro, ações e FIIs, cripto, Caixinha) | V1 |
| "A reserva está chegando?" | A meta lê o valor dos investimentos ligados a ela | MVP |

### 3.2 As duas rentabilidades, em palavras simples

- **Ponderada pelo tempo:** quanto o *investimento* rendeu, como se ninguém tivesse posto nem tirado
  dinheiro no meio do caminho. É a que os fundos e o CDI usam, e serve para comparar com eles [M1][M2] (V\*).
- **Ponderada pelo dinheiro:** quanto o *seu dinheiro* rendeu, contando quando ele entrou. Se você pôs
  muito logo antes de uma queda, ela sai pior que a outra [M1][M2] (V\*).

Exemplo (conta minha, I): em janeiro você põe R$ 1.000 e eles sobem 10% até junho (R$ 1.100). Em julho
põe mais R$ 10.000 (R$ 11.100) e a carteira cai 5% até dezembro (R$ 10.545).

| Medida | Resultado | O que diz |
|---|---|---|
| Ponderada pelo tempo | **+4,5%** no ano (1,10 × 0,95 − 1) | "os investimentos subiram" |
| Ponderada pelo dinheiro | cerca de **−7,5%** ao ano | "você perdeu dinheiro" |
| Em reais | guardou R$ 11.000, tem R$ 10.545: **−R$ 455** | o que importa para a pessoa |

As duas estão certas e respondem perguntas diferentes. (I) Mostrar um percentual sem dizer qual é engana.

**O que eu faria** (I):

1. **Primeiro o real, depois o percentual.** A frase principal é "guardei R$ 11.000, hoje vale
   R$ 10.545". Nenhuma das duas rentabilidades aparece na manchete.
2. **Comparar com o CDI simulando o mesmo dinheiro:** aplicar cada entrada e cada retirada, nas mesmas
   datas, ao CDI acumulado (série 12), e mostrar "no CDI, seria R$ 11.797". Isso compara pelo dinheiro,
   sem explicar fórmula, e a conta é só multiplicação. (No exemplo, CDI de 13,65% ao ano: R$ 1.000 por
   12 meses dão R$ 1.136,50 e R$ 10.000 por 6 meses dão R$ 10.660,70.)
3. **Inflação do mesmo jeito:** corrigir cada entrada pelo IPCA (série 433) até hoje. Com IPCA de 4,58%
   em 12 meses: "Guardado corrigido pela inflação: R$ 11.272. Hoje vale R$ 10.545, abaixo da inflação."
4. **Percentual ponderado pelo tempo só depois**, no detalhe, com o nome escrito, calculado mês a mês
   com as fotos de fim de mês. Não anualizar períodos menores que um ano.

### 3.3 Cripto e o dólar

O dono pensa em reais; a cripto anda em dólar. A variação em reais é a combinação das duas:
`(1 + variação em R$) = (1 + variação em dólar) × (1 + variação do dólar)` (I, identidade aritmética).

Exemplo: BTC sobe 3% em dólar e o dólar cai 1% → em reais, +1,97%. Frase sugerida: "Em reais, +2%. O
bitcoin subiu 3%; o dólar caiu 1%."

- (I) Só faz sentido para quem tem cripto contra USDT. Para ativos com par em reais na OKX, a cotação
  em BRL já traz o efeito do câmbio; a decomposição usa o USDT-BRL da OKX.
- (I) Valor em reais de cada compra antiga: usar o valor pago em BRL quando o CSV trouxer (compra via
  par BRL ou Pix); se não trouxer, cotação diária do par USDT-BRL da data, marcada como estimada.

### 3.4 Alocação por tipo

- Uma barra horizontal única, dividida por tipo, com rótulo e valor escritos ao lado de cada parte.
  Sem pizza, sem cor como única pista (regra-mãe dos apps irmãos).
- Tipos fixos: Renda fixa (CDB, LCI, LCA), Tesouro, Caixinha e conta remunerada, Ações e FIIs, Cripto, Outros.
- Sem "alocação ideal", sem alvo por tipo, sem aviso de "muito concentrado".

### 3.5 O que mostrar e o que não mostrar

| Mostrar | Não mostrar |
|---|---|
| Patrimônio no fim de cada mês, linha simples, 12 meses | Cotação ao vivo, gráfico intradiário, preço piscando |
| Guardado × valor de hoje, em R$ | Recomendação de compra, venda, "oportunidade", "rebalancear" |
| "Se fosse CDI" e "acima / abaixo da inflação" | Ranking de ativos com verde e vermelho |
| Alocação por tipo, com rótulos | Imposto: IR, come-cotas, DARF, ganho de capital, isenção de R$ 35 mil |
| Data e origem de cada valor ("OKX, 24/10"; "à mão, 01/10") | Volatilidade, Sharpe, beta, preço-alvo, dividend yield |
| Valor desconhecido como "sem dado", nunca zero | Previsão de patrimônio futuro (já recusada no banco de ideias) |
| Bruto, rotulado "antes do imposto" | Notificação de variação de preço |

- **Bruto ou líquido?** (I) Mostrar o bruto, que é o que se compara com o CDI, sempre com o rótulo
  "antes do imposto". Se o arquivo trouxer o líquido (a Pluggy traz os dois [P1]), mostrar no detalhe.
  O app não calcula imposto.
- Isso segue o que já foi decidido: nada de conselho de investimento (`09-ia-e-privacidade.md`) nem de
  IR (`01-product-brief.md`, "Fora do escopo").

---

## 4. Modelo de dados mínimo

Segue as convenções de `docs/plan/03-arquitetura.md` §4: dinheiro em centavos inteiros, quantidade e
cotação em texto decimal, datas civis, desconhecido nunca vira zero.

### 4.1 Entidades novas ou alteradas

| Entidade | Campos principais | Regras |
|---|---|---|
| `account` (alterada) | `kind` ganha **`investimento`**; instituição (OKX, Inter, BB, Nubank, B3) | Uma conta por custodiante (`15-…` §6.1): "Inter Investimentos (B3)", "CDB Inter", "CDB BB", "OKX", "Inter EUA". Aplicação e resgate entre conta corrente e conta de investimento usam a tabela `transfer` que já existe, então não viram gasto nem receita |
| `asset` (ativo) | `id`, nome, `kind` (cripto, ação, FII, ETF, Tesouro, renda fixa, Caixinha, fundo, outro), código? (BTC, PETR4), moeda de cotação (BRL, USDT, USD), fonte de cotação (okx, b3, coingecko, nenhuma), ID na fonte?, vencimento?, indexador? (CDI, IPCA, pré), taxa contratada? (texto, como "100% do CDI") | Renda fixa e Caixinha usam fonte `nenhuma`: o valor vem da posição informada. A taxa contratada é só descrição, nunca rentabilidade medida (como alerta a Pluggy [P1]) |
| `investment_movement` (movimentação) | `id`, `account_id`, `asset_id?`, data, `kind` (entrada de dinheiro, retirada, compra, venda, conversão, rendimento ou provento, taxa, vencimento), quantidade?, valor em centavos BRL?, valor e moeda originais?, taxa paga?, `transfer_id?`, `import_row` de origem, ID externo? | Só `entrada de dinheiro` e `retirada` mexem no "guardado". Compra, venda e conversão trocam um ativo por outro dentro da conta. Deduplicação pelo ID externo da OKX (`billId`) ou pela chave versionada do lote, como em ADR-05. Valor em BRL ausente fica nulo e marcado, não zero |
| `position` (posição) | PK `(account_id, asset_id, as_of)`, quantidade?, valor em centavos?, origem (arquivo, à mão, calculada, API), qualidade (medida, estimada, desconhecida) | Foto datada, append-only como `goal_progress`. Posição informada (extrato B3, saldo da Caixinha) vence a calculada. A posição mais recente de cada par conta-ativo é a atual |
| `price` (cotação) | PK `(asset_id, date, source)`, preço (texto decimal), moeda, `fetched_at` | Uma por dia, de fechamento. Inclui os pares de câmbio (USDT-BRL da OKX, dólar PTAX) como ativos do tipo moeda |
| `index_value` (índice) | PK `(series, date)`, valor | CDI (12), IPCA (433), Selic (11). Baixado do SGS em janelas de no máximo 10 anos |

**Aporte não precisa de tabela** (I): é a soma das movimentações `entrada de dinheiro` menos `retirada`
num período. Uma tabela à parte duplicaria o dado.

**Patrimônio no tempo também não** (I): o fechamento do mês (`month_close`, F-17) já guarda um
`snapshot_json`. Acrescentar ali o valor por conta de investimento e por tipo dá a linha mensal sem
tabela nova, e preserva o número que o dono viu quando fechou o mês.

### 4.2 Relação com as metas

O exemplo das telas: **"Reserva de emergência: 6 meses de custo de vida", R$ 38.400 de R$ 60.000,
R$ 1.400 por mês, guardada no Tesouro Selic e num CDB do Inter**; a tela de Investimentos mostra o valor
de hoje com rendimento, R$ 39.180 (`docs/design/dados-do-dia.md`; todos os valores são fictícios). A antiga
meta "Viagem ao Japão" era dado de exemplo e saiu (decisão 23 de `06-decisoes-pendentes.md`).

| Decisão | Proposta (I) |
|---|---|
| Ligação | `goal_link` ganha o tipo **`investimento`**, apontando para um ou mais pares conta-ativo ("Tesouro Selic" na conta da B3 e "CDB Inter"). Ligar a um ativo, e não à conta inteira, evita que as ações da mesma conta da B3 entrem na reserva |
| Fonte do progresso | `goal_progress` ganha a origem **`carteira`**; cada nova posição dos ativos ligados vira uma observação com a mesma qualidade (medida ou estimada) |
| Qual número conta | Nas telas, o **guardado** ("R$ 38.400 de R$ 60.000"), como já está em `dados-do-dia.md`. Só a tela de Investimentos mostra o valor de hoje: "R$ 38.400 guardados, hoje valem R$ 39.180" |
| Ritmo | O ritmo de R$ 1.400 por mês compara com o **dinheiro guardado no mês** (aplicações nos ativos ligados), não com a variação do valor, para que um mês de queda não pareça falta de esforço |
| Dupla contagem | Um ativo alimenta no máximo uma meta como fonte principal (regra que já vale para `goal_link`). Dividir um ativo entre metas fica para depois |
| Sem investimento ligado | A meta continua manual, como hoje |

- (I) Tesouro Selic e CDB de liquidez diária são o lugar comum para uma reserva: o valor quase não oscila,
  e a tela não precisa explicar variação. Se alguém ligar uma meta a cripto, a tela diz uma vez que o
  progresso "vale mais ou menos conforme o preço", sem alarme.
- (I) Os dois ativos vêm do consolidado da B3 (Tesouro e Renda Fixa), então a reserva se atualiza uma vez
  por mês, quando o arquivo é importado. No MVP, à mão.

---

## 5. Recomendação por fase

### 5.1 MVP: saldo à mão, sem API

| Item | O quê | Por quê |
|---|---|---|
| Conta de investimento | `account.kind = investimento`, com saldo informado à mão e data | Resolve "quanto tenho" para todas as instituições, inclusive Caixinha, sem leitor novo |
| Aplicação e resgate | O leitor de extrato já existente reconhece aplicação e resgate (CDB, Tesouro, Pix para a OKX, remessa para os EUA) e propõe transferência para a conta de investimento | Evita o erro mais caro: contar aplicação como gasto |
| Meta ligada | A meta "Reserva de emergência" lê o saldo do Tesouro Selic e do CDB do Inter, informado à mão | Atende o pedido do dono com o mínimo |
| Patrimônio no fechamento | Saldo das contas de investimento entra no `snapshot_json` do fechamento do mês | A linha de patrimônio nasce sozinha, mês a mês |

Fora do MVP: cotação, rentabilidade, importação de corretora.

### 5.2 V1: arquivos e cotação diária

| Item | O quê |
|---|---|
| Leitor do Excel da B3 | **Primeiro o Relatório Consolidado mensal** (linha de patrimônio), depois Movimentação e Negociação; cobre CDB, Tesouro, ações, FIIs, ETFs e ações emprestadas. Colunas e armadilhas já conhecidas (`15-…` §2); testes com as fixtures sintéticas de `docs/research/fixtures-extratos/` |
| Leitor do CSV da OKX | Funding history (rendimento agregado por dia e moeda; depósitos e saques em BRL) e trading history (`Order id` lido como texto); deduplicação por `id` |
| API da OKX | Logo depois dos CSVs: saldos, staking e lançamentos novos uma vez por dia (`14-…` §5.1) |
| Cotações | OKX pública (cripto), arquivo diário da B3 (renda variável), SGS (CDI, IPCA), uma vez por dia, quando o app abre |
| Tela | Patrimônio por mês, guardado × valor, "se fosse CDI", "acima / abaixo da inflação", alocação por tipo, decomposição do dólar na cripto |

### 5.3 Depois

- Percentual ponderado pelo tempo no detalhe, mês a mês.
- Uma conta dividida entre metas.
- Extrato do Selic (PDF) e extratos do Inter (e-mail), se a B3 não bastar.
- CoinGecko para moedas fora da OKX.

### 5.4 Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Aplicação lida como gasto | Mês e limites de categoria errados | Transferência proposta pelo leitor, conferida na fila de revisão |
| Formato dos arquivos muda (OKX, B3) | Importação quebra ou lê errado | Leitor com versão, prévia antes de aplicar, conferência de totais com a posição informada |
| Menus e limites da OKX no Brasil diferem da ajuda global | Arquivo incompleto | Conferir a data mais antiga de cada arquivo na prévia |
| Chave da OKX vazar | Exposição de toda a carteira | Só leitura, cofre do Windows, nunca em log; IP fixo se a internet permitir |
| Ativo sem cotação | Valor zerado por engano | Usar a última posição informada, com a data e "estimado"; nunca zero |
| USDT tratado como dólar | Erro de cerca de 0,5% (visto em 23/10/2026) | Par USDT-BRL da OKX |
| Cripto em Earn ou staking fora do saldo | Patrimônio menor que o real. **Confirmado** na conta do dono: o On-chain Earn fica fora de `account/balance` (`14-…` §3.3) | Somar trading + funding + Earn pela API e conferir com `asset/asset-valuation`; diferença acima de 2% vira aviso na prévia |
| Bruto × líquido | Meta parece maior que o dinheiro disponível | Rótulo "antes do imposto"; líquido no detalhe quando houver |
| Virar app de investimento | Escopo cresce, tom muda | Lista "não mostrar" da seção 3.5 como regra de produto |
| Jargão ("aporte", "rentabilidade", "alocação") | Telas com cara de banco | Usar "guardei", "rendeu", "onde está o dinheiro"; ver M9 da revisão de marca |
| Atribuição do CoinGecko | Descumprir termos | Usar a OKX como fonte principal; CoinGecko só com o selo |

---

## 6. Perguntas para o dono

Todas respondidas em 25/10/2026 (`06-decisoes-pendentes.md`, itens 22 a 25). As que ainda faltam estão na §8.8.

1. Onde estão os investimentos? **Ações e ETFs no Brasil, Tesouro, CDBs, cripto na OKX e ações e ETFs
   americanos pelo Inter.** A B3 resolve o Brasil; o Pluggy não é necessário.
2. O dinheiro do Japão está separado? **Não existe**: era dado de exemplo. O exemplo passou a ser a
   "Reserva de emergência" (§4.2).
3. Há Earn ou staking na OKX? **Sim**: On-chain Earn flexível em 4 moedas, sem ETH/SOL staking no momento (`14-…` §3.2).
4. Excel da B3 para conferir colunas? Os arquivos reais foram lidos no PC do dono, sem copiar valores
   (`15-extratos-do-dono.md`).

---

## 7. Fontes

Todas acessadas em 25/10/2026.

| Ref | Fonte | URL | Leitura |
|---|---|---|---|
| O1 | OKX — How do I download my account statements? | https://www.okx.com/en-us/help/how-do-i-download-my-statements | lida |
| O2 | OKX — Order, position and trading history | https://www.okx.com/en-us/help/how-to-check-download-order-history-position-history-and-trading-history | lida |
| O3 | OKX — API v5 docs | https://www.okx.com/docs-v5/en/ | lida em parte (página de 400 mil caracteres) |
| O4 | OKX — Upcoming changes (changelog da API) | https://www.okx.com/docs-v5/log_en/ | trecho por busca |
| O5 | OKX — API FAQ | https://www.okx.com/en-eu/help/api-faq | lida |
| O6 | OKX — API Agreement (28/07/2026) | https://www.okx.com/en-sg/help/okx-api-agreement | lida |
| O7 | OKX — Deposit BRL with Pix | https://www.okx.com/en-us/help/how-do-i-deposit-brl | lida |
| O8 | OKX — API pública: `market/ticker` (BTC-BRL, USDT-BRL, ETH-BRL, SOL-BRL), `market/history-candles`, `public/instruments` | https://www.okx.com/api/v5/market/ticker?instId=BTC-BRL | chamada sem chave |
| O9 | TokenTax e Cryptact — exportação da OKX | https://help.tokentax.co/en/articles/6197641-getting-your-okex-data ; https://support.cryptact.com/hc/en-us/articles/360057381151-How-to-download-files-from-OKX-formerly-OKEx | trecho por busca |
| B1 | Inter — Quais são os extratos de investimentos disponíveis | https://ajuda.inter.co/investimentos/quais-sao-os-extratos-de-investimentos-disponiveis-e-como-acessar-cada-um | lida |
| B2 | Canaltech — Informe de rendimentos do Inter | https://canaltech.com.br/apps/como-consultar-informes-de-rendimento-banco-inter/ | trecho por busca |
| B3 | Reclame Aqui — Inter, extrato de investimento | https://www.reclameaqui.com.br/inter/inter-nao-dispoe-extrato-de-investimento_yKroSmq5kEQqiWmr/ | trecho por busca |
| N1 | Nubank — Como declarar Caixinhas | https://nubank.com.br/nu/imposto-de-renda/como-declarar-caixinhas-nubank | trecho por busca |
| N2 | Olhar Digital — Informe de rendimentos Nubank 2026 | https://olhardigital.com.br/2026/02/27/dicas-e-tutoriais/informe-de-rendimentos-nubank-2026-veja-como-baixar-para-o-imposto-de-renda/ | trecho por busca |
| N3 | Reclame Aqui — Nubank não fornece extrato da Caixinha | https://www.reclameaqui.com.br/nubank/nubank-nao-fornece-extrato-da-caixinha_-8ygOvDM0fC9n7Ms/ | trecho por busca |
| N4 | NuCommunity — Extrato das Caixinhas | https://comunidade.nubank.com.br/t/extrato-das-caixinhas/483238 | trecho por busca |
| BB1 | Blog do BB — App Investimentos BB | https://blog.bb.com.br/app-investimentos-bb-a-gestao-inteligente-das-suas-aplicacoes/ | lida (sem data) |
| BB2 | Meu Contador Online — Extrato do BB em OFX | https://www.meucontadoronline.com.br/blog/como-exportar-o-extrato-do-banco-do-brasil-em-arquivo-ofx/ | trecho por busca (2020) |
| B3a | Money Times — B3 cria área logada (22/06/2021) | https://www.moneytimes.com.br/b3-cria-area-para-facilitar-negociacoes-dos-investidores/ | lida |
| B3b | B3 — Plataforma gratuita (20/05/2025) | https://www.b3.com.br/pt_br/noticias/plataforma-gratuita.htm | lida |
| B3c | Investidor10 — B3 passa a mostrar renda fixa (23/10/2025) | https://investidor10.com.br/noticias/b3-amplia-servicos-e-passa-a-mostrar-investimentos-de-renda-fixa-online-116234/ | lida |
| B3d | B3 — Integrações da Área do Investidor (APIs) | https://b3.com.br/pt_br/produtos-e-servicos/central-depositaria/canal-com-investidores/integracoes-da-area-do-investidor-apis/ | lida |
| B3e | B3 — Cotações históricas (COTAHIST) e layout | https://www.b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/historico/mercado-a-vista/cotacoes-historicas/ ; arquivo diário `COTAHIST_D23102026.ZIP` respondeu 200 (~500 kB) | trecho por busca + download testado, sem guardar |
| T1 | Tesouro Direto — Extrato do Selic passa a exibir o Tesouro Direto (18/06/2026) | https://www.tesourodireto.com.br/w/extrato-de-cliente-do-selic-passa-a-exibir-informa%C3%A7%C3%B5es-do-programa-tesouro-direto | lida |
| T2 | Tesouro Transparente — Taxas dos títulos ofertados | https://www.tesourotransparente.gov.br/ckan/dataset/taxas-dos-titulos-ofertados-pelo-tesouro-direto | não lida (HTTP 429); licença ODbL por fonte secundária (metacpan Finance::Quote::TesouroDireto) |
| T3 | brapi — Tesouro Direto | https://brapi.dev/docs/tesouro-direto.mdx | lida |
| C1 | CoinGecko — API pricing | https://www.coingecko.com/en/api/pricing | lida; uma busca secundária diz 30 chamadas por minuto |
| C2 | CoinGecko — Demo API authentication | https://docs.coingecko.com/demo/reference/authentication.md | lida |
| C3 | CoinGecko — API Terms (05/09/2025) | https://www.coingecko.com/en/api_terms | lida |
| C4 | CoinGecko — `simple/price?ids=bitcoin&vs_currencies=brl` | https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl | chamada sem chave (HTTP 200) |
| R1 | brapi — Quais são os limites da API | https://brapi.dev/faq/quais-as-limitacoes | lida |
| R2 | brapi — Preços | https://brapi.dev/pricing | lida |
| R3 | brapi — FIIs | https://brapi.dev/docs/fiis | lida |
| R4 | brapi — Termos de uso (07/06/2025) | https://brapi.dev/legal/terms-of-use | lida |
| R5 | brapi — `api/quote/MXRF11` sem token | https://brapi.dev/api/quote/MXRF11 | chamada: `MISSING_TOKEN` |
| S1 | Banco Central — API SGS, séries 1, 11, 12, 433, 4389 e 13522 | https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/3?formato=json | chamada sem chave; erro de janela de 10 anos lido na resposta |
| S2 | Banco Central — PTAX (Olinda), 23/10/2026 | https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia(dataCotacao=@dataCotacao)?@dataCotacao='10-23-2026'&$format=json | chamada sem chave |
| S3 | Portal de dados abertos do BCB — regras de consulta do SGS | https://dadosabertos.bcb.gov.br/ | trecho por busca (limite de volume desde 26/03/2025, "últimos" até 20) |
| P1 | Pluggy — Investments | https://docs.pluggy.ai/docs/investments | lida |
| M1 | AnalystPrep — Money-weighted × time-weighted return | https://analystprep.com/cfa-level-1-exam/uncategorized/what-is-the-difference-between-money-weighted-return-vs-time-weighted-return/ | trecho por busca |
| M2 | Sharesight — Time-weighted vs money-weighted | https://sharesight.com/blog/time-weighted-vs-money-weighted-rates-of-return | trecho por busca |

---

## 8. Carteira do dono

Acrescentado em **25/10/2026** (iteração 5, parte E3), com as respostas do dono: investe em **ações,
Tesouro Direto, CDBs e cripto**; tem **ações e ETFs americanos pelo Inter**, que ele conhece como "APEX";
na OKX usa **staking**. **Não existe dinheiro para o Japão**: a meta era dado de exemplo e foi trocada
pela "Reserva de emergência" (§4.2).
Esta seção substitui o que conflitar com as seções 1 a 6. Mesma legenda: (V), (V\*), (I), (NV).
Nenhum dado real do dono aparece aqui; não abri os extratos (isso é a parte E2, em `15-extratos-do-dono.md`).
**Revisto em 26/10/2026** (iteração 6, parte E4) com a estrutura dos dois PDFs da DriveWealth que o dono baixou
(`15-…` §10) e as decisões 28 a 31 de `06-decisoes-pendentes.md`: REITs entram, UCITS e fundos internacionais
não, a B3 vale para os CDBs e o Tiingo foi aceito.

### 8.0 Resumo

- **A custódia americana do Inter não é mais a Apex:** desde **15/07/2025** a corretora do Inter nos EUA
  usa a **DriveWealth** [U1]. O mês da troca teve dois extratos, um de cada [U1]. Conferir no extrato do dono.
- **O Inter não exporta planilha das ações americanas:** o extrato mensal sai em arquivo (PDF, I) por
  e-mail, pedido no app, e o app só filtra os últimos 12 meses [U3][U4] (V\*). Não há API para o cliente (I).
- **Dividendo americano chega em duas linhas:** o dividendo bruto e, separado, o imposto retido
  (30% para residente no Brasil) [U5][U6]. O app guarda as duas e não calcula imposto. No extrato mensal os
  códigos são **`DIV`** e **`DIVNRA`** (não `DIVTAX`, que é o nome na API) (V, `15-…` §10.2).
- **O extrato mensal da DriveWealth serve de fonte da posição americana** (V, `15-…` §10): seção Holdings com
  quantidade, preço e valor de mercado no fim do mês. Mas o custo das posições vindas da Apex vem 0,00 e os
  **REITs** (decisão 29) não são marcados como tal.
- **Cotação americana gratuita precisa de chave:** o Stooq passou a bloquear scripts; **Tiingo** (fechamento
  diário, 1.000 pedidos por dia, uso pessoal) é a minha escolha; Alpha Vantage fica de reserva [Q1]–[Q5].
- **Dólar:** PTAX de fechamento do Banco Central (sai por volta das 13h10), sem chave [Q6].
- **A B3 cobre o resto do Brasil:** ações, ETFs, FIIs, Tesouro e CDBs registrados [B3b][B3c]. Para a
  carteira do dono, o **Pluggy deixa de ser necessário para investimentos** (I).
- **Modelo de dados:** conta e ativo ganham moeda e mercado, a conta ganha custodiante, cada valor em
  dólar guarda o câmbio usado e de onde ele veio; tokens de staking (BETH, OKSOL) usam o preço do ativo de origem.

### 8.1 O que muda em relação às seções anteriores

| Antes | Agora | Motivo |
|---|---|---|
| Meta de exemplo lendo uma Caixinha (§4.2, §5.1) | "Reserva de emergência" lendo o Tesouro Selic e um CDB do Inter; a ligação passa a ser com o ativo, não com a conta inteira (já reescrito em §4.2 e §5.1) | decisão 23, 25/10 |
| Inter = CDB e extrato por e-mail (§1.2) | Inter também = ações e ETFs nos EUA, em dólar, custódia DriveWealth | resposta do dono + [U1] |
| Pluggy para os investimentos dos bancos (§1.7, §5.2) | Fora do caminho dos investimentos: ações, Tesouro e CDBs estão na B3 | (V) as classes brasileiras aparecem no consolidado da B3 do dono (`15-…` §2.1) |
| Earn e staking como risco (§5.4) | Staking existe; entra no MVP como posição da OKX | resposta do dono; endpoints em `14-okx-api.md` (E1) |
| Uma moeda (`account.currency = BRL`) | Contas e ativos em BRL, USD e cripto | ações americanas |
| Perguntas 1 a 3 da §6 | Respondidas (a 1 em parte: faltam os bancos de cada CDB); a 2 caiu | respostas do dono |

### 8.2 Ações e ETFs americanos pelo Inter

**Quem guarda os papéis.** O Inter vende o produto pela Inter&Co Securities; a custódia era da Apex
Clearing e passou para a DriveWealth. Datas da troca, pela FAQ do Inter: últimos negócios em 10/07/2025,
negociação suspensa em 11 e 14/07, retomada em **15/07/2025**; a conta foi migrada automaticamente,
salvo pedido de saída [U1] (V). A FAQ fala da Inter&Co Securities sem citar o cliente brasileiro do Super
App, mas respostas do próprio Inter a clientes brasileiros falam da mesma migração e do extrato em duas
partes [U2][U3] (V\*). (I) Quando o dono diz "APEX", provavelmente se refere à conta antes de julho de 2025.
O cabeçalho do extrato mais recente confirma.

**O que dá para tirar**

| O quê | Como | Formato | Marca |
|---|---|---|---|
| Extrato mensal ("Resumo da conta"): saldo, movimentações e posição por ativo | Super App › Investir › Investimentos EUA › Ações, ETFs e REITs › engrenagem › Resumo da conta › período; chega por e-mail | PDF da DriveWealth ("Account Statement"), 11 páginas, em inglês, com texto selecionável | V\* [U3]; formato V (`15-…` §10.2) |
| Relatório auxiliar de IR (anual) | Pelo Inter | PDF em pt-BR, um bloco por ativo com custo de aquisição em US$ e situação em 31/12 em R$ | V (`15-…` §10.3) |
| Disponibilidade | Extrato do mês fica pronto até o dia 10 do mês seguinte | — | V\* [U3] |
| Histórico antigo | O app não filtra períodos anteriores a 12 meses; links antigos da Apex pararam de funcionar | — | V\* [U4] (reclamação de cliente) |
| Mês da migração (jul/2025) | Dois extratos: um da Apex (até a troca) e um da DriveWealth (depois) | — | V [U1] |
| Documentos fiscais americanos | No app americano: Invest › engrenagem › Documentos | — | V\* [U7] (blog do Inter EUA; não confirmei no Super App brasileiro) |
| Extrato pelo correio | US$ 5,00 por extrato; por e-mail é grátis | — | V\* [U3] |
| Planilha (CSV/Excel) | Não achei menção em lugar nenhum | — | NV |
| API para o cliente | A DriveWealth tem API, mas para empresas parceiras, não para o investidor [U5] | — | V (API) / I (sem acesso do cliente) |
| B3 | Não cobre: os papéis estão custodiados nos EUA | — | I |

**Como chegam dividendo, imposto e câmbio**

| Evento | Como aparece | Marca |
|---|---|---|
| Dividendo | Lançamento `DIV` na conta em dólar, com valor por ação; texto do tipo "BPY dividend, $0.3043/share" | V [U5] (API da DriveWealth; (I) o extrato do Inter deve seguir) |
| Imposto retido | Lançamento **separado** `DIVTAX`, logo depois do `DIV`, com a alíquota ("BPY tax, 15% withheld" no exemplo de um residente do Reino Unido) | V [U5] |
| No extrato do dono | `DIV` e **`DIVNRA`** no mesmo dia e para o mesmo ativo; o código na descrição traz símbolo e valor por ação (`DIVNRA:<SÍMBOLO>(<valor>/sh):NRA`) e o percentual retido; valor negativo entre parênteses | V (`15-…` §10.2) |
| Provento de REIT | Não houve no mês lido. (I) Deve vir como `DIV`; a parte que o informe fiscal americano reclassifica como devolução de capital não volta ao extrato, e o app não corrige (não faz imposto) | I / NV |
| Alíquota para o Brasil | 30%, a padrão para não residente; o W-8BEN do brasileiro não pede benefício de tratado | V\* [U6] |
| Câmbio de ida | O real sai da conta corrente do Inter e o dólar entra na conta de investimentos. A taxa efetiva (spread e IOF dentro) é o real debitado ÷ dólar creditado | I |
| IOF | Fontes de 2025 divergem (1,1% ou 3,5%) | V\* [U8] (conflito). O app não precisa saber: lê os dois valores |
| Outros produtos | Desde 2026 o Inter oferece ETFs UCITS e fundos internacionais (Allfunds) | V\* [U9]. Se o dono comprar, não são ativos americanos e precisam de outra cotação |

**O que eu faria** (I)

- **MVP:** posição à mão, por ativo: código e quantidade, revisada uma vez por mês quando o
  extrato chega. O valor sai da quantidade × fechamento × PTAX. O "guardado" é o **real que saiu** da conta
  corrente nas remessas, que o leitor do extrato do Inter já vê.
- **V1:** dividendos e imposto retido digitados a partir do extrato mensal (são poucos por mês), ou colados
  de uma tabela.
- **Depois:** leitor do PDF mensal, só com um extrato real anonimizado na mão e só se digitar cansar.
  Ler PDF de corretora quebra a cada mudança de layout.

**Revisão de 26/10/2026** (E4, depois de ver a estrutura do extrato, `15-…` §10): o leitor do PDF mensal sobe
para a **V1**. A parte útil é pequena (Holdings: uma tabela de 9 colunas; Activity: 8 colunas com o código
`DIV`/`DIVNRA`), o texto sai limpo com o `pdfplumber` e a fixture sintética já existe. O MVP continua à mão.
Duas regras que o extrato impõe:

- **Custo:** ignorar `Unit Cost` e `Total Cost` quando vierem 0,00 (12 de 16 linhas, posições vindas da Apex).
  O guardado vem das remessas em reais; o custo da migração, do relatório anual, digitado uma vez.
- **REIT:** etiqueta do ativo definida pelo dono na primeira importação; o extrato põe REIT junto das ações e o
  relatório de IR os lista como "Ações".

### 8.3 Cotações americanas e câmbio

Testes feitos em 25/10/2026, só com endpoints públicos ou chaves de demonstração, sem nenhuma chave do dono.

| Fonte | Chave | Limite grátis | Termos | Teste | Marca |
|---|---|---|---|---|---|
| **Stooq** | desde 2026, chave obtida por captcha | cota diária | — | o CSV devolveu uma página com desafio em JavaScript, não o arquivo | V (teste) / V\* [Q1] |
| **Tiingo** (Starter) | sim, grátis | 50 por hora, 1.000 por dia, 500 ativos por mês; mais de 30 anos de fechamento diário | só uso pessoal e interno, sem repassar a terceiros | não testei (pede conta) | V [Q2] |
| **Alpha Vantage** | sim, grátis | 25 por dia; histórico completo e preço ajustado só no pago | — | `GLOBAL_QUOTE` com a chave `demo` respondeu (fechamento de 23/10) | V [Q3] |
| **Twelve Data** (Basic) | sim, grátis | 8 por minuto, 800 por dia; ações e ETFs dos EUA, câmbio | "pessoal, interno, não comercial" | `price` com `demo` respondeu; série diária pede chave própria | V [Q4] |
| **Finnhub** | sim, grátis | 60 por minuto | — | sem chave: "Please use an API key." Série diária no plano grátis: relatos divergem | V (teste) / V\* [Q5] |
| Yahoo Finance | não oficial | — | sem API pública documentada | não testei | I: não usar |
| **PTAX (Banco Central)** | não | — | dados abertos | `CotacaoDolarPeriodo` devolve um valor por dia útil, do boletim de fechamento, publicado entre 13h07 e 13h12 nos dias testados | V [Q6] |

- O PTAX de venda de 23/10/2026 (5,0377) é o mesmo valor da série SGS 1 lida na §2 [S1][Q6] (V). (I) Basta
  uma das duas; fico com o PTAX, que traz a hora do boletim.
- Fim de semana e feriado não têm PTAX (V: o período de 20 a 24/10 trouxe só dias úteis, e o dia 24 ainda não
  tinha boletim [Q6]). (I) Usar o último dia útil anterior e mostrar a data.
- O mercado americano fecha às 17h de Brasília (16h de Nova York) e o PTAX é do meio do dia. (I) Para um app
  que olha o mês, a defasagem não importa: o valor do dia D usa o último fechamento americano e o último PTAX.

**Minha escolha** (I): **Tiingo** para ações e ETFs americanos. É feito para fechamento diário, tem
histórico longo (preenche os fins de mês antigos de uma vez) e os termos aceitam uso pessoal. Com até 20
ativos, uma chamada por ativo por dia fica longe dos limites. **Alpha Vantage** de reserva (25 por dia
bastam para poucos ativos). A chave fica no cofre do Windows, como a da OKX. **PTAX de venda** para converter.

### 8.4 Carteira real, classe por classe

Os arquivos reais e suas colunas estão em `15-extratos-do-dono.md` (E2); a API da OKX, em `14-okx-api.md` (E1).

| Classe | Posição vem de | Movimentos vêm de | Cotação | Frequência | O que mostrar |
|---|---|---|---|---|---|
| Ações, ETFs e FIIs no Brasil | **Relatório Consolidado mensal da B3**, abas Ações e Fundos (Valor Atualizado); a linha de patrimônio sai daqui, desde set/2021 | Negociação da B3 (compras e vendas; código fracionário sem o "F") e Movimentação (proventos; sem as linhas de liquidação, empréstimo e transferência) | fechamento do mês no próprio consolidado; COTAHIST para o dia | arquivo mensal; cotação diária | valor hoje × guardado; proventos do mês |
| Ações emprestadas (aluguel na B3) | aba "Posição - Empréstimos" do consolidado, **somada** à aba Ações pelo código (a ação emprestada some da aba Ações) | as linhas "Empréstimo" da Movimentação não mexem na posição nem no guardado | a mesma da ação | mensal | somar à posição; "parte emprestada" só no detalhe |
| Tesouro Direto | aba "Posição - Tesouro Direto" do consolidado: **Valor Aplicado** e **Valor Atualizado**; reserva: extrato do Selic (PDF) [T1] | Movimentação da B3 (compra, venda, taxa semestral) | nenhuma: valor do arquivo | mensal | valor, vencimento, "antes do imposto" |
| CDBs | aba "Posição - Renda Fixa" do consolidado, **Valor Atualizado CURVA** (o MTM vem vazio); uma linha por lote | Movimentação da B3 (APLICAÇÃO, RESGATE ANTECIPADO/); aplicação e resgate também no extrato do banco | nenhuma | mensal | valor, vencimento, taxa contratada como texto |
| Cripto na OKX | API só de leitura (`account/balance`, `asset/balances`); antes da API, o extrato mensal digitado à mão | Funding History (depósitos e saques em BRL) e Trading History (compras, vendas, conversões em BRL); depois, API | OKX pública (pares em BRL ou USDT) | diária | valor em R$; "em reais, +2%: o ativo subiu 3%, o dólar caiu 1%" |
| Staking e Earn na OKX | só a API (`staking-defi/orders-active`): fica **fora** do saldo de trading e o CSV não mostra o saldo aplicado | Funding History: "Deposit yield" (quase todas as linhas) agregado por dia e moeda; "Stake" e "Redeem staking" são movimento interno | a mesma da moeda | diária | rendimento do mês em R$ |
| Ações, ETFs e REITs nos EUA (custódia DriveWealth) | MVP à mão (código e quantidade); V1 pela seção **Holdings** do extrato mensal (`Market Value` no fim do mês) | Activity do extrato: `DIV` e `DIVNRA`; compra e venda (códigos ainda não vistos); remessas no extrato da conta do Inter | `Market Price` do extrato para o fim do mês; Tiingo + PTAX para o dia | cotação diária; posição mensal | valor em US$ e em R$; a mesma frase da cripto, com o dólar; REIT separado de ação na alocação |
| Dólar parado na conta americana | extrato mensal, linha "Bank Sweep" em MoneyMarket funds | Sweep Activity (movimento interno, ignorar) | PTAX | mensal | valor em R$ |

- **Valor de CDB e Tesouro na B3:** resolvido (V, `15-…` §2.1). O consolidado traz o valor atualizado
  (CURVA no CDB; Valor Atualizado no Tesouro, junto do Valor Aplicado). Não é preciso o app do banco.
- **O que não serve:** PDFs de Movimentação e Negociação (repetem o Excel), consolidado anual (= dezembro),
  informes de empréstimo da B3 e relatórios de IR da OKX (são de imposto). O extrato mensal da OKX em PDF só
  serve para conferir o total uma vez por mês (`15-…` §5).
- **Staking na OKX:** hoje é todo **On-chain Earn flexível**, em 4 moedas; não há BETH nem OKSOL na conta
  (V, `14-…` §3.2). O "Liquid Staking" de ETH no Funding History foi uma posição antiga, já desfeita (I).
  Se voltar a existir, **BETH** e **OKSOL** são resgatáveis **1 para 1**, sem mercado à vista [O10] (V\*), e
  o app usa o preço de ETH e SOL (`price_asset_id`).
- **Proventos e imposto:** mostrar o dividendo líquido no mês ("rendeu US$ X em dividendos, já sem o imposto
  retido") e o retido só no detalhe. Nada de imposto a pagar no Brasil, como já decidido na §3.5.

### 8.5 O que muda no modelo de dados (§4)

| Entidade | Mudança | Por quê |
|---|---|---|
| `account` | `currency` deixa de ser sempre BRL (BRL, USD); ganha `custodian?` (texto: "B3", "DriveWealth", "OKX") ao lado da instituição ("Inter") | a conta americana é em dólar; a troca Apex → DriveWealth mudou o custodiante sem mudar a conta |
| `asset` | ganha `market` (B3, EUA, OKX, nenhum) e `price_asset_id?` (o ativo cujo preço vale para este, 1 para 1: BETH → ETH, OKSOL → SOL); ETF e ação americanos usam os tipos que já existem, com `market = EUA` | cotação certa sem duplicar ativo |
| `investment_movement` | `kind` ganha **`imposto retido`** (separado de `rendimento ou provento`) e **`câmbio`** (BRL → USD, com os dois valores); ganha `fx_rate?`, `fx_source?` (efetivo da remessa, PTAX, USDT-BRL da OKX) e `brl_quality` (medido, estimado) | o dividendo vem bruto e o imposto em outra linha [U5]; o real da remessa é medido, o PTAX é estimativa |
| `position` | valor na moeda do ativo + valor em centavos de real + `fx_rate` e data usados | refazer a conta e mostrar "US$ 1.000 × 5,04 em 23/10" (valores ilustrativos) |
| `price` | sem mudança; PTAX entra como ativo do tipo moeda (USD, fonte `bcb`) | já previsto na §4 |
| `month_close.snapshot_json` | valor por classe e por moeda, e o PTAX do dia do fechamento | o mês fechado não muda quando o dólar muda |
| `position` (de novo) | ganha `venue` (trading, funding, Earn na OKX) e `situação?` (livre, emprestada, em staking); origem `api` passa a existir | somar sem contar duas vezes (`14-…` §5.2, `15-…` §6.3) |
| `investment_movement.kind` (de novo) | ganha **`evento`** (desdobro, grupamento, subscrição) e **`aplicação interna`** (Stake, Redeem); rendimento da OKX agregado por dia | muda quantidade ou lugar sem mudar o guardado (`15-…` §6.3) |
| `price.source` | aceita `b3-consolidado` | o consolidado já traz o fechamento do mês |
| `asset.kind` | ganha **`REIT`** | decisão 29; nenhum arquivo marca REIT, e a alocação separa REIT de ação (`15-…` §10.5) |
| `price.source` (de novo) | aceita `drivewealth-extrato` | o extrato mensal traz o `Market Price` do fim do mês |
| `investment_movement` (de novo) | `imposto retido` liga-se ao provento do mesmo dia e ativo; chave de dedup do extrato americano = (data, tipo, símbolo, valor) | o extrato não tem ID por linha (`15-…` §10.5) |

**Regras de conversão** (I):

1. **Guardado em reais = o real que saiu de verdade.** Para os EUA, é o valor debitado na conta corrente
   na remessa (taxa efetiva, com spread e IOF). Nunca dólar × PTAX, que esconderia o custo do câmbio.
2. **Valor de hoje em reais** = quantidade × fechamento em US$ × PTAX de venda do último dia útil.
3. Cripto cotada em USDT usa o USDT-BRL da OKX, não o PTAX (§2).
4. Todo valor convertido mostra a data e a fonte do câmbio; sem câmbio do dia, usa o último e marca
   "estimado"; nunca zero.
5. A troca Apex → DriveWealth **não é movimento de dinheiro**: a conta é a mesma, e o lançamento
   "Transferência de Saldo - Migração Apex" que clientes viram [U2] fica fora do "guardado" (I).

### 8.6 Fases, revistas

| Fase | O quê |
|---|---|
| **MVP** | Três contas de investimento com saldo à mão e data: **B3** (ações, Tesouro, CDBs), **OKX** (com staking) e **Inter EUA** (em dólar). Valor em reais com PTAX. Aplicação, resgate e remessa ao exterior viram transferência, não gasto. Patrimônio por classe no fechamento do mês. Meta ligada a investimento, com o exemplo "Reserva de emergência" (§4.2) |
| **V1** | Leitor do Relatório Consolidado mensal da B3 primeiro, depois Movimentação e Negociação (mapeamento de `15-…` §6.2); OKX pelos CSVs na carga inicial e pela API só de leitura no dia a dia (`14-…` §5.1); leitor do extrato mensal da DriveWealth (Holdings, `DIV`, `DIVNRA`; `15-…` §10.5), com os 12 meses que o app ainda oferece; custo inicial do relatório anual, digitado uma vez; Tiingo + PTAX para o valor do dia; cotações uma vez por dia, quando o app abre |
| **Depois** | Percentual ponderado pelo tempo no detalhe |
| **Fora** | Pluggy para investimentos (a B3 cobre as classes do dono); cotação ao vivo; imposto; ETFs UCITS e fundos internacionais (o dono não tem, decisão 29) |

### 8.7 Riscos novos

| Risco | Efeito | Mitigação |
|---|---|---|
| Histórico americano anterior a 12 meses inacessível no app [U4] | Guardado incompleto | Começar a conta americana com a posição de uma data e o guardado "desde então"; extratos antigos em PDF, se o dono tiver no e-mail |
| Dois extratos em jul/2025 (Apex e DriveWealth) | Movimento contado duas vezes | Importar por período; a transferência entre custodiantes fica fora do guardado |
| Fonte grátis muda as regras (como o Stooq) | Cotação para | Fonte de reserva configurada; última cotação com data e "estimado" |
| Dividendo bruto lido como líquido | Rendimento 30% maior | `imposto retido` como movimento próprio; o resumo mostra o líquido |
| BETH/OKSOL sem cotação | Staking some do patrimônio | `price_asset_id` aponta para ETH/SOL |
| Chave do Tiingo exposta | Pouco dano (só cotação), mas é segredo | Cofre do Windows, nunca em arquivo nem log |

### 8.8 Perguntas para o dono

Respondidas em 26/10/2026: 1 (sim, DriveWealth: decisão 28 e o rodapé do extrato, `15-…` §10.2), 2 (só ações,
ETFs e REITs listados nos EUA: decisão 29), 3 (não conferido; a B3 vale: decisão 30) e 4 (sim: decisão 31).
Novas:

5. Pode baixar pelo app os extratos mensais de out/2025 a ago/2026 (o app só oferece 12 meses) e guardá-los na
   mesma pasta?
6. Tem no e-mail os extratos da Apex até jul/2025? São a única fonte do custo original das posições migradas;
   sem eles, o custo inicial é o do relatório de IR.
7. Houve algum mês com compra, venda ou remessa? Um extrato desses fecha a tabela de códigos do leitor.

### 8.9 Fontes desta seção

Todas acessadas em 25/10/2026.

| Ref | Fonte | URL | Leitura |
|---|---|---|---|
| U1 | Inter&Co Securities — FAQ da migração para a DriveWealth (pt e en) | https://blog-us.inter.co/pt/perguntas-frequentes-migracao-para-a-drivewealth/ ; https://blog-us.inter.co/FAQ-drivewealth-migration/ | lida |
| U2 | Reclame Aqui — Inter, "Transferência de Saldo - Migração Apex" e migração de custodiante | https://www.reclameaqui.com.br/inter/cobranca-indevida-transferencia-de-saldo-migracao-apex-nao-resolvida-apos-multiplos-contatos-e-envio-de-evidencias_0ncGxuVkl7_IalHP/ ; https://www.reclameaqui.com.br/inter/migracao-de-custodiante-causa-divergencias-e-indisponibilidade-na-plataforma-de-investimentos-do-banco-inter_nzITpQm0Um_lffwV/ | trecho por busca (o site recusa leitura direta, HTTP 403) |
| U3 | Reclame Aqui — respostas do Inter sobre o extrato da conta americana (caminho no app, dia 10, extrato em duas partes, US$ 5 pelo correio) | https://www.reclameaqui.com.br/inter/banco-inter-nao-disponibiliza-extrato-de-investimentos-global-account_zdiQT845ItmNlcSu/ ; https://www.reclameaqui.com.br/inter/extrato-de-movimentacoes-de-investimentos-internacionais-nao-aparece_-NZgstBcq-PVGBu0/ ; https://www.reclameaqui.com.br/inter/nao-abram-a-conta-de-investimento-eua-apex-clearing-no-inter_YtMAawuMShz1qN2s/ | trecho por busca |
| U4 | Reclame Aqui — mudança de custódia Apex → InterCo, links antigos e limite de 12 meses | https://www.reclameaqui.com.br/inter/problemas-na-apuracao-tributaria-mudanca-de-custodia-apex-clearing-corpor_l5eFJbt830Fo6Xau/ | trecho por busca |
| U5 | DriveWealth — Tax handling (`DIV`, `DIVTAX`) | https://developer.drivewealth.com/apis/docs/tax-handling | lida |
| U6 | Nomad — Formulário W-8BEN (30% para brasileiros, sem benefício de tratado) | https://www.nomadglobal.com/portal/artigos/formulario-w-8ben | trecho por busca |
| U7 | Inter EUA — Tax season 2026 checklist | https://blog-us.inter.co/tax-season-2026-checklist-essential-irs-documents-you-need/ | trecho por busca |
| U8 | Remessa Online e FIEMG — IOF de câmbio em 2025 | https://www.remessaonline.com.br/blog/iof-cambio-envio-exterior/ ; https://www.fiemg.com.br/wp-content/uploads/2025/06/IE_27_IOF.pdf | trecho por busca (fontes divergem) |
| U9 | Blog do Inter — ETFs UCITS e fundos internacionais | https://blog.inter.co/inter-expande-oferta-internacional-e-lanca-ucits-etfs-em-sua-plataforma-global/ ; https://blog.inter.co/inter-amplia-estrategia-global-e-passa-a-oferecer-fundos-internacionais-aos-clientes/ | trecho por busca |
| O10 | OKX — Liquid staking (BETH, OKSOL) | https://www.okx.com/en-us/learn/liquid-staking | trecho por busca |
| Q1 | pandas-datareader, issue 1012 (Stooq pede chave desde mar/2026) | https://github.com/pydata/pandas-datareader/issues/1012 | trecho por busca + teste: `stooq.com/q/d/l/?s=vti.us&i=d` devolveu desafio em JavaScript |
| Q2 | Tiingo — Pricing | https://www.tiingo.com/about/pricing | lida |
| Q3 | Alpha Vantage — Premium e documentação | https://www.alphavantage.co/premium/ ; https://www.alphavantage.co/documentation/ | lidas (documentação em parte); teste `GLOBAL_QUOTE` com `demo` |
| Q4 | Twelve Data — Pricing | https://twelvedata.com/pricing | lida (o preço do plano pago diverge na própria página); teste `price` com `demo` |
| Q5 | Finnhub — limites por fontes secundárias e issue sobre candles | https://github.com/finnhubio/Finnhub-API/issues/546 ; https://metacpan.org/pod/Finance::Quote::Finnhub | trecho por busca + teste sem chave |
| Q6 | Banco Central — PTAX `CotacaoDolarPeriodo` e `CotacaoMoedaPeriodo` (20 a 24/10/2026) | https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='10-20-2026'&@dataFinalCotacao='10-24-2026'&$format=json | chamada sem chave |
