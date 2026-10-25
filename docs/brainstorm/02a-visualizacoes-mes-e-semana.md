# 02a — Visualizações do mês e da semana (inclui o calendário)

Worker V1a, iteração 2, 2026-10-24. Brief: `docs/orquestracao/briefs/v1a-visualizacoes-mes.md`.
Protótipos em `docs/design/visualizacoes/` (`mes-*.html`, `semana-*.html`, cada um com PNG Dia e
Noite, a 1440 e a 390 px).

## Resumo

1. Foram 16 ideias para o mês e a semana (§1). Seis viraram protótipo: quatro variantes do
   calendário, uma versão de celular com folha e duas alternativas para a Semana.
2. **Calendário padrão: variante A, "Intensidade".** Grade de 6 semanas, uma camada por vez num
   matiz só (Aurora para Gastos, verde para Agenda e Feito), o valor escrito em cada dia e os marcos
   como ícone. Em "Tudo", cada dia mostra três linhas fixas com ícone (gasto, agenda, feito). No
   celular, a mesma grade fica compacta, com três pontos em posição fixa, e o dia abre numa folha.
3. Modos situacionais: **C "Horizonte por dia"** para semanas cheias de agenda, e **D "Janelas"**
   para a capa do mês e o mês fechado. **B "Camadas com ícones"** não vira modo: é densa demais.
4. **Semana padrão: A "Sete janelas"**, a assinatura do ritual, agora com o chão dividido pelas
   classes de tarefa. **B "Faixas do horizonte"** vira o modo "semana pesada" e a vista para tablet
   deitado e telas maiores quando o assunto for tempo.
5. O gasto que mais pesa (aluguel, R$ 3.200) entra como marco de conta fixa, não como intensidade.
   Sem isso, o dia 10 apaga o resto do mês.
6. Pedidos à C3 e à I2 estão no §6. O principal: o passo 1 das escalas de calor (`--heat-*-1`) fica
   a 1,21:1 da superfície, e os passos 3 e 4 não aceitam texto pequeno em nenhuma das duas tintas.

## Como ver

Sirva a raiz do repositório (`python -m http.server 8796 --bind 127.0.0.1`) e abra
`/docs/design/visualizacoes/<arquivo>.html`; `?theme=dark` abre a Noite. Nos calendários, os botões
Gastos, Agenda, Feito e Tudo trocam a camada, e clicar num dia troca o detalhe. No celular, a folha
abre resumida; "Ver o dia inteiro" expande (`?folha=aberta` abre já expandida).

| Arquivo | O que é | PNG |
|---|---|---|
| `mes-calendario-a-intensidade.html` | **A · Intensidade** (recomendada) | `.png`, `-noite.png`, `-celular.png`, `-celular-noite.png` |
| `mes-calendario-b-camadas.html` | B · Camadas com ícones | idem |
| `mes-calendario-c-horizonte.html` | C · Horizonte por dia | idem |
| `mes-calendario-d-janelas.html` | D · Janelas | idem |
| `mes-calendario-celular.html` | A no celular: grade compacta com pontos + folha do dia | `mes-calendario-celular.png`, `-noite.png`, `-folha.png`, `-folha-noite.png` (390 × 844) |
| `semana-a-janelas.html` | **Semana A · Sete janelas** (recomendada) | `.png`, `-noite.png`, `-celular.png`, `-celular-noite.png` |
| `semana-b-faixas.html` | Semana B · Faixas do horizonte | idem |

As capturas de desktop têm 1440 px de largura e a altura do conteúdo (1160 no mês, 960 na semana).
As de celular têm 390 px e mostram a página inteira (1560 px), exceto as do arquivo
`mes-calendario-celular`, que mostram a tela (844 px) com a folha por cima. Todas foram feitas no
Chromium headless do Playwright (`chrome-headless-shell` 1243), sem emulação de toque. Os HTML
abrem sem erro no console, sem requisição externa e sem rolagem horizontal a 390 px (conferido no
Playwright).

