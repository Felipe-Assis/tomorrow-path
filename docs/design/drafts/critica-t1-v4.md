# Crítica T1 v4: Hoje, Mês e Ajustes, e o kit desta onda

Worker T1, iteração 4, 25/10/2026. Brief `docs/orquestracao/briefs/it4-telas.md`, parte T1. Base:
`contexto-comum.md`, `docs/plan/06-decisoes-pendentes.md` (decisões 9, 13, 14, 15 e 20),
`dados-do-dia.md` ("Iteração 4"), `02-voz-e-tom.md` §6 (regras, termos proibidos e a tabela 6.4),
`01-plataforma-de-marca.md` §5, MASTER e ui-kit. Nada foi commitado.

## Resumo

1. As sete telas da T1 seguem a tabela 6.4 da V2: manchete, rótulo, subtítulo e próximo passo
   reescritos, sem dois-pontos, sem ponto e vírgula e sem termo interno. O resto da tela passou pelas
   mesmas regras (folga → margem, Rituais → Horários, "esperando", horas "8h" → "08:00").
2. Dados da Iteração 4: céu do **Rio de Janeiro** pelo `ceu.js` (nasce 05:13, põe 18:01), conta de
   luz no lugar do IPVA, Nubank, Inter e Banco do Brasil em Ajustes, OKX entre as integrações.
3. Decisões do dono: **13** (Encerramento com a leitura das 22:00, 22°, ícone de noite novo),
   **14** (a demonstração do céu saiu do palco e foi para Ajustes › Sobre), **15** (no celular, o
   próximo passo vem logo depois da manchete, pelo kit, em todas as telas).
4. Kit: atalhos **1 a 4** no `ui-kit.js`, grupo dos períodos sem o título "Rituais", termos trocados
   no MASTER e no ui-kit (etapa, margem, marca, Horários), tudo documentado no MASTER.
5. Conferido no Chromium: 84 combinações (7 telas × 6 larguras × 2 temas) sem erro de console, sem
   requisição externa, sem rolagem horizontal, 1 `h1` e 1 primário; 29 checagens de interação ok.
6. Ficam para o coordenador: a T2 copiar a casca nova e marcar `data-next-first` onde o próximo
   passo é aninhado, o SVG do `i-clima-noite` em `assets/icons/`, e a frase de marca no kit.

## 1. Antes → depois, tela por tela

As linhas da tabela 6.4 entraram como estão. Onde a V2 não escreveu, a coluna "Por quê" diz a regra.

