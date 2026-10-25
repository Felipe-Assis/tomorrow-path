# 03 — Interações e retorno

Worker X1, iteração 3, 2026-10-24. Base: `docs/brand/01-decisao-de-direcao.md` §11 (linha
"Interação"), `design-system/tomorrow-path/MASTER.md` (invariantes 9, 10, 16, 17 e §8), as telas
v2 em `docs/design/drafts/` (PNG de 24/10, antes da onda F1) e `docs/design/dados-do-dia.md`.
Skills: `product-management:brainstorm` (enquadrar, divergir, provocar, convergir, capturar),
`design:design-critique` (crítica dos protótipos) e `frontend-design` (protótipos).
Protótipos em `docs/design/interacoes/` (HTML + PNG, abrir `index.html`).

## Resumo

1. **O que é estático hoje**: 41 elementos em 7 telas pedem detalhe ou retorno (seção 2). Os
   piores casos são o horizonte do Hoje (rótulo cortado, bloco sem nome, sem foco), os portais da
   Semana (`role="img"` sem hover nem foco) e os marcos do Ano (bandeira sem detalhe).
2. **42 ideias** (seção 3), em seis famílias: detalhe, comparação, destaque cruzado, gesto de
   entrada, retorno de ação e teclado/estados. **12 escolhidas** (seção 5); a primeira, a dica
   universal com folha no toque, resolve sozinha 24 dos 41 itens do inventário.
3. **Regra-mãe do padrão** (seção 6): o detalhe aparece no hover **e** no foco, nunca só num
   deles; no toque, vira folha. A dica nunca tem botão dentro; se precisa de ação, é folha.
4. **Retorno**: o que continua na tela responde no lugar; o que sai da tela (encerrar o dia,
   fechar o mês, importar) ganha um aviso com **Desfazer**. O aviso some em 8 s, o desfazer não:
   fica no menu do ritual e no `Ctrl+Z` até a próxima ação.
5. **Contagem animada só de tempo e contagens**, uma vez por abertura; dinheiro nunca conta. Um
   gesto de entrada por tela, dentro de `prefers-reduced-motion: no-preference`.
6. **Dois tokens novos** propostos: `--motion-reveal` (600 ms, contagem e preenchimento) e
   `--toast-life` (8 s). O resto usa os tokens que já existem.
7. Cinco protótipos (seção 7) sobre recortes reais: horizonte, dia do calendário, portal da
   Semana, marco do Ano e encerramento com desfazer. Capturas em Dia, Noite e 390 px.
8. Fica para o dono (seção 9): arrastar tarefa para o horizonte entra no MVP ou depois, e se o
   atalho global de teclado usa números (1 a 4) ou letras.

## Como ler

- IDs: **E-xx** item do inventário (seção 2), **I-xx** ideia (seção 3), **P-xx** padrão (seção
  6). "Gatilho" é como o detalhe aparece: H hover, F foco de teclado, T toque.
- "Esforço": **P** só CSS e marcação, cabe com a tela; **M** um componente novo do kit; **G**
  precisa de modelo ou de código do app que o MVP ainda não tem.
- Tudo o que afirma sobre WCAG, ARIA ou API do navegador tem fonte na seção 10, com data de
  acesso e marca **verificado** ou **inferido**.

## 1. Enquadramento

**Problema.** As telas v2 contam uma história boa em texto e forma, mas são imagens: quase todo
número agregado, rótulo cortado e marca de gráfico termina em si mesmo. O dono pediu "detalhes no
hover, descrição completa, feedback". O §11 fixou a direção: hover **e** foco; toque abre folha;
ação dá retorno curto com desfazer.

**O que não muda.** Os invariantes do MASTER valem para toda interação: um acento, foco definido
uma vez, status com ícone e texto, movimento opcional, folha como `<dialog>` que devolve o foco.
Interação nova não cria cor, componente ou duração nova sem registrar no kit.

**O que seria um bom resultado.** Felipe passa o mouse num número e entende de onde ele veio sem
sair da tela; no celular, toca e lê a mesma coisa numa folha; faz uma ação e sabe que ela
aconteceu, e pode voltar atrás sem diálogo de "tem certeza?". Nada disso aumenta o tempo do ritual.

## 2. Inventário: o que é estático e pede interação

### 2.1 Hoje (`hoje.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-01 | "Hoje sobram 3 h 18" (manchete) | texto | de onde veio o número (janela, folga, planejado), em 3 linhas | H F T | alta |
| E-02 | "Livre 4 h 43 · Planejado 1 h 25" | texto | o mesmo detalhe, e o que está no planejado | H F | média |
| E-03 | Blocos do horizonte ("Conserto d…", bloco sem nome < 72 px) | `aria-hidden`, rótulo cortado, sem foco | nome completo, horário, classe, duração; dentro ou fora da janela | H F T | **alta** |
| E-04 | Sol "agora 08:40" | só rótulo | nascer e pôr do sol, próxima mudança de céu (depende da W1) | H F | baixa |
| E-05 | Faixa hachurada "fora da janela" | sem explicação | "fora da janela do dia (08:00–18:00)" | H F | baixa |
| E-06 | Tarefa (checkbox) | marca, e nada mais | o número da manchete recalcular; a tarefa sumir com retorno | ação | alta |
| E-07 | Chip de classe (Dinheiro, Casa, Pessoal) | decorativo | quanto dessa classe há hoje e na semana | H F | baixa |
| E-08 | Hábito "sem registro 72 %" | estático | o que é força (últimas 4 semanas), últimos 7 dias; marcar com um toque e retorno no lugar | H F T, ação | alta |
| E-09 | Barra "Ler 24 livros" (19 de 24) | quadradinhos | ritmo esperado hoje e sobra de dias | H F | média |
| E-10 | "Fatura R$ 4.312,80" e "passou R$ 212,40" | texto | composição (parcelas antigas R$ 1.180), e o limite de restaurantes | H F T | média |
| E-11 | Botão "Encaixar as 2 tarefas" | ação cega | prévia: onde cada tarefa cai no horizonte antes de confirmar | H F | média |
| E-12 | Carregamento e sincronização do Google Agenda | não existem | esqueleto tardio; "sincronizado 08:38" sem tirar nada da tela | estado | média |

