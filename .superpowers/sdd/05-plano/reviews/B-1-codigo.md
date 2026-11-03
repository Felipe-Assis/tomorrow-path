**Resultado: não aprovado** — HEAD `78786ece8ac0cda99ff7f226cd623ccf307be72c`; 2 altos, 0 médios, 0 baixos.

Revisão de código da B-1, em 03/11/2026. Worktree somente leitura; nenhum arquivo de produto, teste, índice, branch ou HEAD alterado. A decisão de saldo de 02/11 foi usada como contrato: abertura + lançamentos ativos desde a abertura, inclusive; mover a abertura com a sugestão deve preservar o saldo atual.

## Achados

### A1 — Alto: confirmar uma prévia após mudança nos lançamentos altera o saldo

**Arquivos:** `app/services/money/accounts.py:96` (verificação só da revisão da conta), `frontend/src/views/Mes/Importacao/MoverAbertura.tsx:56` (PATCH), `frontend/src/views/Dinheiro/Contas/index.tsx:198` (novo consumidor). `app/services/money/transactions.py:139` insere o lançamento sem incrementar a revisão da conta.

A prévia não tem versão da soma dos lançamentos, e o PATCH valida somente `account.revision`. Enquanto a confirmação fica aberta, outra aba, importação ou sincronização pode inserir/anular lançamentos no intervalo. O PATCH aceita a sugestão antiga como se continuasse válida. A transação SQLite da escrita não resolve a distância entre GET e PATCH.

**Reprodução executada, via TestClient com banco e cofre sintéticos:** criar conta em 01/03/2026 com 100000 centavos; pedir prévia para 01/02 (sugestão 100000, intervalo vazio); inserir receita de 20000 em 10/02; confirmar a prévia antiga com `expected_revision=1`. Antes do PATCH, saldo 100000 e revisão 1; PATCH retorna **200**, saldo **120000**. A sugestão correta passou a ser 80000. Nenhuma edição manual do valor foi feita.

**Correção sugerida:** vincular a confirmação à base da prévia (revisão da conta e estado/soma do intervalo), revalidada dentro da transação de escrita; devolver 409 e exigir nova conferência se mudou. Preservar a possibilidade de corrigir o valor manualmente, mas não tratar uma sugestão desatualizada como edição deliberada. Testar inclusão e anulação entre prévia e confirmação, nas duas direções. O mecanismo compartilhado já existia na I-2; a B-1 o passa a usar também em Contas e para avanço da abertura, mantendo a lacuna no contrato que esta rodada promete.

### A2 — Alto: reabrir a prévia usa o valor antigo do cache mesmo após resposta nova

**Arquivos:** `frontend/src/views/Mes/Importacao/MoverAbertura.tsx:38` e `:47`; integração nova em `frontend/src/views/Dinheiro/Contas/index.tsx:198`.

A chave é apenas `[opening-preview, account.id, date]`. Ao reabrir o diálogo, a consulta entrega o cache enquanto refaz o GET; o efeito inicializa o campo com esse cache. Quando chega a sugestão atual, `current ?? inputText(suggested)` conserva o número antigo. O texto da prévia e o valor editável podem representar bases diferentes, sem aviso. A revisão enviada é a conta atual, por isso a proteção existente aceita a gravação. Este caso não depende de concorrência durante a confirmação.

**Reprodução executada em Chromium com o bundle da worktree e API simulada:** conta aberta em março com R$ 1.000; abrir prévia para fevereiro (campo `1.000,00`); cancelar; editar e salvar o saldo inicial como R$ 2.000; abrir novamente a prévia para a mesma data. Foram feitos dois GETs; após a segunda resposta, sugestão do servidor **200000 centavos**, campo ainda **`1.000,00`**. Confirmar esse campo envia 100000 com a revisão atual, reduzindo o saldo em R$ 1.000 quando não há lançamentos no intervalo.

**Correção sugerida:** não inicializar nem permitir confirmar a partir de cache de outra base; incluir a revisão da conta na chave e exigir prévia atual na abertura do diálogo. Atualizar o campo com respostas atuais enquanto o usuário ainda não o editou; se a base mudar depois da edição, pedir nova conferência. Acrescentar e2e de abrir/cancelar, editar a conta e reabrir a mesma data. A verificação transacional de A1 continua necessária para mudanças posteriores ao GET.

## Conferência do restante do escopo

