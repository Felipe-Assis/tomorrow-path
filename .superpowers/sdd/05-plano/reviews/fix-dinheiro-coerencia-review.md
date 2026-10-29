# Revisão de código — coerência de dinheiro

**Parecer: não aprovado; corrigir os dois achados Important antes de integrar.**

- Critical: **0**. Important: **2**. Minor: **1**.
- Base: `bd28d9d3d0f6019e0aba947e7825a6a3886438f4`.
- HEAD: `ea0e1896b65ab28cad1334f3dcc458c01cf4db52`.
- Revisão somente leitura no código, em 29/10/2026. O único artefato escrito é este relatório, fora do worktree revisado.

## Pontos corretos

A decisão 60 está atendida nos caminhos de gravação encontrados. PATCH e aplicação de regra propagam categoria/origem e incrementam a revisão dos estornos ativos na conexão do chamador; as rotas envolvem tudo em `write_tx`. A proposta do Claude chama o mesmo PATCH dentro da transação da aplicação. A verificação de mês fechado nos dependentes acontece antes do UPDATE dos estornos; a falha desfaz também compras anteriores do mesmo lote. Estornos ligados saem das prévias de regra/proposta e não aceitam `category_id` no PATCH. A interface retira os seletores e não envia a categoria ao revisar esses estornos.

Na importação, `apply_import_category` é chamado para a inserção nova. Os efeitos vincular/alterar preservam categoria; alterar e seu desfazer gravam somente FITID/namespace. Desfazer lote considera revisões e dependências, portanto não apaga uma compra editada nem uma compra com estorno externo ativo. Não existe endpoint de desfazer aplicação de regra nesta versão; desativar a regra não reescreve lançamentos. Confirmar transferência limpa categoria, mas já bloqueia compras com dependentes ativos e pontas que sejam estornos.

`valuation.summary` diferencia ausência de movimento elegível de saldo líquido zero, considera a data consultada, propaga desconhecido ao total e mantém `guardado_unknown_count` reservado a valores ausentes em movimentos existentes. O Ano mantém zero quando há histórico anterior e nenhum aporte no ano; conta sem histórico torna o total desconhecido. Não encontrei escrita nova em snapshots antigos: fechamento novo congela o resumo, e leitura de mês fechado/histórico usa o snapshot existente.

Em `frontend/e2e/ajustes.spec.ts:492`, as duas caixas são obtidas na mesma execução síncrona no DOM. Os asserts de y e x foram preservados literalmente; não houve tolerância maior, retry ou supressão de assert.

## Important

### I1 — CDI/IPCA ainda omitem conta sem movimento e sem posição

**Arquivos:** `app/services/investments/benchmarks.py:264` e `app/services/investments/benchmarks.py:208`.

`compare` usa o resumo apenas para obter IDs, descartando seu novo estado de guardado desconhecido. A verificação `_has_cash_history` usa `JOIN position`, portanto não visita uma conta sem posição. Se outra conta tiver movimentos e taxas disponíveis, a simulação retorna CDI/IPCA apenas dessa outra conta, tratando implicitamente a conta sem histórico como zero.

**Reprodução executada:** banco SQLite em memória com as migrações do projeto; conta OKX com entrada de 100000 centavos em 01/01/2026 e posições conhecidas; segunda conta B3 aberta em 01/01/2026, sem movimentos e sem posição; cobertura de taxas até 31/03/2026 e taxa sintética de 1%. Em 31/03/2026:

```text
valuation.summary.total.guardado_cents = None
valuation.summary.total.guardado_reason = 'sem_movimentacao'
benchmarks.compare.cdi_cents = 101000
benchmarks.compare.ipca_cents = 101000
benchmarks.compare.reason = None
```

**Impacto:** a tela mostra inclusive “Guardado, corrigido pela inflação” com um total parcial (`frontend/src/views/Investimentos/Benchmarks.tsx:46`). Isso deixa incompleta a decisão 61, que expressamente inclui os índices.

**Correção sugerida:** consultar a completude do resumo de todas as contas antes da simulação, ou garantir que a guarda de histórico percorra todos os IDs mesmo sem posição. Preservar a possibilidade de simular movimentos conhecidos de uma conta ainda sem posição; ausência de posição, isoladamente, não significa ausência de movimentos. Adicionar regressão com uma conta conhecida e outra sem movimentos nem posição.

### I2 — Sem nenhum movimento, o percentual ponderado ainda é calculado e exposto

**Arquivo:** `app/services/investments/benchmarks.py:267` e `app/services/investments/benchmarks.py:277`.

O TWR é calculado e colocado no resultado antes das guardas de histórico. O retorno antecipado de `if not flows` coloca o motivo `sem_movimentacao`, mas mantém `time_weighted_pct` e `time_weighted_approximate`; a guarda `_has_cash_history` nem é executada nesse caso.

**Reprodução executada:** uma conta OKX sem qualquer movimento, com posição manual de 100000 centavos em 01/01/2026 e 110000 em 31/03/2026. Comparação entre essas datas:

```text
valuation.summary.total.guardado_cents = None
valuation.summary.total.rendeu_cents = None
benchmarks.compare.reason = 'sem_movimentacao'
benchmarks.compare.time_weighted_pct = '10.0'
benchmarks.compare.time_weighted_approximate = True
```

**Impacto:** falta de histórico está sendo assumida como ausência real de entradas/retiradas. O resultado não fica só na API: `frontend/src/views/Investimentos/Benchmarks.tsx:52` oferece o botão do percentual e a folha mostra 10%, mesmo com a comparação marcada sem movimentação.

**Correção sugerida:** validar a existência/completude do histórico antes de calcular ou publicar TWR, ou limpar o percentual e seu indicador em todos os retornos por histórico insuficiente. Adicionar regressão com duas posições conhecidas e nenhum movimento, conferindo também `time_weighted_pct is None` e `time_weighted_approximate is False`.

Esses dois caminhos já existiam antes do diff. São lacunas da implementação da decisão 61 nos consumidores explicitamente incluídos no pedido de revisão, não regressões introduzidas nas linhas de `benchmarks.py`.

## Minor

### M1 — Ano explica desconhecido como ausência de posição

**Arquivos:** `frontend/src/views/Ano/Dinheiro.tsx:173` e `frontend/src/views/Ano/Meses.tsx:172`.

Com a nova regra, uma conta pode ter posição registrada e `saved_cents=null` por não ter movimentos elegíveis. Esses consumidores ainda mostram “Nenhuma conta de investimento com posição ainda” / “sem conta de investimento com posição”. O número permanece corretamente desconhecido, mas a explicação contradiz os dados. Usar uma mensagem neutra sobre histórico insuficiente para calcular o guardado, ou distinguir os motivos quando o contrato permitir.

## Verificação e cobertura

Execução independente, com `VIRTUAL_ENV` removido e diretórios temporários curtos exclusivos:

```powershell
$env:VIRTUAL_ENV=$null
uv run pytest -q tests/test_money_coherence.py tests/rituals/test_year.py tests/test_investments_overview.py tests/test_b3_annual.py::test_corporate_event_does_not_create_position_or_guardado tests/test_okx_imports.py::test_crypto_deposit_is_event_without_contribution_or_invented_position --basetemp=tmp/cr60 -o cache_dir=tmp/cr60-cache
```

**Resultado: 58 passed in 107.34s (0:01:47).** `git diff --check` passou e `git status --short` permaneceu vazio. Os dois cenários dos índices foram executados separadamente por Python com SQLite `:memory:`, sem rede nem dados reais. Não executei gate completo nem repeti e2e; a estabilização do e2e foi conferida no diff.

Os testes novos provam troca/limpeza de categoria, propagação aos múltiplos estornos ativos, preservação dos anulados, origem/revisão, rejeição 422, rollback por mês fechado em PATCH/regra/proposta, exclusão de estornos das prévias, compra importada, ambas as bases de guardado, movimento futuro/inelegível, total misto, zero líquido conhecido, fechamento novo e preservação do snapshot anterior. Os testes do Ano cobrem falta de histórico, histórico anterior e total com conta desconhecida.

A cobertura de índices não prova os achados acima: `tests/test_benchmarks.py:190` cria uma conta sem movimentos **com posição**, que o JOIN consegue encontrar; `tests/test_benchmarks.py:220` cobre conta sem posição **com movimento** e só verifica `current_cents`. Falta o caso sem ambos, e falta afirmar que TWR também fica desconhecido quando não há movimentos.

Metas (`portfolio_progress._observation`) usam aplicado conhecido da posição ou movimentos por ativo, recusando movimentos ausentes/valores desconhecidos antes da soma; não encontrei conversão nova de None em zero. MCP e validação numérica do rascunho de revisão não expõem guardado de investimentos no contrato atual. Exportação serializa tabelas e snapshots diretamente, preservando null/vazio conforme o formato, sem recalcular guardado.

`tmp/cr60` e `tmp/cr60-cache` foram removidos após a execução. Não usei Docker, não li `.env` ou Extratos, não listei ambiente e não alterei código, índice, commits ou branch.

## Comportamentos considerados e deixados fora

- Ampliar MCP/rascunho para incluir investimentos: não solicitado; o contrato atual não possui esses campos.
- Migrar/corrigir retroativamente snapshots antigos ou divergências legadas de categoria: não solicitado; a decisão 61 exige preservar o que foi congelado.
- Criar um mecanismo novo de desfazer aplicação de regra: não existe atualmente e não é necessário para verificar a correção dos caminhos existentes.

## Encaminhamento

Corrigir I1 e I2 com regressões focadas nos índices e ajustar M1 quando conveniente. A implementação de categorias e o resumo compartilhado passaram na revisão; a integração ainda precisa fechar as duas inconsistências numéricas dos consumidores.
