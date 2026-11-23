# 08 — Gate e verificação

## Resumo

- O gate é um comando só: `scripts/check.ps1`. Ele roda, nesta ordem, a varredura de segredos, o teste
  de privacidade das fixtures, lint e tipos do backend, testes do backend, contrato da API, lint e
  build do frontend, testes do frontend e e2e em desktop (1440 px) e no celular (390 px).
- Para no primeiro erro e sai com o código dele. No fim imprime um bloco de resumo, que é o que o
  verificador cola no relatório, sem editar.
- Privacidade e segredos vêm primeiro porque são baratos e porque um vazamento deve parar tudo.
- Nenhuma etapa usa rede real, o `.env`, o cofre real ou arquivos reais do dono.
- Este documento é o plano. O script nasce no WP 0.1 e cada WP só acrescenta etapa ou teste.
- Release: o gate passa duas vezes seguidas num clone limpo, sem mudança entre as rodadas.

Fontes: `05-plano-de-implementacao.md` (princípios, DoD e gate), `03-arquitetura.md` §8 e §9,
`04-integracoes.md` §0.2, `gaming-room/scripts/check.ps1` e os briefs de verificação do Gaming Room
(lidos sem alterar em 26/10/2026). Regras dos workers: `.superpowers/sdd/05-plano/` (local, fora do
git).

---

## 1. Quando o gate roda

| Quem | Quando | Como |
|---|---|---|
| Implementador | antes do último commit do WP | `check.ps1` inteiro; durante o trabalho pode usar `-SemE2E` |
| Verificador | depois da revisão aprovada, numa worktree limpa no sha do spec | `check.ps1` inteiro, saída colada (§7) |
| Orquestrador | depois de cada merge na ordem do DAG | `check.ps1` inteiro no `main` integrado |
| Release (1.12, 2.8, 3.8 e os da V1) | antes da tag | duas rodadas seguidas num clone limpo (§8) |
| WP só de documentação | antes de entregar | `check.ps1 -SoDocs` (§2) |

## 2. O que o `check.ps1` roda

Cada linha é uma etapa. O script mostra o nome da etapa, roda, mede o tempo e para se o código de
saída não for 0.

| # | Etapa | Comando (o que o `check.ps1` roda) | Falha quando | Desde |
|---|---|---|---|---|
| 1 | Varredura de segredos | `uv run python scripts/scan_secrets.py` | segredo em arquivo do repositório ou nos commits do branch (§5) | 0.1 |
| 2 | Privacidade das fixtures | `uv run pytest -m privacidade -q` | dado pessoal em fixture ou documento (§4) | 0.1 (base); 0.2 completa |
| 3 | Lint do backend | `uv run ruff check` | regra do ruff violada | 0.1 |
| 4 | Formato do backend | `uv run ruff format --check` | arquivo fora do formato | 0.1 |
| 5 | Tipos do backend | `uv run mypy app core scripts` (strict em `core/`) | erro de tipo | 0.1 |
| 6 | Testes do backend | `uv run pytest -m "not privacidade" -q` | unidade, API, migração, segurança da borda, logs, contrato das salas | 0.1 |
| 7 | Contrato da API | em `frontend/`: `uv run python ../scripts/gen_openapi.py --check` e, se passar, `npm run check:api` (`types.ts` comparado com o gerado) | `openapi.json` ou `types.ts` diferente do que o código gera | 0.1 |
| 8 | Lint do frontend | `npm run lint` (oxlint) | regra violada | 0.1 |
| 9 | Build | `npm run build` (`tsc -b` + `vite build`) | erro de tipo ou de build | 0.1 |
| 10 | Testes do frontend | `npm test` (Vitest) | teste falhou; `tokens.css` diferente do design system; o `dist` cita fonte, CSS ou script remoto | 0.1; tokens e fontes na 0.3 |
| 11 | E2E desktop | `npx --no-install playwright test --project=desktop` | fluxo falhou, erro de console, requisição externa, violação séria do axe (§3) | 0.1 |
| 12 | E2E celular | `npx --no-install playwright test --project=celular` | o mesmo, mais rolagem horizontal e alvo menor que 44 × 44 px | 0.3 |

