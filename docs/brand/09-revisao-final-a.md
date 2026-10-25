# 09a — Revisão final das telas v3, parte A (Hoje, Mês e Ajustes)

Worker B6a, 24/10/2026. Revisão independente, somente leitura, de sete telas de
`docs/design/drafts/`: `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html`,
`mes-calendario.html`, `mes-fechamento.html`, `mes-importacao.html` e `ajustes.html`, no estado
depois da consolidação K4. Skills: `marketing:brand-review`, `design:design-critique`,
`design:accessibility-review`.

## Resumo

1. As sete telas atendem ao dono no essencial: céu pela hora e pelo clima, Ajustes, barra em três
   estados e dos dois lados, detalhe no hover/foco/toque, desfazer, sono, calendário e cor por categoria.
2. Nenhum achado crítico. 70 combinações (7 telas × 5 larguras × 2 temas): 0 erro de console, 0
   requisição externa, sem rolagem horizontal de 390 a 1920, 1 `h1` e 1 primário por tela.
3. Seis importantes: Calendário das 08:40 com feitos das 09:00 e 10:02; Importação e Fechamento com o
   mesmo lote em dois estados; setas do horizonte fora da ordem do tempo; blocos sem nome a 1440;
   três "pastéis" saturados; rolagem horizontal a 320 px nas telas do Hoje.
4. Veredito: pronto para referência depois dos seis importantes, que são pequenos (dados, ordem do
   DOM, tokens, uma grade). Ficam cinco decisões para o dono (§5).

## Como revisei

| Item | Como |
|---|---|
| Servidor | `python -m http.server 8823 --bind 127.0.0.1` na raiz; parado no fim (porta livre conferida) |
| Navegador | Chromium do Playwright (MCP), movimento reduzido, 390 × 844 e 768/1024/1440/1920 × 900; sistema claro e escuro e `?theme=dark` |
| Matriz | 7 telas × 5 larguras × 2 temas: `scrollWidth`, `h1`, primários, `<use>` sem símbolo, console, rede |
| Barra | completa, trilho e oculta, à esquerda e à direita, por Ajustes, pelo botão, pelo `[` e por `?nav=`/`?side=`; escolha lembrada entre telas |
| Interação | dica no hover e no foco, setas, Enter → folha, Esc → foco de volta; toque emulado a 390 (Calendário); encerrar e desfazer (`Ctrl+Z`); revisar lançamento; guardar tarefa; apagar regra e desfazer; erro de hora em Ajustes; modo de demonstração do céu |
| Contraste | varredura automática de todo texto do `<main>` contra o fundo opaco mais próximo, nos dois temas; pares sobre o céu ficam com a medida da W1/K4 (o script não enxerga a camada do chão) |
| Reflow | 320 e 640 px (equivalem a 400% e 200% de zoom em 1280) |
| Referência | decisão de direção §10 e §11, `dados-do-dia.md`, MASTER (com a §10 da K4), críticas `critica-h1a/h1b/s1-v3.md`, revisões `04-*` e `08-revisao-telas-v2-a.md` |

Limites: sem leitor de tela real (NVDA) e sem aparelho de toque real; o toque foi emulado. O
Chromium tem barra de rolagem de 15 px, então a "390" mede 375 de conteúdo. Tudo nesta revisão foi
**verificado** no navegador ou no código, salvo onde está marcado como **inferido**.

---

## 1. Pedidos do dono, tela a tela

Legenda: **A** atende · **AP** atende em parte · **NA** não atende · — não se aplica. Os portais da
Semana e as visões anuais são da parte B.

