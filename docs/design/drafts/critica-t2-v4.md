# Crítica T2 v4 — Semana, Metas, Detalhe da meta, Ano, Prateleira, Salas e Volta (iteração 4)

Worker T2, 25/10/2026. Brief: `docs/orquestracao/briefs/it4-telas.md`, parte T2. Base: `02-voz-e-tom.md`
§6 (regras e tabela antes → depois da V2), `01-plataforma-de-marca.md` §5 (frase de marca), decisões 9,
17 e 20 de `06-decisoes-pendentes.md`, "Iteração 4" de `dados-do-dia.md`, MASTER §5.2 e §5.4 e o kit
da T1 (casca nova). Telas em `docs/design/drafts/`: `semana.html`, `metas.html`, `metas-detalhe.html`,
`ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html`. Nada foi commitado; o kit não mudou.

## Resumo

1. As **sete telas** receberam a tabela 6.4 da V2 (rótulo, manchete, subtítulo, título do próximo
   passo) e as regras 6.2 e 6.3 no resto da tela: sem "marco", "modo", "folga", "coube", "Rituais"
   nem ponto e vírgula em texto que se lê.
2. **Volta** (decisão 17): o palco é o **céu vivo do kit**, o mesmo do Hoje, calculado para o Rio de
   Janeiro às 08:40. As três tarefas que ficaram foram para o próximo passo empilhado, os números de
   "enquanto o app ficou fechado" para o apoio. Tudo o que respondia antes continua respondendo.
3. **Ano**: segmentado **Meses · Dias · Dinheiro · Prateleira** com `ano.html`, `ano-dias.html`,
   `ano-dinheiro.html` e `ano-prateleira.html` (combinado com a D5, que copiou o cabeçalho final às
   01:41); IPVA em três parcelas e IPTU do Rio de janeiro a março; abril sem IPVA; capa com
   "Você traça o caminho." (V2, a aprovar pelo dono).
4. **Casca da T1**: grupo dos períodos sem título ("Períodos" no `aria-label`), teclas 1 a 4 escritas
   nos links e nos `aria-keyshortcuts`, barra inferior "Períodos". O `ui-kit.js` já põe o próximo
   passo logo depois da manchete até 719 px (decisão 15) e aceita as teclas 1 a 4 (decisão 9).
5. Corrigido de passagem: três tabelas ("Ver em tabela" de Semana, Metas e Mês a mês do Ano) alargavam
   a página no celular quando abertas. Agora rolam dentro do contêiner.
6. Conferido no Chromium: 7 telas × 6 larguras (320 a 1920) × Dia e Noite, sem erro de console, sem
   requisição externa, sem rolagem horizontal (também com todos os `details` abertos), sem `<use>`
   sem símbolo, um `h1` e no máximo um primário por tela. Roteiro de 39 passos de teclado, ponteiro e
   toque, todos ok.
7. Fica para o coordenador: dados novos para `dados-do-dia.md` (seção 6), a frase de marca na capa do
   Ano e dois detalhes do kit (seção 7).

## 1. Entregas

| Tela | HTML | PNG (`docs/design/drafts/`) |
|---|---|---|
| Semana | `semana.html` | `semana.png` (1440), `-noite`, `-1920`, `-1024`, `-768`, `-390`, `-detalhe` (dica da quarta), `-folha-390` (folha da quarta no celular) |
| Metas | `metas.html` | os seis, `-detalhe` (dica do RPG), `-dica` (dica do "12 h" da linha de apoio), `-aviso` (depois de "Ajustar 2 h", com o desfazer), `-folha-390` |
| Detalhe da meta | `metas-detalhe.html` | os seis, `-detalhe` (dica de "hoje"), `-folha-390` |
| Ano, Meses | `ano.html` | os seis, `-detalhe` (dica do FF VI), `-folha`, `-390-folha` |
| Ano, Prateleira | `ano-prateleira.html` | os seis, `-detalhe` (dica da lombada "Duna") |
| Salas | `salas.html` | os seis, `-detalhe` (dica do progresso do Reading Room) |
| Hoje, Volta | `modo-volta.html` | os seis, `-detalhe` (dica da tarefa), `-aviso` (depois de "Começar só com hoje") |

Capturas com `prefers-reduced-motion: reduce`; `?theme=dark` abre a Noite; `?open=<id>` abre uma folha
(do kit). De 768 a 1920 a captura é a página inteira; a 390 é o primeiro quadro (844 px), porque na
página inteira a barra inferior fixa aparecia no meio da imagem. `semana-entrada.png` (quadro da
animação de entrada da v3, com o texto antigo) foi apagado; não há como refazê-lo com movimento reduzido.

