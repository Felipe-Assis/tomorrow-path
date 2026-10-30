# fix-e2e-ajustes — 30/10/2026

Estado: DONE_WITH_CONCERNS. Branch `wp/fix-e2e-ajustes`, base `62f5906`.
Commits: `6439aa5` (P0 relógio), `ce1882f` (Ajustes) e `8c70eb1` (rodada 2, teste de persistência real). HEAD = `8c70eb1`.
Logs (sem .zip): `reports/fix-e2e-ajustes-logs/`. Ambiente: `TOMORROW_PATH_E2E_PORT=8807`, `VITEST_MAX_WORKERS=2`, 2 workers.

## P0 — main vermelho por data (pedido do coordenador)

Causa: `deactivate_bill` grava `deactivated_on = today()` e `bill_occurs` mantém a ocorrência com vencimento <= essa data.
Com o dia real em 30/10, a conta de `calendario.spec.ts:175` (vencimento dia 30) continua visível depois de desativada, e a conta ativa que sobra quebra `shell.spec.ts:44` em `/mes/2026-10`.
Correção (sem mudar regra de produto):
- `tests/e2e_server.py`: `calendar.today = lambda: date(2026, 10, 26)`, o mesmo ponto que `tests/test_rituals_calendar.py` usa com monkeypatch. Alinha com o `page.clock` dos e2e.
- `shell.spec.ts`: a rota do calendário do mês passa a zerar `dues` e `fixed_bills`. Mesmo com o relógio fixo, o teste de contas fixas mantém uma conta ativa no banco compartilhado enquanto roda, e o shell em outro worker a via (1 falha em 168 antes desse ajuste).
- RED: `calendario.spec.ts shell.spec.ts --repeat-each=3`, 2 workers: muitas falhas nos dois projetos (`red-relogio.log`).
- GREEN: 168 passed, duas vezes (`green-relogio-1.log`, `green-relogio-2.log`).
- Follow-up: outros `datetime.now` do backend (44 usos) continuam reais; só o dia do calendário foi fixado.

## ajustes.spec.ts:281 — preferências com localStorage bloqueado

Duas causas, ambas reproduzidas:
1. Estado compartilhado: o teste grava atalho e tema no SQLite único do e2e. Desktop e celular rodam o teste ao mesmo tempo; houve PATCH 409 e revisões cruzadas, e o atalho começava "desligado" por sobra do outro (spec descartável com log de PATCH/GET). Correção: o teste usa um servidor simulado com estado e `expected_revision`, que sobrevive ao reload (`mockStoredSettings`).
2. Defeito do produto: mesmo isolado, ainda falhava (3 em 90). O botão de Ajustes passava a "ligado" antes do `data-keys` do `<html>`, que só mudava no efeito da casca. O atalho lê esse atributo no `document`, então "2" logo depois do clique era ignorado. Botão e casca renderizam em commits separados (confirmado pela sequência de mutações; um `useLayoutEffect` na casca foi tentado e não bastou, foi revertido). Correção: `useSaveSettings.onSuccess` chama `applyKeys` junto com `setQueryData`, antes de qualquer render (`frontend/src/api/settings.ts`).
- Regressão nova: "atalho de uma tecla vale no mesmo instante em que o botão muda" (MutationObserver compara `aria-pressed` e `data-keys`).
- RED: antes do fix, falha 3 de 10 (`red-gap.log`: `--repeat-each=5` nos dois projetos, 7 passaram; as 3 falhas mostram `aria-pressed=false data-keys=undefined`). A corrida não é determinística. Original: 2 de 90 (`red-both.log`) e `tmp-red1.log`/`scratch1.log`.
- GREEN: `ajustes.spec.ts ajustes-design.spec.ts --grep "mesmo instante|localStorage bloqueado|salvar (Tema|Barra)" --repeat-each=5`, 2 workers, 3 vezes: 40 passed cada (`green-after-r5-1..3.log`). Também 30 passed sob carga de CPU (`gap-load.log`).

## ajustes-design.spec.ts:67 — salvar Tema (console.error no celular)

NÃO reproduzido. 0 falhas em: 90 execuções (`red-both.log`), 4 repetições junto com ajustes, reviews (`scratch2.log`, 595 passed), 250 sob 12 processos de CPU (`scratch3.log`), 618 com ceu/hoje/concorrencia a 6 workers (`net2.log`). O teste mocka `/api/settings`; as demais chamadas da página (clima, okx etc.) vão ao banco real compartilhado, mas nenhuma devolveu >= 400 nas rodadas. Não alterei o teste nem o produto.
Única mudança: o guard em `fixtures.ts` agora inclui texto e URL do erro (`console.error: <texto> (<url>)`). A condição de falha é a mesma; só a próxima ocorrência passa a mostrar a causa.
No gate final (455 desktop + 445 celular) não falhou.

## Gate completo (check.ps1), código 0