Detalhes que valem para todas as etapas:

- O script limpa `VIRTUAL_ENV` e `NO_COLOR` herdados (lição do Gaming Room) e define
  `VITEST_MAX_WORKERS=2` se não vier definido. A máquina é compartilhada.
- As etapas 1 a 6 rodam na raiz do repositório e as etapas 7 a 12, em `frontend/`.
- O e2e usa o `dist` gerado na etapa 9. Não há build duplicado.
- A varredura de segredos compara os commits de `main..HEAD`; `TOMORROW_PATH_SCAN_BASE` troca o `main`.
- A comparação do `types.ts` ignora diferença de fim de linha (CRLF no checkout do Windows).
- O pytest tem uma fixture automática que faz falhar qualquer conexão fora do loopback. Assim
  "nenhum teste faz rede real" vira regra testada, não promessa.
- Testes de tempo de parede (desempenho) não entram no gate. Se um WP precisar medir, o orquestrador
  cria um `scripts/perf.ps1` à parte, como no Gaming Room.

**Parâmetros**

| Parâmetro | O que faz | Quem pode usar |
|---|---|---|
| `-SemE2E` | pula as etapas 11 e 12 | implementador, durante o trabalho; nunca na rodada final nem na verificação |
| `-SoDocs` | roda só as etapas 1 e 2 | WP só de documentação (Sonnet escreve, Haiku revisa a linguagem) |

## 3. E2E em desktop e em 390 px

| Item | Regra |
|---|---|
| Servidor | `tests/e2e_server.py` sobe o app com banco novo numa pasta temporária, cofre em memória e integrações apontadas para falsos locais. Porta em `TOMORROW_PATH_E2E_PORT` (padrão 8793; cada worktree recebe a sua no spec). No fim, o processo é encerrado e a pasta apagada |
| Projetos | `desktop`: Chromium 1440 × 900. `celular`: Chromium 390 × 844, `isMobile` e `hasTouch` |
| Rede | a fixture comum (`frontend/e2e/fixtures.ts`) aborta e reprova qualquer requisição a host que não seja `127.0.0.1:<porta>`. O céu, o clima e as cotações usam respostas simuladas pelo backend |
| Console | `console.error` ou `pageerror` reprova o teste |
| Acessibilidade | `@axe-core/playwright` em cada rota que o WP toca, nos temas Dia e Noite, nos dois projetos: zero violação séria ou crítica. O contraste só é medido aqui, porque o jsdom do Vitest não calcula CSS |
| Celular | sem rolagem horizontal (`scrollWidth ≤ clientWidth`); todo elemento interativo visível com caixa ≥ 44 × 44 px |
| Movimento | `reducedMotion: 'reduce'` por padrão; animação é testada em teste próprio |
| Espera | sempre por estado (`expect(...).toBeVisible()`, resposta da rota). Nunca `waitForTimeout` |
| Concorrência | 2 workers por padrão; `TOMORROW_PATH_E2E_WORKERS` troca o número (por exemplo `1` numa máquina ocupada). Os cenários são os mesmos |
| Repetição | `retries: 0`. Teste que falha e depois passa é instável: vira achado, não aprovação |
| Offline | `context.setOffline(true)` só nos testes da fila offline (2.6), no projeto `celular` |
| Artefatos | trace e captura só em falha, em `frontend/test-results/` ou na pasta de `PLAYWRIGHT_OUTPUT_DIR`, quando definida (o 0.1 acrescenta `test-results/` e `playwright-report/` ao `.gitignore`). Só dados sintéticos aparecem neles |

Fluxos de ponta a ponta que cada release exige estão no WP de release do `05`. O gate roda todos os
e2e existentes, não só os do WP.

## 4. Teste de privacidade das fixtures