### 2.2 Encerramento do dia (`hoje-encerramento.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-13 | "Encerrar o dia" | botão sem resposta | aviso "Dia encerrado. 1 tarefa para amanhã, 1 para 31/10." com **Desfazer** | ação | **alta** |
| E-14 | Blocos com ✓ no horizonte | `aria-hidden` | o que foi feito e a que horas | H F T | média |
| E-15 | Segmentado Amanhã / Outro dia / Deixar de lado | troca sem retorno | a linha "Amanhã, domingo 25/10" à direita refletir a escolha na hora | ação | média |
| E-16 | "Escrever uma linha" | link | campo que abre no lugar; guardado ao sair, com "guardado" discreto | ação | baixa |

### 2.3 Semana (`semana.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-17 | Portais dos 7 dias | `role="img"`, sem hover nem foco | % do dia e horas por classe; entrar se enchendo (§11) | H F T, entrada | **alta** |
| E-18 | Marcas "Freela" e "Limite" sobre os portais | pílula | o que entrou (R$ e origem); o limite que passou e quanto | H F T | média |
| E-19 | Chips de classe (legenda) | decorativos | destacar a classe em todos os portais; total da semana por classe | H F, toggle | **alta** |
| E-20 | "Planejado 26 h 45 · 15 feitos" | texto | por dia e por classe (a tabela já existe: ligar) | H F | baixa |
| E-21 | "Caminhada 72 %" (hábitos) | pílula | o mesmo de E-08 | H F T | média |
| E-22 | "Semana que vem": mini-portais e "não cabe por 2 h" | estático | hover no mini-portal mostra o dia; a frase liga às metas com o número | H F | baixa |
| E-23 | "Rever restaurantes" / "Versão de 5 min" | botões | prévia do que a versão curta faz (quantos lançamentos) | H F | baixa |

### 2.4 Mês, calendário (`mes-calendario.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-24 | Célula do dia (R$ 909, 4 compromissos, 2 feitos) | `<button aria-pressed>` com dica em JS só no mouse | dica no hover **e** no foco; clique seleciona e o painel troca; no celular, folha | H F T | **alta** |
| E-25 | Marcos nas células (fatura, vencimento, conta fixa) | ícone de 16 px | nome e valor do marco | H F | média |
| E-26 | Segmentado Gastos / Agenda / Feito / Tudo | troca de camada sem transição | a troca anunciar o que mudou ("Agenda: 14 dias com compromisso") | ação | baixa |
| E-27 | Legenda "Escala e marcos" | `<details>` | hover num passo da escala destaca os dias naquele passo; hover num marco acende os dias com ele | H F | média |
| E-28 | Painel do dia (lateral) | estático | hover num lançamento destaca a célula; "Revisar" direto do painel | H F | baixa |

### 2.5 Mês, fechamento (`mes-fechamento.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-29 | "R$ 2.529,65" sobra do mês | número grande | entradas − saídas, e o que ainda está "para revisar" | H F T | média |
| E-30 | Barra empilhada por categoria | segmentos sem rótulo | valor, % e **destaque cruzado** com a lista de categorias | H F | **alta** |
| E-31 | Passos Importado → Revisado → Fechado | pílulas | o que cada passo exige; "Revisar 4 lançamentos" decresce ao revisar | H F, ação | média |
| E-32 | Fechar o mês | não existe o retorno | confirmação só se há pendências (voz §); depois aviso com "Reabrir outubro" | ação | alta |

### 2.6 Ano (`ano.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-33 | Marcos (bandeiras: sofá, reserva, Salvador, FF VI, violão) | texto em `.sr`, sem foco | data, valor, origem (sala), link para o item | H F T | **alta** |
| E-34 | Colinas (altura = sobra do mês) | forma | mês, sobra, entradas e saídas; comparação com a média do ano | H F | média |
| E-35 | "Sobra do ano R$ 24.731" e "19 de 24 livros" | texto | de onde veio (9 meses fechados + outubro até agora) | H F | baixa |
| E-36 | Mini-cartões "Mês a mês" | cartões | clicar abre o mês no ritual Mês | ação | baixa |
| E-37 | Caminho (linha) | estático | desenhar-se até hoje ao entrar, uma vez | entrada | baixa |

### 2.7 Metas (`metas.html`)

| ID | Elemento | Hoje é | Pede | Gatilho | Prioridade |
|---|---|---|---|---|---|
| E-38 | Barra "cabe no tempo" (4 h + 2 h + 6 h, hachura +2 h) | segmentos | horas por meta, e o que a hachura significa; destaque cruzado com a lista | H F | alta |
| E-39 | Botões "Ajustar 2 h" / "Manter assim" | ação cega | prévia ao vivo na barra enquanto o foco está no botão | H F | média |
| E-40 | Percurso de cada meta (linha com ponto e sol) | forma | feito, esperado hoje, prazo; por que "atrás do ritmo por 3 aulas" | H F T | alta |
| E-41 | Pílulas de status (No ritmo, Atrás do ritmo, Pausada) | texto | a regra que define o estado | H F | baixa |

**Leitura do inventário.** 24 dos 41 itens são a mesma coisa: um número ou forma que precisa de
uma dica de 2 a 5 linhas (H F) e de uma folha no toque (T). Isso é um componente, não 24. Os
outros 17 se dividem em retorno de ação (8), destaque cruzado (4), gesto de entrada (1), prévia
antes de confirmar (3) e estados (1).

## 3. Divergir: 42 ideias