## 2. O que mudou, tela por tela

"Igual" quer dizer que a tabela 6.4 já dava o texto como aprovado.

| Tela | Camada | Agora | Nota |
|---|---|---|---|
| Semana | manchete | 13 tarefas feitas até agora. Restaurantes passou do limite. | sem trocadilho, sem itálico |
| | subtítulo | 25 h 40 planejadas · R$ 842,23 de saídas · domingo livre | o "25 h 40" continua gatilho da dica "Planejado na semana" |
| | próximo passo | Restaurantes passou do limite em R$ 212,40 · "R$ 812,40 de R$ 600,00 até agora. Mudar o limite ou segurar novembro?" | |
| | resto | dica do sono: "até 30 min depois ainda conta" e "Margem ± 30 min"; "Ajustes › Horários"; "Metas pedem 12 h por semana e sobram 10 h para elas." | "folga" e ponto e vírgula saíram |
| Metas | manchete | Cabem no dinheiro, mas faltam 2 h por semana. → Agora cabem todas, no dinheiro e no tempo. | as duas versões, antes e depois do ajuste |
| | subtítulo | Pedem 12 h por semana · 10 h livres para metas | |
| | próximo passo | Faltam 2 h por semana → Agora tudo cabe; "Com 4 h para o RPG, tudo cabe. Ele leva 15 semanas em vez de 10." | |
| | resto | "Pedem R$ 1.490 por mês. A sobra do mês até agora é R$ 2.529,65."; dicas e folha dos livros: "Conta como no ritmo: de 18,5 a 20,5" e "Até 1 livro de diferença ainda conta." | |
| Detalhe | manchete | Faltam 5 livros para 10 semanas, no ritmo. | |
| | subtítulo | 19 de 24 · até 31/12 · cerca de 4 h por semana | |
| | resto | "marco" → **etapa** em dicas, folhas, legenda, tabela, seção "Etapas" e `aria-label`; "folga" → "conta como no ritmo, até 1 livro para cada lado"; títulos sem dois-pontos ("19 livros hoje, 24/10", "Horizonte de 24 livros") | o próximo passo "Grande Sertão: Veredas, 62%" é igual (os dois-pontos são do título) |
| Ano | manchete | 19 livros lidos e R$ 7.200 guardados. Faltam 68 dias. | |
| | subtítulo | Sobra do ano R$ 24.731 · japonês atrás do ritmo | |
| | segmentado | Meses · Dias · Dinheiro · Prateleira | links finais; selo "protótipo" saiu |
| | capa | "Você traça o caminho." | V2 §5; o dono ainda não aprovou (seção 7) |
| | resto | "marco" → "acontecimento" (legenda, descrições, `aria-label`) e "Aconteceu" (dicas e tabela); "modo viagem" → "em viagem"; IPVA e IPTU do RJ (seção 3); notas dos números sem ponto e vírgula; sono: "até 30 min depois ainda conta" e "Ajustes › Horários" | |
| Prateleira | rótulo | Ano · 1º de janeiro a 24 de outubro de 2026 | "modo Prateleira" saiu; a aba marcada já diz |
| | manchete | Já são 19 livros, 4 filmes e 2 jogos. | |
| | subtítulo | Salvador em julho · reserva de R$ 10.000 feita · última parcela do sofá · violão pausado | |
| | próximo passo | Grande Sertão: Veredas em 62% e Silksong em 18 h. | |
| | resto | "Tudo em lista" · "O que aconteceu em 2026"; coluna Tipo: parcela, meta concluída, hábito pausado; folha genérica "Detalhe" | |
| Salas | manchete | Lendo Grande Sertão e jogando Silksong. | |
| | subtítulo | Reading Room aberta · Gaming Room fechada, última consulta ontem às 22:10 | |
| | resto | a porta fechada diz só "última consulta ontem às 22:10", como a aberta diz "última consulta hoje às 08:12" | |
| Volta | rótulo | Hoje · sábado, 24 de outubro · 08:40 · última abertura em 18/10 · [Céu limpo · 24°] | hora e selo de clima entraram porque o palco agora é o céu (6.2, rótulo, regra 1: o Volta é o Hoje) |
| | manchete | Ficaram 3 tarefas de dias anteriores. Nada se perdeu. | o script reconta: "Ficou 1 tarefa…", "Tudo resolvido. Nada se perdeu." |
| | subtítulo | Marcar dentista · Revisar a proposta · Ligar para a tia | os nomes das abertas; "Nenhuma tarefa de dias anteriores ficou aberta" quando zera |
| | próximo passo | Começar só com hoje ou revisar as 3? · "Leva as 3 para Deixadas de lado, com a data. Dá para trazer de volta." | |
| | resto | "Pagar a conta de luz · 20 min · vence 30/10"; "margem de 30%"; "Fatura do Nubank"; "Ir para o Hoje" (era "Ver o Hoje sem o modo") | |

