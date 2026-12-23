# Edição da semana, fase M: desenho (22/12/2026)

## Recomendação

**Fazer, pequena, depois de uma conferência que não exige código.** O hub não sabe o que foi lido, jogado ou visto em cada dia. Sem as salas, a edição é a lista do que foi feito, com dia e meta, mais hábitos e as linhas do diário. Isso tem uso: nenhuma tela mostra hoje os títulos do que foi feito numa semana. Mas a manchete, sozinha, acrescenta pouco à que a Semana já tem.

**Conferência:** Felipe abre as quatro últimas semanas encerradas e olha a manchete da Semana (tarefas feitas) e o Diário (hábitos e linhas).

| O que aparecer | Decisão |
|---|---|
| 3 ou 4 semanas com 5 ou mais tarefas feitas | implementar esta fase |
| menos que isso, mas com livro, jogo ou filme na maioria | pular a fase M e começar pelo contrato das salas (fase G) |
| pouco dos dois lados | não fazer |

Não li a base real. O corte de 5 é escolha minha: abaixo dele a página cabe na manchete. Protótipo: `edicao.html`; capturas: `capturas/edicao-*`.

## O que existe de verdade

| Dado | Onde | Serve? |
|---|---|---|
| Tarefa feita: título, área, instante | `app/services/rituals/today.py:93-103` e `:153`; a Semana lê a mesma tabela sem o título (`week.py:114-138`) | Sim. O dia é o da **marcação**, não o da execução |
| Meta ligada à tarefa | `goal_link`, uma por tarefa (`app/migrations/pending/goals.sql:108`) | Sim. É o "motivo da ligação" que o hub já tem |
| Hábito por dia | `habit_record` (`habits.sql:28`); leitura pronta em `journal.py:365-372` | Sim, com o dia certo mesmo quando marcado depois |
| Meta concluída, com dia | `journal.py:349-357` | Sim, sem as metas em BRL, que essa função não separa |
| Linhas do diário | `day_close.diary`; o Diário mostra só a mais nova da semana (`journal.py:442` e `:452`) | Sim, fechadas até a pessoa abrir |
| Reading e Gaming | até 8 itens em andamento, última atividade e totais do ano (`core/integrations/rooms.py:74-104`) | **Não** |
| Watch, Social e Content | totais do ano, sem título, que somem ao sair de Salas (`docs/contracts/room-summary-v2.md:13`) | **Não** |
| Listas de filmes, séries e cursos | `list_item.completed_at` | Agora não: importar grava a hora da importação (`list_import.py:70`), e 300 filmes "vistos" cairiam na mesma semana |

**Por que as salas ficam fora da fase M:** elas mandam só a *última* atividade, e cada consulta substitui a anterior (`app/services/rooms.py:156-171`). Quem lê no domingo e de novo na segunda faria o livro sumir da edição passada. A diferença entre dois totais do ano também não diz o dia nem o título.

## Manchete por regra local

Vale a primeira regra que servir. Até 9 palavras (`docs/design/narrativa-e-hierarquia.md:94`).

1. Uma meta concluída: dia e nome. Nome com mais de 40 letras vai para a página. Várias: só a contagem.
2. Cinco tarefas ou mais, e mais da metade numa área: total e a área.
3. Tarefas, todas com área: total e até três áreas; com mais, o número de áreas. Alguma sem área: só o total.
4. Só hábitos: nome e dias. Com três ou mais, a contagem.
5. Só diário: quantas linhas, sem citar nenhuma.

| Semana | Manchete no protótipo |
|---|---|
| Cheia | Meta concluída na quinta: Arrumar a varanda. |
| Comum | 9 tarefas feitas, em Casa, Trabalho e Saúde. |
| Em curso | 5 tarefas feitas até agora, 3 em Casa. |
| Rala | Caminhada na terça e na sexta. |
| Difícil | 2 tarefas feitas, em Casa e Saúde. |
| Vazia | Esta semana não tem edição. |

- **Semana difícil:** a edição não adivinha nem consola. Não diz "2 de 13", não cita o que ficou aberto e não usa o humor do dia. Quem escreveu "semana pesada" lê isso só ao abrir as próprias linhas.
- **Descartado:** "Quinta foi o dia mais cheio". Quem marca tudo no domingo ganharia uma notícia falsa.
- **Nunca:** nota, percentual, sequência, comparação com outra semana, dia sem registro, elogio.

## O que muda na tela Semana

- Botão **Ler a edição** ao lado de "Semana anterior" (`Semana/index.tsx:99`), em toda semana que não seja futura. Fica sempre no mesmo lugar, mesmo sem edição.
- Ao concluir a revisão, o cartão final troca "Abrir o Hoje" por **Ler a edição** (`Review.tsx:225`). É o melhor momento: a pessoa já decidiu e agora só lê.
- Tela própria, `/semana/edicao?inicio=2026-10-19`. Voltar funciona, e o aviso de texto por salvar já cobre a mudança de endereço (`Review.tsx:122`).
- A revisão **decide**; a edição **conta**. Por isso ela não tem tarefa aberta, limite, minutos planejados, semana que vem nem campo de texto, e a Semana não ganha outro bloco.

## Privacidade

