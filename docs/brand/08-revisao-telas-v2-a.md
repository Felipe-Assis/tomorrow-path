# 08a — Revisão das telas v2, parte A (Hoje e Mês)

Worker B5a, iteração 2, 24/10/2026. Revisão independente, somente leitura, das seis telas de
`docs/design/drafts/`: `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html` (D2a) e
`mes-calendario.html`, `mes-fechamento.html`, `mes-importacao.html` (D2b). Skills:
`marketing:brand-review`, `design:design-critique`, `design:accessibility-review`.

## Resumo

1. **As seis telas respondem ao dono.** Todas abrem com manchete, um protagonista e um próximo
   passo; o calendário do mês existe e funciona nas quatro camadas; a cor por categoria e por
   classe entrou com ícone e nome. Em 3 segundos dá para dizer por onde começar em todas.
2. **Um achado crítico, já corrigido durante a revisão:** com o `ui-kit.css` das 19:56, a 390 px o
   botão primário do Hoje, do Encerramento e da Captura saía do cartão (o `body` media 539 px numa
   janela de 375). A causa era o bloco `.next-step` novo da K2 somado ao `.next-step` local das
   telas da D2a. O kit das 20:05 corrigiu; conferi a 375 e a 390 sem rolagem. Fica o pedido de
   apagar o CSS local duplicado, que causou o problema (C1, I9).
3. **Onze achados importantes:** os mais sérios são dados do mesmo dia que não batem entre
   Encerramento e Calendário (o que foi feito em 24/10 e se amanhã tem agenda), manchetes que fogem
   da regra ("Outubro, um dia de cada vez.", "amanhã está livre"), blocos do horizonte sem cor de
   classe e sem nome, e passos do fechamento sem ícone.
4. **Consistência:** a casca é a mesma nas seis; a narrativa não. Cada worker montou manchete e
   próximo passo com classes próprias, e é exatamente essa duplicação que quebrou o celular. Depois
   da K2, as seis devem usar só os blocos do kit.

## Como revisei

| Item | Como |
|---|---|
| Servidor | `python -m http.server 8811 --bind 127.0.0.1` na raiz do repositório; parado no fim |
| Navegador | Chromium do Playwright (MCP), janela de 390 × 844 e 768/1024/1440/1920 × 900, Dia e `?theme=dark` |
| Combinações | 6 telas × 5 larguras × 2 temas = 60, com medida de `scrollWidth`, `h1`, primários visíveis, alvos, erros de console e respostas ≥ 400 |
| Interação | as quatro camadas do calendário; Tab do início ao fim no calendário; foco e `inert` da captura a 768 e 1440 |
| Contraste | cores resolvidas no navegador, fórmula WCAG; pares já medidos pela D2a e pela D2b citados como deles |
| Comparação | v1 em `docs/design/v1/` e o diagnóstico da N1 §1 |
| Referência | decisão §10 e §10.1, N1, `02-voz-e-tom.md` (vocabulário fixado e glossário), MASTER, ui-kit, críticas D2a v2 e D2b v2 |

Limites: não usei leitor de tela real nem zoom de 200%. A janela do Chromium tem barra de rolagem de
15 px, então a "390" mede 375 de conteúdo; refiz a medida com 405 (390 úteis) e o defeito crítico é
o mesmo. Durante a revisão a K2 estava mexendo no `ui-kit.css`: a revisão foi feita com o kit das 19:56 e o
C1 foi conferido de novo com o kit das 20:05.

Resultado geral das 60 combinações: 0 erro de console, 0 resposta ≥ 400, 0 requisição fora de
`127.0.0.1`; rolagem horizontal **só** em Hoje, Encerramento e Captura abaixo de 720 px (achado C1,
corrigido no kit às 20:05 e conferido de novo).

---

## 1. Os 5 pontos do dono, tela a tela

Legenda: **A** atende · **AP** atende em parte · **NA** não atende · — não se aplica.