### 3.1 Detalhe no hover, no foco e no toque

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-01 | Dica do bloco do horizonte | nome completo, horário, duração, classe com ícone, "dentro da janela" ou "fora da janela". Bloco vira `<button>` focável; ← → andam entre blocos e a dica acompanha | Hoje, Encerramento | P |
| I-02 | Rótulo cortado nunca fica sozinho | regra: todo texto que o CSS corta (`text-overflow`) ou esconde (`@container`) tem o conteúdo inteiro na dica e na lista equivalente. Nada de `title` | todas | P |
| I-03 | Dica da manchete | hover ou foco no número "3 h 18" mostra as três linhas do "Como calculamos"; o `<details>` continua para o toque | Hoje, Semana, Ano, Metas | P |
| I-04 | Dica do dia no calendário | saídas, compromissos, feitos e marcos, em `<dl>`; aparece também no foco (hoje só no mouse) | Mês | P |
| I-05 | Portal com a % do dia | hover ou foco: "sáb 24: 47 % do dia planejado, 4 h 40" e horas por classe. O portal vira `<button>` (hoje é `role="img"`) | Semana | P |
| I-06 | Detalhe do marco do Ano | data, valor, origem (Reading Room, Gaming Room, meta) e "abrir" para o item. É folha ou popover, não dica, porque tem link | Ano | M |
| I-07 | Chip de categoria com total | hover ou foco no chip: total do período e limite ("Restaurantes R$ 812,40 de R$ 600,00") | Semana, Mês, Hoje | P |
| I-08 | Ponto da meta explicado | hover ou foco no ponto do percurso: "19 de 24; esperado hoje: 20; prazo 31/12" | Metas, Hoje | P |
| I-09 | Segmento da barra empilhada | valor e % da categoria; o mesmo na barra "cabe no tempo" de Metas | Fechamento, Metas | P |
| I-10 | Pílula de status com a regra | "No ritmo: até 1 livro de diferença do esperado". A regra mora num lugar só | Metas, Hoje, Ano | P |
| I-11 | Sol com o céu | hover no "agora": nascer 06:12, pôr 18:21, "hora dourada às 17:40" (quando a W1 existir) | Hoje | M |
| I-12 | Força do hábito explicada | hover ou foco na %: "4 de 7 dias nas últimas 4 semanas"; os últimos 7 dias como pontos com dia da semana | Hoje, Semana | P |

### 3.2 Comparação ao passar

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-13 | Dia contra a média | na dica do dia: "sábados deste trimestre: R$ 310 em média"; sem juízo, só o número | Mês | M |
| I-14 | Fantasma da semana passada | ao passar no portal, uma linha tracejada marca o chão da semana anterior no mesmo dia | Semana | M |
| I-15 | Colina contra o ano | na dica da colina: sobra do mês e média do ano; o mês fica mais escuro, os outros não mudam | Ano | M |

### 3.3 Destaque cruzado

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-16 | Legenda ↔ formas | hover ou foco num chip da legenda esmaece as outras classes nos 7 portais (opacidade, nunca cor) e mostra o total da classe na semana; clique fixa (`aria-pressed`) | Semana, Fechamento, Metas | P |
| I-17 | Lista ↔ horizonte | hover ou foco numa tarefa ou compromisso da lista acende o bloco correspondente no horizonte, e vice-versa | Hoje, Encerramento | P |
| I-18 | Legenda ↔ calendário | hover num passo da escala destaca os dias naquele passo; hover no marco "fatura fecha" acende os dias com ele | Mês | P |
| I-19 | Barra ↔ lista | hover num segmento da barra empilhada sublinha a linha da categoria embaixo (e vice-versa) | Fechamento, Metas | P |

### 3.4 Gesto de entrada

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-20 | Manchete que conta | "3 h 18" sobe de 0 em 600 ms, uma vez por abertura; o número final já está no DOM | Hoje, Semana (26 h 45), Metas (2 h) | P |
| I-21 | Portais que enchem | o chão sobe de 0 até `--busy` em 600 ms, em cascata de 40 ms entre os dias (§11) | Semana | P |
| I-22 | Caminho que se desenha | `stroke-dashoffset` do caminho feito, 600 ms, até o sol de hoje | Ano | P |
| I-23 | Recálculo após a tarefa | ao marcar uma tarefa, a manchete recalcula com uma contagem curta (300 ms) e a linha some em 200 ms | Hoje | P |
| I-24 | Sol que nasce | já existe; continua sendo o único movimento ambiente do Hoje. A contagem (I-20) termina antes de o sol aparecer | Hoje | — |

### 3.5 Retorno de ação

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-25 | Aviso com desfazer ao encerrar | "Dia encerrado. 1 tarefa para amanhã, 1 para 31/10." [Desfazer]. A manchete vira "Dia encerrado às 22:10" | Encerramento | M |
| I-26 | Retorno no lugar, não aviso | marcar hábito: a pílula muda para "feito 73 %" com o ícone; nada flutua. Regra: aviso só quando o objeto sai da tela | Hoje, Semana | P |
| I-27 | Desfazer importação | o aviso da importação não some sozinho enquanto houver "para revisar"; "Desfazer importação" tira o lote inteiro | Importação | M |
| I-28 | Fechar o mês em dois tempos | com pendências: confirmação com o que acontece (voz §); sem: fecha e avisa "Outubro fechado." [Reabrir outubro] | Fechamento | M |
| I-29 | Prévia do encaixe | hover ou foco em "Encaixar as 2 tarefas": dois blocos tracejados aparecem no horizonte onde cairiam; clique confirma e eles ficam | Hoje | M |
| I-30 | Prévia do ajuste | hover ou foco em "Ajustar 2 h": a barra de Metas mostra a versão ajustada (RPG 4 h, 15 semanas) ao vivo | Metas | M |
| I-31 | O desfazer sobrevive ao aviso | depois que o aviso some, "Desfazer: encerrar o dia" fica no menu do ritual e no `Ctrl+Z` até a próxima ação ou troca de tela | todas | M |
| I-32 | Retorno da troca de camada | ao trocar Gastos → Agenda, uma linha diz o que mudou ("14 dias com compromisso"); leitor de tela ouve via `aria-live` | Mês | P |

### 3.6 Manipulação direta

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-33 | Arrastar tarefa para o horizonte | soltar a tarefa numa hora livre cria o bloco; equivalente por teclado: "Encaixar às…" no menu da tarefa, com a lista de horas livres | Hoje | G |
| I-34 | Arrastar as pontas do horizonte | mover "acordar" e "dormir" muda a janela do dia (liga com a R9, sono) | Hoje, Ajustes | G |
| I-35 | Editar o limite na folha | na folha de "Restaurantes passou", o limite é um campo; salvar dá retorno no lugar | Semana, Mês | M |
| I-36 | Arrastar o sol | mover o sol para ver "como fica às 15h" (céu e sobra) sem mudar nada; soltar volta | Hoje | G |