Cada tela segue a regra de narrativa da §10: rótulo do ritual, manchete como `h1`, **uma**
visualização protagonista e **um** próximo passo ("Revisar 4 lançamentos" no mês, "Começar a
revisão" na semana).

---

## 1. Divergência: 16 ideias

Fontes de referência: `docs/research/07-referencias-de-ux.md` (R5). Números entre parênteses são
as linhas da R5. Nota de 1 a 5 é minha, para o caso do TomorrowPath (uma pessoa, mês de fechamento,
celular na rua).

| # | Ideia | Como funciona | Referência | Nota | Destino |
|---|---|---|---|---|---|
| 1 | Grade de calor por camada | 6 semanas, um matiz por camada, valor escrito no dia | Lunch Money (7.6): dia → lista; evita "calor sem número" | 5 | **Protótipo A, padrão** |
| 2 | Pontos e ícones por camada | Dia neutro; uma linha por camada com ícone e número; quadradinhos das categorias | Monarch, calendário de recorrências (7.5) | 3 | Protótipo B |
| 3 | Mini horizonte por dia | A linha do horizonte do Hoje em miniatura dentro de cada dia, mais barra de gasto | assinatura do Hoje (decisão §7) | 4 | Protótipo C, modo |
| 4 | Mês de janelas | Cada dia é uma janela em arco; o chão sobe com o valor | assinatura da Semana (§7) | 4 | Protótipo D, modo |
| 5 | Linha do tempo de gastos no mês | Colunas por dia + gasto acumulado contra a linha de ritmo do limite | Copilot, ritmo do mês (7.1) | 4 | Fica para a folha do Mês (fechamento), não para o calendário |
| 6 | Comparação com o mês anterior | O acumulado de setembro como linha fantasma pontilhada | Copilot, fluxo de caixa (7.3) | 4 | Junto da ideia 5 |
| 7 | Parcelas futuras como sombra | Os meses seguintes com a parte já comprometida hachurada (R$ 2.940,00 até março) | lacuna da R5 §7 ("parcelas futuras: ninguém") | 5 | Vista de ano/trimestre (V1b) e Dinheiro · parcelas |
| 8 | Mês do cartão | A grade vai do fechamento ao fechamento (29/09 a 28/10), não de 1 a 31 | banco de ideias M-11; Nubank (2.13) | 3 | Opção da grade A ("começar no fechamento") |
| 9 | Vencimentos à frente | Faixa "próximos 14 dias" com fatura, IPVA, assinaturas | Monarch (7.5) | 4 | Entrou como marcos em todas as variantes; lista própria no Hoje |
| 10 | Sete janelas com classes | A Semana do kit, com o chão dividido pelas classes de tarefa | §7 + classes da C3 | 5 | **Semana A, padrão** |
| 11 | Sete horizontes empilhados | Uma linha do horizonte por dia, 7 às 23 h, com a janela pessoal marcada | Sunsama "body of work" (4.2) | 4 | **Semana B, modo** |
| 12 | Semana em fatos | Lista curta: horas em trabalho, coisas feitas, saídas, força dos hábitos, leitura | banco S-02 | 5 | Entrou nas duas semanas |
| 13 | A próxima semana cabe? | Sete janelas pequenas da semana que vem, com marcos e "58 h 10 livres; metas pedem 6 h" | banco S-04 | 5 | Entrou nas duas semanas |
| 14 | Semana cara, semana cheia | Horas livres e saídas lado a lado por dia, sem correlação calculada | banco X-07 | 3 | Já resolvido pelas colunas da Semana B |
| 15 | Calendário de categoria | Escolher uma categoria (Restaurantes) e ver só os dias dela, com o limite | Copilot, barras de categoria (7.2) | 3 | Filtro futuro da grade A (camada "Gastos › categoria") |
| 16 | Mapa de hábito (força) | Fileira de 30 dias por hábito com feito / pulado / pausado, sem streak | Loop (3.11, 5.3) | 3 | Fica para a tela de hábitos; contraexemplo da R5: "grades que dependem só do tom" |

**Descartadas** (pensadas e deixadas de lado): pizza de categorias por dia (ilegível a 50 px);
"dia herói" com selo de conquista (vira placar, contra a voz); calendário em espiral ou radial para
o mês (bonito, mas o mês é uma tabela e as pessoas leem a grade de 7 colunas sem aprender nada);
semáforo verde/amarelo/vermelho por dia (proibido pela regra do dinheiro e pela R5 7.2).

---

## 2. Dados usados

Do apêndice do brief de produto (verificado no arquivo): sábado, 24/10/2026; fatura fecha 28 e
vence 5; entradas R$ 12.400,00; saídas R$ 9.870,35; as dez categorias com os valores exatos;
Restaurantes passou do limite de R$ 600; lançamentos para revisar (PAG\*JOSEMARIA, AMAZON 2/3, IOF,
STEAMGAMES); a agenda do dia 24; caminhada 72%, leitura 58%, violão pausado; Grande Sertão 62%.

**Inventado** para dar corpo à grade (plausível, coerente com o apêndice):

- a data de cada compra (as compras por categoria somam exatamente os totais do apêndice; o
  gerador confere isso com `assert`);
- salário de R$ 10.400,00 no dia 7 (5º dia útil) e freela de R$ 2.000,00 no dia 20;
- aluguel R$ 2.450,00 e condomínio R$ 750,00 no dia 10 (a Moradia de R$ 3.200,00);
- Dia das Crianças (12/10, feriado) com R$ 350,00 em presentes; conserto do carro de R$ 780,00
  no dia 24 (dentro de Casa e manutenção, como diz o apêndice);
- agenda de dias úteis montada a partir do "dia útil de exemplo" do apêndice; a oficina de
  quarta 21/10 (6 h 15) é a semana pesada;
- feitos por dia (tarefas e hábitos) e três compras de setembro para os dias esmaecidos;
- valor do IPVA não aparece: o apêndice não dá, e o marco basta.

## 3. Calendário do mês: as quatro variantes

Todas compartilham: grade de 6 semanas (28/09 a 08/11), dias de setembro e novembro esmaecidos
(fundo `--surface-2`, borda tracejada, conteúdo a 55%), hoje com o número no sol da Aurora e
`aria-current="date"`, dia selecionado com borda do acento, marcos como ícone (fatura fecha 28/09 e
28/10, fatura vence 05/10 e 05/11, salário 07/10, freela 20/10, aluguel 10/10, Restaurantes passou
do limite 21/10, IPVA 30/10), feriados escritos, as quatro camadas (Gastos, Agenda, Feito, Tudo)
num `<fieldset>` segmentado, detalhe do dia ao lado (desktop) ou embaixo (tablet), legenda, "Ver
em tabela" e, ao passar o mouse ou focar um dia, uma dica com a frase completa do dia. Cada dia é um
`<button>` cujo nome acessível diz tudo o que a cor e os ícones dizem ("sábado, 24 de outubro; hoje;
saídas R$ 909,00; 4 compromissos, 3 h 15 na janela; 2 feitos").

### A · Intensidade — recomendada como padrão

![A, Dia](../design/visualizacoes/mes-calendario-a-intensidade.png)

- Uma camada por vez. Gastos: `--heat-aurora-1..5` com faixas fixas em reais (até R$ 100, 200,
  350, 600, mais de 600). Agenda: `--heat-verde-*` por horas na janela (até 1, 2, 4, 6, mais de 6 h).
  Feito: `--heat-verde-*` por contagem (1 a 5 ou mais).
- O número do dia fica num círculo da superfície e o valor num rótulo da superfície. Assim nenhum
  texto fica sobre o calor (ver §6, contraste).
- **Contas fixas fora da escala.** O dia 10 mostra "R$ 3.200 fixas" em texto e o ícone de
  vencimento, mas a cor é a do gasto variável (zero). Sem essa regra, o aluguel vira o único dia
  escuro do mês.
- Em Tudo: três linhas na ordem fixa gasto, agenda, feito, cada uma com o próprio ícone.
- Celular (`-celular.png`): grade de 50 a 56 px por dia, só número, um marco (o primeiro) e, em Tudo,
  três pontos em posição fixa (gasto em Aurora, agenda em ardósia, feito no verde). Com uma camada,
  o calor volta, sem valor escrito; o valor está na folha.

**Lê-se em 3 s:** onde o mês pesou (24 e 5, depois 3, 12 e 17) e o que vem pela frente (28 e 30, porque os
dias futuros ficam brancos com ícone). **Falha:** com 24 dias de gasto, a Aurora escura domina o
Dia (os passos 4 e 5 são quase marrons). Na Noite a escala inverte (mais claro = mais) e o
resultado é mais calmo. Faixas fixas em reais são fáceis de entender, mas precisam vir do histórico
(sugestão no §5).

### B · Camadas com ícones

![B, Dia](../design/visualizacoes/mes-calendario-b-camadas.png)

Células neutras, marcos como pílula com nome ("Fatura fecha", "IPVA"), até três linhas por dia com
ícone e número e quadradinhos de 8 px com as cores das categorias do dia. É a que mais mostra cor
de categoria, o pedido (3) do dono.

**Lê-se em 3 s:** pouco. Tudo tem o mesmo peso, e a pergunta "qual dia pesou" exige ler números.
**Falha:** a 1440 px as pílulas já cortam ("Fatu…", "Salá…") e a linha de gasto empurra os
quadradinhos; a 1024 px precisa esconder texto. Os quadradinhos ficam lado a lado, e a validação
da C3 é só de pares vizinhos na ordem fixa; aqui qualquer par pode encostar, então eles não
identificam nada sozinhos (o detalhe do dia tem o nome). **Não recomendo** nem como modo: o que ela
tem de bom (marco com nome, cor da categoria) já está no detalhe do dia da A.

### C · Horizonte por dia

![C, Dia](../design/visualizacoes/mes-calendario-c-horizonte.png)

Cada dia leva a linha do horizonte do Hoje em miniatura (8 às 18 h, blocos na cor da classe de
tarefa), uma barra de gasto em Aurora (cheia = R$ 1.000) e um sinal por coisa feita.

**Lê-se em 3 s:** o ritmo da agenda (a quarta 21 salta; as terças têm dois blocos; fins de semana
vazios). É a melhor para responder "quando estou livre", e fala a língua do Hoje. **Falha:** três
codificações por célula; a barra de gasto compete com a faixa. No celular só cabe a faixa.
**Modo situacional "Agenda cheia"**: sugerido quando a semana corrente ou a próxima passa de 60%
da janela ocupada, ou escolhido na camada Agenda.

### D · Janelas

![D, Dia](../design/visualizacoes/mes-calendario-d-janelas.png)

Cada dia é uma janela em arco, e o chão sobe com o valor da camada (Aurora no gasto, verde no feito,
o cinza do horizonte na agenda), como nas sete janelas da Semana.

**Lê-se em 3 s:** razoável. Altura se compara melhor que tom de cor (é a codificação mais precisa
das quatro), e é a mais bonita e mais "TomorrowPath". **Falha:** 42 arcos viram textura; dias
de valor baixo parecem vazios; no celular a janela tem 22 × 26 px e o chão some. **Modo situacional
"Capa do mês"**: a primeira vista do mês fechado e do "volta depois de dias sem abrir", onde o
objetivo é reconhecer o mês, não analisar.

### Celular: grade compacta + folha

![Celular, Dia](../design/visualizacoes/mes-calendario-celular.png)
![Folha aberta](../design/visualizacoes/mes-calendario-celular-folha.png)

A folha abre em dois tamanhos: **resumida** (data, "Saídas R$ 909,00 · 4 compromissos · 2 feitos" e
"Ver o dia inteiro"), parada acima da barra inferior para não esconder a grade nem a navegação; e
**inteira** (gastos com categoria, agenda com classe, feitos), como diálogo modal que fecha com
"Fechar" e devolve o foco ao dia. A manchete fica curta e o subtítulo some no celular.

### Comparação

| Critério | A Intensidade | B Camadas | C Horizonte | D Janelas |
|---|---|---|---|---|
| O que se lê em 3 s | onde pesou, por camada | quase nada; precisa ler | quando há tempo livre | o desenho do mês |
| Precisão da comparação entre dias | média (tom + número) | alta, mas lenta (só número) | alta para agenda | alta (altura) |
| Marcos à frente | ícone, claro | pílula com nome, melhor | ícone | ícone |
| Cor de categoria | só no detalhe | na célula | classes na faixa | não |
| Densidade no celular (390) | boa: pontos ou calor | ruim: vira os mesmos pontos da A | só a faixa sobrevive | janela some |
| Acessibilidade | nome acessível completo; texto fora do calor; calor tem número | igual, mas cor sem nome na célula | barras finas, sem texto na célula | sem texto no chão; número embaixo |
| Teclado | Tab pelos 42 dias (setas: a fazer, §5) | igual | igual | igual |
| Encaixe na marca | Aurora + verde, sóbrio | neutro, de agenda | assinatura do Hoje | assinatura da Semana |
| Papel | **padrão** | descartada | modo "Agenda cheia" | modo "Capa do mês" |

## 4. Semana: as duas alternativas

Período: segunda 19 a domingo 25/10. Ambas abrem com a manchete "A quarta foi a mais cheia. O fim de
semana ficou com o céu aberto.", têm "A semana em fatos" (13 h 45 em trabalho com hora marcada, 15
coisas feitas, 7 delas hábitos, saídas R$ 1.751,23, força dos hábitos, leitura) e "Semana que vem
cabe" (58 h 10 livres na janela; metas pedem cerca de 6 h; fatura fecha qua 28 e IPVA vence sex 30,
com sete janelas pequenas).

