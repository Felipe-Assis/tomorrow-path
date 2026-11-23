# ADR-11 — Investimentos: conta por custodiante, ativo com moeda e posição datada

O app acompanha a carteira. Não recomenda, não calcula imposto e não mostra cotação ao vivo.
Cada número tem origem e data. Valor sem dado é nulo, nunca zero.

**Registro:** 26/10/2026. **Status:** validada pela implementação da fase 1 e da V1 em 28/10/2026 (WPs 1.13 a 1.16, 1.20, V-7 a V-9 e X-1), com os ajustes registrados abaixo. Falta conferir com arquivos e chaves reais do dono: o PDF da DriveWealth, a primeira leitura da OKX pela API e a do Tiingo e da PTAX.
**Requisitos:** F-50, F-51, F-52 (MVP 1); F-60, F-61, F-62 (V1). **Complementa:** ADR-03 (centavos, câmbio e IOF),
ADR-04 (pagamento e transferência não são gasto), ADR-05 (importação reversível).

## Contexto

O dono tem ações, ETFs, Tesouro e CDBs na B3, cripto com staking na OKX e ações, ETFs e REITs nos EUA pelo
Inter (custódia DriveWealth, em dólar). As fontes são arquivos mensais (B3, DriveWealth), CSVs (OKX) e, na V1,
APIs diárias (OKX, Tiingo, PTAX). O brief diz que o app só acompanha: mostra quanto tem, onde está e quanto
guardou. Pesquisas: `docs/research/12-investimentos.md` §4, §8.5 e §8.6; `14-okx-api.md` §5.2;
`15-extratos-do-dono.md` §6 e §10.5. Decisões 22 a 31 de `docs/plan/06-decisoes-pendentes.md`.

## Decisão

1. **Conta por custodiante.** `account.kind` ganha `investimento`. A conta tem `currency` (BRL ou USD) e
   `custodian?` (B3, OKX, DriveWealth) ao lado da instituição. Exemplo: "Inter EUA", USD, DriveWealth. A troca
   de custodiante (Apex → DriveWealth) não cria conta nova nem movimento de dinheiro.
2. **Ativo com moeda e mercado.** `asset`: `kind` (ação, FII, ETF, REIT, Tesouro, renda fixa, cripto, moeda,
   outro, e `futuro` e `direito` só para recusar com aviso), `market` (B3, EUA, OKX, nenhum), moeda de cotação
   (BRL, USD, USDT), `price_source` (b3-consolidado, drivewealth-extrato, okx, tiingo, bcb, nenhuma),
   `price_asset_id?` (BETH vale como ETH, OKSOL como SOL). Renda fixa e Tesouro não têm cotação: o valor vem do
   arquivo. A taxa contratada ("100% do CDI") é texto descritivo, nunca rentabilidade medida.
3. **Posição é foto datada e append-only.** `position` com PK `(account_id, asset_id, as_of, venue)`,
   quantidade?, valor na moeda do ativo?, valor em centavos de real?, `fx_rate?`, `fx_source?`, origem (arquivo,
   à mão, API, calculada), qualidade (medida, estimada, desconhecida), `venue` (trading, funding, Earn; vazio
   fora da OKX) e `situação?` (livre, emprestada, em staking). Posição informada vence a calculada. A atual é a
   mais recente de cada par conta-ativo, somando os `venue`. Ação emprestada soma à posição.
4. **Movimentação com tipos fechados.** `investment_movement.kind`: entrada de dinheiro, retirada, compra,
   venda, conversão, rendimento ou provento, imposto retido, taxa, vencimento, câmbio, evento (desdobro,
   grupamento, subscrição), aplicação interna (Stake, Redeem). Só `entrada de dinheiro` e `retirada` mexem no
   guardado. `imposto retido` liga-se ao provento do mesmo dia e ativo; a tela mostra o líquido. Rendimento de
   staking é agregado por dia e moeda antes da prévia.
5. **Guardado em reais é o real que saiu de verdade.** Para a OKX, depósito menos saque em BRL. Para os EUA, o
   real debitado na conta corrente na remessa (taxa efetiva, com spread e IOF). Para a B3, compras menos vendas e
   resgates pelo valor do arquivo, porque a B3 não vê o dinheiro sair do banco. Nunca dólar × PTAX como
   guardado.
6. **Valor de hoje em reais** = quantidade × cotação na moeda do ativo × câmbio do último dia útil (PTAX de
   venda para USD; USDT-BRL da OKX para cripto em USDT, porque USDT não é dólar). Todo valor convertido guarda
   `fx_rate`, `fx_source` e a data. Sem câmbio do dia, usa o último e marca "estimado".