### 3.7 Teclado e estados

| ID | Ideia | Detalhe | Onde | Esforço |
|---|---|---|---|---|
| I-37 | Atalhos globais mínimos | `1` a `4` rituais, `[` barra lateral (completa, trilho, oculta), `N` anotar tarefa, `.` hoje, `?` lista de atalhos, `Esc` fecha, `Ctrl+Z` desfaz | todas | M |
| I-38 | Horizonte pelas setas | blocos focáveis; ← → andam entre eles, Home/End vão às pontas; a dica acompanha | Hoje | P |
| I-39 | Calendário como grade | setas entre dias, Home/End na semana, PageUp/PageDown trocam o mês; um só `tabindex` na grade | Mês | M |
| I-40 | Esqueleto tardio | esqueleto só depois de 300 ms sem resposta; antes disso a tela anterior fica, para não piscar | todas | P |
| I-41 | "Guardado no celular" | pílula com o ícone `guardado-no-celular`, lista do que está na fila; quando o PC responde, aviso "3 anotações chegaram ao PC" | Celular | M |
| I-42 | Sincronização sem sumiço | "sincronizado 08:38" vira "sincronizando…" sem tirar nada da tela; erro inline sob o horizonte, com o que foi mantido | Hoje | P |

## 4. Provocar: o que questionei antes de escolher

| Suposição | Provocação | O que ficou |
|---|---|---|
| "Detalhe no hover resolve" | O celular não tem hover, e o teclado também não. Se o hover é o único caminho, metade das pessoas e dos aparelhos ficam de fora | Hover revela, nunca é o único caminho: foco mostra o mesmo; toque abre folha; a lista ou tabela equivalente continua existindo (**P-01**) |
| "Dica em tudo" | 41 dicas numa tela viram ruído e escondem o que importa. O §11 diz "todo número agregado, rótulo cortado e marca de gráfico", e só isso | Dica só em três coisas: número agregado, rótulo cortado, marca de gráfico. Texto corrido, botão e link não ganham dica |
| "Número contando é vivo" | Dinheiro contando parece caça-níquel e contraria a voz (sem marketing, sem culpa). Também atrasa a leitura de quem só quer o número | Conta só tempo e contagens, uma vez, em 600 ms; dinheiro aparece pronto (**P-04**) |
| "Toast dá feedback" | Um aviso para cada clique vira cansaço; e aviso que some em 5 s falha o critério de tempo ajustável da WCAG se o desfazer morre com ele | Aviso só quando o objeto sai da tela; o desfazer sobrevive ao aviso (**P-03**) |
| "Confirmar é seguro" | "Tem certeza?" treina o clique automático. Ação reversível não precisa de confirmação | Reversível → faz e avisa com desfazer; irreversível ou com pendência → confirmação que diz o que acontece (voz §) |
| "Arrastar é o gesto natural" | Arrastar é caro, não tem teclado e conflita com rolagem no celular. Mas é o único gesto que materializa o "cabe" | Entra como escolha 12, depois do MVP, com o equivalente de teclado desenhado junto |
| "Animação de entrada em cada seção" | É o padrão genérico e cansa. O MASTER já limita: narrativa + um gesto do protagonista | Um gesto por tela, o do protagonista; a narrativa continua só com opacidade |
| "Popover nativo resolve tudo" | O `popover` nativo é "Baseline 2025" (fonte 10.6); funciona no Chromium do app, mas a regra do kit é não depender de API nova sem reserva | Dica: elemento posicionado com `role="tooltip"`. Folha: `<dialog>`. `popover` fica como melhoria quando o frontend existir |

## 5. Convergir: as 12 escolhidas

| # | Escolha | Ideias | Por quê | Resolve |
|---|---|---|---|---|
| 1 | **Dica universal com folha no toque** | I-01 a I-05, I-07 a I-10, I-12 | Um componente fecha 24 itens do inventário. É a linha "Interação" do §11 literalmente | E-01…05, 07…10, 14, 17, 18, 20, 21, 22, 24, 25, 29, 33…35, 38, 40, 41 |
| 2 | **Portais que enchem e dizem a %** | I-05, I-21 | Decidido no §11. O preenchimento é o gesto de entrada da Semana e a % é o que o dono pediu | E-17 |
| 3 | **Destaque cruzado legenda ↔ formas** | I-16, I-19 | Barato (opacidade e `aria-pressed`), e faz a legenda deixar de ser decorativa em três telas | E-19, E-30, E-38 |
| 4 | **Lista ↔ horizonte** | I-17 | Mesmo mecanismo do 3; liga a lista de tarefas ao palco, que hoje são dois mundos | E-03, E-06, E-14 |
| 5 | **Folha de detalhe com estrutura fixa** | I-04, I-06, I-13 | Título = a coisa; números em `<dl>`; lista; **uma** ação. A mesma folha serve dia, marco, categoria e meta | E-24, E-33, E-10 |
| 6 | **Aviso com desfazer para o que sai da tela** | I-25, I-26, I-28, I-31 | Tira a confirmação do caminho e mantém a volta atrás. O desfazer sobreviver ao aviso resolve o tempo ajustável | E-13, E-32, E-06 |
| 7 | **Prévia antes de confirmar** | I-29, I-30 | É o "ver se cabe" da marca virando gesto: o botão mostra o resultado no palco antes do clique | E-11, E-39 |
| 8 | **Contagem só de tempo, uma vez** | I-20, I-23 | Dá vida à manchete sem virar caça-níquel; recalcular depois da tarefa fecha o ciclo de retorno | E-01, E-06 |
| 9 | **Um gesto de entrada por tela** | I-21, I-22, I-24 | Hoje: o sol nasce; Semana: os portais enchem; Ano: o caminho se desenha; Mês: nada além da narrativa | E-37 |
| 10 | **Teclado de verdade no palco** | I-37, I-38, I-39 | Horizonte e calendário navegáveis por setas são o que falta para o foco valer o mesmo que o hover | E-03, E-24 |
| 11 | **Estados honestos** | I-40, I-41, I-42 | Esqueleto tardio, fila do celular visível, sincronização sem sumiço: retorno de sistema, não de clique | E-12 |
| 12 | **Arrastar tarefa para o horizonte** (fase 2) | I-33 | A única manipulação direta que vale o custo, porque materializa o "cabe"; vem com "Encaixar às…" por teclado | E-11 |