| Pedido (iteração) | Hoje | Encerramento | Captura | Calendário | Fechamento | Importação | Ajustes |
|---|---|---|---|---|---|---|---|
| Céu pela hora e pelo clima (3) | **A**: gradiente pela altura do sol, sol = agora, chão claro de dia, selo de clima; o modo de demonstração muda hora e clima (verificado: 12:00 dá "sol 78°") | **A**: noite com lua real e estrelas; **AP** no selo: às 22:10 mostra "Céu limpo · 24°" com ícone de sol (leitura das 08:00) | **A** (mesmo céu do Hoje) | — | — | — | **A**: Clima e Cidade do céu em Integrações e Rituais |
| Ajustes (3) | **A**: link na barra e na faixa | **A** | **A** | **A** | **A** | **A** | **A**: as sete seções, quatro estados (conectado, não conectado, erro, sincronizando) e Pulseira "Em breve" |
| Barra recolhível e à direita (3) | **A**: três estados, dois lados, `[`, foco não se perde, lembrada (verificado) | **A** | **A** | **A** | **A** | **A** | **A**: os controles de Aparência mudam a barra da própria tela |
| Interação e retorno (3) | **A**: dica e folha nos blocos, sobra, fatura, hábitos; prévia do encaixe; **AP** pelas setas fora da ordem do tempo (I2) | **A**: aviso com Desfazer, `Ctrl+Z`, foco certo; **AP** pelas setas (I2) | **A**: popover/folha, Esc devolve o foco ao "Anotar", guardar reconta a sobra | **A**: 42 células com dica, setas, folha no toque, camadas anunciadas | **AP**: aviso com desfazer a cada revisão, mas a folha fecha a cada lançamento (M1) | **A**: erro no campo, conferir, importar e desfazer | **A**: dicas nos números, sincronizar, apagar regra com desfazer, erro de hora no campo |
| Sono (3) | **A**: linha de 07:30 a 00:30 com pontas acordar/dormir e pontilhado fora | **A** | **A** | — | — | — | **AP**: janela de sono por dia da semana, mas os quatro campos se chamam só "Acordar"/"Dormir" (M8) |
| Calendário (2) | — | — | — | **A**: 6 semanas, meses vizinhos esmaecidos, 4 camadas, calor, marcos com legenda visível, folha no celular; **AP** nos dados do dia 24 (I1) | — | — | — |
| Cor por categoria, pastel (2 e 3) | **AP**: blocos em pastel com ícone e nome, mas Hobbies (`#e799b7`) e Saúde (`#b0fac8`) não são pastel (I5) | **AP**: idem; IPVA em ciano forte (`#83eafe`) | **A** nos chips de classe | **A**: calor em Aurora, chips de classe no painel | **A**: barra em pastel, hachura só no excesso | **AP**: barra de progresso pintada com a cor de Pessoal (M2) | **A**: categorias com chip, ícone e nome |
| Responsivo (2) | **AP**: 390 a 1920 sem rolagem; a 320 rola (I6) | **AP**: idem | **AP**: idem | **A** | **A** | **A** | **A** |
| Menos texto, olho guiado (2) | **A**: manchete → céu → próximo passo; primário visível no primeiro quadro a 390 | **AP**: a 390 o primário fica no segundo quadro (1 131 px) | **A**: o campo com foco é a tela | **AP**: a 390 o próximo passo fica no segundo quadro (1 005 px) | **AP**: idem (1 104 px) | **A**: a linha do IOF é o que o olho pega | **AP**: a 390 o alerta do Itaú fica a 1 345 px; a página tem 11 262 px e cerca de 1 300 palavras (M4) |

Em 3 segundos, em todas as telas, dá para dizer por onde começar no desktop. O ponto fraco comum é
o celular, onde o mapa, o céu ou a grade empurram o próximo passo para baixo.

## 2. Interações

Tudo verificado no navegador, salvo onde digo o contrário.