| Aparece | Só com um toque | Nunca |
|---|---|---|
| Títulos de tarefas, áreas, hábitos, metas | Linhas do diário | Gastos, limites, faturas, metas em BRL, humor, sono, passos, agenda, respostas da revisão |

- **Agenda** fica fora porque traz nomes de outras pessoas. **Respostas da revisão**, porque o rascunho do Claude usado ali pode citar gastos.
- **Para mostrar a alguém:** "Esconder títulos" fecha as linhas e troca nomes por contagens por área, inclusive na manchete. Os nomes das áreas continuam. Vale só naquela visita e não é uma trava: um toque mostra tudo de novo.
- Um título digitado, como "Pagar o condomínio", aparece. O app não filtra texto da pessoa.
- O título da janela diz só "Edição de 19 a 25 de outubro": a manchete iria para a barra do Windows e o histórico.
- Só no PC: a lista fechada do celular já recusa a rota nova (`app/security.py:25`). Resposta `no-store`, fora do MCP, de logs e de textos de erro.

## Casos de borda

- **Em curso:** abre, com "até quinta" ao lado do período e "até agora" na manchete de tarefas. **Futura:** sem botão.
- **Fuso:** segunda a domingo em São Paulo, com a mesma conversão da Semana (`week.py:110`). Domingo às 23:30 fica no domingo. O total tem de bater com `done_count`.
- **Semana antiga:** montada na hora, igual às outras. Área ou hábito renomeado aparece com o nome atual; hábito arquivado continua.
- **Dado que chega depois:** nada é guardado, então o hábito que veio do celular na terça entra na semana certa. Tarefa feita no domingo e marcada na segunda vai para a semana seguinte, como já ocorre na Semana.
- **Sala fechada:** sem efeito nesta fase. **Servidor fora:** `ErrorState` com "Tentar de novo".
- **0, 8 e 2.000:** `EmptyState` sem cobrança; meia página; cinco por área e "Mais 100". Consulta sobre 50 mil tarefas sintéticas em memória, com uma semana de 2.000: 12 ms (pior, 32 ms).
- **320 a 1920 px:** uma coluna até 1100 px, depois duas. A ilustração da estação some abaixo de 900 px.
- **Impressão:** é barata, cerca de 10 linhas de CSS, sem botão. No protótipo coube em uma folha A4. Linhas fechadas não são impressas.

## Construção, testes e tamanho

**P/M, sem migração, sem dependência e sem IA.** Rota `GET /api/rituals/weeks/{início}/edition` só de leitura; serviço de cerca de 110 linhas; tela de cerca de 200, com CSS. Reusa `PageHeader`, `Button`, `EmptyState`, `ErrorState`, `task_rows`, a leitura de hábitos do Diário e `seasonArt`. O servidor manda fatos; a manchete é função pura na tela, como `headline` (`Semana/model.ts:70`).

- **API:** virada do domingo em São Paulo; total igual ao da Semana; meta em BRL ausente; hábito marcado depois; só leitura; 403 pela porta do celular; diário fora de erro e log.
- **Unidade:** cada regra da manchete, empates, sem área, nome comprido, títulos escondidos, limite de 9 palavras.
- **Navegador:** ida e volta com foco; linhas fechadas ao abrir; esconder não deixa nome na tela, no título nem no leitor; "Mais 100" mantém o foco; axe; 320, 390, 768, 1366 e 1920 px, claro e escuro.

**Cortar primeiro, nesta ordem:** impressão, ilustração, meta sob a tarefa. **Não cortar:** "Esconder títulos" e linhas fechadas.

## Riscos

1. **Página rala.** É o maior; a conferência acima existe por isso. 2. **Repetir a Semana:** a manchete é parente da atual; o ganho está na lista. 3. **Dia da marcação** lido como dia da execução. 4. **Virar cobrança** se alguém acrescentar "de quantas". Um teste deve recusar "de N" na manchete.

**Personas, simulação minha sobre as capturas, não aprovação:** P02 Caio gostaria de reler o que fez, mas talvez não ache o botão antes de concluir a revisão. P10 Ivo perguntaria por que não há livro nem jogo, já que a tela Salas mostra os dois. Verificar com uma pessoa real.

## Fase G: contrato mínimo por dia (não implementar agora)

`GET /api/hub/days?from=2026-10-19&to=2026-10-25`, com o leitor ou perfil que cada sala já exige. Mesmas travas de hoje: endereço local, sem cookies, 64 KiB, tempo curto.

- **Envelope:** versão, sala, `generated_at`, fuso, `complete`, `truncated`.
- **Fato:** `id`, `date` (dia civil), `kind` (livro, jogo, filme, episódio), `event` (avançou, terminou, visto), `title`, `path`, `minutes` opcional, `quality` (medido ou estimado). Sem nota, resenha, sinopse ou anotação.
- **Já há base:** `play_session` no Gaming (`app/db.py:178`), `progress_snapshots` e `finished_at` no Reading (`app/db.py:175`), diário por data no Watch (`app/domain_plans.py:35`).
- **Atenção:** `steam_delta` junta tudo o que foi jogado entre duas leituras. Deve vir como estimado e sem dia certo.
- **Decidir antes:** com a sala fechada, dizer que os dias dela faltam (como no protótipo) ou guardar a última resposta, o que pede migração. Prefiro começar sem guardar.
