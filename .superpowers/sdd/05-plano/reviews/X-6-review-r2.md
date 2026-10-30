# Revisão X-6 — segunda rodada

**Resultado: não aprovado.** HEAD `c7c118b32a5b94d67a35dc85677abdb6875cca18`; diff `c2771e2..HEAD`. Critical: 0; important: 0; médios: 1; minor: 0. Revisão limitada aos achados anteriores e à correção relatada; sem conta Google real.

## Médio

1. **Resumo ainda é apagado se a mesma conta negar o escopo Tasks na reconexão ou ao religar** — `app/jobs/google_calendar.py:111` e `app/jobs/google_calendar.py:157`. Após uma importação bem-sucedida, reconecte a mesma conta ou religue a função, mas conceda Agenda e negue Tasks. `tasks_account` fica `None` por falta do escopo Tasks, o callback aceita a conexão Agenda, apaga `calendar_connection` e, em cascata, o resumo; ao conceder Tasks depois, a tela exibe “Nenhuma importação ainda”. O teste de resumo cobre somente concessão integral e o teste de negação parcial não possui importação anterior. Confirmar a identidade por calendarList quando possível, mesmo sem o escopo Tasks, e preservar o resumo com a função desligada apenas se a identidade coincidir; incluir regressão para negação e concessão posterior, sem atribuir resumo a outra conta.

## Pontos conferidos

- A falha 403 de calendarList é convertida em `tasks_identity`; os testes cobrem consentimento inicial e posterior e importação, preservação de credenciais e vínculo, e a mensagem em Ajustes. O callback genérico não foi alterado.
- Com escopos concedidos, a identidade confirmada controla a preservação do resumo para a mesma conta e seu descarte na troca de conta, tanto com a função ligada como desligada.
- Examinei as quatro capturas da origem em `reports/X-6-evidence`, Dia e Noite em desktop e 390 px: texto legível, contraste aparentemente adequado e sem transbordamento visível da origem. Axe e verificações de limites passam nas quatro combinações. A captura móvel mostra a barra inferior sobre parte das ações, fora do objeto específico desta revisão.
- O teste da API inclui a asserção negativa dos três identificadores; o minor anterior foi corrigido.
- O diff preserva a ordem de bloqueio, cofre, transação, compensação e publicação de sessão aprovada pela segurança; o novo diagnóstico de identidade ocorre antes da troca de credenciais. O diff contém quatro arquivos dentro do escopo relatado, sem segredo ou dado real identificável; testes usam dados sintéticos e transporte simulado. Não fiz varredura de segredos independente.

## Verificações

- `$env:VIRTUAL_ENV=$null; uv run pytest tests/test_google_tasks.py tests/test_google_tasks_api.py -q --tb=short`: **27 passed in 61.24s**.
- Em `frontend/`, com `TOMORROW_PATH_E2E_PORT=8809`: `npx --no-install playwright test e2e/google-tasks.spec.ts --project=desktop --project=celular --workers=1`: **8 passed (31.5s)**.
- `git diff --check c2771e2..HEAD` sem erros; `git status --short` vazio após os testes. Nenhum arquivo versionado, índice ou branch foi alterado. Não foi executado o gate completo, conforme o escopo solicitado.