| Interação | Mouse | Teclado | Toque (emulado) | Foco volta? | Leitor de tela (pela marcação) |
|---|---|---|---|---|---|
| Blocos do horizonte (Hoje, Encerramento, Captura) | dica abre no hover e fecha ao sair | um ponto de Tab; ← → movem e a dica acompanha (o defeito da H1a foi corrigido pela K4); Esc fecha a dica sem mover o foco; Enter abre a folha | folha | sim, Esc devolve ao bloco | nome inteiro no `aria-label`, dica em `aria-describedby`, resumo do palco antes. **Problema:** a ordem das setas e da leitura é a do DOM: Caminhada → … → Jogo → "Acordou 07:30" → "Dormir 00:30" (I2) |
| Pontas de sono | dica | só por setas; Home vai para Caminhada, não para "acordou" | folha | sim | nome inteiro |
| Sobra (contagem) | dica | Tab + dica; Enter → folha | folha | sim | valor final num `.visually-hidden`; a contagem não é lida |
| Encerrar o dia | — | Enter → aviso "Dia encerrado. 1 tarefa para amanhã, 1 para 31/10.", foco no título do cartão; `Ctrl+Z` reabre e devolve o foco ao "Encerrar o dia" | — | sim | aviso em `role="status"` |
| Anotar (Captura) | abre e fecha | Esc fecha e devolve o foco ao "Anotar"; "Guardar tarefa" fecha, põe a 4ª tarefa e a sobra vai a 2 h 48 | folha a 390 | sim | `aria-expanded` no botão |
| Células do calendário | dica com data, saídas, compromissos e feitos | setas em grade, Enter troca o painel do dia | folha "day-dialog", Esc devolve o foco à célula | sim | nome com data e números; a troca de camada anuncia "Agenda: 29 dias com registro" |
| Revisar lançamentos (Fechamento) | folha por lançamento | foco no título; "Marcar como revisado" fecha, avisa "3 para revisar" com Desfazer e o foco vai a "Revisar 3 lançamentos" | idem | sim | aviso em `role="status"`. Ver M1 |
| Ajustes | Trilho/Direita mudam a barra na hora | dica nos números da manchete, Enter → folha; "Apagar regra" move o foco à regra seguinte e `Ctrl+Z` traz de volta com o foco nela; hora "25:00" dá "Use 24 h, como 08:00 ou 18:30." ligado ao campo; 09:00 recalcula "Livre 4 h 01 · Sobra 2 h 36" | — | sim | interruptor é `<button aria-pressed>` |
| Movimento reduzido | — | com `reduce`, zero animações em Hoje, Calendário, Fechamento e Ajustes; sem `reduce`, só a entrada da narrativa e o sol no Hoje | — | — | — |

Detalhe que diverge entre telas: no Mês o aviso fica logo depois do botão no DOM, então o próximo
Tab chega ao "Desfazer"; no Encerramento o foco vai ao título do cartão e o próximo Tab é "Ver a
semana" (o desfazer fica no `Ctrl+Z` e no menu). As duas formas atendem; o kit deve escolher uma (M6).

## 3. Consistência

### 3.1 Entre telas (o que está igual e deve ficar)

| Item | Situação |
|---|---|
| Casca | a mesma nas sete: barra com `[`, Ajustes no pé, Noite com `aria-pressed`, faixa de áreas com Ajustes no fim a 390, barra inferior com os quatro rituais |
| Narrativa | rótulo do ritual + manchete `h1` + palco + próximo passo com um primário, nas sete |
| Manchetes | todas respondem à pergunta do ritual: "Hoje sobram 3 h 18.", "Ficaram 2 tarefas; a agenda de amanhã está vazia.", "Outubro cabe, menos restaurantes.", "4 lançamentos lidos; 1 valor para conferir.", "Uma conexão pede atenção: o Itaú." O Calendário ("O conserto pesou no sábado.") fala do dia, não do mês; aceitável, porque o Fechamento responde pelo mês |
| Folha, dica, aviso | blocos do kit em todas; mesma alça, mesmo "Fechar", mesmo `role="status"` |
| Voz | sentence case, sem exclamação, verbos com objeto ("Revisar 4 lançamentos", "Abrir o Meu Pluggy", "Desconectar o Google Agenda"), "Passou R$ 212,40 do limite" em vez de "estourou", "cópia de segurança" em vez de "backup" |

### 3.2 Com os dados do dia

