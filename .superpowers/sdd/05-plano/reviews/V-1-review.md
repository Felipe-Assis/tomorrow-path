# Revisão de código — V-1

**Parecer: não aprovado. Critical: 0. Important: 3. Minor: 1.**

Revisado em 28/10/2026, HEAD `cad764e3bd25a0210172fa255b5d8733b58c91ce`, diff `f5ca9f7..HEAD`. Worktree, índice e branches preservados; `git status --porcelain` vazio antes e depois. Este é o único arquivo produzido pela revisão.

## Important

### I1 — Troca de IDs entre faturas produz desaparecimento falso e bloqueia o lote seguinte

**Local:** `app/services/imports/pluggy.py:506`, `:572`, `:579` e `:840` (especialmente `:851`).

A lista de desaparecidos é calculada para toda a conta antes de casar os IDs substitutos e entregue apenas ao primeiro lote de fatura. No commit, `after_commit` exclui dessa lista somente as transações vinculadas pelo próprio lote. Transações cujo substituto está em outra fatura recebem `source_missing=1` e incremento da revisão. O lote seguinte fica obsoleto por uma alteração causada pelo primeiro lote da mesma rodada.

**Reprodução independente:** conta CREDIT sintética com uma compra em setembro e outra em outubro, cada uma com sua fatura; aplicar ambas. Na rodada seguinte, fornecer as mesmas compras e faturas, trocando os dois IDs. Aplicar a primeira fatura e depois a segunda. Resultado: `second_bill_after_id_swap 409 preview_stale`; `false_missing_count 1`. A compra continua na resposta do provedor, mas aparece como desaparecida.

**Correção sugerida:** resolver os casamentos e desaparecimentos no escopo da rodada inteira antes de distribuir os lotes; uma transação com substituto em qualquer lote não pode entrar em `missing_json`. Manter a reserva de candidatos entre grupos. Testar commits nas duas ordens, descarte e undo. Requisito: `04` §2.6, passos 2, 4 e 6.

### I2 — Uma linha de mês fechado bloqueia a importação dos meses abertos

**Local:** `app/services/imports/pluggy.py:503` e `:705`–`:709`; interação com `app/services/imports/batches.py:403` e `app/models/imports.py:30`.

Para BANK, todas as transações dos 90 dias ficam no mesmo grupo `bill_id=None`. Qualquer linha de mês fechado recebe `error_code='month_closed'`, `decision='revisar'` e `effect=NULL`, inclusive uma duplicata sem alteração. O PATCH comum recusa linhas com esse erro e só aceita duplicata/distinta, sem opção de ignorar. O commit rejeita o lote inteiro. Após fechar setembro, uma busca contendo setembro e outubro impede importar outubro sem reabrir setembro ou perder a prévia inteira.

**Reprodução independente:** resposta BANK sintética com uma linha de setembro e uma de outubro; simulação de `batches.closed_months` para setembro, seguindo a abordagem do teste do próprio WP. Resultado: `[('revisar', 'month_closed'), ('nova', None)]`; revisão da primeira linha retorna `422 row_invalid`; commit retorna `409 rows_pending`. Nenhuma tabela de fechamento foi inventada. O teste RF3 real continua pendente da integração, mas o bloqueio no contrato de decisão já é reproduzível nesta base.

**Correção sugerida:** separar o tratamento dos meses fechados do lote aplicável ao mês aberto, preservando diferenças para revisão sem exigir reabrir um mês que não será alterado. Evitar que duplicatas imutáveis de meses fechados bloqueiem o mês corrente. Testar setembro fechado + outubro aberto, confirmando outubro e preservando o snapshot de setembro. Requisito: `04` §2.6, passo 7, e Review Focus 3.

### I3 — Descartar a primeira prévia impede buscar novamente os 12 meses

**Local:** `app/services/imports/pluggy.py:428`–`:431` e `:462`–`:464`.

`last_fetch_at` é preenchido ao preparar a prévia, antes do commit. Ao descartar a primeira prévia, a próxima busca já usa somente 90 dias. Os lançamentos anteriores a essa janela nunca foram importados, e não há parâmetro para repetir a carga de 12 meses. Isso também compromete a recuperação após desfazer uma carga inicial.

**Reprodução independente:** primeira sincronização em 28/10/2026, DELETE `/api/imports/{id}/preview` (204), nova sincronização. Parâmetros observados: `dateFrom=2025-10-28` antes e `dateFrom=2026-07-30` depois do descarte. O teste existente verifica somente que outro lote é criado, sem conferir o histórico buscado.

**Correção sugerida:** distinguir busca de carga inicial aplicada, ou permitir refazer explicitamente a janela inicial após descarte/undo. Para cartão, considerar todos os lotes da carga inicial. Acrescentar regressão com transação de mais de 90 dias que precisa reaparecer ao refazer a prévia. Requisitos: janela inicial de `04` §2.6 e reimportação reversível do ADR-05.

## Minor

### M1 — Janela inicial inclui até três dias além de 12 meses

**Local:** `app/services/imports/pluggy.py:431`.

`min(today.day, 28)` recua os dias 29, 30 e 31 para 28 mesmo quando o mês do ano anterior aceita o dia original. Isso acrescenta dados à consulta e à prévia fora do limite indicado. Usar o último dia válido do mês/ano de destino, limitando somente quando necessário; testar 31/10 e 29/02. O autor já reconheceu este achado no relatório.

## Verificação e limites

- Li brief, Task 7 e Review Focus, linha V-1 e mapa da área, fontes locais de integração, arquitetura, produto, ADR-05 e texto de Ajustes, restrições globais, relatório do autor e contrato do revisor.
- Os 30 arquivos do diff estão no escopo do brief ou nas autorizações registradas. Não encontrei segredo real ou dado real no diff examinado. O cliente usa transporte injetável, destino fixo e redirects desativados; testes usam respostas sintéticas. Exportação inclui as seis tabelas novas; o teste de exportação/log não expõe o segredo simulado.
- Respeitei as decisões registradas: só BRL; revisão bancária com 1.9b; RF3 e RF2/RF4 via MCP ficam para integração. Não contei essas pendências autorizadas como defeitos de escopo. O fluxo visível do link Revisar ainda precisa de validação nessa integração.
- Testes próprios, com Python da `.venv`, `-B`, cache pytest desativado, temporário externo exclusivo e IDs curtos existentes: **37 passed in 56.40s**. Argumentos: `tests/test_pluggy_api.py tests/test_pluggy_client.py -q --tb=short -p no:cacheprovider -o addopts= --basetemp <temporário exclusivo>/p`. Uma primeira tentativa do invólucro resultou em 15 passed/22 erros de preparação por escape de caminho Windows em `addopts`; corrigir o argumento resolveu, sem alterar código.
- As três reproduções adicionais usaram helpers da API e serviços em SQLite temporário, cofre em memória e provedor simulado. O fechamento foi simulado por função, sem nova tabela. Temporários removidos por `TemporaryDirectory`; nenhum teste ou fonte foi gravado na worktree.
- `git diff --check f5ca9f7..HEAD` não apontou erros. Não rodei gate completo, e2e, Docker ou rede real. Não abri `.env`, Extratos ou banco real, nem listei variáveis de ambiente.
- O gate do autor permanece sem aprovação final, conforme a falha e a autorização de encerramento descritas no relatório. Esta revisão não substitui verificação formal, revisão de segurança ou crítica visual. O parecer negativo decorre dos três defeitos reproduzidos, independentemente dessa pendência.