Arquivo `tests/test_fixtures_privacy.py`, marcador `privacidade`. Ele nunca imprime o trecho
encontrado: só arquivo, linha (ou página), regra e, para termos proibidos, o número do termo na
lista.

| Regra | Onde procura | Detalhe |
|---|---|---|
| Termos proibidos | todo arquivo de texto rastreado pelo git e o texto extraído de PDF, XLSX e CSV de fixture | lista fora do git, caminho em `TOMORROW_PATH_TERMOS_PROIBIDOS`. Compara sem maiúsculas e sem acento; termo só de dígitos é comparado com a sequência de dígitos sem pontuação (`12345-6` casa com `123456`) |
| CPF válido | pastas `fixtures/` e dados de demonstração | 11 dígitos, com ou sem pontuação, que passam nos dígitos verificadores |
| Número de cartão | as mesmas | 13 a 19 dígitos seguidos (espaço e hífen permitidos) que passam no Luhn, exceto sequência de um único dígito repetido (ex.: UID `000…0`). Cartão em fixture aparece mascarado (`**** 1234`) |
| E-mail | as mesmas | domínio fora de `example.com`, `example.org`, `example.net` e dos TLDs reservados `.test`, `.example` e `.invalid` (RFC 2606), além de `exemplo.*` |
| Origem | cada pasta de fixture | tem `README.md` com origem, data e o que foi trocado |

**Estado em 23/11/2026.** O teste que está no gate cobre a base: CPF, cartão, e-mail e README de origem, nos
arquivos de texto das pastas de fixture (`.txt`, `.csv`, `.json`, `.md`, `.xml`, `.ofx`, `.qfx`), mais um teste
do PDF sintético da fatura Inter. Desde a N-3 (23/11) o teste também lê XLSX e PDF (escolhe o leitor pelo conteúdo e
confere metadados) e compara com a lista de termos proibidos do caminho em `TOMORROW_PATH_TERMOS_PROIBIDOS`. Sem
a variável, essa parte é pulada com aviso; a lista real é criada pelo dono e fica fora do git.

Quem cria o quê:

- **0.1** cria a etapa e a base do teste: CPF, cartão, e-mail e README. Ainda não há fixture bancária.
- **0.2** acrescenta os termos proibidos e a extração de texto de PDF e XLSX, com as mesmas
  bibliotecas que os leitores usam (`pdfplumber` da 1.5). A partir da 0.2, **lista ausente reprova**
  com a mensagem de onde criá-la.
- Os WPs de leitor (F-11 a F-13, F-50, F-51, F-61) só acrescentam fixtures, nunca exceções.

O que o dono põe na lista (uma linha por termo, UTF-8, `#` para comentário): nome completo, CPF,
agência e conta dos três bancos, números completos dos cartões, código de investidor da B3, UID da
OKX, número da conta na DriveWealth, endereço, telefone e e-mail pessoal. Só o final de 4 dígitos do
cartão não entra, porque casaria com qualquer número. A lista é criada na Fase -1
(`09-fase-menos-1.md`, T-1) e fica fora do repositório. Caminho padrão proposto:
`C:/Users/Felipe/Documents/Extratos/termos-proibidos.txt`, trocável pela variável.

## 5. Varredura de segredos

Script `scripts/scan_secrets.py`, só com a biblioteca padrão. Escolhi um script próprio em vez do
gitleaks para não trazer um binário de fora do `uv` e do `npm`. Ele cobre os segredos que este
projeto tem.

| Regra | O que procura |
|---|---|
| `.env` no git | `.env` ou `.env.*` (exceto `.env.example`) rastreado ou não ignorado |
| `.env.example` | toda variável com valor vazio (`""`) |
| Formato conhecido | bloco `-----BEGIN ... PRIVATE KEY-----`; `sk-ant-` (Anthropic); `GOCSPX-` (segredo OAuth do Google); `AIza` (chave do Google); `1//` seguido de 30 ou mais caracteres (refresh token do Google); `ghp_` e `github_pat_`; `AKIA` (AWS) |
| Atribuição | nome que sugere segredo (`api_key`, `apikey`, `secret`, `passphrase`, `password`, `senha`, `token`, `client_secret`, `OK-ACCESS-KEY`) seguido de `=` ou `:` e de um literal com 16 ou mais caracteres sem espaço. Placeholders não contam: vazio, `<...>`, e palavras `teste`, `fake`, `exemplo`, `dummy` ou `xxxx` no valor |