| Dado | Onde confere | Onde não confere |
|---|---|---|
| Sobra 3 h 18, Livre 4 h 43, Planejado 1 h 25 | Hoje, Captura, Ajustes (recalcula certo) | — |
| Ocupado na janela 3 h 15 | painel do dia no Calendário | — |
| Saídas de 24/10 R$ 909,00 | Calendário (grade, painel e folha) | — |
| Outubro "Importado, 4 para revisar" | Hoje, Calendário, Fechamento | Importação mostra o mesmo lote (PAG*JOSEMARIA, AMAZON, STEAM, IOF) ainda **não importado**, às mesmas 08:40 (I4) |
| Feito em 24/10 | Encerramento (22:10): Caminhada e IPVA | Calendário (08:40): "2 feitos" e a lista Caminhada + Pagar IPVA, mas às 08:40 a caminhada é às 09:00 e o IPVA foi pago às 10:02, como o próprio Hoje mostra (I1). A tabela dos dados do dia traz as duas coisas sem hora |
| Fatura R$ 4.312,80, fecha 28/10, vence 05/11 | Hoje, Calendário, Fechamento, Importação ("esta amostra não representa a fatura completa") | — |
| Sobra de outubro R$ 2.529,65 = 12.400,00 − 9.870,35 | Fechamento (a soma das seis categorias dá 9.870,35) | Mercado R$ 1.480,22 no Mês e R$ 1.420,15 no Ano: a tabela já diz que o Mês manda; falta a parte B corrigir o Ano |
| Clima | Hoje, Captura, Ajustes ("última busca 08:00") | Encerramento às 22:10 repete a leitura das 08:00 com ícone de sol (decisão pendente da H1a §9) |
| Conexões | Ajustes bate com a tabela (Pluggy com erro no Itaú desde 20/10, Nubank 06:10, celular 07:40, Claude desligado) | "Conectadas 5" conta o Gaming Room com "Sala fechada" (M5) |

### 3.3 O que mudou desde a revisão B5a

| Achado da B5a | Agora |
|---|---|
| C1, primário fora do cartão a 390 | resolvido |
| Blocos do horizonte cinza e sem nome | cor de classe em pastel resolvida; nome **em parte** (I3) |
| Encerramento × Calendário no que foi feito | "Comprar filtro de óleo" sumiu; o conflito agora é de hora (I1) |
| Manchetes fora da regra | resolvido |
| Ícones de marco sem nome, legenda recolhida | resolvido: legenda visível sob a grade |
| CSS local duplicando o kit | resolvido pela K4, com sobras listadas em M9 |

---

## 4. Achados por severidade

Crítico: **nenhum**.

### Importantes

**I1. O Calendário das 08:40 dá como feitos a caminhada das 09:00 e o IPVA das 10:02.**
Telas: `mes-calendario.html` (célula 24, dica, painel "2 feitos" e a lista "Feito"). Fonte: a linha
"Feito em 24/10 (visto no Encerramento e no Calendário)" de `dados-do-dia.md`, escrita antes da
linha "Pagar IPVA feita às 10:02". O dono vai abrir o Hoje e o Calendário lado a lado e ver o mesmo
sábado com e sem as duas coisas feitas.
- Antes: Calendário 08:40 → "2 feitos · Caminhada (hábito) · Pagar IPVA (tarefa)".
- Depois (o que eu faria): Calendário às 08:40 → "Nada feito ainda" no dia 24, sem o ponto de feito;
  e na tabela, "Feito em 24/10 (visto no Encerramento, 22:10)". Alternativa: mudar o Calendário
  para 22:10, mas aí o resto do Mês (08:40) fica em outra hora.

**I2. As setas do horizonte e a leitura do leitor de tela não seguem a ordem do tempo.**
Telas: Hoje, Encerramento e Captura. Os `[data-roving-item]` estão no DOM como Caminhada, (IPVA),
Almoço, Conserto, Jogo, **Acordou 07:30**, **Dormir 00:30**. Resultado verificado: de "Jogo" a seta →
salta para "Acordou", que está na ponta esquerda; de "Caminhada" a seta ← não chega a "Acordou";
Home vai para Caminhada. Fere a ordem visual (WCAG 2.4.3, 1.3.2).
- Antes: `…__block (Caminhada) … __block (Jogo) __end--wake __end--bed`.
- Depois: `__end--wake __block (Caminhada) … __block (Jogo) __end--bed` no DOM; ou o `ui-kit.js`
  ordenar os itens do `[data-roving]` pelo `--t`/`--start`. Vale corrigir no kit e no espécime.

