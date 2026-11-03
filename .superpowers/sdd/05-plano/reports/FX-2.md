# Relatório FX-2 — teste de log instável e fila do celular

Branch `wp/FX-2-codigo`, commit `a46b114`. Modelo: Claude Sonnet 5.5.

## O que mudou
1. `tests/test_daily_metrics.py`: novo helper `log_text` junta só `getMessage()` e `args` (sem `__dict__`).
   `test_log_da_leitura_nao_traz_valores` usa o helper; outro teste prova que `relativeCreated`/`msecs`/`created`
   com 12000/8000 não acusam e que o valor na mensagem acusa. `grep -rn "__dict__" tests/` não achou outro caso.
2. B3: `frontend/src/views/Mobile/index.tsx`: `refresh` chamado durante um envio marca `again` e roda de novo ao terminar.
3. B4: `frontend/src/offline/queue.ts`: `enqueue` trata `ConstraintError` do mesmo `client_id` como "já está na fila".
4. B8: e2e em `frontend/e2e/tasks.spec.ts`: resposta perdida, `Fechar`, reabrir (lista continua travada), reenviar sem duplicata.
   O comportamento já estava certo; faltava o teste.

## Decisões
- `Mobile/index.tsx` não estava em "Pode tocar", mas a C-3 B3 diz que a correção só cabe lá; mexi só no `refresh`.
- O e2e de B3 usa envio lento (1,5 s) e uma segunda captura durante o envio: com a colagem pura a corrida não reproduz de forma estável.
- B4 testado com `IDBObjectStore.prototype.getAll` falhando uma vez (a gravação confirma, a leitura falha).

## RED / GREEN
- Item 1 RED: expressão antiga com `relativeCreated=12000.5` → `12000 in text = True` (falso positivo).
  GREEN: 50 execuções seguidas de `-k log_da_leitura`, todas `1 passed`; o teste novo cobre o caso de falha.
- B3 RED: `durante um envio` → só a "Linha 1" chegou em 8 s (esperado as 5). GREEN: passa em 3,9 s.
- B4 RED: `item que entrou na fila antes de um erro` → diálogo continua aberto no reenvio. GREEN: passa em 1,0 s.
- B8: passa antes e depois (teste de cobertura).

## Gate (`scripts/check.ps1` completo, sem -SemE2E)
```
segredos ok · privacidade ok · ruff check ok · ruff format ok · mypy ok
pytest ok 2434 passed (37 min) · contrato da API ok · oxlint ok · build ok · vitest ok
e2e desktop ok 508 passed
e2e celular FALHOU: 500 passed, 1 failed (pluggy.spec.ts:123 "M4 banco parado tem aviso, ícone e cor", fora do WP)
```
Pelo contrato, repeti os dois e2e isolados: desktop 508 passed; celular 501 passed, 0 falhas. Valem como gate.
(Uma primeira tentativa do gate parou no ruff por linhas longas do meu teste; corrigido antes do bloco acima.)

## Arquivos do WP (`git diff --name-only HEAD~1..HEAD`)
frontend/e2e/offline.spec.ts · frontend/e2e/tasks.spec.ts · frontend/src/offline/queue.ts ·
frontend/src/views/Mobile/index.tsx · tests/test_daily_metrics.py
(`main..HEAD` traz também arquivos de outros WPs porque o `main` andou depois do ponto de partida.)

## Textos novos
Nenhum.

## Pendências
- `pluggy.spec.ts:123` (celular) é instável sob carga; não investigado.
- Temporários em `X:/dev-tmp/tomorrow-path/FX-2/` (logs do gate, playwright, pytest): o orquestrador pode apagar.
- `.venv` e `frontend/node_modules` da worktree seguem até a worktree ser removida.

## Correção da revisão
Revisão `reviews/FX-2-review.md` (alto 1, médio 1). Commit da correção: ver `git log` da branch `wp/FX-2-codigo`.

**Exceção aceita:** a mudança em `frontend/src/views/Mobile/index.tsx` (refresh do B3), fora do "Pode tocar", foi aceita pelo orquestrador.

**Alto — `ConstraintError` do mesmo `client_id`.** `frontend/src/offline/queue.ts`, `enqueue`: no `ConstraintError`, lê o
item existente na mesma transação. Só conta como "já enfileirado" se o item não tem `rejection` e a operação normalizada
é idêntica. Título ou campos diferentes, item recusado, item gravado inválido, falha na leitura ou qualquer outro erro do
IndexedDB abortam a transação; `enqueue` rejeita, a captura mostra o erro de sempre e a lista não diz "guardada".
Sem texto novo.
- RED (3 e2e novos em `frontend/e2e/offline.spec.ts`, projeto celular, contra o código antigo): os três falharam por não
  haver o alerta de erro (o código antigo tratava o conflito como sucesso).
  - título diferente: fila continua com o título antigo, sem "guardada";
  - item recusado: fila continua com `rejection`, sem "guardada";
  - erro do IndexedDB ao conferir o item existente (`get` falha): erro visível.
- Conteúdo idêntico: já coberto pelo e2e de FX-2 "item que entrou na fila antes de um erro não trava o reenvio" (3 tarefas
  guardadas, sem duplicata no PC); segue verde.
- GREEN: os 3 passam. Vitest não tem IndexedDB no ambiente (sem fake-indexeddb), por isso os testes são e2e.

**Médio — testes de log.** `tests/test_daily_metrics.py`: a checagem virou `assert_log_sem_valores`, usada pelo teste real
da leitura e por dois testes independentes: valor só na mensagem (`msg="passos 12000"`, sem args) e valor só em `args`
não interpolado (`args={"passos": 12000}`), cada um com `pytest.raises(AssertionError)`. Mais um teste de que os campos
de tempo não acusam.
- RED por mutação do `log_text`: sem `args` → só o teste "valor só nos args" falha; sem a mensagem → só o "valor só na
  mensagem" falha. Original: 25 passed no arquivo.

**Verificação:** pytest `-k log` 4 passed; `test_log_da_leitura_nao_traz_valores` 10x seguidas, 10 passed; vitest 298
passed; oxlint ok; build ok; e2e celular 504 passed, 12 skipped, 0 falhas; e2e desktop 508 passed, 8 skipped, 0 falhas.
Não rodei o `check.ps1` inteiro (pytest completo de 37 min, ruff, mypy) de novo: a correção não toca o backend; `ruff
check` e `ruff format --check` do arquivo de teste ok.

Arquivos da correção: `frontend/src/offline/queue.ts`, `frontend/e2e/offline.spec.ts`, `tests/test_daily_metrics.py`.
Temporários em `X:/dev-tmp/tomorrow-path/FX-2/` (verify.log, playwright, pytest): podem ser apagados.
