# fix-horarios-foco

## 1. O que foi feito
- Causa: em `Sono.retry` (`frontend/src/views/Tempo/Sono/index.tsx`) o foco era agendado com `requestAnimationFrame` logo depois do `refetch`. O botão "Salvar noite" só existe depois que o React monta a seção carregada, e esse commit vem da notificação do TanStack Query (que usa `setTimeout`). Sob carga o quadro pode disparar antes, quando `saveButton.current` ainda é nulo, e o foco se perde.
- Correção: `retry` só marca `refocus`; um `useEffect([refocus, today.data])` foca o botão quando ele já existe e limpa a marca. Sem timeout maior e sem retry novo.
- Teste: o teste original ficou intacto. Não consegui reproduzir a falha com `--repeat-each=40 --workers=12` nem com atraso de 400 ms na rota do mock (corrida de ordem, não de tempo). Adicionei `foco após tentar de novo não depende do quadro de animação` em `horarios-falhas.spec.ts`, que força o pior caso com `requestAnimationFrame` síncrono (`addInitScript`).

## 2. TDD
- RED: `npx playwright test --project=desktop horarios-falhas -g "quadro de animação"` (TOMORROW_PATH_E2E_PORT=8801) falhou em `toBeFocused` do "Salvar noite"; com `--repeat-each=10` falhou em várias repetições. Esperado: o foco dependia do quadro.
- GREEN: `npx playwright test --project=desktop horarios-falhas --repeat-each=10` → 30 passed.

## 3. Gate (`scripts/check.ps1`, porta 8801, VITEST_MAX_WORKERS=2)
```
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     11.5 s 0 achados em 1508 arquivos e 0 commits
privacidade das fixtures   ok                     15.2 s 2 passed, 1424 deselected in 9.11s
ruff check                 ok                      1.5 s All checks passed!
ruff format --check        ok                      1.1 s 242 files already formatted
mypy                       ok                     10.1 s Success: no issues found in 132 source files
pytest                     ok                    1329.1 s 1424 passed, 2 deselected in 1326.08s (0:22:06)
contrato da API            ok                      4.7 s openapi.json e types.ts em dia
oxlint                     ok                      0.5 s > oxlint --deny-warnings
build                      ok                       10 s ✓ built in 455ms
vitest                     ok                      8.3 s    Duration  6.33s
e2e desktop                ok                    191.5 s   253 passed (3.2m)
e2e celular                ok                    171.5 s   246 passed (2.8m)
Tudo verde.
```
O gate rodou com as mudanças ainda sem commit (por isso "árvore limpa: não"). Log completo: saída do terminal da sessão, não gravada em arquivo.

## 4. Arquivos (`git diff --name-only 3055423..HEAD`)
- frontend/e2e/horarios-falhas.spec.ts (teste novo; o existente não mudou)
- frontend/src/views/Tempo/Sono/index.tsx

## 5. Dependência nova: nenhuma.

## 6. Autorrevisão
Se o `refetch` falhar de novo, `refocus` fica ativo até um sucesso posterior e o foco pode ir ao botão nessa hora. Aceitei por ser raro e inofensivo.

## 7. Preocupações
O teste novo usa um stub de `requestAnimationFrame`; ele prova a independência do quadro, não a corrida real. Verificar: `--repeat-each` no `horarios-falhas` com carga.

## Correção da revisão
- Achado P2: a marca `refocus` sobrevivia a uma tentativa que falhou, e uma recuperação automática depois (ex.: `visibilitychange`) levava o foco de "Margem do dia" para "Salvar noite".
- Correção (`frontend/src/views/Tempo/Sono/index.tsx`): `retry` agora espera o `refetch` e, se o de `today` falhar, limpa `refocus`. O efeito também só foca se o foco ainda está no `body` ou no botão que iniciou a tentativa; se a pessoa foi para outro campo durante a tentativa, o foco fica onde está, e a marca é limpa de qualquer jeito.
- TDD: o e2e novo `tentativa que falha não leva o foco na recuperação automática seguinte` (desktop, porta 8801) falhou antes da correção (foco saiu de `#sleep-margin`) e passa depois. Adicionei também `tentativa abandonada não leva o foco quando termina` (retry lento, foco movido para a margem durante a espera).
- `horarios-falhas --repeat-each=3` (desktop e celular): 30 passed.
- Gate completo (porta 8801, VITEST_MAX_WORKERS=2, HEAD 8adafea, árvore suja): secrets, fixtures, ruff, mypy, pytest (1424 passed), contrato, oxlint, build, vitest, e2e desktop (255 passed) e e2e celular (248 passed) — tudo verde, sem repetição necessária.
- Limite conhecido: no caminho "Atualizar registro" (dados já existem) o foco ainda vai ao "Salvar noite" assim que o efeito roda, antes do fim do refetch.

## Continuação: falha no merge do main (2026-10-28)
- Sintoma no main (8e142ed): `foco após tentar de novo não depende do quadro de animação` falhava 5 de 5 (Salvar noite `inactive`) e `tentativa abandonada não leva o foco quando termina` falhava às vezes, no projeto celular.
- Causa: não é código. O e2e serve `frontend/dist` sem rebuild (ver `playwright.config.ts`), e o `dist` do main era anterior à correção (continha o `requestAnimationFrame` antigo do `Sono`; confirmei que o `dist` do main não tem o efeito `[h,t.data]` da correção). Esses dois testes só passam com o `Sono` corrigido.
- Prova: na branch, com `git merge main` e build novo, `horarios-falhas` deu 25 de 25 (celular, `--repeat-each=5 --workers=1`) e 80 de 80 (desktop+celular, `--repeat-each=8 --workers=4`). Voltando só o `Sono` para a versão do main e reconstruindo, o celular reproduziu o sintoma: o teste do quadro de animação e o da tentativa abandonada falharam 5 de 5 com `Expected: focused / Received: inactive`. Restaurei o arquivo depois (`git checkout`).
- Nenhuma mudança de código ou de teste nesta etapa; os testes não foram afrouxados. Ao integrar no main, rodar `npm run build` antes do Playwright (o gate já faz isso).
- Gate (porta 8801, VITEST_MAX_WORKERS=2, HEAD e04fe73, árvore limpa): segredos, fixtures, ruff, mypy, pytest (1605 passed), contrato, oxlint, build, vitest ok. No e2e desktop passaram 295 e falhou 1 teste da Pulseira (`ajustes.spec.ts:396`, ícone na linha do texto), de outra feature, que passou 12 de 12 isolado: flaky de medida de layout, fora deste trabalho. Reteste do e2e completo, mesmo commit e04fe73: desktop 296 passed, celular 289 passed e 7 skipped, zero falhas. A falha da Pulseira não se repetiu; fica registrada como flaky do teste `ajustes.spec.ts:396`.