**I3. A 1440 três dos quatro blocos do horizonte não mostram o nome.**
Hoje a 1440: Caminhada e Almoço só com ícone, "Co…", "Jogo d…". O dono pediu "nome completo"; o nome
está no hover, no foco, na folha e em "Agenda em lista", mas a imagem principal da tela continua
anônima à primeira vista. A causa é a escala 05–01 (20 h) que entrou com o sono.
- Antes: bloco de 40 px com só o coração.
- Depois (o que eu faria): rótulo curto **fora** do bloco quando ele tem menos de 96 px, numa linha
  acima dos blocos ("09:00 Caminhada"), a partir de 1024; abaixo disso, como hoje. Cortar a escala no
  acordar (07–01, 18 h) ganha só 10% e não resolve.

**I4. Importação e Fechamento mostram o mesmo lote em dois estados, à mesma hora.**
Fechamento (08:40): "Importado, 4 para revisar" com PAG*JOSEMARIA, AMAZON, STEAM e IOF. Importação
(08:40): os mesmos quatro, ainda não importados, com o IOF para conferir. Como sequência faz sentido
(importar → revisar), mas o rótulo diz a mesma hora.
- Antes: "Mês · outubro de 2026 · 08:40" nas duas.
- Depois: Importação às 08:31 (o momento antes de importar) no rótulo e na tabela dos dados do dia,
  com uma linha "Importação de 24/10, 08:31: 4 lançamentos" que o Fechamento cita.

**I5. Três tons "pastel" não são pastel.** `tokens.css` (bloco "cor v3: pastel"), visível nas telas
do Hoje: `--cat-rosa-pastel-dia` `#e799b7` (Hobbies) é um rosa médio, `--cat-folha-pastel-dia`
`#b0fac8` (Saúde) e `--cat-petroleo-pastel-dia` `#83eafe` (Dinheiro) são verde e ciano saturados. No
horizonte, o Jogo e o IPVA puxam o olho mais que o resto, e Família (`#ffdde6`) e Hobbies ficam dois
rosas que só a claridade separa. O pedido do dono foi "tons pastéis quando a cor preenche formas".
- Antes: claridade e saturação desiguais entre os dez pastéis do Dia.
- Depois: refazer os dez com a mesma claridade e croma baixo (por exemplo OKLCH L ≈ 0,90, C ≤ 0,06,
  mantendo o matiz), e validar de novo vizinhas e daltonismo (§3.15 de `03`). No Noite os "pastéis"
  são tons médios escuros (`#795c11`, `#53213b`); passam o contraste com `--fg` (5,07 a 10,57:1,
  medido), então só pediria o mesmo nivelamento de claridade. É trabalho de kit, não de tela.

**I6. A 320 px as três telas do Hoje rolam na horizontal** (WCAG 1.4.10, equivale a 400% de zoom
em 1280). Medido: `scrollWidth` 337 numa janela de 320 no Hoje e na Captura (a grade das Salas,
duas capas lado a lado, passa da borda) e 336 no Encerramento (não localizei o elemento exato). As
outras quatro telas não rolam. A 390, nenhuma rola.
- Antes: `.salas-grid` em duas colunas fixas.
- Depois: `grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr))` ou uma coluna
  abaixo de 360 px; refazer a medida a 320 no Encerramento.

### Moderados