```text
==> Resumo do gate — TomorrowPath
HEAD 62f5906 · branch wp/fix-e2e-ajustes · árvore limpa: não · 2026-10-30 04:33 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                       16 s 0 achados em 2198 arquivos e 0 commits
privacidade das fixtures   ok                      4.8 s 2 passed, 2209 deselected in 2.74s
ruff check                 ok                      0.6 s All checks passed!
ruff format --check        ok                      0.7 s 350 files already formatted
mypy                       ok                      1.2 s Success: no issues found in 186 source files
pytest                     ok                    1887.2 s 2209 passed, 2 deselected in 1884.81s (0:31:24)
contrato da API            ok                      7.4 s openapi.json e types.ts em dia
oxlint                     ok                      0.5 s > oxlint --deny-warnings
build                      ok                     15.3 s ✓ built in 801ms
vitest                     ok                      9.2 s    Duration  8.20s
e2e desktop                ok                    381.9 s   455 passed (6.3m)
e2e celular                ok                    355.6 s   445 passed (5.9m)
Tudo verde.
```
Log: `fix-e2e-ajustes-logs/check.log`. Um gate anterior foi interrompido por mim ao chegar a prioridade P0, e outro parou no ruff (linha longa em `e2e_server.py`, corrigida).

## Arquivos (`git diff --name-only 62f5906..HEAD`)

frontend/e2e/ajustes.spec.ts, frontend/e2e/fixtures.ts, frontend/e2e/shell.spec.ts, frontend/src/api/settings.ts, tests/e2e_server.py.
`tests/e2e_server.py` entrou pela ampliação autorizada do coordenador. Sem dependência nova, sem retry, skip ou timeout maior.

## Não feito / preocupações

- `drivewealth.spec.ts:80`, `ceu.spec.ts:105`, `metas.spec.ts:203`: não investigados (o tempo foi para o P0).
- `ajustes-design:67` segue sem causa conhecida (acima).
- `ajustes.spec.ts` ainda tem testes que usam o `/api/settings` real compartilhado (ex.: reserva e localStorage); não mexi.
- `settings.ts` (camada de API) agora importa `app/theme`; escolhi isso por ser a menor mudança que fecha a corrida.
- Temporários: `tmp/` e `frontend/test-results` da worktree ficam para o coordenador limpar. Sem Docker.

## Rodada 2 — revisão do ce1882f (médio: persistência real com localStorage bloqueado)

O teste com servidor simulado ficou como está (agora com "(servidor simulado)" no título): prova o comportamento da tela. Voltou um teste que grava pela API e pelo SQLite reais: "preferências gravadas no servidor voltam após recarregar com localStorage bloqueado" (`ajustes.spec.ts:341`).
- Só roda no desktop; no celular há `test.skip` com o motivo. Desktop e celular gravavam a mesma preferência ao mesmo tempo no banco compartilhado, que é o que dava 409.
- Espera cada PATCH e confere status 200, recarrega e confere que atalho e tema vieram do servidor.
- `try/finally` devolve atalho e tema ao valor que estava no banco, para não deixar estado para outros testes.
- Não mexi no produto. Só `frontend/e2e/ajustes.spec.ts` mudou nesta rodada.
- Minor: a contagem do RED do `red-gap.log` foi corrigida acima (3 de 10, não 5 de 5).

Prova (`TOMORROW_PATH_E2E_PORT=8807`, `VITEST_MAX_WORKERS=2`, 2 workers):
- `ajustes.spec.ts ajustes-design.spec.ts --repeat-each=5`, desktop e celular: 480 passed, 20 skipped (5 do teste novo no celular + 15 skips de plataforma que já existiam), código 0 (`r2-repeat5-ajustes.log`). Com `--repeat-each` os repeats do teste novo chegaram a rodar em paralelo nos dois workers e não deram 409.
- `ajustes.spec.ts calendario.spec.ts shell.spec.ts`, dois projetos: 142 passed, 6 skipped (`r2-e2e-cal-shell.log`).
- `check.ps1 -SemE2E`, código 0 (`r2-check-semE2E.log`):

```text
==> Resumo do gate — TomorrowPath
HEAD ce1882f · branch wp/fix-e2e-ajustes · árvore limpa: não · 2026-10-30 05:40 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     14.5 s 0 achados em 2198 arquivos e 2 commits
privacidade das fixtures   ok                      4.9 s 2 passed, 2209 deselected in 3.09s
ruff check                 ok                      0.6 s All checks passed!
ruff format --check        ok                      0.6 s 350 files already formatted
mypy                       ok                      1.5 s Success: no issues found in 186 source files
pytest                     ok                   1534.1 s 2209 passed, 2 deselected in 1531.87s (0:25:31)
contrato da API            ok                      8.2 s openapi.json e types.ts em dia
oxlint                     ok                      0.5 s > oxlint --deny-warnings
build                      ok                     13.2 s ✓ built in 817ms
vitest                     ok                     10.1 s    Duration  9.11s (transform 2.70s, setup 0ms, import 7.47s, tests 3.09s, environment 5ms)
Tudo verde.
```
Sem o gate completo, como pedido. Temporários: `tmp/` e `frontend/test-results` da worktree ficam para o coordenador limpar.