| Tela | (1) Calendário do mês | (2) Visualizações novas | (3) Cor não monocromática, ícones | (4) Responsivo de verdade | (5) Mais imagem, olho guiado (3 s) |
|---|---|---|---|---|---|
| Hoje | — | **AP**: o horizonte sobre o céu é novo e bonito, mas a 1440 dois dos quatro blocos não têm nome e a 768/390 nenhum tem; o dado some dentro da imagem | **AP**: tarefas e hábitos têm classe com cor, ícone e nome; os blocos do horizonte, que são a agenda, continuam cinza | **A** com o kit das 20:05 (com o das 19:56, o primário saía do cartão a 390: C1); 768, 1024, 1440 e 1920 reorganizam bem; a 768 os blocos do céu perdem todos os nomes (I4) | **A**: manchete → céu → cartão. O olho começa certo. Ponto fraco: metade do céu é área vazia cor de pêssego e as capas das salas são placas lisas |
| Encerramento | — | **AP**: o dia percorrido sobre o céu da noite, blocos com "feito"; mesmos blocos sem nome | **AP**: mesma situação do Hoje | **A** com o kit das 20:05 (C1 também pegava os botões do rodapé do cartão a 390); 1440 e 1920 com decisões à esquerda e hábitos à direita, como a N1 pede | **A**: a decisão das 2 tarefas está logo abaixo do céu, com o primário dentro; antes ficava abaixo da dobra |
| Captura | — | — | **A**: fila de classes com cor, ícone e nome | **AP**: folha a 390, diálogo a 768 e popover a partir de 1024, como a N1 pede; mas no desktop a entrada "Anotar tarefa" fica abaixo da dobra (I8) | **A**: o campo com foco é a tela; nada compete |
| Calendário | **A**: 6 semanas, dias de setembro e novembro esmaecidos, camadas Gastos/Agenda/Feito/Tudo, intensidade por dia, marcos com ícone, folha no celular, painel ao lado no desktop | **A**: calor em Aurora para gasto, em verde para agenda e feito; modo Tudo com três linhas de ícone + número | **A** na cor; **AP** nos ícones de marco: sete ícones de 16 px sem nome visível e com a legenda recolhida (I10) | **A**: grade compacta com pontos a 390, painel abaixo a 1024, ao lado a 1440 e 1920 | **AP**: o olho vai à grade, certo; a "faixa ilustrada" é um cartão-postal de 140 × 45 px num fundo cinza e parece ícone, não imagem |
| Fechamento | — | **AP**: a barra de categorias com hachura em Restaurantes é clara; não há comparação com o limite nem com meses anteriores | **A**: seis segmentos com cor, ícone e nome; Outros neutro; hachura no que passou | **A**: folha + passo lado a lado a 1440; fila de revisão aberta a 1920; empilhado a 390 | **A**: a sobra de R$ 2.529,65 é o maior objeto; o passo atual está à direita com o único primário. A ilustração da cabeça da folha ainda é pequena |
| Importação | — | — | **AP**: tela de trabalho quase toda neutra; a linha do IOF não mostra categoria nem ícone (a N1 pede ícones de leitura) | **A**: cartão empilhado a 390; tabela + "Arquivo original" lado a lado a 1920 | **A**: a linha do IOF aberta, com o trecho da fatura e o campo, é o que o olho pega; sem ilustração enquanto se trabalha, como a N1 decidiu |

**Leitura de conjunto:** os pontos 1, 3 e 5 avançaram muito em relação à v1 (que tinha `h1` com o
nome do ritual, três números do mesmo tamanho e telas separadas para celular). O ponto 2 é mais da parte B (Ano); aqui o calendário
cumpre o pedido.
O ponto 4 está atendido nas seis com o kit das 20:05; com o das 19:56 falhava nas três do Hoje.

---

## 2. Narrativa da N1

### 2.1 Zonas por tela

| Tela | Manchete (`h1`) | Protagonista | Próximo passo | Apoio quieto? |
|---|---|---|---|---|
| Hoje | "Hoje sobram 3 h 18." — 5 palavras, número, termo fixado (Sobra) | céu da manhã + horizonte 07–23, "agora" como sol | "Caminhada às 09:00, em 20 min" + "Encaixar as 2 tarefas" | sim: tarefas, hábitos, meta, dinheiro, salas sem caixa |
| Encerramento | "Ficaram 2 tarefas; amanhã está livre." — 6 palavras; "livre" fora do sentido fixado (I2) | céu da noite + dia percorrido, lua no "agora" | cartão de decisão com Amanhã/Outro dia/Deixar de lado + "Encerrar o dia" | sim |
| Captura | título da folha "Anotar tarefa" (é ação, ficha 3.11) | o campo | "Guardar tarefa" | sim: fila de envio recolhida |
| Calendário | muda por camada: "O conserto pesou no sábado." · "Quarta, 21: a agenda ficou cheia." · "Segunda, 5: cinco coisas feitas." · "Outubro, um dia de cada vez." (I3) | a grade | "Fatura fecha em 28/10." + "Revisar 4 lançamentos" (o mesmo nas quatro camadas) | sim: painel do dia, legenda recolhida |
| Fechamento | "Outubro cabe, menos restaurantes." — 4 palavras, usa "cabe", a palavra da marca | folha com a sobra e a barra de categorias | passos + "Faltam 4 para revisar." + "Revisar 4 lançamentos" | sim, mas "R$ 212,40 acima do limite." usa outro termo (I6) |
| Importação | "Li 4 lançamentos; 1 valor precisa de você." — 7 palavras; primeira pessoa (I7) | a linha do IOF aberta | "Conferir correção" dentro do protagonista; **não há cartão de próximo passo** (I9) | sim: lidos recolhidos |

### 2.2 Orçamento de palavras (texto corrido)

O coordenador esclareceu à D2b que o teto da N1 vale para texto corrido, não para dados estruturados.
Contei à mão a prosa da primeira tela a 1440 (manchete, frases, títulos de cartão, notas; sem
valores, datas, nomes de tarefa, rótulos de grade). **Inferido**, contagem manual.

