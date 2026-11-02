**Resultado: não aprovado** — HEAD `147d3402e5ca99fcdb065e5b4e4fe733b9f8a7f0` — **2 altos, 2 médios, 0 baixos**.

Revisão somente de leitura do WP, incluindo o backend aditivo, o lote e a navegação compartilhada. Roteiro: `_revisao-rodada-1102.md`, spec F-2, regras comuns, restrições globais, ADR-04, decisões da rodada e relatório do autor. A autorização das extensões de backend e do lote consta do relatório do autor. Nenhum código, índice, HEAD ou branch foi alterado; este relatório é o único arquivo de entrega.

## Achados

### 1. Alto — Pagamento com as duas pontas pode ser confirmado sem identificar a fatura

**Arquivo:** `frontend/src/views/Dinheiro/Transferencias/index.tsx:155`, combinado com `model.ts:48` e `app/services/money/transfers.py:33`.

A tela só exige a fatura quando `reason === "pagamento_fatura"`. A consulta de pares do backend, porém, devolve `reason="par"` também para saída corrente e entrada cartão de um pagamento reconhecido. A linha desse par oferece confirmação comum, passa `invoice=null` e grava `kind="propria"`, `invoice_id=null`. Confirmar ocupa as pontas e faz as sugestões específicas de pagamento desaparecerem: o pagamento deixa de poder quitar a fatura por essa tela, embora apareça como confirmado.

**Reprodução sintética executada:** corrente e cartão ativos, fatura de outubro de 2026 de 431280 centavos, saída `PAGAMENTO DE FATURA` e entrada `PAGAMENTO RECEBIDO`, ambas `kind=transferencia`, pendentes, no mesmo dia. `suggestions` retorna o par genérico além das sugestões específicas. Confirmar o par com o corpo que a tela monta gravou `propria`, sem fatura, e deixou zero sugestões. Isso acontece na confirmação avulsa sem depender de paginação. Em uma página cheia de pares, as sugestões específicas também podem ficar de fora da página e a mesma classificação por `reason` permite que o pagamento entre no lote.

**Correção sugerida:** identificar pagamentos também nos pares corrente→cartão e nas pontas reconhecidas, exigir a escolha/conferência da fatura e enviar seu `invoice_id`; impedir esse par de entrar no lote. Se a identificação vier do backend, ajustar o contrato de forma aditiva e autorizada. Acrescentar teste com as duas pontas reais e conferir `paid_cents` da fatura após a confirmação; o e2e atual só fornece uma sugestão simulada já classificada como pagamento.

### 2. Alto — Alta confiança é calculada antes de conhecer as candidatas da próxima página

**Arquivo:** `frontend/src/views/Dinheiro/Transferencias/model.ts:105` e `api.ts:13`.

`seen` conta ocorrências somente em `items`, que inicialmente contém 100 sugestões. O lote fica disponível mesmo quando `hasNextPage` é verdadeiro. Uma ponta com duas entradas candidatas pode aparecer uma única vez na primeira página e, por isso, ser oferecida como inequívoca no lote. O POST valida revisões e exclusividade de vínculo, mas não rejeita essa ambiguidade: confirma a candidata que apareceu primeiro e remove as alternativas na recarga.

**Reprodução sintética executada com as funções reais:** 99 pares independentes seguidos de uma saída com duas entradas de mesmo valor no mesmo dia. O serviço devolveu 100 sugestões na primeira página e 101 no conjunto completo. Ao executar `highConfidence` do código revisado, a página inicial produziu **100 pares de alta confiança**, incluindo o ambíguo; com todas as sugestões, produziu **99**, excluindo as duas alternativas. O mesmo par muda de confiança só por clicar em “Ver mais sugestões”.

**Correção sugerida:** só permitir o lote após verificar ambiguidade no conjunto completo, ou fornecer um indicador de ambiguidade calculado pelo backend antes da paginação. Como solução simples, impedir o lote enquanto faltarem páginas e explicar como carregá-las. Testar a fronteira 100/101; o teste existente mantém todas as alternativas no mesmo array.

### 3. Médio — As novas leituras expõem a transação completa, além do necessário para a tela

**Arquivo:** `app/services/money/transfers.py:104` e `app/models/money_links.py:77`.

`_legs` faz `SELECT *` e serializa `TransactionOut` inteiro em cada ponta, tanto nas sugestões quanto nas transferências confirmadas. A tela usa identificação, conta, data, competência, descrição, valor e revisão; também recebe `fitid`, `external_namespace`, `content_key`, descrição normalizada, dados de câmbio/IOF e outros metadados de importação que nunca apresenta ou usa nesse fluxo. O aviso de Lançamentos, que precisa apenas dos ids, também passa a buscar até 500 sugestões com essas transações completas.

**Cenário:** abrir Transferências ou Lançamentos após importar extratos transfere esses identificadores e metadados para o navegador sem necessidade de exibição ou confirmação. Não foi constatado envio externo; o problema é o descumprimento do requisito explícito de minimização das novas respostas e o aumento desnecessário do payload.