| Tela | Camada | Antes | Depois | Por quê |
|---|---|---|---|---|
| Hoje | próximo passo | "Depois, 1 h 15 livre: cabem IPVA e orçamento." | "Depois ficam 1 h 15 livres para a conta de luz e o orçamento." | 6.4 |
| Hoje | depois do encaixe | "Depois, IPVA às 09:45 e orçamento às 10:05; 30 min livres até o almoço." | "Depois vêm a conta de luz às 09:45 e o orçamento às 10:05. Sobram 30 min até o almoço." | sem ponto e vírgula |
| Hoje | tarefa, bloco e dica | Pagar IPVA | Pagar a conta de luz (dica com R$ 286,40); bloco "Conta de luz" | dados do dia |
| Hoje | dica da sobra | Folga de 30% | Margem de 30% | 6.3 |
| Hoje | dicas da agenda | "Fora da janela das 8h às 18h: não conta na sobra" | "Fora da janela das 08:00 às 18:00, não conta na sobra" | §4 e 6.1 |
| Hoje | meta de livros | esperado 20; "até 1 livro de diferença" | esperado 19,5; "até 1 livro atrás ainda conta como no ritmo" | dados do dia (correção) e 6.3 |
| Hoje | apoio | Fatura | Fatura do Nubank | o nome da coisa |
| Captura | fila | "2 itens esperando o PC" | "2 itens guardados para ir ao PC"; o aviso diz "vão para o PC quando a conexão voltar" | 6.1, tarefa com sentimento |
| Encerramento | manchete | "Ficaram 2 tarefas; a agenda de amanhã está vazia." | "Ficaram 2 tarefas, e amanhã a agenda está vazia." | 6.4 |
| Encerramento | subtítulo | Feito 1 de 3 · Hábitos 1 de 2 | Conta de luz paga · Caminhada feita · Leitura sem registro (os dois primeiros abrem dica e folha) | 6.4; depois de encerrar: "… · 2 tarefas levadas" |
| Encerramento | rótulo | Céu limpo · 24°, ícone de sol | Céu limpo · 22°, ícone de noite, "leitura das 22:00" na dica e no `aria-label` | decisão 13 |
| Encerramento | próximo passo | "Pagar IPVA foi feita." | "A conta de luz foi paga às 10:02." | 6.4 |
| Calendário | manchete | "O maior gasto do mês vem hoje: o conserto." | "Hoje tem o conserto do carro, R$ 780,00." | 6.4 |
| Calendário | manchetes das outras camadas | "Quarta, 21: a agenda ficou cheia." · "Segunda, 5: 5 coisas feitas." | "A agenda mais cheia foi a de quarta, 21." · "Na segunda, dia 5, foram 5 coisas feitas." · "O dia mais cheio de outubro foi quarta, 21." | regra 10: cada versão passa pelo teste |
| Calendário | subtítulo (novo) | — | Saídas até ontem R$ 9.870,35 · Fatura do Nubank fecha em 28/10 · Importado, 4 para revisar | 6.4 |
| Calendário | próximo passo | "Fatura fecha em 28/10." / "Importado, 4 para revisar" | "Fatura fecha em 28/10, com R$ 4.312,80 até agora." / "Antes de fechar, faltam 4 lançamentos de outubro para revisar." | 6.4; a linha de baixo não repete o subtítulo |
| Calendário | legenda e dias | "marcos destacados na grade", "Escala e marcos", coluna "Marcos", "IPVA a pagar", "venceu: paga", "feriado: finados" | "dias com esta marca em destaque", "Escala e marcas", "Marcas", "Conta de luz a pagar · R$ 286,40…", "venceu e foi paga", "feriado de Finados" | 6.3 e dados do dia |
| Fechamento | manchete | "Outubro cabe, menos restaurantes." | "Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite." | 6.4 |
| Fechamento | subtítulo (novo) | — | Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, 4 para revisar (o último item acompanha a revisão) | 6.4 |
| Fechamento | próximo passo | "Próximo passo" | "Faltam 4 lançamentos para revisar, depois fechar outubro"; muda para "Falta 1…", "Tudo revisado, falta fechar outubro" e "Outubro está fechado" | 6.4 e regra 10 |
| Fechamento | apoio | "Pagamento da fatura é transferência: não entra…" | "O pagamento da fatura do Nubank é uma transferência e não entra…" | 6.1 |
| Importação | manchete | "4 lançamentos lidos; 1 valor para conferir." | "4 lançamentos lidos e 1 valor para conferir." | 6.4 |
| Importação | subtítulo (novo) | — | Fatura do Nubank · fecha 28/10 · total lido R$ 309,42 | 6.4 |
| Importação | arquivo e destino | fatura-outubro-2026.pdf · Cartão principal | fatura-nubank-outubro-2026.pdf · cartão Nubank; destino com Cartão Nubank, Cartão Inter, Conta Nubank | dados do dia |
| Importação | próximo passo | "Total lido R$ 309,42" | "Vão para outubro, no cartão Nubank." | o total já está no subtítulo |
| Ajustes | manchete | "Uma conexão pede atenção: o Itaú." | "O Banco do Brasil não atualiza desde 20/10." | 6.4 |
| Ajustes | subtítulo | Conectadas 3 · Salas 1 de 2 abertas · Com erro 1 · Não conectadas 1 | Nubank e Inter atualizados hoje · Google Agenda sincronizada às 08:38 · Reading Room aberta, Gaming Room fechada | 6.4; os três itens abrem dica e folha e mudam com o estado (Google sem conexão, sala consultando) |
| Ajustes | próximo passo | Meu Pluggy · Itaú · "O Itaú não atualiza desde 20/10" | Meu Pluggy · Banco do Brasil · "Reconectar o Banco do Brasil no Meu Pluggy" | 6.4 |
| Ajustes | seções | Rituais · Folga · São Paulo, SP (05:26 e 18:15) | **Horários** · **Margem do dia** 20%, 30% ou 40% · **Rio de Janeiro, RJ** (05:13 e 18:01) | 6.3 e dados do dia |
| Ajustes | Meu Pluggy | Itaú (erro) e Nubank, 2 de 5 | Banco do Brasil (parou em 20/10), Nubank e Inter (conta e cartão), 3 de 5; a pílula do mapa diz "Parou em 20/10", não "Erro no Itaú" | dados do dia e 6.3 |
| Ajustes | integrações | — | **OKX**: por arquivo, sem chave de API, último arquivo 18/10; no mapa fica em "Neste PC"; em Privacidade, "Nada sai" | brief T1 |
| Ajustes | Sobre | "Um caminho que cabe." · atalhos `[`, Ctrl+Z, Esc | "Você traça o caminho." · **Demonstração do céu** · atalho `1`–`4` na tabela | `01` §5 e decisão 14 |

