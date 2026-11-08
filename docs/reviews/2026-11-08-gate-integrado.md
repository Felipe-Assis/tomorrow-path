# Gate integrado — 08/11/2026

**Verificações finais aprovadas, com retomada das etapas E2E após correções de testes.** Backend e código de produto não mudaram durante essas retomadas. As tentativas que falharam estão registradas abaixo; não houve uma nova execução integral de `scripts/check.ps1` depois delas.

Comando: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1`, com todas as 12 etapas habilitadas. Sem instalar dependências, usar Docker, acessar contas externas ou carregar dados pessoais.

## Código verificado

A execução começou na `main` limpa em `2f28b01`. Durante o pytest foram integrados o complemento exclusivamente frontend `34a7d21` e documentação `15f84f0`. Antes das etapas de frontend, os nove arquivos do complemento já estavam congelados, com hashes conferidos e revisão independente aprovada. O build e os E2E usam o frontend integrado, não os snapshots anteriores dos workers.

Conferências independentes do coordenador, ambas sem diferenças:

```powershell
git diff --quiet 2f28b01 HEAD -- app core scripts tests pyproject.toml uv.lock
git diff --quiet 34a7d21 HEAD -- frontend/src
```

O cabeçalho automático do script registra o HEAD inicial. Não o apresentar como uma execução iniciada no HEAD posterior. Os documentos alterados depois da primeira varredura recebem uma conferência final de documentação.

## Ambiente

- `TEMP`/`TMP`, pytest, caches Ruff/mypy, artefatos Playwright e dados E2E: `X:/dev-tmp/tomorrow-path/rodada-1108/gate/`.
- API E2E isolada na porta 8831, com `get_env_path` desativado pelo servidor de teste.
- Vitest: dois workers; Playwright: dois workers por projeto, sem retries.
- Log: `X:/dev-tmp/tomorrow-path/rodada-1108/gate-integrado-final.log`.

## Resultados

| Etapa | Resultado observado |
|---|---|
| Segredos | 0 achados |
| Privacidade das fixtures | 3 passaram; 3449 fora da seleção |
| Ruff check | passou |
| Ruff format | 412 arquivos formatados |
| mypy | sem problemas em 212 arquivos |
| pytest | 3449 passaram; 3 fora da seleção; 2160,59 s |
| Contrato da API | OpenAPI e tipos gerados conferidos |
| oxlint | passou |
| build | passou |
| Vitest | 42 arquivos, 381 testes passaram |
| E2E desktop | retomada: 585 passaram, 9 pulados, exit 0; 557,2 s |
| E2E celular | retomada final: 578 passaram, 16 pulados, exit 0; 584,3 s |

A primeira tentativa parou na etapa 4 por uma linha em branco adicional em `tests/test_card_statement_import.py`. A formatação foi corrigida em `2f28b01`; a execução acima reiniciou todas as etapas. O defeito X7 anterior era uma medição de coordenadas da janela durante rolagem: corrigido em `3a43c37`, com comparação exata preservada e probe independente detectando deslocamento real de 1 px.

As cinco falhas desktop foram encaminhadas para diagnóstico: dois seletores ambíguos de descartar prévia em `importacao.spec.ts`, metadados ausentes de um lote no fluxo `inter-pdf-real.spec.ts` e dois estados vazios de Mês no shell. Os sucessos das primeiras dez etapas não são descartados; qualquer correção terá verificação proporcional, seguida dos dois projetos E2E completos. Não chamar esta tentativa de gate verde.

O diagnóstico confirmou problemas somente nos testes. O estado `preview` já existe enquanto o parser está pendente; a cópia PDF precisava aguardar o job. Prévias antigas exigiam selecionar o descarte da prévia atual e confirmar DELETE 204. O shell limpava só parte do calendário, deixando lançamentos/ciclos de outros testes. [Correção e reprodução](2026-11-08-gate-falhas.md): 5/5 falharam sob condições controladas antes do ajuste, 10/10 passaram depois nos dois projetos com poluição e atraso, e 16/16 em banco limpo. [Revisão independente](2026-11-08-gate-revisao.md) aprovada; commit `d9b216e` altera três specs, sem produto ou backend.

Retomada das etapas 11–12: `npm run lint`, `npx --no-install playwright test --project=desktop` e `npx --no-install playwright test --project=celular`, sem grep, retries ou filtro de testes. Mesma porta 8831, dois workers, novos diretórios de dados e artefatos separados em `gate/playwright-final-*`. Logs `gate-e2e-desktop-final.log` e `gate-e2e-celular-final.log` na raiz temporária da rodada. A retomada é por etapas, não uma nova execução das primeiras dez.

O desktop encerrou sem falhas. A primeira execução completa de celular teve 577 testes passando, 16 pulados e uma colisão adicional: o cenário histórico criava um lançamento em março/2022, mês fechado pelo fluxo Inter do mesmo projeto. O produto recusou corretamente com `month_closed`; a trava entre testes não desfaz fechamentos anteriores. A correção ficou somente na data da fixture celular, preservando o ramo desktop já aprovado e todas as asserções.

Correção da colisão: `44dd319`, apenas ano celular 2022 → 2018 e comentário. [Evidência e revisão](2026-11-08-mes-e2e.md): RED celular com `month_closed`, desktop verde; GREEN dos dois projetos com o mesmo mês 2022-03 fechado. Desktop mantém 2023 e nenhuma asserção foi modificada. Celular completo retomado em `gate-e2e-celular-green.log`, com artefatos em `gate/playwright-green-celular`; lint completo passou novamente. Não foi repetido o desktop completo porque seu comportamento permanece igual e o cenário foi revalidado no teste focado.

A retomada final do celular encerrou com 578 passando e 16 pulados, sem falhas. Os dois projetos completos somam 1163 passando e 25 pulados por condições explícitas de projeto/escopo. Os testes focados dos workers não entram nessa soma.

## Verificações complementares

Os 29 testes Node do desktop passaram na principal. O [smoke real do Electron](2026-11-08-desktop-smoke.md) confirmou bandeja, atalho global e encerramento das portas. A [revisão final](2026-11-08-integracao-final.md) e as revisões especializadas registram seus testes focados separadamente; eles não são somados ao total do gate.

G16 remoto, contas reais, aceite visual do banner do Windows e critérios de uso dos releases continuam em [pendências do dono](../orquestracao/pendencias-do-dono.md). Um gate técnico não substitui esses aceites.

Conferência final de documentação: `scripts/check.ps1 -SoDocs`, exit 0, zero achados em 2964 arquivos e três testes de privacidade passando. Seis documentos de fechamento tiveram os links locais conferidos, sem destinos ausentes. `git diff --check` sem erros. Portas de teste livres e somente `main`/checkout principal presentes; exclusão de descartáveis recusada pela política conforme o [registro de limpeza](2026-11-08-limpeza.md).