### A · Sete janelas — recomendada como padrão

![Semana A](../design/visualizacoes/semana-a-janelas.png)

A assinatura do ritual (decisão §7), agora com cor: o chão de cada janela é empilhado pelas
**classes de tarefa** (trabalho, saúde, família, casa, pessoal) com 2 px de céu entre as faixas. O
sol da Aurora pousa no chão do sábado (o "agora", na regra nova do Hoje). Embaixo de cada janela,
em linhas alinhadas entre os dias: horas livres, saídas, feitos e o que houve à noite (com a lua).
Domingo tracejado: ainda não aconteceu. No celular ficam as janelas, o dia e as horas livres; saídas
e feitos por dia vão para a tabela.

**Lê-se em 3 s:** a quarta (chão alto, azul de trabalho) e o sábado colorido. É a imagem que conta
a semana.

### B · Faixas do horizonte — modo "semana pesada"

![Semana B](../design/visualizacoes/semana-b-faixas.png)

Sete linhas do horizonte empilhadas, de 7 às 23 h, com a janela pessoal (8 às 18) em destaque e os
blocos com o ícone e a cor da classe; à direita, colunas de livre, saídas (barra Aurora) e feitos.
"Agora" (14:10) marcado no sábado.

**Lê-se em 3 s:** a forma de cada dia, inclusive a noite (inglês às terças e quintas, o jogo do
sábado). É mais analítica e compara horários, o que as janelas não fazem. **Falha:** perde a
metáfora da marca e os blocos curtos ficam só com o ícone. **Uso:** modo situacional quando a
semana tem mais de 60% da janela ocupada, quando a pessoa abre a camada Agenda, e como vista padrão
a partir de 1024 px se o dono preferir analisar (pergunta aberta, §7).

