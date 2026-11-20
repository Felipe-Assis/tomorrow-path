# 02 — Integração com as salas: reuso, repositórios e contrato

Decisão do coordenador a partir da auditoria `docs/research/04-reuso-dos-apps-irmaos.md` (A1).
Responde às perguntas do pedido: dá para aproveitar os componentes? Como seguir daqui para frente?
Submódulos? A integração é necessária?

Desde a versão Windows 0.2.0, o build do TomorrowPath monta as revisões das salas fixadas em `desktop/rooms.lock.json`. Cada projeto mantém seu repositório, sua interface web e seu banco. A instalação completa compartilha o Electron e abre as salas sob demanda. Consulte o [guia do desktop](../../desktop/README.md).

## Respostas curtas

| Pergunta | Resposta |
|---|---|
| Dá para aproveitar os componentes? | Sim, alguns, **copiando e adaptando**: os primitivos simples do Gaming Room (`Button`, `Field`, `Dialog`, `ConfirmDialog`, `Checkbox`, `PageHeader`, `ErrorState`, `Stat`, `ChartTable`, `BarList`) e a infraestrutura de backend. Nenhum par entre os dois apps é idêntico; os componentes de domínio (capas, grades, estantes, conquistas, regras) resolvem outros problemas e não devem ser copiados. |
| Submódulos? | **Não.** Submódulo organiza checkouts, mas não integra dados, componentes nem execução. Para trabalhar nos três, basta abrir as três pastas no editor. |
| Monorepo? | **Não agora.** Migrar dois apps prontos não traz ganho ao produto e mistura releases. O Reading Room é privado e mora dentro de um fork público: mover essa árvore é risco sem retorno. |
| Pacote compartilhado de UI? | **Adiar.** Só quando um mesmo componente estiver estável nos três apps e uma correção tiver de ser repetida. Até lá, compartilhar o **significado dos tokens** basta. |
| A integração é necessária? | **Para validar o hub, não.** Dinheiro, tempo e metas funcionam sozinhos. Ela passa a valer quando metas de leitura e de jogo precisarem dos dados das salas e o "Hoje" quiser mostrar o que estou lendo e jogando. |

## O que fazer, em ordem

1. **Repositório próprio, privado.** O `tomorrow-path` segue independente. O nome do repositório
   pode continuar `tomorrow-path` mesmo que o produto se chame de outro jeito.
2. **Fundação copiada do Gaming Room, com registro de origem.** Settings com `pydantic-settings`,
   migrações SQLite por `user_version` com backup antes de reconstruir tabela, contrato de erro
   `{code, message}`, proteção de loopback (bind `127.0.0.1`, allowlist de Host, cabeçalho
   próprio nas mutações, sem CORS), geração de OpenAPI e tipos, harness de testes, `check.ps1` e
   `run_dev.ps1`. Cada arquivo copiado leva um comentário curto com a origem e a revisão
   (`gaming-room@07eab5c`). Sem script que copie de volta automaticamente.
3. **Componentes sob demanda.** Copiar um primitivo quando a primeira tela pedir, não a pasta
   inteira. Revisar tokens consumidos, textos ligados a jogos e dependências locais.
4. **Contrato de nomes de tokens (`room-ui v1`).** Os três apps usam os mesmos nomes semânticos
   (`--bg`, `--surface`, `--surface-2`, `--border`, `--fg`, `--fg-muted`, `--accent`,
   `--font-display`, `--font-sans`, `--step-*`, `--space-*`, `--radius-*`, `--motion-*`) com
   valores próprios. Nenhuma sala muda de aparência. Tokens extras são extensão explícita.
5. **Links para as salas desde o primeiro dia.** O hub mostra as salas como portas, com o estado
   "sala aberta" ou "sala fechada" e o link para `127.0.0.1:8788` e `127.0.0.1:8790`.
