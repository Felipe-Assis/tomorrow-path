# Restrições globais do TomorrowPath (valem para todo WP)

Adaptado em 26/10/2026 de `gaming-room/.superpowers/sdd/05-orchestration-plan/global-constraints.md`
(lido sem alterar). Fontes deste projeto: `docs/plan/03-arquitetura.md` (§2, §3, §7, §8, §9),
`docs/plan/04-integracoes.md` (cofre), `docs/plan/05-plano-de-implementacao.md` (princípios, DoD,
arquivos de conflito), `docs/plan/08-gate-e-verificacao.md` (gate), os ADRs e
`docs/brand/02-voz-e-tom.md`. Os valores abaixo são exatos: não reinterprete. Se o spec do WP
contradisser este arquivo, pergunte ao orquestrador antes de seguir.

## 1. Política de modelos

Em vigor desde 28/10/2026 (`docs/superpowers/specs/2026-10-27-orquestracao-restante-design.md` §3).

| Tarefa | Implementa | Revisa |
|---|---|---|
| Tela ou UX | Claude Opus 5.5 (high em tela nova, medium em ajuste) | código: Codex `gpt-6.1-sol` medium; tela: outra sessão do Opus medium |
| Código com risco: dinheiro, segredo, borda de segurança, contrato consumido por outros | Codex `gpt-6.1-sol` high | Codex `gpt-6-astra` medium; segurança: Astra high |
| Código com especificação fechada | Claude Sonnet 5.5 medium | Codex `gpt-6.1-sol` medium |
| Mecânico | orquestrador ou Codex `gpt-6.1-terra` low | — |
| Documentação | Claude Sonnet 5.5 medium | Claude Haiku 5.5 low (linguagem); orquestrador (conteúdo) |

- Quem implementa nunca revisa nem verifica o próprio WP. O revisor é de outro modelo.
- Escalada: duas falhas da mesma tarefa sobem um degrau (Sonnet → Sol high → Astra medium → Astra high).
- Se o WP pede um julgamento que o spec não fecha (texto da interface, composição, regra sem
  fixture), o worker pergunta ao orquestrador em vez de escolher sozinho.

## 2. Stack e execução

- Backend: Python 3.12 gerenciado por `uv`; FastAPI + uvicorn + Pydantic v2 + pydantic-settings;
  SQLite em WAL com `foreign_keys=ON` em toda conexão. Migrações por `PRAGMA user_version`: o WP
  entrega `app/migrations/pending/<slug>.sql` com teste; o orquestrador numera no merge; migração já
  mergeada nunca é editada; backup pela API do SQLite antes de reconstruir tabela.
- Frontend: React 19 + Vite + TypeScript estrito; TanStack Query para dados do servidor; URL para
  mês, data e filtros. CSS puro por componente (`src/components/<Nome>/index.tsx` + `<Nome>.css`,
  BEM). **Sem Tailwind, sem CSS-in-JS, sem biblioteca de componentes estilizada.**
- Dependência nova só com motivo no relatório. Prefira a que o Gaming Room já usa.
- Servidor: bind **só em `127.0.0.1`, porta 8792**. Dev: Vite em `127.0.0.1:5175` com `strictPort` e
  proxy `/api` → 8792. Em uso normal o FastAPI serve `frontend/dist` (o catch-all exclui `api/`).
- Nunca use nem mude as portas das salas e de outros projetos: **8788** (Reading Room), **8790**
  (Gaming Room), **5173**. O e2e usa a porta do spec em `TOMORROW_PATH_E2E_PORT`.
- Configuração por `app/settings.py`, prefixo `TOMORROW_PATH_` (03 §3), uma chave nova por WP, com
  padrão e teste. Onde 04 ou 05 escrevem `TP_` (ex.: `TP_TAILSCALE_OWNER`), leia
  `TOMORROW_PATH_`.
- Teste de upgrade de migração localiza a própria migração pelo nome e sobe até a versão anterior (`version = next(n for n, p in _MIGRATIONS if p.name == "x.sql")`), nunca supõe que ela é a última nem remove só ela da lista.
- Temporários ficam em `X:/dev-tmp/tomorrow-path/<WP>/`, nunca no C:, que está quase cheio (02/11/2026; regra global do dono em `~/.claude/CLAUDE.md`, seção "Worktrees, temporários e disco"): `TEMP`, `TMP` e `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/<WP>/pytest` e `PLAYWRIGHT_OUTPUT_DIR=X:/dev-tmp/tomorrow-path/<WP>/playwright` (o `pyproject.toml` fixa `tmp/pytest` na worktree). Só o banco pequeno do e2e fica no `tmp/` da worktree.
- Não use `git stash`: ele é compartilhado entre todas as worktrees do repositório. Para guardar trabalho, faça commit na sua branch.
- A máquina é compartilhada com outras sessões: não encerre processo que você não iniciou. Se a
  porta estiver presa por outra worktree, espere ou peça outra porta ao orquestrador.
- Sem Docker. O app e o gate não precisam dele.
- Arquivo copiado do Gaming Room leva comentário curto de origem: arquivo original,
  `gaming-room@07eab5c`, data e o que foi adaptado (03 §3). Nada do Reading Room é copiado.