**Descartadas, com motivo.** I-11 depende da W1 (volta quando o céu for calculado). I-14 e
I-15 (comparações) são boas mas pedem dado histórico que o MVP ainda não agrega: ficam na folha
como uma linha "média", sem interação própria. I-34 e I-36 são bonitas e caras; estacionadas.
I-35 (editar limite na folha) quebra a regra "uma ação por folha": a folha leva a "Mudar limite".
I-32 fica como `aria-live` só, sem linha visual.

## 6. Padrão de interação para o design system

Entra no MASTER como §8a e no `ui-kit.css` como `.tip`, `.sheet` (já existe), `.toast`,
`.count` e `[data-dim]`. Os valores abaixo são proposta de token; o arquivo manda.

### 6.1 Princípios

1. **Hover e foco são o mesmo evento.** Tudo o que o hover mostra, `:focus-visible` mostra, com
   o mesmo conteúdo e a mesma posição. Toque não tem hover: abre a folha.
2. **A dica não tem botão.** Se o detalhe precisa de ação ou link, é folha (`<dialog>`), não
   dica. Uma dica com link seria inalcançável pelo teclado (fonte 10.2).
3. **O que continua na tela responde no lugar; o que sai ganha aviso com desfazer.**
4. **Movimento só com `prefers-reduced-motion: no-preference`**; fora disso, o estado final.
   Movimento de retorno (abrir, fechar, confirmar) é bem-vindo; movimento ambiente é um por tela.
5. **Nenhum texto depende de cor para mudar de estado.** Destaque cruzado usa opacidade e peso;
   o estado fixo usa `aria-pressed` e borda.

### 6.2 P-01 Dica (`.tip`): hover + foco + toque

| Aspecto | Regra |
|---|---|
| Quando | número agregado, rótulo cortado, marca de gráfico (bloco, segmento, célula, bandeira, ponto). Nunca em botão, link ou texto corrido |
| Gatilho | hover: abre após `--motion-fast` (150 ms) e fecha 150 ms depois de o ponteiro sair, para dar tempo de entrar nela. Foco: abre na hora, fecha ao perder o foco. Toque: não abre a dica; abre a folha (P-02) com o mesmo conteúdo |
| Esc | fecha sem mover o foco nem o ponteiro (dispensável, fonte 10.1) |
| Ponteiro sobre a dica | ela continua aberta (hoverable, fonte 10.1) |
| Persistência | fica até o gatilho sair, Esc ou a informação mudar (persistent, fonte 10.1) |
| Conteúdo | título em `--fg` (o nome inteiro), de 2 a 5 linhas em `<dl>` (rótulo em `--fg-muted`, valor tabular à direita), ícone da classe ou categoria quando houver. Máximo 280 px de largura; sem rolagem; sem botão |
| Posição | acima do gatilho, centrada; se não cabe, abaixo; nunca cobre o próprio gatilho nem a linha do horizonte. No horizonte, a seta aponta para o bloco |
| Marcação | `<div class="tip" role="tooltip" id="…">` e o gatilho com `aria-describedby`. O gatilho é `<button>` ou elemento com `tabindex="0"` e nome acessível completo (fonte 10.2) |
| Aparência | `--surface`, borda `--border-strong`, `--shadow-md`, `--radius`, texto `--step--1`. É o `.tooltip` atual do kit, renomeado e com as regras de gatilho |
| Movimento | só opacidade, `--motion-fast`. Sem deslocamento |
| Leitor de tela | o nome acessível do gatilho já diz o essencial ("Conserto do carro, 15h às 16h30, Casa"); a dica é descrição, não o único lugar do dado |

### 6.3 P-02 Folha de detalhe (`.sheet`)

| Aspecto | Regra |
|---|---|
| Quando | toque em qualquer gatilho de dica; clique em célula, bandeira ou portal quando o detalhe tem ação ou link; no celular, qualquer diálogo |
| Onde | celular: sobe de baixo, alça, `--sheet-max-height` 85 vh. Desktop: se a tela tem painel próprio (Mês), o painel troca; se não, diálogo central estreito (max 440 px) com a mesma estrutura |
| Estrutura fixa | 1) título: a coisa ("Conserto do carro"), 2) linha de contexto (classe com ícone, horário), 3) números em `<dl>`, 4) lista, se houver (lançamentos do dia, itens do marco), 5) **uma** ação primária e, opcional, uma secundária. Nunca duas primárias, nunca formulário inteiro |
| Marcação | `<dialog>` nativo. Ao abrir, foco no título; Esc fecha; ao fechar, o foco volta ao gatilho (invariante 17). Fundo `.sheet-backdrop`; clicar fora fecha |
| Movimento | celular: sobe em `--motion-slow` (320 ms) com `--ease-out`; desktop: só opacidade. Reduzido: aparece pronta |
| Celular | alvos de 44 px; ações em largura cheia, empilhadas; a alça não é o único jeito de fechar (há Esc, fundo e botão "Fechar" no fim) |

### 6.4 P-03 Aviso com desfazer (`.toast`)