| Tela | Prosa na primeira tela | Teto N1 (45) | Observação |
|---|---:|---|---|
| Hoje | ~30 | dentro | o que pesa são os dados (classes, estados dos hábitos), não frases |
| Encerramento | ~40 | dentro | "Para cada uma: amanhã, outro dia ou deixar de lado." repete os botões logo abaixo e pode sair |
| Captura | ~20 | dentro | |
| Calendário | ~20 | dentro | a legenda recolhida tem jargão (M4) |
| Fechamento | ~15 | dentro | |
| Importação | ~25 | dentro | |

Para comparação, a contagem bruta de tudo que é visível no `<main>` a 1440 (dados incluídos) deu:
Hoje 180, Encerramento 159, Captura 213 (com o Hoje atrás), Calendário 575 (42 células com valor),
Fechamento 119, Importação 145.

### 2.3 Marca e voz (`marketing:brand-review`)

| Item | Onde | Severidade | Sugestão |
|---|---|---|---|
| frase de efeito sem número | Calendário, camada Tudo: "Outubro, um dia de cada vez." | alta | ver I3 |
| "livre" com outro sentido | Encerramento, manchete | alta | ver I2 |
| app em primeira pessoa | Importação: "Li 4 lançamentos" | média | ver I7 |
| "acima do limite" × "passou" | Fechamento × Hoje | média | ver I6 |
| "Concluir revisão" | Fechamento a 1920 | média | ver I6 |
| número por extenso | Calendário, Feito: "cinco coisas feitas" | baixa | "5 coisas feitas" ou "5 feitos" |
| mês em maiúscula, sem "de" | Mês: "Mês · Outubro 2026" | baixa | "Mês · outubro de 2026" (M1) |
| hora fora do padrão | painel do dia: "Na janela das 8 às 18" | baixa | "08:00–18:00" (M3) |
| linguagem de protótipo na interface | "Total da amostra", "Recorte ilustrativo", "Cortes P40/P65…" | baixa | ver M4 |

**Compliance:** nenhuma promessa financeira, superlativo ou comparação com concorrente. Os rodapés
"Prévia até 24/10 · dados de exemplo" e "nenhuma conexão com o banco" deixam claro que é protótipo.
Nada a escalar.

---

## 3. Consistência entre telas

### 3.1 O que está igual (bom)

| Item | Situação |
|---|---|
| Casca | `.app-nav` de 232 px a partir de 1024, trilho de 84 px a 768, `.area-strip` + `.bottom-nav` a 390, nas seis |
| `aria-current` | Hoje marcado em Hoje, Encerramento e Captura; Mês em Calendário, Fechamento e Importação, nas três navegações; subnavegação do Mês com `aria-current="page"` |
| `<title>` | página primeiro ("Hoje · TomorrowPath", "Fechamento do mês · TomorrowPath"), como o vocabulário fixado manda |
| Números do dinheiro | fatura R$ 4.312,80, fecha 28/10, vence 05/11; Restaurantes R$ 812,40 (passou R$ 212,40); "4 lançamentos para revisar" no Hoje = "Revisar 4 lançamentos" no Mês = as 4 linhas da importação (R$ 38,00 + 157,90 + 109,15 + IOF 4,37; soma 305,05). A soma das categorias fecha em R$ 9.870,35 e a sobra em R$ 2.529,65 |
| Agenda de 24/10 | 09:00 Caminhada, 11:00 Almoço com a família, 15:00 Conserto do carro, 20:00 Jogo: mesma no Hoje, no Encerramento e no painel do calendário; "3 h 15 na janela" do calendário bate com os 6 h 45 livres do Hoje (10 h − 6 h 45) |
| Classes | Caminhada = Saúde no Hoje e no calendário; Casa, Pessoal, Família, Hobbies com a mesma cor e ícone |

### 3.2 O que diverge

| Item | Telas | Divergência | Correção |
|---|---|---|---|
| Feito em 24/10 | Encerramento × Calendário | Encerramento: "Feito 1 de 3" (Pagar IPVA) e Caminhada feita. Calendário: "2 feitos: Caminhada, Comprar filtro de óleo"; sem Pagar IPVA, e "Comprar filtro de óleo" não existe na lista do Hoje | I1 |
| Amanhã, 25/10 | Encerramento × Calendário | Encerramento: "agenda vazia". Calendário, camada Agenda: 25/10 com 1 h de compromisso | I1 |
| Blocos de narrativa | D2a × D2b | D2a: `.headline` + `.next-step` locais; D2b: `.d2-head` + `.eyebrow` + `.next-step.calendar-next` (uma frase em Inter) + `<aside class="next-step">` com os passos; Importação sem cartão de próximo passo | I9 |
| Tamanho da manchete curta | Hoje × Mês | "Hoje sobram 3 h 18." a 61 px; "O conserto pesou no sábado." (também curta) a 49 px | I9 |
| Rótulo acima da manchete | Hoje × Mês | "**Hoje** · sábado, 24 de outubro · 08:40" × "Mês · Outubro 2026" (sem negrito, mês maiúsculo) | I9, M1 |
| "passou do limite" | Hoje × Fechamento | "passou R$ 212,40" × "R$ 212,40 acima do limite." | I6 |
| Classe na agenda | Hoje/Encerramento × Calendário | no painel do calendário cada compromisso tem a classe; no horizonte do Hoje os mesmos compromissos são blocos cinza | I4 |
| Ícone de hábito | Hoje × Calendário | Caminhada usa o coração (Saúde) no Hoje e outro ícone, em arco, no "Feito" do calendário | M12 |