| # | Achado | Onde | Correção (antes → depois) |
|---|---|---|---|
| M1 | Revisar os 4 lançamentos pede 4 voltas: a folha fecha a cada "Marcar como revisado" e é preciso abrir de novo em "Revisar 3 lançamentos" | Fechamento | folha fecha → a folha passa para o próximo lançamento com "2 de 4" no título e o aviso com desfazer; fecha sozinha no último |
| M2 | A barra de progresso da leitura usa `--cat-vida-pessoal-pastel` (lavanda): cor de classe como cor de interface (invariante 20) | Importação, regra local `.read-progress i` | `background: var(--cat-vida-pessoal-pastel)` → `var(--fg-muted)`, que já era o valor do CSS base da tela |
| M3 | A ilustração do Mês (`v2/05-mes-1440x360.png`, papel creme) fica igual na Noite e vira a área mais clara da tela | Calendário e Fechamento, `?theme=dark` (verificado a 390 e pelo arquivo) | mesma imagem → variante noturna da peça, ou `filter`/véu pelo token `--ceu-tema-escurece` como no céu |
| M4 | No celular o próximo passo cai no segundo quadro em quatro telas: Encerramento (1 131 px), Calendário (1 005), Fechamento (1 104) e Ajustes (1 345, com a página de 11 262 px) | 390 | até 719 px, o próximo passo vem logo depois da manchete (o palco depois) ou o palco encolhe; em Ajustes, o cartão do Itaú antes do mapa |
| M5 | "Conectadas 5" conta o Gaming Room com "Sala fechada" | Ajustes, manchete e folha | separar as salas: "Conectadas 3 · Salas 1 de 2 abertas · Com erro 1 · Não conectadas 1", ou contar como "Ligadas" com nota |
| M6 | O Desfazer do aviso é alcançável por Tab no Mês e não no Encerramento | Encerramento × Mês | escolher no kit: aviso logo depois da ação no DOM (como o Mês) e documentar na §5.3 |
| M7 | Alvos de toque a 390 abaixo de 24 px: bloco do IPVA no Encerramento 9 × 36, Caminhada 13 × 36, pontas de sono 29 × 18; segmentos da barra do Fechamento 28–39 × 44 (WCAG 2.5.8 pede 24) | Hoje, Encerramento, Captura, Fechamento | já está na lista da K4 (10.3); o caminho equivalente existe ("Agenda em lista", setas, legenda), então fica para o frontend testar no aparelho |
| M8 | Os quatro campos da janela de sono se chamam só "Acordar" e "Dormir", sem grupo: o leitor ouve "Acordar, 07:00" e "Acordar, 07:30" sem saber qual é o dia útil | Ajustes › Rituais | `<fieldset><legend>Segunda a sexta</legend>` e `<legend>Sábado e domingo</legend>` em volta de cada par (WCAG 1.3.1) |

### Menores

| # | Achado | Onde | Correção |
|---|---|---|---|
| m1 | Os `<summary>` do Mês usam o triângulo nativo ("Escala e marcos", "Ações do mês", "Como calculamos", "Arquivo e valores"); o Hoje e Ajustes usam o chevron do kit. O "Feito" do painel do dia é um `<details>` fechado sem chevron e parece seção vazia | Calendário, Fechamento, Importação | `.fold` com `.fold__chevron` (MASTER §5.5) |
| m2 | O selo do clima às 22:10 usa o ícone de sol | Encerramento | `i-clima-limpo` → variante noturna (lua) depois do pôr do sol, junto da decisão da leitura das 22:00 |
| m3 | No horizonte do Encerramento, o ✓ de feito some nos blocos estreitos (Caminhada, IPVA, Almoço) | Encerramento | o ✓ fica na dica; aceitável, mas um ponto de 6 px no filete marcaria "feito" em qualquer largura |
| m4 | O rótulo do ritual no Mês tem um vão a mais ("Mês   · outubro de 2026") | três telas do Mês | tirar o "·" do `<span>` ou o `gap` do `.headline__kicker` |
| m5 | CSS local com valor cru nas telas do Mês (`font-size:12px`, `padding:20px`, `style="width:100%"` no `<main>`) e `.month-tabs` local, quando a §5.5 diz que `.segmented--nav` foi feito para "Calendário · Fechamento · Importação" | três telas do Mês | trocar por tokens e por `.segmented--nav`; ou registrar na §5.5 que `.month-tabs` fica |
| m6 | "Para conferir" e "Não lido" lado a lado no mesmo lançamento; o chip "Lazer" encosta no nome | Importação | manter só a pílula; "Não lido" vira "—" na coluna do valor; `gap` de 8 px antes do chip |
| m7 | O índice "Nesta página" não marca a seção em que se está | Ajustes ≥ 1200 | `aria-current="true"` no link da seção visível |
| m8 | O card "TomorrowPath" do mapa tem borda escura grossa e parece selecionado | Ajustes | borda normal; o destaque fica só no card com erro |