| Aspecto | Regra |
|---|---|
| Quando | a ação tira algo da tela ou mexe em outra tela: encerrar o dia, fechar ou reabrir o mês, importar, deixar tarefa de lado, pausar meta. **Não** para marcar hábito, marcar tarefa que fica visível riscada, trocar camada, salvar campo: esses respondem no lugar |
| Texto | uma linha com o resultado em números, sem exclamação: "Dia encerrado. 1 tarefa para amanhã, 1 para 31/10." O botão repete o verbo da ação quando ele importa ("Reabrir outubro", "Desfazer importação"); "Desfazer" simples só quando o contexto é óbvio |
| Tempo | `--toast-life` 8 s; pausa enquanto o ponteiro ou o foco estão nele; sem desfazer, 5 s. **O desfazer sobrevive ao aviso**: "Desfazer: encerrar o dia" fica no menu do ritual e no `Ctrl+Z` até a próxima ação ou troca de tela. Assim o tempo do aviso não é um limite de tempo (fonte 10.3) |
| Um por vez | aviso novo substitui o anterior; a ação anterior continua desfazível pelo menu |
| Posição | desktop: canto inferior esquerdo da área de conteúdo, acima de nada que importe; celular: acima da barra inferior, largura cheia menos as margens |
| Marcação | `role="status"` (`aria-live="polite"`); o botão "Desfazer" é alcançável por Tab e é o próximo foco depois do botão que disparou a ação; o foco não é movido para o aviso |
| Aparência | `--fg` de fundo com texto `--surface` no Dia (inverso na Noite), `--radius`, `--shadow-lg`; o botão é texto em `--accent` sobre o fundo escuro só se medir 4,5:1, senão `--surface` sublinhado. Nunca `--danger`: erro não é aviso, erro é inline e fica |
| Movimento | sobe 8 px com opacidade em `--motion-base`; reduzido: aparece |
| Depois do desfazer | o aviso troca o texto ("Dia reaberto.") e some em 3 s; o que voltou aparece no lugar, sem animação |

### 6.5 P-04 Contagem animada (`.count`)

| Aspecto | Regra |
|---|---|
| O que conta | durações ("3 h 18", "26 h 45"), contagens ("15 feitos", "19 de 24") e porcentagens dos portais. **Dinheiro nunca conta** |
| Quando | uma vez, na abertura da tela, no número da manchete e no protagonista; depois de uma ação que muda o número (marcar tarefa), uma contagem curta do valor antigo ao novo |
| Tempo | abertura: `--motion-reveal` 600 ms, `--ease-out`; após ação: `--motion-slow` 320 ms. A contagem termina antes do gesto do protagonista (o sol nasce aos 420 ms, então a manchete conta e o sol fecha a sequência) |
| Marcação | o valor final está no DOM desde o início, com `.tabular-nums`; a contagem é visual: o `<span aria-hidden="true">` conta e um `<span class="visually-hidden">` carrega o valor. Leitor de tela nunca ouve a contagem |
| Reduzido | o número aparece pronto |
| Portais | o chão sobe de 0 até `--busy` com `transform: scaleY` (não `height`), em cascata de 40 ms entre os dias; o sol de hoje aparece depois que o chão parou |

### 6.6 P-05 Destaque cruzado (`[data-dim]`)

| Aspecto | Regra |
|---|---|
| Pares | legenda ↔ portais (Semana); lista ↔ barra empilhada (Fechamento, Metas); lista ↔ horizonte (Hoje); escala e marcos ↔ calendário (Mês) |
| Hover ou foco | o par correspondente fica em evidência: borda `--fg` ou sublinhado; o resto **não texto** cai para opacidade 0,35. Texto nunca esmaece abaixo de 4,5:1: nome e número das outras linhas ficam, só a forma esmaece |
| Clique | fixa com `aria-pressed="true"` no chip; clicar de novo solta; Esc solta. Fixar não filtra o dado, só o destaque: o total continua o da semana |
| Duas mãos | funciona nos dois sentidos: passar no segmento destaca o chip e passar no chip destaca os segmentos |
| Texto do destaque | junto do chip aparece o total da classe ("Trabalho 16 h 45 na semana"); é o único texto que muda |
| Movimento | opacidade em `--motion-fast`; reduzido: troca seca |
| Marcação | chips são `<button aria-pressed>`; os segmentos recebem `data-dim="true"`; a cor nunca muda (invariante 20: filtrar não repinta) |

### 6.7 Tempo e movimento

| Token | Valor | Uso |
|---|---|---|
| `--motion-fast` | 150 ms (existe) | dica abrir e fechar; opacidade do destaque cruzado |
| `--motion-base` | 200 ms (existe) | aviso entrar e sair; linha da tarefa sumir |
| `--motion-slow` | 320 ms (existe) | folha subir; recontagem após ação |
| `--motion-reveal` | **600 ms (novo)** | contagem de abertura; portais enchendo; caminho do Ano |
| `--toast-life` | **8000 ms (novo)**; 5000 sem desfazer | vida do aviso (constante de JS lida do token) |
| `--ease-out` | existe | todos |
| cascata | 40 ms por item, máximo 7 itens | portais |

Tudo dentro de `@media (prefers-reduced-motion: no-preference)` (fonte 10.7). Fora: a dica e a
folha aparecem prontas; a contagem mostra o valor final; o destaque cruzado troca sem transição.
Nada em loop além do esqueleto.

### 6.8 Teclado

| Tecla | Faz | Onde |
|---|---|---|
| Tab / Shift+Tab | ordem visual: manchete, palco (um stop por palco), próximo passo, apoio | todas |
| ← → (no palco) | próximo e anterior bloco, portal, bandeira, segmento; a dica acompanha | Hoje, Semana, Ano, barras |
| ↑ ↓ ← → (grade) | célula vizinha; Home/End ponta da semana; PageUp/PageDown mês anterior e seguinte; um só `tabindex="0"` na grade (fonte 10.4) | Mês |
| Enter / Espaço | abre a folha do item focado; nos chips, fixa o destaque | todas |
| Esc | fecha dica, folha ou destaque fixo, nessa ordem de prioridade | todas |
| `Ctrl+Z` | desfaz a última ação desfazível (enquanto houver) | todas |
| `1` `2` `3` `4` | Hoje, Semana, Mês, Ano | todas (fora de campo de texto) |
| `[` | barra lateral: completa → trilho → oculta (§11) | desktop |
| `N` | anotar tarefa | Hoje |
| `?` | lista de atalhos (folha) | todas |

Atalhos de uma letra não disparam dentro de campo de texto. O anel de foco é o do kit (invariante
9); nenhum componente novo redefine `outline`.

### 6.9 Leitor de tela

- O gatilho tem nome acessível completo; a dica é `aria-describedby`, nunca a única fonte.
- Palco com muitos itens (horizonte, portais) tem um resumo em texto antes dos itens
  ("4 compromissos, 1 fora da janela") e a lista ou tabela equivalente depois.