- `accounts.SELECT` soma somente `voided_at IS NULL AND posted_on >= opening_date`; a cobertura usa o mesmo filtro. A prévia usa intervalo fechado no início e aberto no fim, subtraindo ao recuar e somando ao avançar. Mesma data dá ajuste zero. Não encontrei outro cálculo de saldo de conta baseado em abertura fora deste serviço na busca em `app`, `core`, `mcp_server` e `frontend/src`.
- Fronteiras exercitadas pelos testes do WP: dia da abertura, véspera, anulado, limites do intervalo, mesma data e faixa dos centavos. Exercício adicional em banco sintético passou para conta corrente BRL, cartão BRL e investimento USD, com pontas de transferência, despesa, estorno, anulado e metadados de moeda original: saldo 99000 preservado ao recuar e avançar. Competência diferente de `posted_on` não mudou a seleção. Esse exercício usa linhas sintéticas diretas; o vínculo real de fatura e a competência da fatura também são cobertos pelo `test_money_api.py` executado.
- `money/limits.py` e `rituals/month.py:155`: fluxo por competência; snapshot armazena fluxo, faturas e posições de investimento, sem reconstruir saldo de conta a partir da abertura. Portanto histórico anterior à abertura continua aparecendo no fluxo, como deve.
- `investments/valuation.py`, `overview.py`, `rituals/year.py`, `goals/store.py` e `portfolio_progress.py`: valores de investimentos e metas vêm de posições/movimentos; Ano lê meses/snapshots e movimentos do ano. Não identifiquei soma duplicada de abertura com lançamentos nestes consumidores. A abertura ainda participa da seleção temporal de contas elegíveis, não da soma de posições.
- `money/exports.py` exporta abertura e lançamentos como dados, não saldo derivado. `mcp_server/queries.py` expõe fluxo, lançamentos e progresso de metas, sem cálculo alternativo de saldo de conta.
- Backup histórico ocorre após validações, antes da primeira escrita do lote, sob o `BEGIN IMMEDIATE` do router. Usa outra conexão somente leitura e a API SQLite de backup, compatível com WAL. Falhas de disco/SQLite viram 503 próprio e rollback. Repetição de lote já confirmado retorna antes de gerar outro backup.
- O caminho vem de `settings.app_db_path`, nunca do corpo da requisição; nomes são UUIDs locais, com arquivo parcial e substituição final. Nenhum caminho enviado pelo cliente foi acrescentado. Reutiliza exatamente `scripts/backup.py`, sem ler cofre ou `.env` e sem ampliar o conteúdo do backup anterior. Testes de cópia consistente, ausência de segredo sintético e limpeza de `.partial` passaram.
- Escopo: ampliação de `accounts.py` e cálculos foi autorizada no despacho e registrada no relatório. `routers/imports.py` apenas encaminha o caminho configurado e está declarado no relatório. Nenhuma dependência ou migração nova.

## Evidências executadas

Leitura do spec B-1, comum da rodada, design de 02/11, restrições globais, relatório B-1, regra de saldo em `docs/orquestracao/execucao.md` e `git diff main...HEAD`. A revisão usa o merge-base; diferenças de base não foram atribuídas ao WP.

Ambiente: `TEMP` e `TMP` em `X:/dev-tmp/tomorrow-path/B-1-rev`; `PYTEST_ADDOPTS` com `--basetemp` nessa pasta; `PLAYWRIGHT_OUTPUT_DIR` nessa pasta; e2e na porta 8827. Nenhuma variável de ambiente foi listada. Nenhum dado real, rede externa ou Docker foi usado.

1. `.venv/Scripts/python.exe -m pytest tests/test_account_opening_preview.py tests/test_backup_before_import.py tests/test_import_history.py -q -p no:cacheprovider --tb=short`: **41 passed in 34.80s**.
2. `.venv/Scripts/python.exe -m pytest tests/test_money_backup.py tests/test_money_api.py -q -p no:cacheprovider --tb=short`: **24 passed in 12.95s**, com `--basetemp` em `B-1-rev/pytest-extra`.
3. Em `frontend`: `npx --no-install playwright test backup.spec.ts importacao.spec.ts --workers=1`: **32 passed (1.1m)**, desktop e celular. Reutilizado o build existente da entrega; conferida a presença do texto da regra nova no bundle. Não reconstruí nem alterei a worktree.
4. Scripts enviados por stdin, sem arquivos de código: reprodução TestClient de A1; Chromium com servidor local temporário e APIs simuladas de A2; exercício de fronteiras dos três tipos de conta. Resultados numéricos registrados nos achados. Servidor local e navegador de A2 encerrados em `finally`.
5. `git status --porcelain`: vazio; HEAD mantido em `78786ece8ac0cda99ff7f226cd623ccf307be72c`. Gate completo não repetido, conforme contrato da revisão.

Os testes existentes não exercitam a prévia desatualizada nem sua reabertura com cache de outra revisão; por isso passam apesar dos dois achados.

## Temporários

Os bancos sintéticos dos scripts foram removidos por `TemporaryDirectory`; o servidor e2e usa a limpeza do projeto. Permanecem os temporários de pytest e Playwright em **`X:/dev-tmp/tomorrow-path/B-1-rev`**. A tentativa de removê-los com `Remove-Item -LiteralPath` após validar o destino absoluto foi rejeitada pela política de execução (`blocked by policy`); não contornei o bloqueio e enviei o caminho ao coordenador para limpeza. Único arquivo escrito de entrega: esta revisão no checkout principal.