Rótulos que já passavam ficaram iguais (Hoje, Encerramento no texto, Mês, Ajustes). A Captura repete
o Hoje atrás da folha, com as mesmas trocas.

## 2. Decisões do dono aplicadas

**13, clima das 22:00 no Encerramento.** O selo do rótulo diz "Céu limpo · 22°" com o ícone novo
`i-clima-noite` (lua com uma estrela; o `i-lua` já é "Noite" e "dormir", então um terceiro uso
confundiria). A dica e o `aria-label` dizem "leitura das 22:00". A temperatura de 22° é invenção
plausível para uma noite de outubro no Rio e foi registrada em `dados-do-dia.md`.

**14, demonstração do céu em Ajustes › Sobre.** Os controles (hora, tempo, "Passar o dia") saíram
do pé do palco do Hoje, da Captura e do Encerramento. Em Sobre ficam a hora, o tempo e dois links:
"Ver no Hoje" (`hoje.html?h=18:25&clima=chuva`) e "Passar o dia no Hoje" (`?passar=1`, escondido com
movimento reduzido). O Hoje, quando abre com esses parâmetros, mostra um aviso curto no pé do palco
("Demonstração do céu às 18:25, chuva. A sobra e a agenda continuam as das 08:40.") com "Voltar ao
relógio". A lista "Céu de hoje" aponta para Ajustes › Sobre.

**15, celular: próximo passo depois da manchete.** Feito no kit, para valer em todas as telas sem
cópia: até 719 px o `ui-kit.js` move o `.next-step` (filho direto de `.page`) para logo depois da
`.headline`, no DOM, para o Tab e o leitor de tela seguirem a vista; a partir de 720 px ele volta.
Onde o próximo passo está dentro de outro bloco (Encerramento, Calendário, Fechamento), a tela marca
`data-next-first`; `data-next-stay` é a saída para quem precisar do contrário. Conferido: 320 e 390
dão manchete → próximo passo → palco nas sete telas; 1024 devolve.

## 3. Kit (dona nesta onda)

| Arquivo | Mudança |
|---|---|
| `ui-kit.js` | atalhos `1` a `4` (Hoje, Semana, Mês, Ano): sem modificador, fora de campo de texto, sem diálogo aberto, desligáveis pelo mesmo "Atalho de uma tecla"; valem em qualquer largura; na tela atual não fazem nada; levam o `?theme=`. Sem `aria-keyshortcuts` na casca, usam o enésimo link do primeiro grupo, então as telas da T2 já respondem (conferido em Metas). Próximo passo no celular (decisão 15) |
| `ui-kit.css` | espaço do título que saiu (`.app-nav__brand + .app-nav__list`, também no trilho); teclas escritas somem com `:root[data-keys="off"]` |
| `ui-kit.html` | casca com `<ul aria-label="Períodos">`, `aria-keyshortcuts` e `<kbd class="app-nav__kbd">` nos quatro links; barra inferior "Períodos"; tabela de teclado; `i-clima-noite`; termos (etapa, margem, marcas, Horários, "Última abertura em 18/10" no lugar de "Modo Volta"); exemplos com Rio, Banco do Brasil e conta de luz |
| `MASTER.md` | nota da iteração 4 no topo; §5.1 (rótulos "Períodos", atalhos `1`–`4`, linhas da marcação conferidas em 25/10); §5.2 regra 2 (decisão 15); §5.3 teclado; termos na tabela de componentes (margem, etapas, marca); pendências 10.3 e 11.1 atualizadas com as decisões 9 e 12 a 14 |

"Ritual" continua como palavra de documento no MASTER e no kit (é o vocabulário da arquitetura);
saiu só do que aparece na tela ou no leitor de tela.

## 4. Conferência

Servidor local em 127.0.0.1:8811 e Chromium do Playwright 1.63, com movimento reduzido.