## 3. Dados reais e privacidade

- **Os arquivos reais do dono nunca são abertos por um worker**: `C:/Users/Felipe/Documents/Extratos`
  (extratos, faturas, B3, OKX, DriveWealth), o banco real do app, a pasta do Gadgetbridge, o
  registro local do MCP e o `.env`. Exceção única: um WP cujo spec autorize por escrito uma
  **leitura estrutural** (como em `docs/research/15-extratos-do-dono.md`): um script lê em memória e
  imprime só encoding, colunas, tipos, contagens e posições. Nenhum valor, nome, número de conta,
  UID, ID de ordem ou saldo sai do script. A saída não vai para o repositório.
- No repositório só entram dados sintéticos, gerados com os números do apêndice do brief ou do
  gerador da 0.2. Toda pasta de fixture tem `README.md` com origem, data e o que foi trocado.
- O teste de privacidade das fixtures e a varredura de segredos rodam no gate (08 §4 e §5). Nunca
  enfraqueça, pule ou "conserte" esses testes mudando a lista ou o padrão; se acusarem algo, pare e
  avise o orquestrador.
- A lista de termos proibidos fica fora do git (caminho em `TOMORROW_PATH_TERMOS_PROIBIDOS`). Nenhum
  teste, log ou relatório imprime o termo encontrado: só arquivo, linha e o número do termo na lista.
- Logs e respostas da API não trazem valor, descrição de lançamento, conta, título de evento,
  payload, token ou senha. Exceções e erros de validação também são sanitizados. Onde o WP toca
  esses dados, um teste captura o log e confere.
- Nada de dado financeiro em `localStorage`, IndexedDB ou cache do service worker, exceto a fila
  offline de tarefa e hábito (F-05), com teste que inspeciona.
- Capturas de tela, traces e vídeos do Playwright só com banco descartável e dados sintéticos.
- Os bancos das salas (Reading Room, Gaming Room) nunca são abertos. O TomorrowPath só lê
  `GET /api/hub/summary`; nos testes, as salas são simuladas.

## 4. Segredos

- Segredo mora **só no cofre do Windows** pela biblioteca `keyring`, serviço `tomorrowpath`
  (04 §0.2), uma entrada por segredo: `google.refresh_token`,
  `google.client_secret`, `okx.api_key`, `okx.secret_key`, `okx.passphrase`, `tiingo.api_key`,
  `pluggy.client_secret` e, só no plano B do F-46, `anthropic.api_key`.
- Segredo nunca vai para SQLite, exportação, backup, resposta da API, log, fixture, relatório ou
  mensagem do Orca. Se o cofre falhar, o app mostra o erro: não há reserva em arquivo de texto.
- O `.env` local guarda hoje as chaves da OKX e do Tiingo, postas pelo dono. **Nenhum worker abre,
  imprime ou copia o `.env`.** O WP que liga a integração (F-60, F-62) decide no spec como a chave
  passa para o cofre (tela de Ajustes, como diz `docs/research/14-okx-api.md`); depois o dono apaga a
  linha do `.env`. Configuração que não é segredo (ex.: `client_id` do Google) pode ficar no `.env`.
- Nunca rode comando que despeje variáveis de ambiente (`Get-ChildItem Env:`, `set`, `env`,
  `printenv`, `Get-Item Env:*`). Para saber se uma variável existe, teste só a existência.
- Testes usam o cofre em memória (`tests/memory_keyring.py`), nunca o cofre real.

## 5. Rede e integrações

- **Nenhum teste faz rede real.** Google, Open-Meteo, MET Norway, OKX, Tiingo, PTAX (Banco Central),
  Pluggy e salas entram por `httpx.MockTransport` ou cassete JSON sintético; relógio e `sleep`
  injetados.
- `core/` é puro: I/O (cliente HTTP, relógio, leitura de arquivo) chega por parâmetro.
- Teste contra a API real só com autorização do orquestrador no spec, rodado pelo dono ou pelo
  orquestrador, registrando só código de resposta e contagens (como em `14-okx-api.md`).
- O `claude -p` nunca é chamado por teste nem por worker: no F-46 o processo filho é simulado.
- Destinos externos são fixos e HTTPS, sem redirect. Do Hoje, só a cidade sai para o clima
  (Rio de Janeiro), pelo backend, com cache.

## 6. Segurança da borda

- Toda requisição passa pela allowlist exata de `Host`. Toda mutação exige o cabeçalho
  `X-TomorrowPath: 1` e Origin/Referer local. `GET` nunca altera estado. Nenhum cabeçalho CORS.
- O frontend chama a API só pelo `src/api/client.ts`, que envia o cabeçalho.
- Erro HTTP plano `{code, message}` (não o envelope `{error: ...}` do Gaming Room), mensagem segura
  em pt-BR, sem ecoar o payload. 400 formato, 404 ausência, 409 conflito ou revisão, 422 validação,
  503 integração indisponível.
