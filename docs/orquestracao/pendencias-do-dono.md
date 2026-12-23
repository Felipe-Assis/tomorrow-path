# Pendências do dono

Conferido em 23/11/2026 contra as telas e os comandos atuais. O que falta no plano depende de um passo seu. Cada item diz o que fazer, onde está explicado e o que ele destrava. Quando um item estiver pronto, avise e a execução retoma daquele ponto (plano `docs/superpowers/plans/2026-10-28-orquestracao-restante.md`, Task 29).

## Destravam pacotes de código

Desde 03/11/2026, a amostra da fatura Inter foi fornecida e destravou o leitor local desse layout. Para esse cartão o arquivo disponível é PDF. A pendência T-1 continua para outros bancos/layouts e perfis; não bloqueia mais o início do suporte ao Inter. Plano e acompanhamento: `docs/superpowers/plans/2026-11-03-fatura-inter-pdf.md`.

| # | Passo | Onde está explicado | Destrava |
|---|---|---|---|
| 1 | Opcional desde 02/11/2026: os extratos CSV e XLSX de qualquer banco já entram pelo mapeamento de colunas (Mês › Importação). Pôr os extratos de Inter, BB e Nubank em `C:\Users\Felipe\Documents\Extratos` só serve para criar perfis prontos e fixtures de teste; um script local lê só a estrutura. | `docs/plan/09-fase-menos-1.md`, `docs/research/15-extratos-do-dono.md` | 0.2 e os perfis prontos da 1.4; a 1.5 (PDF de fatura) e a conferência do OFX com arquivo real |
| 2 | Criar o projeto no Google Cloud e o cliente OAuth desktop, conectar em Ajustes › Google Agenda e conferir eventos, blocos de tempo e tarefas. | `docs/plan/04-integracoes.md` §1.2; guia do usuário, Google Agenda | Conferência real da 2.1, V-2 e X-6, já implementadas com API simulada. |
| 3 | Instalar o Tailscale no PC e no celular, dar um nome neutro à máquina, ligar o HTTPS e conferir o Host recebido pelo Serve. Preencher `TOMORROW_PATH_ALLOWED_HOSTS` e `TOMORROW_PATH_TAILSCALE_OWNER`. | `docs/dev/celular.md`, `docs/plan/04-integracoes.md` §4.2 a §4.4 | Conferência real da base 1.11 e da 2.6 (telas do celular e fila offline). Widget e bot continuam adiados por escopo; instalar Tailscale não os entrega. |

## Verificações com as suas chaves e arquivos reais

O código já está pronto e testado com dados fictícios. Esses passos conferem o formato real.

| # | Passo | Onde |
|---|---|---|
| 4 | Digitar em Ajustes › OKX a chave da OKX (só leitura) e apagar as linhas da OKX do `.env` | Ajustes › OKX; `docs/guia-do-usuario.md` |
| 5 | Digitar em Ajustes › Cotações a chave do Tiingo (e, se quiser, ligar a PTAX e o CDI e inflação) | Ajustes › Cotações |
| 6 | Importar um extrato mensal da DriveWealth e conferir o dividendo líquido | Dinheiro › Importar |
| 7 | Importar a Movimentação e a Negociação anuais da B3 | Dinheiro › Importar |
| 8 | Se quiser, ligar o Meu Pluggy (Client ID e Secret) e conferir o sinal das compras no cartão | Ajustes › Meu Pluggy |
| 9 | Se quiser, ligar o Last.fm (chave e usuário) | Ajustes › Last.fm |
| 10 | Montar o Gadgetbridge e o Syncthing no celular e no PC, e conferir sono, passos e frequência de repouso | `docs/guia-do-usuario.md`; Ajustes › Pulseira |
| 11 | Entrar na conta do Claude da automação e registrar a tarefa no Agendador do Windows (o comando está pronto em Ajustes) | `docs/dev/automacao.md`; Ajustes › Revisão agendada |
| 12 | Se quiser a sugestão de categoria, apontar um modelo local nas variáveis `TOMORROW_PATH_LOCAL_LLM_URL` (endereço neste PC) e `TOMORROW_PATH_LOCAL_LLM_MODEL` (nome do modelo) e reiniciar o app. A tela só mostra se está ligado | Ajustes › Sugestão de categoria |
| 13 | Exportar uma lista do Trakt e conferir o cabeçalho (o formato foi deduzido) | Salas › lista |
| 14 | Para ativar a sugestão de formato da OpenAI, guardar a chave e ligar em Ajustes › IA (OpenAI). A avaliação que vinha antes de ligar já passou em 19/11 (veja "Uso real"). Só repita `uv run python -m scripts.ai_eval_mapping --model <modelo>` se o modelo, o prompt ou o mascaramento mudarem: o teste faz uma chamada por layout (seis atualmente), pode consumir créditos e pede 100% em data, valor, sinal e leitura local. | [ADR-13](../adr/13-ia-remota-openai-para-formato-de-arquivo.md) e [guia do usuário](../guia-do-usuario.md) |
| 15 | Confirmar visualmente que o banner do Windows aparece com a janela escondida e que seu clique abre o app. O smoke e Ctrl+Alt+T com outro app em foco já passaram em 08/11 com dados sintéticos; o disparo do aviso foi observado, mas a exibição do toast não foi comprovada. | `docs/reviews/2026-11-08-desktop-smoke.md` |