| O quê | Resultado |
|---|---|
| 7 telas × 320, 390, 768, 1024, 1440, 1920 × Dia e Noite | 84 de 84: 0 erro ou aviso de console, 0 requisição fora do servidor, 0 resposta ≥ 400, `scrollWidth` = janela, 0 `<use>` sem símbolo, 1 `h1`, 1 primário visível |
| Ordem no celular | 320 e 390: manchete → próximo passo → palco nas sete; a partir de 768, palco antes |
| Interações (29) | teclas 1–4 (com tema, em campo, desligadas, na própria tela, em tela da T2); demonstração de Ajustes → Hoje; céu do Rio (05:13 e 18:01); encaixe; Encerramento (ícone de noite, encerrar, Ctrl+Z); revisão no Fechamento até "Tudo revisado"; subtítulo de Ajustes com Google desconectado e Gaming Room consultando; margem de 40% muda o Livre; próximo passo sobe a 390 e volta a 1024; 4 teclas no kit. Todas ok |
| Telas da T2 com o kit novo (390 e 1440) | sem erro, sem rolagem; Metas, Ano e Volta já sobem o próximo passo; Semana e Salas não (ver §6) |
| `ui-kit.html` a 390 e 1440, Dia e Noite | sem erro, sem rolagem |

Uma checagem falhou na primeira rodada e era do teste: eu esperava 05:12 para o nascer do sol (hora
truncada), e a tela arredonda para 05:13. Ajustes dizia 05:12 e foi corrigido para bater com o Hoje.

## 5. Capturas

Janela de 1440 × 900 para o padrão, `-noite` e `-detalhe`; 1920, 1024 e 768 × 900; 390 × 844.

| Tela | Detalhe |
|---|---|
| `hoje` | encaixe feito, dica da conta de luz |
| `hoje-captura-celular` | tarefa guardada, com o aviso |
| `hoje-encerramento` | dia encerrado, aviso com desfazer |
| `mes-calendario` | dica do sábado 24 |
| `mes-fechamento` | folha de revisão aberta |
| `mes-importacao` | IOF conferido, próximo passo visível |
| `ajustes` | Sobre, com a frase de marca e a demonstração do céu |

Refeitas também, porque mostravam o texto antigo: `hoje-previa`, `hoje-teclado`,
`hoje-barra-direita-oculta`, `hoje-390-folha`, `hoje-demo-1825` e `hoje-demo-1200-chuva` (agora
abertas pela URL, com o aviso de demonstração) e `hoje-encerramento-390-aviso`. `hoje-detalhe.png`
mostra a dica com "Pagar a conta de luz".

Uma mudança de layout pequena: no Hoje e na Captura, a classe da tarefa desce para a linha de baixo
até 1799 px (era 1399), porque "Pagar a conta de luz" quebrava em três linhas na coluna de 1440.

## 6. O que fica para o coordenador

| Item | Para quem |
|---|---|
| Copiar a casca nova nas telas da T2, D4 e D5 (lista sem o título "Rituais", `aria-label="Períodos"`, `aria-keyshortcuts` e `<kbd>` nos links; barra inferior "Períodos"). Os atalhos já funcionam sem isso; a tecla escrita e o nome falado não | T2, D4, D5 (avisei o coordenador durante a tarefa) |
| Semana e Salas têm o próximo passo dentro de outro bloco: marcar `data-next-first` para a decisão 15 valer (Salas não tem próximo passo com primário, decisão 19; avaliar se sobe) | T2 |
| `i-clima-noite` só existe como `<symbol>` no Encerramento e no `ui-kit.html`; falta o SVG em `assets/icons/` e a linha no catálogo | iconografia |
| A frase "Você traça o caminho." entrou em Ajustes › Sobre, que não está na lista de "a propagar quando o dono aprovar" de `01` §5. A `.kit-splash` do ui-kit ficou com a frase antiga, como aquela lista manda. Se o dono não aprovar, Ajustes volta para a frase antiga | dono |
| O símbolo `i-capacidade-folga` mantém o nome (arquivo `capacidade-folga.svg`); só o texto da tela trocou | iconografia, se quiser renomear |
| Dados novos acrescentados em `dados-do-dia.md`, na tabela "Iteração 4": céu do Rio (05:13 e 18:01), clima das 08:40 e das 22:00, OKX em Ajustes | registro |
| Na Importação, no celular, o próximo passo (escondido até conferir o IOF) aparece acima da prévia quando surge. Segue a decisão 15, mas a pessoa confere embaixo e o retorno aparece em cima | dono, se incomodar |

Temporários: scripts e arquivos de apoio ficaram em `docs/design/drafts/tmp-t1/`, apagada no fim da
tarefa (ou, se a política bloquear, pedido ao coordenador). O servidor local foi encerrado.
