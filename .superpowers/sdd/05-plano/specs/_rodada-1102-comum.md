# Comum aos WPs da rodada de 02/11/2026

Vale para C-1, C-2, I-1, A-1, R-1, F-1 e os WPs das etapas seguintes desta rodada.

## Leia, nesta ordem de precedência

1. O spec do seu WP (este diretório).
2. `docs/superpowers/specs/2026-11-02-importacao-ia-e-coerencia-design.md`: o porquê da rodada, as decisões do
   dono e do orquestrador e o que seria fracasso. As decisões ali já estão tomadas: não reabra.
3. `.superpowers/sdd/05-plano/global-constraints.md` (stack, dados reais, segredos, rede, borda, dinheiro,
   interface, processo).
4. `.superpowers/sdd/05-plano/codex-contract.md`: TDD com RED/GREEN, relatório e fim. Vale para qualquer
   modelo, inclusive Claude.
5. Se houver tela: `design-system/tomorrow-path/MASTER.md` e `docs/brand/02-voz-e-tom.md`.

## Ambiente

- Trabalhe só na worktree do seu spec. Rode `$env:VIRTUAL_ENV=$null` antes do `uv`; prepare com `uv sync` e
  `npm ci` em `frontend/`. Se `uv` falhar pelo shim do pyenv, use
  `C:/Users/Felipe/.pyenv/pyenv-win/versions/3.10.5/Scripts/uv.exe`.
- Use a porta de e2e do spec em `TOMORROW_PATH_E2E_PORT` e `VITEST_MAX_WORKERS=2`. Até 6 worktrees rodam o gate
  ao mesmo tempo: não encerre processo que você não iniciou.
- **Temporários no X:, nunca no C:** (o C: do dono está quase cheio; em 02/11 um gate caiu por falta de espaço).
  O `pyproject.toml` fixa `--basetemp=tmp/pytest` dentro da worktree; por isso, antes de qualquer teste ou gate, no
  PowerShell: `$env:TEMP='X:/dev-tmp/tomorrow-path/<WP>'`, `$env:TMP='X:/dev-tmp/tomorrow-path/<WP>'` e
  `$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/<WP>/pytest'` e `$env:PLAYWRIGHT_OUTPUT_DIR='X:/dev-tmp/tomorrow-path/<WP>/playwright'`. O banco pequeno do e2e pode ficar no `tmp/`
  da worktree (os guardas de `tests/e2e_server.py` exigem). Logs e capturas também em `X:/dev-tmp/tomorrow-path/<WP>/`.
  Codex não consegue apagar pasta: deixe e diga o caminho no relatório.

## Nunca

Abrir `C:/Users/Felipe/Documents/Extratos`, o `.env`, o banco real do app ou a pasta do Gadgetbridge; rede real em
teste; chave real; imprimir `os.environ` ou listar variáveis de ambiente; `git stash`; push; mexer no `main` ou em
outra worktree; editar `openapi.json`/`types.ts` à mão (regenere); numerar migração. Ids curtos no pytest.
Capturas de e2e só via `testInfo.outputPath`.

## Texto da interface

Siga `docs/brand/02-voz-e-tom.md`. Quando o spec dá o texto exato, use-o. Texto novo que o spec não dá: escolha o
mais simples no padrão das telas vizinhas e liste no relatório, numa seção "Textos novos", para o orquestrador
conferir. Só pergunte (`ask`) se o texto mudar o sentido de uma regra.

## Relatório e fim

Relatório em `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reports/<WP>.md` (formato do
contrato: o que mudou, decisões, RED/GREEN, bloco do `scripts/check.ps1` completo verde sem `-SemE2E`,
`git diff --name-only main..HEAD`, textos novos, pendências). Commit(s) na branch e `worker_done` com
`--report-path`. Pergunta que o spec não responde: `ask` ao orquestrador.
