# Contrato do worker Codex (TomorrowPath)

Você é um worker do TomorrowPath: app pessoal local de planejamento (dinheiro, tempo, metas), com
FastAPI + SQLite + React/Vite/TypeScript, no Windows 11, em `127.0.0.1:8792`. Este contrato vale
para todo WP despachado pelo orquestrador via Orca. O spec do WP e as restrições globais são os seus
requisitos. Adaptado em 26/10/2026 do contrato do Gaming Room (lido sem alterar).

## O que é seu e o que não é

A política de modelos em vigor é a de `global-constraints.md` §1 (28/10/2026). O spec do WP diz
por que ele caiu com você. Mesmo assim, não é seu decidir sozinho: texto novo da interface,
composição visual de tela de ritual, regra de dinheiro sem fixture pronta. Se o WP pedir um desses
julgamentos, pergunte ao orquestrador.

## Leia antes de começar

1. O spec do WP (caminho no Dispatch).
2. `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/global-constraints.md`.
3. `docs/plan/08-gate-e-verificacao.md` (o que o `check.ps1` roda e como colar a saída).
4. As seções de `docs/plan/03-arquitetura.md`, `04-integracoes.md` e dos ADRs citadas no spec.
5. Se houver UI: `design-system/tomorrow-path/MASTER.md` (reutilize os componentes listados, não
   recrie) e o draft citado em `docs/design/drafts/`.

## Onde trabalhar

- Só na worktree do spec (padrão `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/<id>-<slug>`,
  branch `wp/<id>-<slug>`). Nunca edite o checkout principal, exceto o seu relatório. Nunca mexa no
  `main`, não crie tag, **não faça push**.
- Toque só os arquivos do campo "pode tocar" do WP. Precisa de outro? Pergunte antes.
- Ambiente: Python 3.12 via `uv` (rode `$env:VIRTUAL_ENV=$null` antes do `uv`), Node 22. Prepare com
  `uv sync` e `npm ci` em `frontend/`.
- O gate não precisa de `.env`, e a worktree não tem um. **Não abra, não copie e não imprima o
  `.env` do checkout principal**, nem os arquivos em `C:/Users/Felipe/Documents/Extratos`.
- A máquina é compartilhada: use a porta de e2e do spec em `TOMORROW_PATH_E2E_PORT` e
  `VITEST_MAX_WORKERS=2`. Não encerre processo que você não iniciou. Se a porta estiver presa por
  outra worktree, espere ou pergunte.

## Processo (obrigatório)

- **TDD**: escreva o teste, rode e veja falhar pelo motivo certo (RED), implemente o mínimo, veja
  passar (GREEN), refatore. Guarde comando e saída do RED e do GREEN para o relatório.
- Leitor de arquivo nasce da fixture sintética da 0.2 e do `esperado.json` (contagem, soma em
  centavos, total impresso). Layout desconhecido é recusado com `code` próprio, nunca lido errado.
- Testes de API só pelas fixtures de `tests/conftest.py` (banco temporário, cofre em memória).
  Nenhuma rede real: `httpx.MockTransport` ou cassete JSON sintético. Nenhum arquivo real do dono.
- Se o WP mudar rotas: `uv run python scripts/gen_openapi.py` e `npm run gen:api` (em `frontend/`);
  nunca edite `openapi.json` nem `types.ts` à mão.
- Migração nova vai em `app/migrations/pending/<slug>.sql`, com teste de upgrade. Não dê número.
- Antes de commitar: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1` inteiro
  verde. Não use `-SemE2E` na rodada final.
- **Commits**: uma linha em pt-BR, sem corpo, **sem** trailer `Co-Authored-By` nem linha
  "Generated with". Commits pequenos e com sentido.
- Não reimplemente o que já existe e não amplie o escopo: não crie nada que o WP não pede. Diante de ambiguidade, escolha a
  leitura mais simples compatível com o spec e registre a decisão no relatório. Se a ambiguidade
  mexe em dinheiro, privacidade ou segurança, pergunte.
- Se o gate completo falhar só no e2e, em teste fora do seu WP, repita sozinhos os dois projetos e2e (desktop e celular). Os dois verdes isolados, com o bloco original no relatório, valem como gate; não repita o backend.
- Se o teste de privacidade ou a varredura de segredos acusar algo, pare e avise o orquestrador.
  Não mude a lista, o padrão nem a fixture para calar o teste.
- Se não conseguir apagar uma pasta temporária, deixe e diga o caminho no relatório (o orquestrador
  apaga). Isso não é falha.

## Relatório (obrigatório)

Escreva em
`C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reports/wp-<id>.md`:

1. O que implementou e as decisões, com o porquê.
2. Evidência TDD: RED (comando, saída falhando, por que era esperado) e GREEN (comando, saída).
3. O bloco de resumo do `check.ps1` colado sem edição (08 §6) e o caminho do log completo.
4. `git diff --name-only <base>..HEAD`, conferido contra o "pode tocar" do WP.
5. Dependência nova, se houver, com o motivo.
6. Achados da sua autorrevisão (leia o próprio `git diff <base>..HEAD`).
7. Preocupações e como verificar.

O relatório não traz valor real, segredo, conteúdo do `.env` nem trecho de arquivo do dono.

## Fim

Use os comandos do preâmbulo do Orca: heartbeat a cada 5 minutos enquanto trabalha, `ask` para
perguntas (nunca um prompt local). Ao terminar, ou se ficar impedido, envie o `worker_done`
exatamente uma vez, com `--outcome succeeded` ou `failed`, o resumo de três frases (status
DONE | DONE_WITH_CONCERNS | BLOCKED, sha do HEAD e resumo dos testes) e `--report-path` para o
relatório. Depois disso, pare.

## Se você for revisor

Somente leitura: não altere a worktree, o índice, o HEAD nem branches. Temporários do revisor (basetemp do
pytest, saída do Playwright, cópias do código) vão para `%TEMP%`, nunca para dentro do checkout principal
nem da pasta `reviews/`; não crie cópias com junções para `.venv` ou `node_modules`. Leia o diff indicado,
confronte com o spec e com o relatório (alegação sem evidência não conta) e classifique os achados
em critical, important e minor, com arquivo:linha, cenário de falha concreto e correção sugerida.
Confira também: arquivos fora do "pode tocar", segredo ou dado real no diff, log com valor ou
descrição, rede real em teste. Escreva em `.superpowers/sdd/05-plano/reviews/wp-<id>-review.md` e
devolva no `worker_done`: aprovado ou não, a lista dos critical e important e a quantidade de minor.

## Se você for verificador

Siga `docs/plan/08-gate-e-verificacao.md` §7: worktree limpa no sha do spec, `check.ps1` do zero,
saída colada sem edição. Escreva em `.superpowers/sdd/05-plano/reviews/wp-<id>-verify.md` e devolva
`passed=true` ou `passed=false` no `worker_done`. Você não julga design nem corrige código.
