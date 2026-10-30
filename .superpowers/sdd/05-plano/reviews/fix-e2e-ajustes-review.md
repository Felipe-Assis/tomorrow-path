# Revisão — fix-e2e-ajustes

**Resultado: aprovado com ressalva média.** HEAD revisado: `ce1882fb911b440eb7a3ad939bbb52f691355645`. Nenhum achado critical ou important; um médio e um minor.

## Médio

- `frontend/e2e/ajustes.spec.ts:320` — o teste de preferências com localStorage bloqueado passou a interceptar todos os GETs e PATCHes de `/api/settings` e guardar preferências em memória (`:286–295`). Ele ainda verifica envio, revisão, recarga e comportamento da interface sem armazenamento, mas deixou de verificar a integração real até SQLite. Por exemplo, se o backend aceitar o PATCH e devolver os dados sem persistir, este e2e continuará verde. `tests/test_settings.py:74` cobre PATCH e GET reais, o que reduz o risco, mas não substitui a integração ponta a ponta com localStorage bloqueado. Sugestão: acrescentar um cenário isolado com servidor e banco reais, sem compartilhamento entre repetições, ou registrar explicitamente a perda de cobertura como decisão aceita.

## Minor (1)

- `reports/fix-e2e-ajustes.md` — o relatório afirma que `red-gap.log` falhou em 5 de 5; o arquivo citado mostra 3 falhas e 7 aprovações em 10 execuções. As falhas registradas comprovam que a regressão pode detectar a corrida, mas não sustentam a contagem indicada. Corrigir a contagem ou apontar o log correspondente.

## Avaliação

- `tests/e2e_server.py:32`: fixa somente `calendar.today`; essa função também controla criação, desativação, limite de lançamentos e data retornada no calendário. O teste de contas fixas exercita o caso com dia 30 após a desativação em 26; `tests/test_rituals_calendar.py:115` e `:319` cobrem outras datas e regras. Não encontrei outro e2e que espere a data real desse serviço; `offline.spec.ts:10` usa data real em outro serviço. A data fixa não altera produção.
- `frontend/e2e/shell.spec.ts:50`: apenas limpa vencimentos e contas da resposta; a rota de mês ainda exige `.empty-state`, título, tema, axe e medidas no celular, como antes. Outras rotas seguem com suas próprias asserções.
- `frontend/src/api/settings.ts:31`: a resposta completa atualiza o atributo e o espelho de atalho antes da renderização, sem aplicar tema ou barra por essa via; a casca mantém os efeitos existentes. `red-gap.log` registra três falhas anteriores com `aria-pressed=false data-keys=undefined`, mostrando que o teste novo pode falhar sem a correção, embora não de modo determinístico.
- `frontend/e2e/fixtures.ts:18`: a condição para registrar erro de console permanece igual; adiciona texto e URL ao diagnóstico. Não identifiquei segredo ou dado real no diff nem nova rede externa; o guard de origem continua ativo. O arquivo extra de servidor foi autorizado conforme relatório.

## Verificação

Em cópia física sem junções sob `%TEMP%`, com `TOMORROW_PATH_E2E_PORT=8810`, executei `npx playwright test e2e/ajustes.spec.ts e2e/ajustes-design.spec.ts e2e/calendario.spec.ts e2e/shell.spec.ts --repeat-each=2`: **302 passed, 10 skipped (5.4m), código 0**, nos projetos desktop e celular. Os skips são preexistentes e condicionados à plataforma. `git diff --check main...HEAD` sem saída, worktree limpa e HEAD inalterado. A limpeza da cópia `C:\Users\Felipe\AppData\Local\Temp\tp-review-ce1882f` foi rejeitada pela política automática; permanece para limpeza pelo coordenador. Não usei Docker.