- **Onde procura:** arquivos rastreados e arquivos novos não ignorados (`git ls-files` e
  `git ls-files --others --exclude-standard`), mais as linhas acrescentadas nos commits do branch
  (`git log -p <base>..HEAD`, base em `TOMORROW_PATH_SCAN_BASE`, padrão `main`). Assim um segredo
  posto e depois apagado no mesmo branch também aparece.
- **Binários** são ignorados. PDF e XLSX de fixture passam pelo teste do §4.
- **Exceção:** comentário `nao-e-segredo: <motivo>` na mesma linha. O revisor confere cada uso.
- **Saída:** `arquivo:linha  regra`, nunca o trecho. Sai com código 1 se houver achado.
- **O script não lê o `.env` nem o cofre.** Ele procura segredo no que vai para o git, não compara
  com os valores reais.

## 6. O bloco de resumo

No fim, com sucesso ou não, o `check.ps1` imprime um bloco fixo. Exemplo (números fictícios):

```text
==> Resumo do gate — TomorrowPath
HEAD 1a2b3c4 · branch wp/1.3-ofx · árvore limpa: sim · 2026-11-03 14:12 UTC
etapa                      resultado  tempo   última linha da ferramenta
varredura de segredos      ok         2 s     0 achados em 412 arquivos e 6 commits
privacidade das fixtures   ok         4 s     9 passed
ruff check                 ok         1 s     All checks passed!
ruff format --check        ok         1 s     88 files already formatted
mypy                       ok         9 s     Success: no issues found in 61 source files
pytest                     ok         48 s    312 passed in 47.20s
contrato da API            ok         3 s     openapi.json e types.ts em dia
oxlint                     ok         1 s     Found 0 warnings and 0 errors.
build                      ok         14 s    built in 9.81s
vitest                     ok         21 s    Tests  140 passed (140)
e2e desktop                ok         62 s    41 passed (58.3s)
e2e celular                ok         71 s    41 passed (66.0s)
Tudo verde.
```

- A última coluna é a última linha não vazia da saída de cada ferramenta. É ali que estão as
  contagens. O script não interpreta nada.
- Em falha, a etapa aparece como `FALHOU (código N)`, as seguintes como `não rodou`, e o bloco
  termina em `Falhou em '<etapa>'.`
- "árvore limpa" é `git status --porcelain` vazio. Verificação com árvore suja não vale.

## 7. Como o verificador trabalha

O verificador é de outro modelo que o implementador, num WP que não implementou (na política original, o Codex
`gpt-6-astra` high; cada rodada registra a sua no plano).
Somente leitura sobre o código: não altera arquivo versionado, não faz commit, não cria tag.

1. Na worktree do spec: `git rev-parse HEAD` igual ao sha do spec e `git status --porcelain` vazio.
2. `$env:VIRTUAL_ENV=$null`; `uv sync --frozen`; `npm ci` em `frontend/`.
3. `$env:TOMORROW_PATH_E2E_PORT=<porta do spec>`; `$env:VITEST_MAX_WORKERS=2`.
4. Rodar e guardar o log completo:

   ```powershell
   $log = "C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/logs/wp-<id>/check-1.log"
   New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1 *>&1 | Tee-Object -FilePath $log
   "codigo de saida: $LASTEXITCODE"
   ```

5. Conferir `git diff --name-only <base>..HEAD` contra o "pode tocar" do WP.
6. Se o WP mudou a API: rodar `gen_openapi.py` e `npm run gen:api` e confirmar que o
   `git status` continua vazio.
7. Passos extras do spec (upgrade de banco, percurso no navegador), sempre com banco descartável e
   dados sintéticos.
