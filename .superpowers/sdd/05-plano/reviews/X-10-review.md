# Revisão de código — X-10

**Parecer: não aprovado.** Critical: **0**. Important: **1**. Minor: **1**.

Base: `b3da01a`. HEAD revisado: `2983325fd9c11c9d72fc029438f2956b89b67f89`. Diff: `git diff b3da01a..HEAD`; três commits próprios, sem merges de main no intervalo.

## Important

### I1 — O primeiro toque no humor é perdido ao sair do diário em edição

**Local:** `frontend/src/views/Hoje/Encerramento.tsx:271`, em interação com o `onBlur` do diário em `:286–288` e `saveMood` em `:176–177`.

**Cenário:** abrir o Encerramento, expandir “Escrever uma linha”, digitar uma anotação e clicar diretamente em “Pesado”. O blur do textarea chama `saveDiary()`, que inicia `put()`, ativa `writing.current` e `saving` e desabilita os botões de humor antes do click. A requisição salva apenas o diário; `saveMood` não executa. O humor permanece vazio sem erro. É preciso tocar uma segunda vez, contrariando o aceite de um toque da Task 24 e da linha X-10.

**Reprodução confirmada:** Chromium via Playwright contra o frontend atual servido pelo Vite na porta 8805, com todas as APIs simuladas, bloqueio de destinos externos e resposta do PUT atrasada em 250 ms. Dia sintético 24/10/2026, rascunho, revisão 1, sem tarefas e sem humor; após preencher o diário e clicar uma vez em Pesado:

```json
{"puts":[{"expected_revision":1,"decisions":[],"diary":"Linha sintetica.","close":false}],"mood":null,"pressed":"false"}
```

**Correção sugerida:** tratar a saída do diário para os botões de humor como já se trata a saída para Encerrar/Deixar para depois: evitar o salvamento concorrente no blur, pois `saveMood` já inclui o diário. Preservar também o uso pelo teclado. Acrescentar regressão que edita o diário e, sem desfocar antes, toca uma opção de humor uma vez; exigir que ambos sejam gravados e que o botão fique marcado. O e2e atual de humor começa sem edição pendente no diário e não cobre essa interação.

## Minor

### M1 — Espaçamento novo fora dos tokens

**Local:** `frontend/src/views/Ano/Ano.css:111`.

**Cenário:** `.ano-mood__bar` define `gap: 2px`; esse espaçamento novo não acompanha o design system e contraria GC §8, que exige token para espaços.

**Correção sugerida:** usar o token de espaço adequado já existente no design system.

## Verificação dos requisitos e do relatório

- Lidos o brief X-10, Task 24, Global Constraints e Review Focus do topo do plano de orquestração, linha X-10 e mapa §1.1 do plano 05, fontes `docs/research/02-rotina-e-agenda.md` §2.5 e `docs/plan/01-product-brief.md` “Depois”, restrições globais, relatório do autor e seção de revisão do contrato. Conferida também a restrição MCP no plano de integrações §5.5.
- Os 15 arquivos do diff são compatíveis com o escopo autorizado: migração e registro, campo no encerramento, bloco no Ano, contratos gerados e testes próprios. Sem dependência nova.
- Campo opcional categórico com CHECK no SQLite; atualização sem mood preserva o valor, null remove. Reabrir preserva o humor. A migração possui teste de upgrade por nome.
- Bloco do Ano usa `register_year_block` e o mapa de componentes previsto; apresenta nomes e contagens equivalentes à barra. Sem nota ou média.
- `day_close` já consta da exportação completa; a coluna nova acompanha a exportação existente.
- Snapshot de tools/list não mudou no diff e passou novamente; teste novo verifica a ausência do humor nas fichas da semana e do mês.
- Não identifiquei segredo, dado real, novo log com dados ou rede real nos testes do diff. Testes backend usam banco temporário e cofre simulado; a fixture global bloqueia rede externa. Não abri .env, Extratos nem banco real.
- O relatório do autor apresenta RED/GREEN e gate completo verde no HEAD revisado. Conferi o resumo no final de `reports/X-10-check.log`: coincide com o relatório, incluindo 1851 testes backend, 347 e2e desktop e 336 celular. Isso é evidência do autor; não executei o gate completo nesta revisão.

## Testes executados nesta revisão

```text
uv run pytest tests/rituals/test_day_mood.py tests/mcp/test_server.py::test_contract_snapshot_and_opt_in -q --tb=short -p no:cacheprovider
14 passed in 19.49s

npx vitest run tests/humor.test.ts tests/ano.test.ts tests/hoje.test.ts
Test Files 3 passed (3)
Tests 43 passed (43)
```

Também executei a reprodução de I1 em Chromium descrita acima e `git diff --check b3da01a..HEAD` sem achados. O Vite iniciado para a reprodução foi encerrado. Nenhum teste ou arquivo da worktree foi editado; índice, HEAD e branch preservados. Único artefato escrito: este relatório fora da worktree revisada.
