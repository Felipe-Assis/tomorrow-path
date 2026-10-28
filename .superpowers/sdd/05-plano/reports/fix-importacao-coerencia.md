# fix-importacao-coerencia

## 1. O que mudou
- `frontend/src/views/Dinheiro/Importar/index.tsx`: na opção "Extrato ou fatura do banco", o texto agora diz "O OFX do banco entra por Mês > Importação.", mantém "CSV e PDF dos bancos ainda não estão disponíveis." e traz o link "Importar o OFX do mês" para `/mes/<mês atual>/importacao`. Sem botão novo que grave algo.
- `frontend/src/views/Ajustes/Pluggy/index.tsx`: "Revisar" vai para `/mes/<mês atual>/importacao` (antes `/dinheiro/importar`).
- Testes e2e: `dinheiro.spec.ts` (texto e link) e `pluggy.spec.ts` (novo teste; `richState` ganhou o parâmetro `pending`).

## 2. TDD
RED (`npx playwright test e2e/pluggy.spec.ts e2e/dinheiro.spec.ts -g "Revisar leva|importar: bancos" --project=desktop`, depois de `npm run build`):
- dinheiro: `Expected substring: "O OFX do banco entra por Mês > Importação."` / Received o texto antigo "ainda não está disponível".
- pluggy: `Expected: "/mes/2026-10/importacao"` / `Received: "/dinheiro/importar"`.
GREEN (mesmo comando, após a mudança, nos dois projetos): `4 passed`.

## 3. Gate
Log completo: `tmp/check.log` da worktree (o bloco abaixo é o original).
```
==> Resumo do gate — TomorrowPath
HEAD 437ed07 · branch wp/fix-importacao-coerencia · árvore limpa: sim · 2026-10-28 17:38 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     10.7 s 0 achados em 1659 arquivos e 1 commits
privacidade das fixtures   ok                     11.9 s 2 passed, 1791 deselected in 9.48s
ruff check                 ok                      1.2 s All checks passed!
ruff format --check        ok                      0.5 s 301 files already formatted
mypy                       ok                      1.2 s Success: no issues found in 164 source files
pytest                     ok                    1026.9 s 1791 passed, 2 deselected in 1023.91s (0:17:03)
contrato da API            ok                      7.8 s openapi.json e types.ts em dia
oxlint                     ok                      0.5 s > oxlint --deny-warnings
build                      ok                     15.3 s [32m✓ built in 378ms[39m
vitest                     ok                       10 s    Duration  8.42s (transform 2.83s, setup 0ms, import 7.29s, tests 1.68s, environment 5ms)
e2e desktop                ok                    279.3 s   336 passed (4.6m)
e2e celular                ok                    265.5 s   325 passed (4.4m)
Tudo verde.
```
Rodado com TOMORROW_PATH_E2E_PORT=8804 e VITEST_MAX_WORKERS=2. A primeira tentativa foi cortada por timeout meu (pytest, 143); a segunda rodou inteira.

## 4. Arquivos (git diff --name-only 2adb819..HEAD)
frontend/e2e/dinheiro.spec.ts
frontend/e2e/pluggy.spec.ts
frontend/src/views/Ajustes/Pluggy/index.tsx
frontend/src/views/Dinheiro/Importar/index.tsx

## 5. Dependência nova
Nenhuma.

## 6. Autorrevisão
- O link usa `currentMonth(new Date())`, o mesmo helper do Calendário.
- Decisão: o texto usa ">" literal (`&gt;`) como no pedido.

## 7. Preocupações
- Fora do escopo, não tocado: `Dinheiro/Lancamentos/index.tsx` (estado vazio) ainda diz "A leitura dos arquivos dos bancos ainda não está disponível", e a barra "Importação" dentro de Dinheiro > Importar aponta para `/dinheiro/importar`. Vale outro ajuste pelas decisões 47 a 51.
- O e2e exige `npm run build` antes (a config diz "sem rebuild").
