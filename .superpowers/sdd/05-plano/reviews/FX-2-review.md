**Resultado: não aprovado** · HEAD revisado `a46b114ebf10ef01006da63fd55b410fd89aece5` · alto 1 · médio 1 · baixo 0

# Revisão FX-2

## Achados

### Alto — uma colisão de identificador pode perder uma tarefa alterada

`frontend/src/offline/queue.ts:45-50`, `frontend/src/views/Mobile/Capture.tsx:42-52` e `frontend/src/components/QuickCapture/PastedList.tsx:25`: o `ConstraintError` é aceito sem ler nem comparar o item existente. Se uma tarefa é gravada e a leitura da fila falha, a lista continua editável; a pessoa pode mudar o título ou os campos comuns e reenviar com o mesmo `client_id`. A inclusão é descartada, mas a captura informa que guardou a versão nova e fecha, enquanto a fila contém a versão antiga. Um item existente recusado também não deveria ser informado como pendente de envio. Compare a operação normalizada e o estado da entrada existente dentro da mesma transação; só considere a tentativa já enfileirada quando corresponder à operação pendente, e sinalize os demais conflitos ou erros. Acrescente testes para conteúdo idêntico, título ou campos diferentes, item recusado e erros de IndexedDB distintos de duplicata.

### Médio — falta teste que isole argumento não interpolado do log

`tests/test_daily_metrics.py:194-200`: o único caso de vazamento usa `passos %s`, então o valor já aparece em `getMessage()`. Se `log_text` passasse a ignorar `args`, o teste novo continuaria verde, deixando de detectar um valor presente apenas nos argumentos; tampouco há caso independente com valor diretamente no texto. A implementação atual inclui ambos, mas a proteção não prova as duas condições. Adicione registros independentes com valor na mensagem e com valor apenas em `args` (por exemplo, um dicionário não interpolado), e verifique que cada um provoca a falha da mesma asserção de privacidade.

## Escopo e demais verificações

A alteração em `Mobile/index.tsx:52-54,63-89` é tecnicamente pertinente e limitada ao refresh, necessário para B3; `busy` serializa as rodadas, `again` agrega pedidos e é limpo antes de nova execução. Não encontrei laço autônomo nem envio simultâneo duplicado; uma nova rodada depende de outro pedido recebido enquanto ocupado, e `flush` também compartilha a promessa em andamento. O e2e verifica chegada antes de 15 s e uma ocorrência de cada título. O arquivo está fora do “pode tocar”: o relatório explica a razão, mas não registra autorização prévia do coordenador exigida pelas restrições; a aceitação dessa exceção de processo cabe ao coordenador.

A fila continua passando por `normalizeOperation`, com lista positiva para tarefas e hábitos e rejeição de campos extras; o e2e de privacidade passou. O helper atual de log usa `getMessage()` e `args`, sem campos de tempo; a lacuna acima é de teste, não de comportamento observado. O teste de fechar, reabrir e reenviar cobre a captura web no projeto celular; a mudança não acrescenta texto de interface.

## Evidências

- `git diff main...HEAD`: cinco arquivos, HEAD acima; worktree sem alterações rastreadas ou não rastreadas no início e após os testes.
- `uv run pytest tests/test_daily_metrics.py -q`: 23 passaram.
- `npx playwright test e2e/offline.spec.ts e2e/tasks.spec.ts --project=celular`, porta 8826 e `PLAYWRIGHT_OUTPUT_DIR` no X:: 33 passaram em 30,2 s, incluindo privacidade, envio pendente, reenvio e fechar/reabrir. O `frontend/dist/index.html` é posterior aos fontes alterados.
- Relatório do autor registra 50 execuções do teste de log e gate com uma falha intermitente em `pluggy.spec.ts`, seguido de repetição isolada verde dos e2e desktop e celular; portanto a execução completa do gate relatada não foi integralmente verde.
- Revisão estática do diff, spec, restrições, relatório do autor e revisão C-3. Não executei o gate completo, conforme instrução da revisão.
- Temporários de revisão em `X:/dev-tmp/tomorrow-path/FX-2-rev/`; o banco e2e descartável é limpo pelo teardown do projeto.

- Repetição independente: 50 execuções de `uv run pytest tests/test_daily_metrics.py::test_log_da_leitura_nao_traz_valores -q` passaram. A limpeza da pasta temporária foi bloqueada pela política; o coordenador pode remover `X:/dev-tmp/tomorrow-path/FX-2-rev/`.