- Aviso em `role="status"`; mudança de camada e recontagem anunciam o resultado uma vez.
- Folha é `<dialog>` com `aria-labelledby` no título; o foco entra e sai pela invariante 17.
- A contagem animada é invisível para o leitor (6.5). O destaque cruzado anuncia só o texto do
  total; a opacidade não é anunciada.

### 6.10 Estados

| Estado | Regra |
|---|---|
| Carregando | esqueleto só depois de 300 ms sem resposta; antes disso a tela anterior fica. O esqueleto tem a forma do palco (arco dos portais, faixa do horizonte), não três linhas genéricas |
| Guardado no celular | pílula `guardado-no-celular` + texto "3 anotações no celular"; toque abre a lista; quando o PC responde: aviso "3 anotações chegaram ao PC" (sem desfazer) |
| Sincronizando | "sincronizado 08:38" vira "sincronizando…" no mesmo lugar; nada some da tela |
| Erro | inline, perto do que falhou, com o que houve, o que foi mantido e o que tentar; fica até resolver; nunca em aviso que some |
| Vazio | ilustração + o que é + como começar (invariante 18); sem interação nova |

### 6.11 Checklist de interação por tela

- [ ] Todo número agregado, rótulo cortado e marca de gráfico tem dica no hover **e** no foco
- [ ] Todo gatilho de dica é focável e tem nome acessível completo
- [ ] No toque (390 px), o mesmo gatilho abre folha com a estrutura fixa (título, contexto, `<dl>`, lista, uma ação)
- [ ] Nenhuma dica tem botão ou link dentro
- [ ] Ação que tira algo da tela tem aviso com desfazer; o desfazer está no menu e no `Ctrl+Z`
- [ ] Ação em algo que continua na tela responde no lugar, sem aviso
- [ ] No máximo uma contagem (tempo ou contagem) na abertura; dinheiro nunca conta
- [ ] Um gesto de entrada por tela; tudo dentro de `prefers-reduced-motion: no-preference`
- [ ] Destaque cruzado por opacidade e peso; texto não esmaece abaixo de 4,5:1; cor não muda
- [ ] Palco navegável por setas; Esc fecha; foco volta a quem abriu

## 7. Protótipos (`docs/design/interacoes/`)

Recortes reais das telas v2, com a casca reduzida a uma barra (título, link para o índice e o
botão Noite) e o CSS do kit por caminho relativo. O padrão em si está em dois arquivos
compartilhados, `_padrao.css` e `_padrao.js`: são o que entraria no `ui-kit.css` e no app
(`.tip`, `.toast`, `.count`, `[data-dim]`, o `.sheet` dentro de `<dialog>`, as setas no palco).
Cada protótipo tem o tema por `?theme=dark` e foi capturado em 1440 Dia, 1440 Noite e 390.
Parâmetros de captura: `?touch=1` força o modo de toque, `?open=<id>` abre uma folha,
`?pin=<classe>` fixa o destaque, `?toast=1` abre o Encerramento já encerrado.

| Arquivo | Padrão | O que mostra | Capturas |
|---|---|---|---|
| `index.html` | — | lista dos cinco e as cinco regras | `index.png` |
| `01-horizonte-detalhe.html` | P-01, P-02, P-04, P-05, 6.8 | blocos do horizonte como `<button>` com dica no hover e no foco, setas entre blocos, agenda ↔ horizonte, manchete que conta e recalcula ao marcar tarefa; no 390, toque abre a folha | `01-hover.png`, `01-foco.png` (a dica desvia do rótulo "agora"), `01-noite-destaque.png`, `01-390-folha.png` |
| `02-dia-do-calendario.html` | P-01, P-02, 6.8 | dica da célula no foco, grade pelas setas (um só `tabindex`), clique troca o painel; no 390, folha do dia com a estrutura fixa | `02-foco-setas.png`, `02-noite-selecao.png`, `02-390-folha.png` |
| `03-portal-semana.html` | P-01, P-02, P-04, P-05, 6.8 | portais como `<button>` que enchem ao entrar (em cascata, com `transform`), % no céu no hover e no foco, horas por classe na dica, legenda ↔ portais com total da classe e `aria-pressed`; formas em pastel | `03-entrada.png` (animação pausada aos 520 ms), `03-hover-pct.png`, `03-noite-destaque-fixo.png`, `03-390-folha.png` |
| `04-marco-do-ano.html` | P-01, P-02, P-04, 6.8 | bandeiras como `<button>` com dica; clique abre a folha com origem e uma ação ("Abrir na Gaming Room"); colinas com o mês contra a média; o caminho se desenha ao entrar | `04-hover-marco.png`, `04-noite-folha.png`, `04-390-folha.png` |
| `05-toast-desfazer.html` | P-03, P-04 | "Encerrar o dia" → aviso com Desfazer (8 s, pausa no hover), `Ctrl+Z`, "Desfazer: encerrar o dia" que fica no cabeçalho depois do aviso; hábito responde no lugar com a força contando; Amanhã / Outro dia reflete na linha "Amanhã" | `05-antes-habito-feito.png`, `05-aviso-desfazer.png`, `05-desfeito.png`, `05-noite-aviso.png`, `05-390-aviso.png` |

Como abrir: na raiz do repositório, `python -m http.server 8000 --bind 127.0.0.1` e
`/docs/design/interacoes/index.html`. Conferido: nenhum erro no console, nenhuma requisição
externa, sem rolagem horizontal a 390 e 1440. Os protótipos usam o pastel por `color-mix` local
(`--cat-pastel`), com comentário, até os tokens `--cat-*-pastel` do §11 entrarem no `tokens.css`.
O conteúdo das dicas vem de blocos escondidos na própria página (`innerHTML` de texto do autor);
no app, vem do modelo e passa por `textContent`.

## 8. Crítica própria dos protótipos

Aplicada nas capturas, com o roteiro da `design:design-critique` (primeira impressão, uso,
hierarquia, consistência, acessibilidade). O que foi decidido já no desenho está marcado
"no desenho"; o que apareceu na captura e foi corrigido, "na captura".

