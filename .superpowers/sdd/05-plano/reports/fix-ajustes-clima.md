# Correção do teste de concorrência entre Ajustes e Clima

Data: 26/10/2026. Branch: `wp/fix-ajustes-clima`. Base: `12199b0`.

## Causa

O timeout era uma disputa na preparação do teste, antes de qualquer mudança de
preferência. `WeatherRefresh` conclui `POST /api/weather/refresh` e invalida a
consulta de ajustes. O teste ativava `hold = true` assim que o campo da reserva
aparecia, mas a atualização inicial do clima ainda podia estar em andamento.

Se o GET automático começasse nesse intervalo, ele ficava retido pela barreira do
teste e mantinha `query.isFetching = true`. Com isso, `Atualizar ajustes` ficava
desabilitado. O teste aguardava o clique nesse botão antes de chegar à liberação
da barreira: uma espera circular criada pelo próprio teste.

Reproduzi o timeout em uma de 12 repetições de tema no desktop. O trace da
repetição 3 mostrou:

- GET inicial de `/api/settings`: 200, iniciado às `18:26:47.207Z`.
- POST de `/api/weather/refresh`: 200, iniciado no mesmo instante, duração de
  47,348 ms.
- Novo GET de `/api/settings`: iniciado às `18:26:47.280Z`, sem resposta até o
  timeout.
- Único clique: `getByRole('button', { name: 'Atualizar ajustes' })`, com 61
  registros `element is not enabled`.
- Nenhum clique em `Noite` e nenhum PATCH de preferência.

O seletor de `Noite` já estava restrito ao grupo `Tema`; o botão da barra lateral
não participou da falha. Não houve evidência de preferência perdida pelo
produto: o teste travava antes de tentar salvá-la.

## Correção

Nos três cenários de GET atrasado, uma barreira agora segura o pedido de atualização
do clima. Depois de carregar os ajustes e armar a retenção do GET, o teste libera
o clima; a invalidação feita pelo próprio `WeatherRefresh` dispara o GET atrasado.
Isso torna a sequência explícita, sem depender de um clique que essa leitura pode
desabilitar.

O teste continua verificando tema, barra e atalhos no HTML e no `localStorage`
depois da resposta antiga, além da revisão 2 no PATCH seguinte. Não foram
alterados asserts, timeouts, retries nem código de produção. A requisição do clima
continua chegando ao servidor e2e, que já usa `httpx.MockTransport` com fixture
sintética; nenhum provedor externo é chamado.

## Verificação

Todos os comandos e2e usaram `TOMORROW_PATH_E2E_PORT=8816`.

RED, antes da alteração, dentro de `frontend`:

```text
npx --no-install playwright test e2e/ajustes-concorrencia.spec.ts --project=desktop --grep 'confirmada: tema' --repeat-each=12 --trace=on
1 failed
  [desktop] › e2e/ajustes-concorrencia.spec.ts:63:3 › GET atrasado preserva preferência confirmada: tema
  Test timeout of 30000ms exceeded.
11 passed (36.5s)
```

GREEN, depois da alteração, dentro de `frontend`:

```text
npx --no-install playwright test e2e/ajustes-concorrencia.spec.ts --repeat-each=5
50 passed (22.9s)
```

Gate completo, na raiz da worktree:

```powershell
$env:TOMORROW_PATH_E2E_PORT = '8816'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1
```

Saída final, com apenas as cores ANSI removidas; código de saída 0:

```text
==> Resumo do gate — TomorrowPath
HEAD 12199b0 · branch wp/fix-ajustes-clima · árvore limpa: não · 2026-10-26 18:30 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                      7.6 s 0 achados em 1240 arquivos e 0 commits
privacidade das fixtures   ok                      6.9 s 2 passed, 1013 deselected in 4.45s
ruff check                 ok                        1 s All checks passed!
ruff format --check        ok                      0.8 s 179 files already formatted
mypy                       ok                      7.8 s Success: no issues found in 105 source files
pytest                     ok                    309.8 s 1013 passed, 2 deselected in 308.21s (0:05:08)
contrato da API            ok                      3.7 s openapi.json e types.ts em dia
oxlint                     ok                      0.4 s > oxlint --deny-warnings
build                      ok                      4.1 s ✓ built in 208ms
vitest                     ok                      3.7 s    Duration  2.78s (transform 607ms, setup 0ms, import 1.97s, tests 1.06s, environment 2ms)
e2e desktop                ok                     53.2 s   75 passed (51.6s)
e2e celular                ok                     47.8 s   71 passed (46.4s)
Tudo verde.
```

O celular também registrou quatro skips já definidos para comportamentos de
desktop. O Vitest passou com 79 testes em dez arquivos. O gate foi executado
sobre a alteração ainda sem commit; por isso o
resumo mostra a base e a árvore suja. Depois dele, só este relatório foi atualizado.

## Arquivos e entrega

Arquivos no diff `git diff --name-only 12199b0..HEAD`:

```text
.superpowers/sdd/05-plano/reports/fix-ajustes-clima.md
frontend/e2e/ajustes-concorrencia.spec.ts
```

Sem dependências novas, alterações de API ou migrações. O trabalho foi feito na
worktree designada; sem push ou alterações em `main`. Revisão independente e
integração ficam com o coordenador.

Os servidores e bancos descartáveis do Playwright foram encerrados e removidos;
a porta 8816 ficou livre. A revisão automática de aprovação bloqueou a limpeza
de `tmp/` e `frontend/test-results/` com a razão `blocked by policy`. Conforme a
seção 9 das restrições globais, esses diretórios foram deixados nesta worktree:
contêm resultados sintéticos, screenshots, caches de teste e o log do gate
(`tmp/fix-ajustes-clima-gate.log`). O trace RED foi substituído pela execução
GREEN; as evidências relevantes estão transcritas acima. Mantive as dependências
locais de desenvolvimento (`.venv/` e `frontend/node_modules/`) para reutilização
nesta worktree. Docker não foi utilizado.