8. Encerrar os servidores que iniciou e apagar as pastas temporárias. Se a política bloquear a
   remoção, informar o caminho (o orquestrador apaga).

**O que colar no relatório** (`.superpowers/sdd/05-plano/reviews/wp-<id>-verify.md`):

| Item | Como |
|---|---|
| Sha e árvore | saída de `git rev-parse HEAD` e de `git status --porcelain` |
| Comando | exatamente o que rodou, com as variáveis de ambiente que definiu (só nome e valor de porta ou contagem; nunca segredo) |
| Código de saída | o número |
| Bloco de resumo | copiado do terminal **sem editar, encurtar ou traduzir** |
| Falha | a saída da etapa que falhou, do primeiro erro até 30 linhas depois. Não cole o log inteiro: dê o caminho |
| Arquivos | a lista do passo 5 e se bate com o spec |
| Extras | cada passo do spec com ok ou falhou e a linha que prova |
| Veredito | `passed=true` só se tudo acima estiver ok. Falha intermitente: repetir uma vez, colar as duas rodadas e dar `passed=false` com o achado |

O verificador não corrige código, não julga design e não reinterpreta um limite. "Pronto" sem o bloco
colado não conta (05, princípio 5).

## 8. Gate de release

1. O orquestrador clona o `main` integrado numa pasta temporária fora do repositório
   (`git clone C:/Users/Felipe/Documents/GitHub/tomorrow-path <temp>/tomorrow-path-v<versão>`).
2. O verificador roda os passos 2 a 4 do §7 duas vezes seguidas, sem mudança entre as rodadas
   (`check-1.log` e `check-2.log`). Os dois blocos de resumo vão para o relatório de release.
3. Os itens de uso real do WP de release (por exemplo, o tempo do primeiro fechamento) são medidos
   pelo dono e registrados à parte. O gate não prova esses números.
4. A tag é do orquestrador, depois dos dois blocos verdes. A pasta temporária é apagada.

## 9. O que fica fora do gate

| Item | Onde fica |
|---|---|
| Crítica de design e acessibilidade além do axe | crítico Opus, em todo WP com tela |
| Desempenho de parede | `scripts/perf.ps1`, se e quando um WP tiver um limite medível |
| Critérios de sucesso do produto | uso real depois de cada release (`01-product-brief.md`) |
| Teste contra API real (OKX, Tiingo, Google, Open-Meteo) | rodado pelo dono ou pelo orquestrador com autorização, só código de resposta e contagens |
| Leitura de arquivo real do dono | nunca no gate. Só leitura estrutural autorizada no spec (`global-constraints.md` §3) |

## 10. Pontos para o `05` e para a 0.1

Encontrei estas divergências ao escrever. Não editei os outros documentos.

| # | Ponto | Proposta |
|---|---|---|
| 1 | O `05` põe `test_fixtures_privacy.py` só na 0.2 | a 0.1 cria a etapa e a base do teste (§4); somar `scripts/scan_secrets.py`, `tests/test_fixtures_privacy.py` e `frontend/e2e/fixtures.ts` ao "pode tocar" da 0.1 |
| 2 | O `05` diz que o Vitest roda o axe das rotas | o contraste só funciona no navegador real: axe das rotas no Playwright (§3); Vitest fica com teste de estrutura |
| 3 | A tabela do gate no `05` não tem a varredura de segredos nem o e2e celular como etapa própria | usar a tabela do §2 |
| 4 | Prefixo de configuração: `03` usa `TOMORROW_PATH_`, `04` e `05` usam `TP_` | `TOMORROW_PATH_` em tudo (já assim em `global-constraints.md`) |
| 5 | Nome do serviço no cofre: `03` diz `tomorrow-path/google`, `04` diz `tomorrowpath` | `tomorrowpath`, uma entrada por segredo (04 §0.2) |
| 6 | `.superpowers/` está no `.gitignore` | as regras dos workers ficam só neste PC; o orquestrador decide se versiona |