| Protótipo | Achado | Gravidade | O que fiz | Quando |
|---|---|---|---|---|
| 01 | a dica do primeiro bloco (Caminhada, 09:00) cai em cima do rótulo "agora 08:40" | moderada | `data-tip-avoid`: a dica desvia para a direita do rótulo quando colide (ver `01-foco.png`) | no desenho, conferido na captura |
| 01 | no 390 o bloco tem 20 px de largura: alvo pequeno demais para o toque | moderada | área de toque invisível de 44 px por bloco (`::before`), sem mudar o desenho | no desenho |
| 01 | a lista de agenda e tarefas ficava colada na régua de horas | menor | o grupo do destaque cruzado virou grade com o espaço da página | na captura |
| 02 | o marco ("Restaurantes passou do limite em R$ 212,40") quebrava em três linhas na coluna de valores do `<dl>` | menor | o marco vai numa linha própria (`.tip__hint`) abaixo dos números | na captura |
| 02 | "R$ 3.200 fixas" não cabia na célula de 88 px | menor | rótulo de conta fixa um passo menor; o valor inteiro está na dica e no painel | na captura |
| 02 | no desktop a dica repetia o painel lateral | menor | a dica tem 3 linhas; a lista completa fica no painel; no celular a folha traz tudo | no desenho |
| 03 | portais enchendo e manchete contando ao mesmo tempo disputam o olho | moderada | a manchete começa em 0 ms e os portais aos 300 ms; o sol de hoje aparece depois que o chão parou | no desenho |
| 03 | destaque fixo sem texto parecia filtro | moderada | ao fixar, "Trabalho: 16 h 45 na semana, 5 dias" aparece ao lado da legenda, com `aria-live`, e o chip ganha `aria-pressed` | no desenho |
| 04 | o `.almanac` do kit tem duas colunas: o caminho ficou com 2/3 da largura e as bandeiras colidiram | importante | o protótipo força uma coluna; para a tela, a decisão é do F1d (a capa e o caminho em linhas, não em colunas) | na captura |
| 04 | link dentro de dica seria inalcançável pelo teclado | importante | a dica termina em "Enter abre"; o link ("Abrir na Gaming Room") fica na folha, única primária, com "Fechar" ghost | no desenho |
| 05 | o foco vai para o título "Dia encerrado às 22:10" depois da ação e o anel aparecia num texto | menor | `outline: none` nesse alvo de foco, como no título do painel do Mês | na captura |
| 05 | botão do aviso em `--accent` sobre `--fg` não teria 4,5:1 no Dia (não medi: evitei o par) | — | botão em `--bg` sublinhado; anel de foco em `--bg` (exceção registrada da invariante 9); o par entra em `03` §3.8 quando a tela existir | no desenho |
| todos | `favicon.ico` dava 404 no console | menor | `<link rel="icon">` para o SVG da marca em cada protótipo | na captura |
| todos | contraste e alvo conferidos a olho nas capturas; falta o teste automatizado | — | entra com o frontend (`tokens-contrast.test.ts`) | — |

## 9. O que fica de fora e perguntas para o dono

**Estacionado.** Arrastar as pontas do horizonte (I-34, depende da R9); arrastar o sol (I-36);
comparações históricas na dica (I-13 a I-15, precisam de 3 meses de dado); dica do céu (I-11,
depende da W1); vibração no celular ao marcar hábito (não dá para prototipar em HTML).

**Perguntas.**

1. Arrastar tarefa para o horizonte (escolha 12) entra no MVP ou na fase 2? Minha posição: fase
   2; "Encaixar às…" por teclado e o botão "Encaixar as 2 tarefas" com prévia cobrem o MVP.
2. Atalhos dos rituais por número (`1` a `4`) ou por letra (`H` `S` `M` `A`)? Número evita
   conflito com o alfabeto; letra é mais fácil de lembrar. Proponho número.
3. O aviso com desfazer deve existir também no celular para "marcar hábito" (onde a pílula pode
   sair da área visível)? Proponho não: a pílula muda no lugar e a captura rápida já tem retorno.

## 10. Fontes

| # | Fonte | Acesso | Estado |
|---|---|---|---|
| 10.1 | WCAG 2.2, SC 1.4.13 Content on Hover or Focus (dispensável, pairável, persistente): https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html | 2026-10-24 | verificado |
| 10.2 | WAI-ARIA APG, Tooltip pattern (`role="tooltip"`, `aria-describedby`, Esc fecha, dica não recebe foco; conteúdo interativo pede diálogo não modal): https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/ | 2026-10-24 | verificado |
| 10.3 | WCAG 2.2, SC 2.2.1 Timing Adjustable (desligar, ajustar ou estender o limite de tempo): https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html | 2026-10-24 | verificado |
| 10.4 | WAI-ARIA APG, Data grid examples (setas, Home/End, PageUp/PageDown, roving tabindex): https://www.w3.org/WAI/ARIA/apg/patterns/grid/examples/data-grids/ | 2026-10-24 | verificado |
| 10.5 | WCAG 2.2, SC 2.4.3 Focus Order (base da invariante 17 do MASTER) | — | citado pelo MASTER; não reli |
| 10.6 | MDN, Popover API (`popover="auto|hint|manual"`, top layer, Baseline 2025): https://developer.mozilla.org/en-US/docs/Web/API/Popover_API | 2026-10-24 | verificado |
| 10.7 | MDN, `prefers-reduced-motion` (valores; no Windows 11, Configurações › Acessibilidade › Efeitos visuais › Efeitos de animação): https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion | 2026-10-24 | verificado |
| 10.8 | Duração de aviso de 4 a 10 s com uma ação (snackbar do Material 3): https://m3.material.io/components/snackbar/guidelines | 2026-10-24 | **não verificado** (a página não carregou sem script); os 8 s são escolha minha, justificada pelo desfazer que sobrevive ao aviso |

Os tempos de 150, 200, 320 e 600 ms, a cascata de 40 ms e o atraso de 300 ms do esqueleto são
**inferidos** de prática comum; nenhum vem de norma. O que vem de norma é: o detalhe precisa ser
dispensável, pairável e persistente (10.1); a dica não recebe foco (10.2); um limite de tempo
precisa poder ser desligado ou estendido (10.3).
