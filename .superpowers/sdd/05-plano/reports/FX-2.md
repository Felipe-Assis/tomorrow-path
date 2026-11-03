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