7. **Aplicação, resgate e remessa são transferência** entre a conta corrente e a conta de investimento
   (tabela `transfer`, ADR-04). Nunca gasto, nunca receita. O leitor de extrato propõe; a revisão confirma.
8. **Cotação uma por dia, de fechamento**, em `price` com PK `(asset_id, date, source)`, texto decimal. O
   consolidado da B3 e o extrato da DriveWealth preenchem os fins de mês sem chamar API.
9. **Patrimônio mês a mês mora no fechamento.** `month_close.snapshot_json` guarda o valor por conta de
   investimento, por classe e por moeda, mais o câmbio do dia. O mês fechado não muda quando o dólar muda.
10. **Deduplicação.** OKX: `id` do CSV e `billId` da API são fontes distintas; na emenda, o CSV vale até a sua
    data final e a API depois. B3 e DriveWealth não têm ID por linha: chave composta versionada por arquivo e
    lote; reimportar o mesmo mês substitui o lote, não soma (ADR-05).
11. **Dados pessoais dos arquivos** (Conta e Número de Contrato da B3, UID da OKX, conta e nome do titular da
    DriveWealth) são descartados na leitura. Nunca entram em banco, log, nome de arquivo guardado ou captura.
12. **Dinheiro em centavos inteiros; quantidade, cotação e câmbio em texto decimal** calculados com `Decimal`
    (ADR-03). Nunca float.

## Consequências

- Uma tabela a menos: "aporte" é soma de movimentações; a linha de patrimônio sai do fechamento.
- A tela Investimentos consegue dizer, em cada número, de onde veio e de quando é.
- O MVP funciona só com arquivos e saldo à mão (EUA com saldo informado e data). A V1 acrescenta API e cotação
  diária sem mudar o modelo: só `origem = api` e novas fontes em `price_source`.
- Staking fora do saldo de trading deixa de ser risco: `venue` soma os três lugares e a conferência com a
  avaliação da própria OKX avisa se a diferença passar de 2%.
- O app não calcula IR, DARF, ganho de capital nem come-cotas. O imposto retido aparece porque vem no extrato.

## Alternativas descartadas

- **Uma conta por ativo.** Multiplica contas e não ajuda a transferência, que é entre custodiantes.
- **Tabela de aportes e tabela de patrimônio mensal.** Duplicam dados que já existem em movimentações e no
  snapshot do fechamento.
- **Cotação ao vivo e previsão de patrimônio.** Fora do escopo do brief ("Fora do escopo") e do tom do produto.
- **Pluggy para investimentos.** As classes do dono estão na B3, na OKX e na DriveWealth; o Pluggy fica só
  para contas e cartões (F-40).
- **PTAX para cripto em USDT.** Diferença de cerca de 0,5% vista em 23/10/2026 (`12-investimentos.md` §2).

## Ajustes de 26/10/2026 (WP 1.13)

Decididos pelo coordenador durante a implementação do modelo, para o registro ficar rastreável
(princípio 11 do plano):

1. **PK de `position` ganha `situation`.** A chave passa a ser `(account_id, asset_id, as_of, venue,
   situation)`, com `situation NOT NULL DEFAULT ''` como o `venue`. Motivo: R15 §6.3 e R12 §8.4 exigem
   que a mesma ação na B3 tenha parte livre e parte emprestada na mesma data (as duas com `venue` vazio),
   e a tela mostra "parte emprestada" só no detalhe. Com a chave do item 3 as duas linhas colidiam. A
   posição atual continua a mais recente do par conta-ativo, somando `venue` e `situation`.
2. **`price.source` aceita `manual`.** Para a PTAX e o saldo digitados no MVP (conta dos EUA à mão,
   decisão 2 do coordenador). A fonte de cotação do ativo (`asset.price_source`) continua sem `manual`.
3. **Guardado por custodiante, como o item 5 descreve.** B3 = compra − venda − vencimento pelo valor do
   arquivo; OKX e EUA = entrada de dinheiro − retirada. Os outros tipos nunca mudam o guardado.

Também na 1.13: `position.applied_cents?` guarda o "Valor Aplicado" do Tesouro à parte (R15 §6.2) e
`batch_key?` em posição e movimentação identifica o lote do arquivo, para reimportar substituir (item 10).

## Ajuste de 28/10/2026 (WP 1.9a)

O snapshot do fechamento avalia investimentos até a menor data entre hoje em São Paulo e o
último dia do mês. Fechar outubro no dia 24 usa somente posições e cotações conhecidas até
24/10; fechar depois do fim do mês usa 31/10. Cada valor conserva a data, a fonte e o câmbio
usados. Se a cotação é anterior ao corte, a avaliação mantém a qualidade estimada do serviço
de investimentos. O relógio é substituído nos testes.