### Contraste (verificado)

A varredura de todo texto do `<main>` nas sete telas, Dia e Noite, não achou par de texto abaixo de
4,5:1 (ou 3:1 em texto grande). Os únicos avisos foram os rótulos sobre o chão do céu ("nasce",
"põe", "acordou", "dormir"), que o script mede contra o fundo da página porque o chão é outra camada;
nas capturas eles leem bem, e a W1/K4 mediu 5,70:1 no pior caso. Texto dos blocos em Noite sobre o
"pastel" escuro: 5,07 a 10,57:1.

### O que está bom e deve ficar

- **O céu vivo.** É o melhor elemento do conjunto: sol na altura real às 08:40, chão claro de dia,
  noite com lua e estrelas às 22:10, clima por cima e modo de demonstração escondido. Responde ao
  pedido 1 da iteração 3 por inteiro.
- **Sono como pontas da linha.** "acordou 07:30" e "dormir 00:30" com o pontilhado fora dão o dia
  inteiro sem virar nota de sono.
- **Ajustes como mapa de onde o dado fica.** As três janelas (Neste PC, Na sua tailnet, Na internet)
  ligam a marca à privacidade e mostram o erro do Itaú sem alarme. A manchete é a melhor do conjunto.
- **Retorno com desfazer** igual em todas as ações que tiram algo da tela, com `Ctrl+Z` e o foco no
  lugar certo depois de desfazer.
- **Barra lateral**: os três estados e os dois lados funcionam por Ajustes, pelo botão e pelo `[`, a
  escolha passa de uma tela para outra e o foco nunca cai no `<body>`.
- **Calendário**: grade, legenda de marcos visível, conta fixa fora da escala de calor (dia 10, R$
  3.200 sem cor), painel do dia com classes em chip e a folha no celular.
- **Fechamento**: hachura só nos R$ 212,40 que passaram, soma das categorias igual às saídas.
- **Importação**: "Nada foi gravado." e "Esta amostra não representa a fatura completa" são honestos
  e calmos, como a voz pede.
- **Movimento**: nada anda com movimento reduzido; sem ele, só a entrada e o sol.

---

## 5. Veredito para o dono

**Sim, com seis correções antes.** O conjunto Hoje, Mês e Ajustes já serve de referência para a
implementação: a casca, a narrativa, os padrões de interação e o céu estão estáveis e iguais entre
as telas, e nenhuma falha bloqueia uso. O que falta corrigir é pequeno e localizado:

| Correção | Quem | Tamanho |
|---|---|---|
| I1 e I4: horas e "feito" no `dados-do-dia.md` e no Calendário/Importação | coordenador + uma tela | uma tarde |
| I2: ordem do DOM das pontas de sono (ou ordenação no `ui-kit.js`) | kit | pequeno |
| I3: rótulo externo dos blocos estreitos | kit (`.live-sky`) | médio |
| I5: nivelar os dez pastéis e revalidar | kit (tokens) | médio |
| I6: grade das Salas a 320 | tela | pequeno |

O que ainda é **decisão do dono** (não dá para resolver na tela):

1. **Escala do horizonte**: manter 05–01 (o dia inteiro, com sono) ou cortar no acordar e aceitar
   que o dormir fique na ponta. Eu manteria 05–01 e resolveria o nome com o rótulo externo (I3).
2. **Clima no Encerramento**: mostrar a leitura das 22:00 (o certo no app) e com ícone de noite.
3. **Modo de demonstração**: sai do app ou vai para Ajustes › Sobre. Eu levaria para Sobre.
4. **Revisão de lançamentos em sequência** (M1): folha que avança sozinha, ou fila na própria tela
   como era na v2.
5. **Celular**: aceitar o próximo passo no segundo quadro em quatro telas, ou subir o próximo passo
   para logo depois da manchete abaixo de 720 px (M4). Eu subiria.

Sem leitor de tela real, sem aparelho de toque real e sem teste com o dono: essas três conferências
ficam para a fase de implementação.