## Repositórios irmãos e atualização

| # | Passo | Onde |
|---|---|---|
| 16 | Dar o push (ou o merge, se preferir revisar antes) do `GET /api/hub/summary` nos dois apps irmãos. As duas mudanças (S-1, no Gaming Room, e S-2, no Reading Room) já estão no `main` local de cada repositório, sem push. Sem isso, o resumo das salas só existe na sua máquina. | `docs/orquestracao/progresso.md` (S-1 e S-2); repositórios `gaming-room` e `reading-room` (o checkout em `stacks/librarian/webapp` é o mesmo projeto). Em 23/11 o `main` local do `reading-room` seguia à frente do remoto |
| 17 | Depois de atualizar o TomorrowPath, pode ser preciso **um** recarregamento forçado (Ctrl+F5) no navegador e no app desktop. O cache antigo pode segurar a tela de um build anterior; a correção da rodada de 09/11 (K-4) evita isso daqui para frente, mas não limpa o que já está guardado. | `docs/superpowers/specs/2026-11-09-auditoria-correcoes-e-journal.md` (K-4) |
| 18 | Completar o aceite do instalador 0.4.0, com as seis salas, numa conta Windows descartável, com a rede desligada: atalhos do menu Iniciar, registro, atualização por cima da 0.1.0 e da 0.2.0, desinstalação, tempo de abertura e memória. Neste PC não havia Sandbox nem VM para isso. | `docs/reviews/2026-11-20-instalador-familia.md`; `desktop/README.md` (teste de fumaça) |

## Perguntas sem resposta

Nenhuma bloqueia código. A lista fica em `docs/plan/06-decisoes-pendentes.md`, seção "Ainda em aberto, menores":
cinco perguntas do banco de ideias, quatro de finanças no Brasil, duas sobre a conta do Claude (só se o plano B
for usado) e a retrospectiva do ano (Relógio do ano e "Doze coisas"), que ficou fora da rodada de 23/11 até você
responder.

## Decisões da rodada de 22/12/2026

Os estudos estão em `docs/brainstorm/2026-12-22/`. Nenhuma decisão trava o que já funciona.

| # | Decisão ou passo | O que destrava |
|---|---|---|
| 20 | Dizer em quantas das últimas quatro semanas houve cinco tarefas concluídas ou mais. Com três ou quatro, vale fazer. | Edição da semana (`edicao-da-semana.html`) |
| 21 | Retirar ou manter a aba Relações do Gaming, agora que há Mapa e Vizinhos. | Limpeza da navegação |
| 22 | Criar a chave gratuita do TMDB e digitá-la na sala, sem enviá-la a um agente. | Cartazes de filmes no Watch |
| 23 | Escolher um contato público para o Wikidata, que pede um no cabeçalho dos pedidos. | Ligação de filmes por identificador |
| 24 | Comparar o palpite de fôlego e clima com 50 jogos conhecidos: fôlego certo em 40, um dos climas em 35. | Ajuste da tabela do Gaming |
| 25 | Conferir 20 sugestões de Parecidos no Reading; 14 boas ou mais confirmam a regra. | Uso de sinopses em dois idiomas |
| 26 | Gerar a primeira imagem real no Content e comparar o valor cobrado com o estimado. Definir um limite mensal no painel da OpenAI. | Confirmação do fundo por IA |

## Lista de termos privados

| # | Passo | Onde |
|---|---|---|
| 19 | Criar um arquivo de texto fora do repositório com um termo por linha (nomes, apelidos, números que nunca podem aparecer em fixture ou documento) e apontar `TOMORROW_PATH_TERMOS_PROIBIDOS` para ele. Sem isso, o gate pula essa parte do teste de privacidade com aviso. Nenhum agente cria nem lê essa lista. | `docs/plan/08-gate-e-verificacao.md` §4 |

## Uso real

Em 19/11/2026, a avaliação do item 14 passou com `gpt-6-luna` nos seis layouts
sintéticos, incluindo um cartão internacional. Todos os campos e a leitura local acertaram 6/6. A avaliação usou o
arquivo local de desenvolvimento. A ativação continua a cargo do dono em Ajustes.
Repita o teste se mudar o modelo, o esforço de raciocínio, o prompt ou o mascaramento.

Opcional, para gastar menos: o pedido usa o esforço padrão do `gpt-6-luna`, `medium`, que é o da avaliação aprovada.
A OpenAI indica `low` para extração (conferido em 22/12/2026). Para trocar, inclua `"reasoning_effort": "low"` no pedido
de `app/services/ai/openai_client.py` e rode a avaliação, que faz seis chamadas pagas. Só mantenha a troca se ela passar.

Os releases (1.12, 2.8, 3.8 e V-12) pedem o gate verde duas vezes e uso de verdade: o primeiro fechamento do mês cronometrado e uma semana de uso, conforme o critério de cada marco. Confira as contas e os dados necessários ao marco; não é preciso ativar todas as integrações opcionais desta lista. As chaves opcionais não bloqueiam o uso local.