Decisão do coordenador durante a 1.9a: não usar dados futuros em um fechamento antecipado.
Uma mudança na data ou nos dados depois da revisão exige revisar novamente antes de fechar.

## Ajustes de 28/10/2026 (WP 1.19)

Registro dos desvios dos relatórios da V1 e da B3 anual, para ficarem rastreáveis (princípio 11 do plano).

1. **OKX pela API (V-7).** A foto diária vem de trading, funding e Earn somados por moeda e local, com origem
   `api` e qualidade `medida`. Uma posição que some de uma foto completa vira zero no novo dia, e uma cotação
   ausente deixa o valor nulo com aviso. A API só usa `GET`, e a chave precisa ser exatamente `read_only`. O
   corte entre CSV e API é por fonte e por data civil em São Paulo: o CSV vale até a sua data final, e a API
   depois (item 10).
2. **DriveWealth (V-8).** O extrato em PDF preenche posição e proventos. Quando o resumo do extrato difere da
   soma das posições, a prévia mostra a diferença e exige o aceite do dono antes de importar. O custo inicial
   das posições vindas da Apex é informado uma vez por conta e ativo, como `entrada_de_dinheiro` com qualidade
   `estimado` e a PTAX de compra do relatório. O ativo novo pede a classe (ação, ETF ou REIT) na prévia.
3. **Cotações (V-9).** `price.source` aceita também `alpha-vantage`, usado só como reserva quando o Tiingo
   falha para o ativo. `asset.price_source` continua sem `alpha-vantage`. Uma tentativa por fonte, ativo e dia
   fica em `quote_attempt`.
4. **B3 anual (X-1).** Movimentação e Negociação substituem, por conta e por ano, os movimentos que o mesmo tipo
   de relatório já trouxe, e a prévia diz quais anos. Direito e recibo de subscrição (finais 1, 2, 9 e 10) não
   viram movimento. Para a faixa 12 a 30 dos finais, o ativo só entra se já houver cadastro do mesmo código,
   senão o app pede o cadastro. A Negociação vale sobre as liquidações do consolidado, e os proventos do
   relatório valem sobre os do consolidado.
5. **Staking (1.16).** Só os IDs `yield:` do Funding contam como rendimento de staking. O que chega
   como `Received` (airdrop) fica fora até o leitor ganhar um tipo próprio.
6. **Guardado sem movimento (1.16).** Na tela Investimentos, uma conta sem movimento elegível até a data mostra
   guardado e rendeu nulos, com o motivo `sem_movimentacao`. O endpoint `GET /investments/summary` ainda
   devolve zero nesse caso. Os dois precisam ser alinhados (item 47 de `docs/plan/06-decisoes-pendentes.md`).
   **Estado em 23/11/2026:** alinhados desde 29/10; a regra passou para o resumo e vale para a API, o MCP e o
   fechamento (decisão 61 de `06`). O item 5 (airdrop) foi fechado pelo ajuste de 23/11/2026 (N-5), no fim deste ADR.

O ADR-11 continua valendo nos itens 1 a 12.

## Referências

- [Brief: F-50 a F-52, F-60 a F-62, Fontes de dados, Fora do escopo](../plan/01-product-brief.md).
- [R10 investimentos §3.5, §4, §8.4, §8.5](../research/12-investimentos.md); [OKX §5](../research/14-okx-api.md);
  [extratos do dono §2.1, §3, §4, §6, §10.5](../research/15-extratos-do-dono.md).
- [Arquitetura §4.1 e §5.6](../plan/03-arquitetura.md); [dados do dia, Investimentos (D6)](../design/dados-do-dia.md).
- Draft aprovado: `docs/design/drafts/investimentos.html` (crítica `critica-d6-v5.md`).

[Índice](README.md)

## Ajustes de 26/10/2026 (WP 1.14 e 1.15)

- OKX: depósito ou saque de cripto muda a quantidade, mas não entra no guardado, que conta só reais que entraram ou saíram. A prévia avisa "entrada sem valor em reais".
- OKX: uma movimentação por Order id do Trading History, do tipo conversão (aceite literal da WP 1.15).
- OKX: CSVs que se sobrepõem são deduplicados pelos IDs de origem, guardados numa tabela auxiliar.
- B3: renda fixa entra somada por emissor, indexador e vencimento; o lote individual não é guardado.
- B3: fundo sem classe clara entra como "outro" e a prévia pede a classificação.
- B3: uma aba ausente no arquivo significa "sem informação", nunca posição zero.

## Ajuste de 28/10/2026 (WP 3.9)