## 5. Recomendação

| Decisão | Proposta |
|---|---|
| Calendário padrão do ritual Mês | **A · Intensidade**, camada inicial **Gastos** no Mês (é o ritual do dinheiro) e **Tudo** quando aberto a partir do Hoje ou da Semana |
| Celular | A compacta: Tudo em três pontos de posição fixa; camada única em calor; dia em folha resumida → inteira |
| Modos situacionais | **C "Agenda cheia"** (semana com mais de 60% da janela ocupada, ou camada Agenda); **D "Capa do mês"** (mês fechado, volta após dias sem abrir) |
| Fora | B · Camadas (o bom dela já está no detalhe do dia da A) |
| Semana padrão | **A · Sete janelas** com classes no chão |
| Semana alternativa | **B · Faixas**, modo "semana pesada" e opção a partir de 1024 px |
| Faixas da escala de gastos | não fixas no código: os quatro cortes vêm dos quintis do gasto variável diário dos últimos 3 meses, arredondados para valores redondos (R$ 100, 200, 350, 600 no exemplo). Escrever os cortes na legenda sempre |
| Contas fixas | fora da intensidade; aparecem como marco e como texto ("R$ 3.200 fixas") |
| Detalhe do dia | linha-resumo no topo ("Saídas R$ 909,00 · 4 compromissos · 2 feitos"), depois Gastos (ícone da categoria num quadrado da cor, nome da categoria em texto), Agenda (classe em chip) e Feito |
| Responsivo | 1440/1920: grade + detalhe ao lado (340 px); 1024–1279: detalhe com 300 px; 720–1023: detalhe embaixo da grade (com o trilho de 84 px da §10); até 719: grade compacta + folha |
| A fazer antes do produto | navegação por setas entre os dias (padrão de grade do WAI-ARIA: setas, Home/End, PgUp/PgDn troca o mês); "Mês do cartão" (29/09 a 28/10) como opção da grade; filtro por categoria na camada Gastos |