6. **Contrato de resumo no fim do MVP.** Cada sala ganha `GET /api/hub/summary` (aditivo, somente
   leitura, versionado), começando pelo Gaming Room. O backend do hub consulta com timeout curto,
   sem redirects, com allowlist de host, porta e caminho, e guarda a última leitura para mostrar
   "última consulta em …" quando a sala estiver fechada. Nunca mostrar zero quando o dado é
   desconhecido.
7. **Escrita nas salas, nunca no primeiro corte.** Se um dia o hub precisar mudar algo numa sala
   (marcar livro como lido, por exemplo), isso vira um comando específico desenhado à parte.

## O contrato de resumo (v1)

Desenho proposto pela A1, aceito com uma restrição: o hub não lê nada além deste endpoint.

| Campo | Regra |
|---|---|
| `schema_version` | `1`. O hub recusa versões que não conhece e mostra "sala com versão incompatível". |
| `room` | `reading` ou `gaming`; no Reading Room, também o ID do leitor (sem trocar o leitor ativo). |
| `generated_at` | UTC. `fetched_at` é do hub. |
| `now` | Itens atuais (lendo, jogando), cada um com ID, título, caminho para abrir na sala, progresso com unidade e fonte. |
| `year` | Contagens e horas do ano pedido, cada medida marcada `measured`, `estimated` ou `unknown`. |
| Fora do contrato | Notas pessoais, caminhos de disco, credenciais, catálogo inteiro. Capas são opcionais. |

Dados que já existem nas salas e alimentam o contrato (fonte: A1 §5): `GET /api/stats`
(`reading_now`, `finished_by_month`) no Reading Room; `GET /api/activity/now`,
`GET /api/stats/overview` e `GET /api/stats/year/{year}` no Gaming Room.

## Estado real do contrato (28/10/2026)

O passo 6 da lista acima está feito para a v1, com uma diferença do desenho: as duas salas publicam a
mesma versão, `schema_version: 1`.

| Sala | Rota | Estado |
|---|---|---|
| Gaming Room | `GET /api/hub/summary?year=` | publicada (WP S-1), integrada no repositório da sala, sem push |
| Reading Room | `GET /api/hub/summary?year=&reader_id=` | publicada (WP S-2), integrada no repositório da sala, sem push; sem `reader_id` usa o leitor 1 |

- O esquema congelado e os exemplos estão em `docs/contracts/`. As duas salas têm uma cópia, e o teste de
  contrato de cada uma valida contra ela (20 vetores).
- O hub lê só essa rota (`GET`, sem redirect, no máximo 64 KiB) e guarda o último resumo válido por
  sala, leitor e ano. Os detalhes estão em [04 §3.6a](04-integracoes.md).
- O Reading Room manda as horas de leitura como `unknown` com valor `null`, em vez de estimar. Páginas
  vão como `estimated`. Decisão 43 em [06](06-decisoes-pendentes.md).
- Capas ficaram fora da v1. O passo 7 (escrita nas salas) continua fora.
- Os riscos abertos abaixo seguem valendo. O do leitor ativo foi resolvido pelo `reader_id` explícito.
  Falta rodar as duas salas reais juntas (WP 3.8).

## Quem é dono de quê

| Dado | Dono | O hub faz |
|---|---|---|
| Livros, progresso de leitura, estantes | Reading Room | lê o resumo, linka |
| Jogos, sessões, conquistas, backlog | Gaming Room | lê o resumo, linka |
| Transações, faturas, orçamento | TomorrowPath (hub) | é a fonte |
| Agenda | Google Calendar | lê |
| Tarefas, hábitos, metas, revisões | TomorrowPath (hub) | é a fonte |
| Preço pago por um jogo (`price_paid`) | Gaming Room | **não** vira lançamento; o gasto real vem do cartão |

## Riscos que continuam abertos

- O leitor ativo do Reading Room pode mudar e trocar os números do hub: o contrato precisa de um
  ID de leitor explícito.
- Três servidores e três frontends no Windows disputam portas no modo dev (Vite 5173): planejar
  portas fixas antes de rodar os três juntos.
- Horas de leitura do Reading Room são estimadas e as do Gaming Room são medidas: nunca somar as
  duas sem rótulo.