O guardado de uma meta ligada à carteira usa o `applied_cents` do par conta–ativo quando todas as partes da
posição o trazem. Sem ele, usa os movimentos daquele par, com as regras do item 3 acima. Depósito de conta sem
ativo não é dividido entre ativos. Se a cobertura é incompleta, ou o valor sairia negativo por histórico
faltando, a meta não inventa progresso zero: mantém a última observação, com a data. A comparação do mês
exige posição do par no mês consultado e no anterior; sem as duas, o guardado do mês é `null`
("sem dado"). Queda de preço nunca reduz o guardado. O alvo da reserva de emergência passou de uma coluna
de Ajustes para a meta "Reserva de emergência".

## Ajuste de 28/10/2026 (WP X-2)

Decisões do coordenador durante a implementação:

- CDI e IPCA vêm das séries SGS 12 (percentual diário) e 433 (percentual mensal),
  desligadas por padrão. Depois de ligar em Ajustes › Cotações, um job consulta uma
  vez por dia. Falha conserva as séries e a última leitura com data.
- A comparação aplica todos os movimentos que compõem o guardado até o fim escolhido,
  nas datas originais, inclusive os anteriores ao início do período do percentual.
  B3 usa compras, vendas e vencimentos; OKX e EUA usam entradas de dinheiro e retiradas.
  Rendimento e aplicação interna ficam fora. Real desconhecido ou histórico incompleto
  deixa a comparação sem dado; nunca se converte remessa antiga pela PTAX de hoje.
- CDI compõe somente taxas publicadas em `data do fluxo < data da taxa <= fim`.
  IPCA aplica os meses posteriores ao mês do fluxo até o último mês publicado, sem
  interpolação diária. A tela informa esse mês. O cálculo conserva Decimal e arredonda
  só a soma final para centavos, com meio par.
- O percentual ponderado pelo tempo fica no detalhe, com o nome escrito e sem
  anualização. Antes de cada dia com fluxo usa-se a última foto de um dia anterior,
  com até sete dias de idade. A comparação encadeia os períodos entre fluxos, somando
  o dinheiro do fluxo à base do período seguinte. Também exige fotos de início e fim
  com até sete dias; falta de valor ou base zero devolve nulo.
- Esse percentual tem o rótulo “aproximado” e lista as datas das fotos. Uma foto de
  fechamento anterior não mede o instante anterior ao fluxo; essa aproximação foi
  autorizada para aproveitar as posições datadas existentes. Cotações e câmbio usam
  `latest_price` e `fx_rate` da V-9, sem consulta de rede durante o GET.

Os números de demonstração do draft não são um histórico diário reproduzível. Eles
servem de exemplo visual; os testes financeiros usam fluxos e taxas sintéticos explícitos.

## Ajustes de 28/10/2026 (WPs X-13 e X-14, registrados pela V-11)

1. **Um par conta–ativo pode alimentar várias metas (X-13).** `goal_link.fraction` é texto decimal, padrão `1`.
   As frações das metas que usam o mesmo par como fonte principal somam exatamente 1, com até seis casas
   decimais; vínculos de apoio não entram no rateio. Os centavos são repartidos pelo maior resto, com empate
   por `goal_id` crescente, então a soma das partes é sempre o total. Redistribuir conserva os vínculos
   mantidos e acrescenta correções às observações, sem editar o histórico. Isso complementa o ajuste da WP 3.9
   (o guardado de uma meta usa o `applied_cents` do par) e não muda o item 5: o guardado continua sendo o real
   que saiu.
2. **Moeda que a OKX não cota (X-14).** Para uma cripto da OKX, em USDT, com posição e sem par `-BRL` nem
   `-USDT`, o app consulta a CoinGecko (sem chave, uma vez por dia, no máximo). A CoinGecko responde em reais; o
   app converte pelo USDT-BRL da OKX **da mesma data da cotação** e grava em USDT com `price.source = 'coingecko'`,
   então a valorização continua em USDT (item 6). Sem o câmbio daquela data, não grava e marca a fonte como
   atrasada. O valor em reais de um preço `coingecko` é reconvertido pelo câmbio da data do preço, e a qualidade é
   sempre `estimada`. Símbolo com mais de uma moeda (`include_tokens=all`) não grava preço e marca
   `invalid_response`. `asset.price_source` não aceita `coingecko`: a escolha é do job, não do dono.

## Ajuste de 23/11/2026 (WP N-5)

- **Airdrop tem tipo próprio.** `investment_movement.kind` ganha `airdrop` (complementa o item 4 e fecha o
  ajuste 5 de 28/10/2026). O `Received` do CSV de Funding entra como `airdrop`, uma linha por ID de origem, com
  valor em reais positivo, zero ou desconhecido. Não conta no rendimento de staking nem no guardado. A migração
  reconstrói a tabela e converte os `rendimento` do Funding sem o ID `yield:`. A sincronização pela API não lê
  airdrop.