**Correção sugerida:** usar um modelo resumido de ponta com os campos realmente consumidos, selecionar suas colunas e regenerar o contrato. Acrescentar um teste de conjunto exato de campos, incluindo a ausência dos identificadores de importação. O teste novo só verifica alguns campos presentes e não detecta o excesso.

### 4. Médio — A escolha da fatura considera somente as primeiras 500 faturas do histórico

**Arquivo:** `frontend/src/views/Dinheiro/Transferencias/api.ts:25`.

`useInvoices` sempre pede `limit=500` sem avançar `offset`. O serviço existente (`app/services/money/invoices.py:109`) ordena por competência crescente; portanto, depois de 500 faturas, as mais recentes ficam ausentes. `invoiceCandidates` recebe esse conjunto incompleto, e a tela informa que é preciso importar uma fatura que já existe, retirando o botão de confirmar. Também pode mostrar uma única candidata por ter omitido outra.

**Cenário concreto:** histórico com mais de 500 faturas distribuídas entre cartões e um pagamento cuja fatura está após a posição 500 na ordem de competência/id. Não há ação de carregar mais faturas nesse fluxo, ao contrário das sugestões e confirmadas. A falha decorre diretamente da consulta fixa e da filtragem local; não depende de erro HTTP.

**Correção sugerida:** paginar a leitura de faturas até encontrar o conjunto completo necessário ou consultar por cartão/período com contrato autorizado. Evitar carregar os itens completos de todas as faturas apenas para montar essa escolha. Testar uma candidata na página seguinte e duas candidatas distribuídas entre páginas.

## Evidências e verificações

- `git diff main...HEAD`: 18 arquivos; extensões de backend registradas como autorizadas no relatório do autor. O diff de `shared.tsx` é apenas a inclusão de “Transferências” no array de navegação. A navegação usa links existentes e flex com quebra de linha; não houve alteração de `Sheet`, `LoadState` ou das operações das outras telas de Dinheiro.
- `uv run pytest -p no:cacheprovider -q tests/test_money_transfers_screen_api.py tests/test_money_links_api.py tests/test_money_links_followups.py`: **43 passed in 83.84s**.
- `npx vitest run tests/transferencias.test.ts`: **12 passed**.
- `npx playwright test e2e/transferencias.spec.ts --output=X:/dev-tmp/tomorrow-path/F-2-rev/playwright`, porta **8817**: **12 passed (22.7s)**, desktop e celular. Inclui axe, largura de 390 px, fluxo mensal confirmar/desfazer, 409, escolha simulada de fatura e lote simulado.
- Reproduções adicionais por Python via stdin, SQLite **em memória**, migrações e serviços do checkout; validação da ambiguidade executando a função TypeScript real, transpilada em memória pelo TypeScript já instalado. Os resultados dos achados 1 e 2 estão acima. Nenhum arquivo de teste ou código foi acrescentado.
- Verificação adicional das leituras: chamadas repetidas a `suggestions` e `list_transfers`, antes e depois de confirmar, mantiveram `total_changes` inalterado. Repetir a confirmação com as revisões originais retornou **409** e permaneceu **1 transferência**, sem duplicação.
- Inspeção do lote: guarda por ref contra envio simultâneo, array da prévia mantido no estado, mesmo array usado nos POSTs, execução sequencial e `return` no primeiro erro. O total usa `BigInt`; valores individuais são inteiros limitados a `JS_SAFE_MAX` pelo backend. Não foi encontrado cálculo novo de dinheiro em float.
- Desfazer envia `expected_revision`; confirmação envia as revisões lidas das pontas. Invalidação alcança Dinheiro, Mês e calendário. Os testes de revisão e do fluxo mensal passaram.
- Não foi executado o gate completo, conforme o roteiro. Nenhum Docker, dado real, cofre real, serviço externo ou arquivo de ambiente foi acessado. A ferramenta TodoWrite não está disponível neste worker.

## Temporários e limites

`TEMP`, `TMP`, `PYTEST_ADDOPTS` e `PLAYWRIGHT_OUTPUT_DIR` foram direcionados para `X:/dev-tmp/tomorrow-path/F-2-rev`; o Playwright também recebeu `--output` porque sua configuração fixa `outputDir`. O banco pequeno do e2e foi criado sob `tmp/e2e-*` pelo runner existente e removido pelo teardown. A remoção da pasta temporária da revisão foi bloqueada pela política de execução; permanece `X:/dev-tmp/tomorrow-path/F-2-rev` (pytest, capturas sintéticas e JSON sintético da reprodução), para limpeza pelo coordenador. Nenhuma captura foi copiada para o repositório. `git status --porcelain` do worktree permaneceu vazio após os testes. Este despacho entrega a revisão, sem corrigir, commitar ou integrar o WP.