- Caminho vindo de requisição é validado como texto antes de tocar o disco (sem unidade, raiz, `\`,
  `:`, `..` ou `/` inicial; depois `is_relative_to` na raiz). Caminho UNC nunca é resolvido: no
  Windows isso vaza o hash NTLM. Upload só por seletor, com nome gerado e limite de tamanho.
- Senha de PDF só em memória. PDF sem texto vira `nao_suportado`, sem OCR.
- `app/security.py`, `frontend/src/sw.ts` e `manifest.webmanifest` só mudam nos WPs de segurança.

## 7. Dinheiro, datas e contrato

- Dinheiro em centavos inteiros (`INTEGER`). Quantidade e cotação como texto decimal, calculadas com
  `Decimal`. **Nunca dinheiro em float.** Moeda e câmbio explícitos (ADR-03 e o ADR de
  investimentos, quando existir).
- Pagamento de fatura nunca vira gasto; transferência própria nunca vira receita (ADR-04).
- Fuso `America/Sao_Paulo`. Hora na tela no formato `09:45`.
- `frontend/openapi.json` e `src/api/types.ts` são gerados (`scripts/gen_openapi.py`,
  `npm run gen:api`) e nunca editados à mão.

## 8. Interface

- Texto da interface em pt-BR, sem exclamação, seguindo `docs/brand/02-voz-e-tom.md` §4 e §6 (frases diretas, o
  nome da coisa, sem termos internos como "marco", "modo", "ritual", "folga").
- Todo valor de cor, fonte, espaço, raio, sombra e duração vem de `var(--token)`. Nenhum hex cru fora
  de `src/styles/tokens.css`, que é cópia byte a byte de `design-system/tomorrow-path/tokens.css`
  (ADR-08). Mudança de token nasce no design system.
- Fontes só locais (`frontend/public/fonts/`). Nada de CDN, `@import` remoto ou Google Fonts.
- Tema Dia é o padrão; Noite só por escolha explícita.
- Status nunca só por cor (ícone + texto + cor). Gráfico tem tabela ou frase equivalente.
- Alvo interativo ≥ 44 × 44 px em 390 px; sem rolagem horizontal em 390 px.
- Contraste ≥ 4,5:1 em texto e ≥ 3:1 em não-texto, nos temas Dia e Noite.
- Animação só dentro de `@media (prefers-reduced-motion: no-preference)`.
- Toda tela tem estados vazio, carregando, erro e desatualizado, sem número fictício.
- Tela de ritual (Hoje, Encerramento, Semana, Mês, Metas, Salas, Investimentos) só começa com draft
  aprovado em `docs/design/drafts/`. Os drafts são referência de composição, não código.

## 9. Processo

- **Uma worktree por WP**, branch `wp/<id>-<slug>`. Nunca edite o checkout principal (exceto o seu
  relatório em `.superpowers/sdd/05-plano/`), nunca mexa no `main`, não crie tag, **não faça push**.
- **Só os arquivos do campo "pode tocar" do WP.** Precisa de outro? Pergunte ao orquestrador antes
  (`orca orchestration ask`). O relatório lista `git diff --name-only <base>..HEAD`, e o revisor
  confere contra o spec.
- **TDD**: teste que falha pelo motivo certo (RED), implementação mínima (GREEN), refatoração. O
  relatório traz comando e saída do RED e do GREEN. Cálculo novo tem fixture de fronteira.
- Antes de entregar: `scripts/check.ps1` inteiro verde (08 §2). Nunca relaxe um limite ou um assert
  para passar.
- Commit: uma linha em pt-BR, sem corpo, **sem trailer `Co-Authored-By`** e sem linha
  "Generated with". Commits pequenos e com sentido. O merge (squash) é do orquestrador.
- Simplicidade (CLAUDE.md do dono): sem abstração para necessidade hipotética; camada nova só com
  requisito citado no WP.
- WP de documentação: o Sonnet escreve, o Haiku revisa só a linguagem; roda `check.ps1 -SoDocs`.
- Pasta temporária: `tmp/` dentro da worktree (ignorada pelo git). Apague ao terminar; se a política
  bloquear a remoção, deixe e informe o caminho no relatório. Isso não é falha.

## Variáveis de ambiente (incidente de 26/10/2026)

- Nunca imprima, registre ou cole `os.environ` (nem tracebacks que o mostrem). Teste parametrizado usa IDs curtos (`ids=`) para o pytest não estourar `PYTEST_CURRENT_TEST` no Windows, o que fez um traceback mostrar o ambiente.
- Se uma saída mostrar um segredo, pare, avise o coordenador só com o NOME da variável e apague os arquivos onde ela ficou.

## Arquivos auxiliares sempre autorizados (26/10/2026)

Registrar o router em `app/main.py`, cada tabela nova na exportação completa (`app/services/money/exports.py`), a entrada da própria tela em `frontend/src/app/routes.tsx`, testes próprios novos, a migração na lista do `init_db` (número provisório; o coordenador renumera) e `openapi.json`/`types.ts` regenerados. Registre no relatório.

## Capturas em e2e (26/10/2026)

Captura de tela em e2e usa `testInfo.outputPath(...)`, nunca caminho fixo fora do `outputDir`.