## 3. Volta com o céu vivo (decisão 17)

| Bloco | O que é | Por quê |
|---|---|---|
| Palco | `.stage__frame--art.live-sky` copiado do `ui-kit.html` (seção CÉU VIVO), com `data-lat="-22.9068" data-lng="-43.1729"`, `data-city="Rio de Janeiro"`, 08:40, céu limpo; escala das 05 à 01 (`--h0:5; --hours:20`), acordar 07:30 e dormir 00:30, janela 08–18; os quatro compromissos do dia (caminhada, almoço, conserto do carro e o jogo fora da janela), cada um com dica, folha genérica (`s-detalhe`) e setas | o Volta é o Hoje de quem abriu depois de dias; o dia de hoje é o mesmo, então o céu e a linha do dia são os mesmos. `ceu.js` entra antes do `ui-kit.js`; a tela só escreve a hora do rótulo, a dica do selo e a lista "Céu de hoje" |
| Próximo passo | `next-step--stacked`: a linha "3 tarefas ficaram abertas enquanto o app ficou fechado", os três chips (dica, Enter e toque abrem a folha com "Fazer hoje" e "Deixar de lado"), a pergunta e os dois botões | MASTER §5.2, regra 3: passo com conteúdo é empilhado (como as tarefas do Encerramento). O que ficou é a decisão do Volta, então mora no cartão da decisão |
| Apoio | "Enquanto o app ficou fechado" (fatura fecha em 4 dias, força da caminhada 72%, Grande Sertão 62%), "Tarefas de hoje" (Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18 e as três tarefas; "Fazer hoje" acrescenta a tarefa aqui) e Dinheiro | a agenda com hora saiu desta lista: está na linha do dia e em "Agenda em lista" |
| Celular | o kit sobe o próximo passo para logo depois da manchete; a linha de apoio some (repete os chips) | B6 I8 e decisão 15 |
| Não entrou | modo de demonstração do céu e encaixe de tarefas | o primeiro vai para Ajustes › Sobre (decisão 14, T1); o segundo é do Hoje |

A ilustração `05-volta-janela-aberta.png` deixou de ser usada por esta tela.

## 4. Ano: calendário financeiro do RJ

| Mês | Antes | Agora (dica da colina e tabela do Mês a mês) |
|---|---|---|
| Janeiro | Pesou: férias em casa | Pesou: férias em casa e a 1ª parcela do IPVA |
| Fevereiro | (só Sapiens) | Pesou: IPTU do Rio em cota única e a 2ª parcela do IPVA |
| Março | (só reserva e sofá) | Pesou: a 3ª parcela do IPVA |
| Abril | Pesou: IPVA e dentista | Pesou: dentista e revisão do carro |

As sobras de cada mês não mudaram (a colina é a mesma): os valores do IPVA e do IPTU ficam dentro de
"Outros" nas saídas por categoria, sem número próprio na tela.

## 5. Medições

`chrome-headless-shell` 1243 via `playwright-core` 1.63 do cache do npx; servidor
`python -m http.server 8872 --bind 127.0.0.1`; capturas com `prefers-reduced-motion: reduce`.

| Tela | Base do primário: 390 · 768 · 1024 · 1440 · 1920 | Rolagem horizontal (fechado e com todos os `details` abertos) | Console / externas / `<use>` sem símbolo |
|---|---|---|---|
| Semana | 743 · 744 · 817 · 804 · 860 | nenhuma | 0 / 0 / 0 |
| Metas | 336 · 696 · 657 · 647 · 620 | nenhuma | 0 / 0 / 0 |
| Detalhe | 366 · 671 · 693 · 733 · 875 | nenhuma | 0 / 0 / 0 |
| Ano | 360 · 820 · 864 · 825 · 855 | nenhuma | 0 / 0 / 0 |
| Prateleira | 304 · 753 · 778 · 844 · 844 | nenhuma | 0 / 0 / 0 |
| Salas | sem primário (N1: as duas portas são o passo) | nenhuma | 0 / 0 / 0 |
| Volta | 481 · 825 · 846 · 886 · 946 | nenhuma | 0 / 0 / 0 |