---

## 4. Acessibilidade (`design:accessibility-review`, WCAG 2.1 AA)

### 4.1 Contraste dos pares medidos nesta revisão

| Elemento | Dia | Noite | Mínimo | Passa? |
|---|---:|---:|---:|---|
| pílula "agora 08:40" (`--aurora-text` / superfície) | 6,81 | 8,67 | 4,5 | sim |
| régua de horas (`--fg-muted` / `--bg`) | 5,20 | 8,55 | 4,5 | sim |
| rótulo "Mês · Outubro 2026" | 5,20 | 8,55 | 4,5 | sim |
| "R$ 3.200 fixas" na célula (10 px) | 6,12 | 7,80 | 4,5 | sim, mas 10 px é pequeno demais (M7) |
| "R$ 212,40 acima do limite." | 9,74 | 14,82 | 4,5 | sim |
| pílula do passo "Fechado" | 11,46 | 13,53 | 4,5 | sim |
| placeholder "0,00" do campo da importação | 4,61 | **3,54** | 4,5 | **não na Noite** (M6): é o cinza padrão do navegador, fora dos tokens |

Pares das ilustrações, do calor e das classes foram medidos pela D2a (§5) e pela D2b ("Evidência e
contraste"); não encontrei motivo para refazer. Ponto de atenção que eles mesmos registraram: o
primeiro passo de calor fica a 2,05:1 da superfície; no desktop isso é aceitável porque todo número
está numa placa de superfície e o valor está no nome acessível.

### 4.2 Status e categoria nunca só por cor

| Onde | Situação |
|---|---|
| Classes (tarefas, hábitos, agenda do painel, captura) | cor + ícone + nome: ok |
| Categorias do fechamento | cor + ícone + nome; Restaurantes com hachura: ok |
| Calor do calendário | valor escrito na placa e no nome acessível: ok |
| Passos do fechamento | **não**: "Importado", "Revisado", "Fechado" só se distinguem pela borda (fina, grossa, tracejada); nenhum ícone (I5) |
| Marcos do calendário | ícone sem nome visível; o nome está no `aria-label` da célula e na legenda recolhida (I10) |
| Importação "Para conferir" / "Não lido" | texto sem ícone; aceitável, mas o kit tem `.status-pill` (M10) |

### 4.3 Teclado e foco

- Calendário: Tab segue pular-conteúdo → logo → navegação → Noite → abas do Mês → camadas
  (`aria-pressed`) → **uma** parada na grade (hoje) → "Escala e marcos" → "Ver em tabela" →
  primário. Anel de 2 px no acento em todos. Ordem igual à visual.
- Dinheiro e Tempo, que não existem, ficam fora do Tab, como o MASTER manda.
- Captura: foco no campo ao abrir; abaixo de 1024 o fundo fica `inert` (navegação, manchete, céu e
  próximo passo); a partir de 1024 é popover sem fundo inerte, e aí há **dois** primários visíveis
  ("Encaixar as 2 tarefas" e "Guardar tarefa"). Aceitável num popover, mas vale rebaixar o do fundo
  enquanto o popover está aberto (M9).
- Fechamento e Importação têm só o `h1`; nenhuma seção tem `h2` (M8). Quem navega por títulos não
  acha a folha, o passo atual nem a lista.

### 4.4 Alvos

- 390: nenhum alvo menor que 44 px (com o kit das 19:56, o botão do C1 ficava fora da tela e não
  era alcançável pelo toque). Os checkboxes de 22 px do Hoje estão dentro de um `<label>` da linha inteira (343 × 74):
  ok.
- Desktop: os `<summary>` ("Escala e marcos", "Ver em tabela", "Como calculamos", "Arquivo e
  valores") medem 19 px de altura, abaixo do `--target-min` de 32 px que o kit usa no desktop (M11).

### 4.5 Movimento

Nenhuma regra de `transition` ou `animation` fora de `prefers-reduced-motion: no-preference` nas seis
telas (varredura das folhas de estilo no navegador). Ok.

---

## 5. Achados por severidade

### Crítico

**C1. A 390 px o primário sai do cartão no Hoje, no Encerramento e na Captura.**

> **Situação:** corrigido no `ui-kit.css` das 20:05 (a K2 trocou o `flex-basis: 100%` por largura
> cheia no botão). Conferido às 20:06: Hoje e Encerramento a 375 e 390 com `scrollWidth` igual à
> janela e o botão em x = 36–327 (375). O registro abaixo fica porque a causa de fundo, o CSS local
> duplicado, continua nas telas.

- **Onde:** `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html`, toda largura abaixo
  de 720 px.
- **Problema:** o botão "Encaixar as 2 tarefas" fica em x = 344–539 numa janela de 375 px; o
  Encerramento faz o mesmo com "Encerrar o dia" e "Deixar para depois". O `body` passa a medir 539 px
  e o botão aparece cortado à direita. É a ação principal da tela mais usada no celular.
- **Causa (verificada):** o `ui-kit.css` de 19:56 ganhou o bloco canônico `.next-step` com
  `@media (max-width: 719px) { .next-step__actions { display: grid; flex-basis: 100%; } }`. As telas
  da D2a têm o próprio `.next-step` (`hoje.html` linha 115) com `flex-direction: column`. Em coluna,
  `flex-basis: 100%` vira altura e o grid das ações escapa para a direita. Tirando o `flex-basis` no
  navegador, o botão volta para x = 36–342 e o `body` para 375 px. A captura `hoje-390.png` da D2a
  (19:28) mostra a tela certa: é regressão do kit, não da tela.
- **Correção (para a K2, no kit):**
  - antes: `.next-step__actions { display: grid; flex-basis: 100%; }`
  - depois:
    ```css
    @media (max-width: 719px) {
      .next-step { flex-direction: column; align-items: stretch; }
      .next-step__actions { display: grid; }
      .next-step__actions .button { width: 100%; }
    }
    ```
  - e, nas três telas da D2a, apagar as regras locais de `.next-step*` (linhas 111–115 do
    `hoje.html` e as equivalentes) para que só o kit defina o bloco. Conferir de novo a 375 e a 390.
- **Ainda aberto (kit das 20:05):** a 1920 o botão do Hoje continua na ponta direita do cartão
  (x = 1597–1792, com o texto terminando em 623); a D2a tinha deixado o botão junto do texto. O
  `__body` com `flex: 1 1 12rem` cresce e anula o `justify-content: flex-start` do kit a 1800+.
  Correção: `@media (min-width: 1800px) { .next-step__body { flex-grow: 0; } }`.

### Importantes

**I1. Os dados de 24 e 25/10 não batem entre Encerramento e Calendário.**

- **Onde:** `hoje-encerramento.html` (manchete, linha de apoio, "Amanhã") × `mes-calendario.html`
  (painel do dia 24, camada Agenda do dia 25).
- **Problema:** o dono vai abrir as duas telas no mesmo dia. Uma diz que a tarefa feita foi Pagar
  IPVA; a outra, que foi "Comprar filtro de óleo", tarefa que não existe no Hoje. Uma diz que amanhã
  a agenda está vazia; a outra mostra 1 h de compromisso no dia 25.
- **Correção:** um conjunto de dados só (o apêndice), copiado nas duas telas.
  - antes (calendário, Feito de 24/10): "Caminhada · hábito / Comprar filtro de óleo · tarefa"
  - depois: "Caminhada · hábito / Pagar IPVA · tarefa"
  - antes (calendário, Agenda de 25/10): "1 h"
  - depois: dia 25 sem compromisso (célula sem cor). Se a D2b preferir manter 1 h, o Encerramento
    muda para "Amanhã, domingo 25/10: 1 tarefa · 1 compromisso" e a manchete deixa de dizer que
    amanhã está vazio.

**I2. A manchete do Encerramento usa "livre" num sentido que o vocabulário fixado não permite.**

- **Onde:** `hoje-encerramento.html`, `h1`.
- **Problema:** "Livre" é um número definido ("tempo sem compromisso, já sem a folga de 30%",
  vocabulário fixado F-22). "Amanhã está livre" usa a palavra como adjetivo, e ainda contradiz o
  apoio logo abaixo (amanhã tem 1 tarefa e a revisão da semana, e uma das 2 tarefas abertas está
  indo para lá).
- **Correção:**
  - antes: "Ficaram 2 tarefas; amanhã está livre."
  - depois: "Ficaram 2 tarefas; a agenda de amanhã está vazia." (9 palavras, mesmo fato, sem o
    termo técnico). Depois de I1, a frase tem de bater com o calendário.

**I3. A manchete do calendário vira frase de efeito na camada Tudo.**

- **Onde:** `mes-calendario.html`, camada Tudo; e, menor, a camada Feito.
- **Problema:** "Outubro, um dia de cada vez." não tem número nem resposta (N1 P1) e é o tipo de
  frase inspiracional que a voz proíbe ("sem frase inspiracional sobre o futuro"). Na camada Feito,
  "cinco" por extenso foge da regra de algarismos.
- **Correção:**
  - antes: "Outubro, um dia de cada vez."
  - depois: "Quarta, 21 foi o dia mais cheio de outubro." (a camada Tudo junta as três; a frase vem
    do dia com mais peso somado, como as outras camadas fazem)
  - antes: "Segunda, 5: cinco coisas feitas."
  - depois: "Segunda, 5: 5 coisas feitas."

**I4. Os blocos do horizonte não têm cor de classe e quase nunca têm nome.**

- **Onde:** `hoje.html` e `hoje-encerramento.html`, protagonista, todas as larguras.
- **Problema:** o dono pediu "codificar por cor as classes de tarefa"; o MASTER (invariante 21) diz
  que bloco de agenda leva a cor da classe (wash + borda) com ícone e nome. No protagonista do Hoje
  os quatro blocos são cinza. E o rótulo some abaixo de 72 px: a 1440 e a 1920 a Caminhada (que é o
  próximo passo) e o Almoço são blocos sem nome; a 768 e a 390, nenhum bloco tem nome. O
  protagonista mostra que há coisas, mas não quais. O calendário, na mesma tela de dados, mostra as
  classes.
- **Correção:**
  - antes: `<div class="sky-horizon__block" style="--start:…">` cinza; rótulo escondido por
    `@container (max-width: 72px)`
  - depois: o bloco recebe `data-cat="vida-saude"` (fundo `--cat-wash`, borda `--cat`,
    contorno 3:1 `--horizon-busy-edge` mantido) e, quando o nome não cabe, mostra só o ícone da
    classe de 16 px (o nome inteiro continua em "Agenda em lista" e no nome acessível). O bloco do
    próximo passo mostra sempre o horário ("09:00") mesmo estreito.

**I5. Os passos do fechamento não têm ícone; o estado está só na borda.**

- **Onde:** `mes-fechamento.html`, `<ol class="closing">`, todas as larguras.
- **Problema:** "Importado" (feito), "Revisado" (atual) e "Fechado" (futuro) diferem só por borda
  fina, grossa ou tracejada. O MASTER §5 pede "cada passo com o ícone do seu estado" e a invariante
  5 pede ícone + texto. O passo atual tem `aria-current="step"`, mas "Importado" não diz a quem não
  vê que já foi feito.
- **Correção:**
  - antes: `<li class="closing__step closing__step--done">Importado</li>`
  - depois: `<li class="closing__step closing__step--done"><svg aria-hidden="true">…feito…</svg>Importado<span class="visually-hidden">, concluído</span></li>`;
    o atual com o ícone de "para revisar"; o futuro com o ícone de passo à frente. E a linha de
    estado com o texto fixado: "Revisado: faltam 4 para revisar" (hoje: "Faltam 4 para revisar.").

**I6. Termos diferentes para a mesma coisa no Mês.**

- **Onde:** `mes-fechamento.html` (apoio e fila de revisão a 1920), `mes-importacao.html` (rodapé da
  prévia).
- **Problema e correção:**

| Antes | Depois | Por quê |
|---|---|---|
| "R$ 212,40 acima do limite." | "Passou R$ 212,40 do limite." | o Hoje diz "passou R$ 212,40"; o MASTER §6 fixa "passou do limite" |
| botão "Concluir revisão" (1920) | "Marcar 4 como revisados" | "concluir" está na coluna "não usar" do fechamento; o botão diz o que acontece |
| "Total da amostra" | "Total lido" | "amostra" é palavra do protótipo, não do produto |
| "1 para conferir" / "Para conferir" | manter, mas definir no glossário | "conferir" (valor não lido) é diferente de "para revisar" (categoria); hoje o glossário não tem o termo e outro worker pode trocar um pelo outro |

**I7. A manchete da Importação põe o app em primeira pessoa.**

- **Onde:** `mes-importacao.html`, `h1` (texto que veio da ficha 3.6 da N1).
- **Problema:** a voz diz "nunca 'nós'; o app como sujeito só quando diz a origem" e dá como modelo
  frases sem sujeito ("38 já estavam no TomorrowPath"). "Li 4 lançamentos" cria um narrador que
  nenhuma outra tela tem. Há conflito entre a N1 e o `02-voz-e-tom.md`; a voz deve mandar. Além
  disso, a 1440 a frase quebra como "Li 4 lançamentos; 1 / valor precisa de você.", com o número
  órfão no fim da linha.
- **Correção:**
  - antes: "Li 4 lançamentos; 1 valor precisa de você."
  - depois: "4 lançamentos lidos; 1 valor para conferir." (7 palavras) com espaço inseparável entre
    "1" e "valor" e `text-wrap: balance` na manchete.
  - Registrar a escolha no vocabulário fixado (padrão de manchete da importação).

**I8. No desktop, anotar uma tarefa fica abaixo da dobra.**

- **Onde:** `hoje-captura-celular.html` e `hoje.html` a 1024, 1440 e 1920.
- **Problema:** a 390 existe "+ Anotar" na linha do rótulo, no topo. A partir de 768 ele some e a
  única entrada é o link "Anotar tarefa" no fim da lista de tarefas (y ≈ 1006 a 1440, numa janela de
  900); o popover abre em y = 1028. A ação mais frequente do Hoje pede rolagem.
- **Correção:**
  - antes: "+ Anotar" só abaixo de 720 px
  - depois: "+ Anotar" na linha do rótulo em todas as larguras (botão secundário, como a 390); o
    popover ancora nele, no topo da página. O link no fim da lista pode ficar.

**I9. Manchete e próximo passo montados com peças diferentes por worker.**

- **Onde:** as seis telas.
- **Problema:** é a causa de C1 e de várias diferenças pequenas. Hoje: `.headline` + `.next-step`
  locais, manchete curta a 61 px, rótulo com o ritual em negrito. Mês: `.d2-head` + `.eyebrow`,
  manchete curta a 49 px, rótulo sem negrito; o próximo passo do calendário é uma frase em Inter
  ("Fatura fecha em 28/10.") sem título em Newsreader; o do fechamento é um `<aside>` com os passos;
  a Importação não tem cartão de próximo passo, o primário está dentro do protagonista.
- **Correção:** quando a K2 terminar, as seis telas trocam as classes locais pelos blocos do kit
  (`.page`, `.headline` com `__kicker`/`__title`/`__sub`, `.next-step` com `__title`/`__meta`/
  `__actions`, `.next-step--stacked` para o Encerramento e o fechamento) e apagam o CSS local
  correspondente.
  - antes (calendário): `<div class="next-step calendar-next"><p>Fatura fecha em 28/10.</p><a class="button button--primary">Revisar 4 lançamentos</a></div>`
  - depois: `<section class="next-step"><div class="next-step__body"><h2 class="next-step__title">Faltam 4 para revisar</h2><p class="next-step__meta">A fatura fecha em 28/10.</p></div><div class="next-step__actions"><a class="button button--primary">Revisar 4 lançamentos</a></div></section>`
  - Importação: a ação "Conferir correção" pode continuar junto do campo (a N1 aceita), mas o
    rodapé da prévia vira o cartão com "Importar 4 lançamentos" depois da correção.

**I10. Os marcos do calendário são ícones sem nome à vista.**

- **Onde:** `mes-calendario.html`, canto das células (fatura fecha, vencimento, entrada, conta fixa,
  feriado, passou do limite), todas as larguras.
- **Problema:** sete ícones de 16 px (8–10 px a 390) e a legenda "Escala e marcos" fechada por
  padrão. O nome existe no `aria-label` da célula, então o leitor de tela está bem servido; quem vê
  precisa adivinhar ou abrir a legenda. A decisão §10 pede "ícones de marcos (fatura fecha,
  vencimento, salário)" para que o mês se leia de relance.
- **Correção:**
  - antes: `<details><summary>Escala e marcos</summary>…</details>` fechado
  - depois: a partir de 1024, a legenda de marcos fica aberta numa linha sob a grade (ícone + nome,
    só os marcos que aparecem no mês); a escala de calor pode continuar recolhida. Abaixo de 1024, o
    painel/folha do dia escreve o marco por extenso ("Fatura fecha") e a legenda fica no
    `<details>`.

**I11. Na Noite, o céu da manhã do Hoje é a coisa mais clara da tela.**

- **Onde:** `hoje.html?theme=dark` e `hoje-captura-celular.html?theme=dark`.
- **Problema:** a cena segue a hora, não o tema (decisão da D2a, coerente com o Encerramento, que
  mostra a noite no tema Dia). Mas na Noite isso deixa 1100 × 340 px de pêssego claro com um arco
  branco no meio de uma interface escura. O chrome deixa de ser quieto e a manchete perde para o céu.
- **Correção:** manter a cena da hora e só baixar a luz na Noite.
  - antes: `<img src="…hoje-ceu-manha-…png">` igual nos dois temas
  - depois: `:root[data-theme="dark"] .hero__art { filter: brightness(.72) saturate(.9); }` ou uma
    variante `hoje-ceu-manha-noite-*` da B4; medir de novo o "agora" (a D2a já anotou que a linha
    fica a 1,73:1 sobre o céu da manhã na Noite).

### Menores

| # | Onde | Problema | Antes → depois |
|---|---|---|---|
| M1 | Mês, rótulo acima da manchete | mês com maiúscula e sem "de" | "Mês · Outubro 2026" → "Mês · outubro de 2026" |
| M2 | Fechamento, folha e legenda | valores sem `R$` | "Entradas 12.400,00" → "Entradas R$ 12.400,00"; na legenda, "R$" em cada valor ou "em R$" no título |
| M3 | Calendário, painel do dia | rótulo não diz o que o número é; hora fora do padrão | "Na janela das 8 às 18 · 3 h 15" → "Ocupado das 08:00 às 18:00 · 3 h 15" |
| M4 | Calendário, legenda; Importação, 1920 | jargão e linguagem de protótipo | "Cortes P40/P65/P85/P95 dos dias com gasto variável…" → "A escala usa seus dias de gasto variável dos últimos 3 meses."; "Recorte ilustrativo" fica como anotação do protótipo, fora do texto da tela |
| M5 | Importação, compra da Steam | câmbio sem o formato fixado | "R$ 109,15" → "US$ 19,99 → R$ 109,15 (cotação R$ 5,46)" na linha de detalhe |
| M6 | Importação, campo "Valor em reais" | placeholder com o cinza do navegador, 3,54:1 na Noite | sem regra → `.field__control::placeholder { color: var(--fg-muted); }` (5,20 Dia, 8,55 Noite) |
| M7 | Calendário, célula de conta fixa | texto de 10 px, cortado a 768 ("fixa") | "R$ 3.200 fixas" a 10 px → ícone de conta fixa + "R$ 3.200" a `--step--1`; "fixas" no nome acessível |
| M8 | Fechamento e Importação | só o `h1`; seções sem título | adicionar `h2` (visíveis ou `visually-hidden`): "Folha do mês", "Próximo passo", "Para conferir" |
| M9 | Captura a partir de 1024 | dois primários visíveis com o popover aberto | enquanto o popover está aberto, "Encaixar as 2 tarefas" vira secundário ou o cartão fica `inert` |
| M10 | Captura, fila de classes no popover/diálogo | rolagem horizontal com chip cortado ("Saúd") e barra de rolagem visível | a partir de 768, quebrar em duas linhas; rolagem só a 390 |
| M11 | `<summary>` no desktop | 19 px de altura, abaixo do `--target-min` de 32 px | `summary { min-height: var(--target-min); display: flex; align-items: center; }` no kit |
| M12 | Hoje × Calendário | Caminhada com ícones diferentes (coração da classe Saúde × ícone em arco no "Feito") | usar o ícone da classe nos dois, ou o do hábito nos dois |
| M13 | Hoje a 768 | "Leitura antes de dormir" quebra em 3 linhas no chip de hábito | estado ("sem registro 58%") desce para a segunda linha abaixo de 1024 |
| M14 | Hoje a 1440 | Salas na coluna 3, linha 2, deixa ~80 px vazios sob Dinheiro | Salas logo abaixo de Dinheiro, sem linha de grade própria |
| M15 | Calendário a 1440 × 900 | o cartão de próximo passo termina em y = 915, cortado pela dobra | faixa ilustrada da cabeça 24 px mais baixa, ou o painel do dia sem o bloco "Feito" na primeira dobra |
| M16 | Calendário, dias de setembro com gasto | com calor, 28–30/09 parecem dias de outubro de pouco gasto | dias de outro mês só com número e marco, sem calor; o valor fica no nome acessível |
| M17 | Calendário e Fechamento, cabeça da folha | a ilustração do Mês aparece como um cartão-postal de 140–300 px num fundo cinza; parece ícone | usar o recorte em faixa (96–112 px de altura, largura cheia) que a N1 pediu à B4, como cabeça da folha |

---

## O que está bom e deve ficar

- **A manchete como `h1`.** "Hoje sobram 3 h 18." e "Outubro cabe, menos restaurantes." respondem a
  pergunta do ritual em menos de 6 palavras e usam os termos fixados. É a maior melhora sobre a v1.
- **O céu com o horizonte e o "agora" como sol.** Resolve a briga dos dois sóis (decisão 10.1) e dá
  ao Hoje uma imagem que é dele. A lua no Encerramento, espelhando o meio sol, funciona.
- **O cartão de decisão do Encerramento.** As 2 tarefas com Amanhã / Outro dia / Deixar de lado e o
  primário dentro do cartão, logo abaixo do céu. "Deixar de lado" já usa o vocabulário fixado.
- **O calendário inteiro:** placas de superfície para todo número (nunca texto sobre o calor), dias
  de outro mês tracejados, quatro camadas com manchete própria, uma parada de Tab na grade, nome
  acessível completo por dia ("sábado, 24 de outubro; hoje; saídas R$ 909,00; 4 compromissos, 3 h 15
  na janela; 2 feitos"), folha no celular, painel ao lado no desktop.
- **A folha do fechamento:** a sobra como único número grande, entradas e saídas pequenas, seis
  categorias com cor, ícone e nome, Restaurantes hachurado. A fila de revisão aberta a 1920 é o uso
  certo da tela larga.
- **A Importação começando pelo problema.** A linha do IOF aberta com o trecho da fatura e o campo,
  as três linhas lidas recolhidas, "Nada foi gravado." junto do botão, e o arquivo original ao lado
  a 1920.
- **A Captura que muda de forma** (folha, diálogo, popover) mantendo a mesma marcação, com a frase
  de sem conexão fixada pela B3a.
- **Dados que fecham:** fatura, limite de Restaurantes, os 4 lançamentos para revisar e a agenda de
  24/10 são os mesmos nas seis telas; a soma das categorias e a sobra batem.
- **A casca única:** a mesma barra lateral, trilho de 84 px, faixa de áreas e barra inferior nas
  seis, com `aria-current` certo e nenhum `href="#"`.