## 6. O que a C3 (cor) e a I2 (ícones) precisam prover

Os protótipos já usam os tokens e ícones publicados nesta onda (`--cat-*`, `--heat-*`,
`--aurora-*`; `calendario-*`, `categoria-*`, `classe-*`). O único token provisório é
`--cal-agenda-ink` (cai em `--cat-vida-trabalho`), sem uso visível.

**C3, cor:**

| # | Pedido | Por quê (medido) |
|---|---|---|
| 1 | Passo 1 das escalas de calor mais visível, ou borda de 1 px junto | `--heat-aurora-1` e `--heat-verde-1` ficam a **1,21:1** e **1,23:1** do branco. Um dia de R$ 48 parece vazio no celular, onde a célula não tem número. No desktop o rótulo com o valor resolve |
| 2 | Uma cor de texto que funcione sobre cada passo, ou a regra "nunca texto sobre calor" no MASTER | Dia: sobre `--heat-aurora-4` a tinta dá 3,14:1 e o branco 3,65:1; sobre `--heat-verde-4`, 2,83:1 e 4,06:1. Noite: sobre `--heat-aurora-3`, 4,10:1 e 3,61:1. Nenhum passa 4,5:1. Eu tirei o texto de cima do calor (número e valor em rótulos da superfície); sugiro que vire regra |
| 3 | Rever o peso dos passos 4 e 5 da Aurora no Dia | Com 24 dias de gasto, a grade fica marrom. Uma escala que termine mais perto de `--aurora-500` (#c97d40) e use o passo 5 só para o topo raro deixaria o mês mais leve |
| 4 | Três cores de ponto para as camadas no celular, com nome de token | Usei Aurora (gasto, 4,72:1 Dia / 7,07:1 Noite), `--cat-1` ardósia (agenda, 5,40 / 4,56) e `--accent` (feito, 6,32 / 7,40). Proposta: `--layer-gasto`, `--layer-agenda`, `--layer-feito`. O acento como "feito" é discutível (o acento é de interação); se a C3 preferir, `--heat-verde-4` |
| 5 | Confirmar o uso de `--cat-vida-*` como cor de bloco de agenda | Os blocos da Semana A/B e da variante C usam a classe da tarefa. Ícone sobre o wash da classe: menor par medido 3,56:1 (Dia) e 3,02:1 (Noite), no limite. Texto `--fg` sobre o wash: menor par 9,42:1 (Dia) e 8,99:1 (Noite) |
| 6 | Validar `--pairs all` para os quadradinhos de categoria, se alguém quiser a variante B | Na célula qualquer par encosta; a validação publicada é de pares vizinhos |

Pares novos usados e medidos (fórmula WCAG, com o `contrast()` do validador do dataviz):
número de hoje (`--floresta-900` sobre `--aurora-soft`) 4,97:1; etiqueta "hoje" (`--aurora-text`
sobre `--aurora-wash`) 5,93:1; manchete em Aurora (`--aurora-text` sobre `--bg`) 5,79:1 no Dia e
9,49:1 na Noite; texto secundário em dia de fora (`--fg-muted` sobre `--surface-2`) 5,67:1 e
7,10:1. O passo 5 da Aurora contra a superfície dá 6,82:1, então o chão da janela D e a barra de
gasto passam 3:1 como marca.

**I2, ícones:**

| # | Pedido |
|---|---|
| 1 | Ícone de **conta fixa / recorrente** distinto de "vencimento": hoje aluguel e IPVA usam o mesmo `calendario-vencimento`, e a fatura que vence também |
| 2 | Ícone de **feriado** (hoje é só texto "feriado") |
| 3 | Versão de 12–14 px de `calendario-fatura-fecha`, `calendario-vencimento` e `calendario-salario-entrada` para o canto do dia no celular; a 12 px o traço de 2 px empasta |
| 4 | `limite` (passou do limite) como ícone de marco no calendário: funciona, mas pede variante com o fundo de atenção (`--status-attention`) |
| 5 | Ícone para "noite" na Semana: usei a lua do tema (`i-lua`); confirmar que não confunde com o botão de tema |

## 7. Perguntas que ficam para o dono

1. A Semana deve abrir nas janelas (imagem) ou nas faixas (análise) quando a tela for grande?
   Recomendo janelas sempre, com as faixas a um toque.
2. O mês do calendário começa no dia 1 ou no fechamento da fatura (29 a 28)?
3. As contas fixas devem sair da intensidade (minha proposta) ou ter uma camada própria
   "Vencimentos"?

## 8. Como foi feito e o que não foi verificado

- Os HTML foram gerados por um script Python temporário (na pasta de rascunho da sessão, apagada
  ao terminar) para que as seis variantes usem os mesmos dados; os ícones foram copiados de
  `assets/icons/*.svg` e da casca do `ui-kit.html` para um `<svg>` de símbolos em cada página.
  Nada de CDN; CSS do design system por caminho relativo.
- A casca é a do ui-kit (barra lateral a partir de 720 px). O trilho de 84 px entre 720 e 1023
  (§10) ainda não está no kit; quando entrar, as páginas o herdam sem mudança.
- A dica do mouse é texto puro (o nome acessível do dia); não foi testada com leitor de tela.
- Não houve teste com pessoas. "O que se lê em 3 s" é a minha leitura das capturas, não medida.