A 390 o primário está mais alto do que na v3 porque o kit põe o próximo passo antes do palco. No Volta
a 1920 o primário fica a 946 px (o cartão empilhado é mais alto que o do Hoje); numa tela de 1080 de
altura cabe no primeiro quadro.

Roteiro de interação (39 passos, todos ok): Volta: dica no foco do chip, Enter abre a folha, "Fazer
hoje" tira o chip e põe a tarefa na lista, manchete e linha de apoio recontam, "Deixar de lado" dá
aviso com Desfazer, `Ctrl+Z` traz de volta, "Começar só com hoje" zera e troca a manchete, botões
somem e o foco vai para o título, Desfazer devolve, setas andam na linha do dia, Enter no bloco abre
a folha, nascer 05:13 e pôr 18:01 calculados para o Rio, Enter no selo de clima abre a folha do céu,
atalho 2 vai para a Semana, toque a 390 abre a folha, próximo passo antes do palco a 390. Metas:
prévia no ponteiro, manchete e passo trocam depois do ajuste, `Ctrl+Z` desfaz, atalho 4 vai para o
Ano. Ano: segmentado com os quatro destinos, folha de fevereiro, dica de fevereiro cita o IPTU, dica de
Salvador diz "em viagem". Prateleira: folha do item. Semana: dica do "25 h 40" na linha de apoio, Enter
no sábado abre a folha. Detalhe: dica "Etapa de 6 livros", setas até hoje e Enter abre a folha. Salas:
"Tentar de novo" responde no aviso.

Correções de layout feitas de passagem (todas em CSS da própria tela): Semana, Metas e Ano, a tabela
"Ver em tabela" aberta alargava a página a 320 e 390 px (a 1024 em Metas); as tabelas foram para o
`.table-scroll` do kit e os itens da grade ganharam `min-width: 0`.

## 6. Dados que inventei (para `dados-do-dia.md`)

| Assunto | Fato |
|---|---|
| IPVA no RJ (Ano) | três parcelas, em janeiro, fevereiro e março de 2026; o valor fica dentro de "Outros" nas saídas desses meses |
| IPTU do Rio (Ano) | cota única em fevereiro de 2026, dentro de "Outros" |
| Abril (Ano) | o que pesou foi "dentista e revisão do carro" (Saúde R$ 1.150,00 e Transporte R$ 1.940,00 já estavam na tela) |
| Volta, clima | Rio de Janeiro, 08:40, céu limpo, 24° (igual ao Hoje) |
| Volta, período fechado | "de 18 a 23/10" no apoio (última abertura 18/10; as tarefas abertas são de 20, 22 e 23/10) |
| Volta, fatura | "Fatura do Nubank" (a fatura do exemplo é do Nubank), fecha 28/10, vence 05/11, R$ 4.312,80 |

## 7. Fica para o coordenador e para o kit

| # | O quê | Para quem |
|---|---|---|
| 1 | A capa do Ano mostra **"Você traça o caminho."** (escolha da V2 em `01-plataforma-de-marca.md` §5), ainda sem aprovação do dono (decisão 6). Se o dono preferir a reserva, basta trocar a linha `.capa__tag` | dono |
| 2 | Os dados da seção 6 não estão em `dados-do-dia.md` (não é arquivo meu) | coordenador |
| 3 | `semana-entrada.png` foi apagado (quadro de animação da v3 com texto antigo); se a captura da entrada fizer falta, é só pedir com movimento ligado | coordenador |
| 4 | Kit: o botão "Revisar as 3" mostra dois espaços antes do número quando o número vem num `<span>` (o botão é flex com `gap`); igual na v3 | T1 |
| 5 | Kit: o selo de clima (`.weather-chip.tip-trigger`) não abre nada no clique do ponteiro, só no foco (dica), no Enter e no toque (folha). O Hoje faz o mesmo; se o clique deve abrir a folha, é no `ui-kit.js` | T1 |
| 6 | O Volta e o Hoje repetem o mesmo bloco do céu vivo (cerca de 60 linhas). Se um dia o céu virar peça do kit montada por script, as duas telas encolhem | kit |

Temporários desta parte (`docs/design/drafts/tmp-t2/`: scripts de troca, conferência, captura e
roteiro) apagados ao fim, e o servidor local encerrado.
