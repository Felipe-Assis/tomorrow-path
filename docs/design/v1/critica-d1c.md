# Crítica D1c — Metas, Ano e Salas

Grupo D1c do brief `docs/orquestracao/briefs/d1-telas-html.md`, escrito em 24/10/2026. Telas em
HTML e CSS à mão (sem Superdesign), com os tokens, as fontes e o `ui-kit.css` do design system.

## Resumo

- **Oito HTML, 16 PNGs:** detalhe da meta (Dia, Noite, celular), lista de metas (Dia, Noite,
  celular), Ano (Dia, Noite, celular) e Salas (Dia, Noite, celular). Celular em dois PNGs: primeira
  dobra 390 × 844 e página inteira (`-inteira.png`).
- **Assinaturas reaproveitadas do kit:** `.goal` (percurso), `.almanac`, `.room-door`,
  `.status-pill`, `.ledger`, `.bottom-nav`. Nenhum componente novo no lugar de um que já existia.
- **"Ver se cabe" diz que não cabe:** a meta de leitura cabe sozinha, mas as metas ativas juntas
  pedem 12 h por semana contra 10 h livres. A tela mostra a saída (4 h para o RPG, 15 semanas).
- **Toda tela passou por uma iteração**, com captura antes e depois (seções 2 a 5).
- **Dois pares reprovaram e foram corrigidos:** placa da capa na Noite (1,10:1) e borda da faixa
  de folga na Noite (2,94:1). A tabela completa está na seção 6.
- **Decisão para o coordenador:** no celular sigo o kit (quatro rituais na `.bottom-nav`) e ponho
  as áreas numa faixa no topo. A D1b usa Metas no lugar de Ano. Precisa unificar (seção 7).

## 1. Arquivos

| Tela | HTML | PNG |
|---|---|---|
| Meta aberta | `metas-detalhe.html`, `metas-detalhe-celular.html` | `metas-detalhe.png`, `metas-detalhe-noite.png`, `metas-detalhe-celular.png`, `metas-detalhe-celular-inteira.png` |
| Lista de metas | `metas.html`, `metas-lista-celular.html` | `metas.png`, `metas-noite.png`, `metas-lista-celular.png`, `metas-lista-celular-inteira.png` |
| Ano (almanaque) | `ano.html`, `ano-celular.html` | `ano.png`, `ano-noite.png`, `ano-celular.png`, `ano-celular-inteira.png` |
| Salas | `salas.html`, `salas-celular.html` | `salas.png`, `salas-noite.png`, `salas-celular.png`, `salas-celular-inteira.png` |

Contrato do brief, conferido:

- `<!doctype html>`, `charset`, `viewport` e título curto em todas as telas.
- CSS por caminho relativo (`fonts.css`, `tokens.css`, `ui-kit.css`) e CSS da tela num `<style>`.
- Logo por `<img>` de `assets/brand/tomorrowpath-simbolo.svg`; na Noite, `-invertida.svg`.
- Tema por `?theme=dark`. O único JavaScript é o do tema.
- Capas em placa CSS. A ilustração `07-capa-almanaque.png` aparece só na capa do almanaque.

Conferido com o Playwright, servindo o repositório por HTTP: sem erro no console, sem requisição
fora de `127.0.0.1`, sem resposta 4xx e sem rolagem horizontal no `body` a 390, 768, 1024 e 1440 px.

**Mesma tela em dois arquivos:** o HTML de celular usa o mesmo código responsivo do desktop. Muda
só o título e os links, que apontam para as outras versões de celular. Abrir `metas.html` a
390 px dá o mesmo resultado que abrir `metas-lista-celular.html`. Isso cumpre a F-02 (uma tela,
três larguras) e o contrato da galeria (um arquivo por tela).

## 2. Meta aberta (`metas-detalhe`)

**Objetivo.** Abrir "Ler 24 livros em 2026" e saber, sem conta de cabeça: onde estou no percurso,
se estou no ritmo, o que a meta pede em horas e em reais e se isso cabe junto com o resto.

**O que funciona**

- O percurso é a figura da tela, com marcos datados em cima e a escala embaixo. O "aqui" usa o
  acento e a linha de ritmo é pontilhada, com a faixa de folga em volta. A mesma informação está
  em texto ao lado ("Esperado para hoje: 19,5. Dentro da folga, de 18,5 a 20,5.").
- "Ver se cabe" é o único botão primário. A resposta separa tempo de dinheiro, como pede a
  arquitetura (§5.4: "cabe no orçamento" e "no ritmo" são respostas distintas). Cada linha tem
  pílula, número, horizonte e de onde veio a conta.
- O "não cabe" vem com uma saída concreta e com a opção de manter: "Usar 4 h para o RPG" ou
  "Manter como está". Nada de alarme.
- Pausar, mudar a meta, tirar o prazo e desistir ficam visíveis no pé da tela, em botões
  secundários, como pede o pilar "sem culpa".

**O que ainda falha**

| Achado | Gravidade | O que faria |
|---|---|---|
| A tela mostra o resultado do "Ver se cabe" já pronto. O botão primário parece desnecessário | média | No app, o resultado aparece depois do toque, num `aria-live` (já marcado). No draft ficou aberto para a captura |
| A resposta de tempo tem três frases. No celular vira um bloco longo | média | Encurtar para "Com as outras metas, pede 12 h; livre: 10 h. Não cabe por 2 h" e pôr a explicação num "Como foi a conta" recolhível |
| Os marcos são só números (6, 12, 18, 24). O modelo aceita título de marco, e um título diria mais | baixa | Testar com títulos reais quando houver dado do dono |
| A faixa de folga quase não aparece no Dia: o preenchimento tem 1,19:1. A borda (5,16:1) é que desenha a região | baixa | Aceito, porque o texto repete a faixa. Se o dono não notar a faixa, subir o wash em `tokens.css` |

**Iteração 1 → 2**

- O rótulo "19, aqui" ficava em cima de "ritmo hoje 19,5". O rótulo do ritmo passou para a
  direita da linha.
- A pílula "Tempo: não cabe" invadia o texto (coluna de 7,5 rem). A coluna foi para 10,5 rem.
- A faixa de folga ganhou contorno, porque sozinha ela some no Dia.
- O fato "Lidos 19 de 24" repetia o título do cartão e deu lugar a "Ritmo: 2 livros por mês".
- "Desistir da meta" quebrava a linha; a frase do pé ficou mais curta.
- A conta de tempo passou a somar todas as metas ativas (antes, só leitura e RPG), para bater com
  a lista de metas.
- No celular, o SVG de 760 px rolava de lado. Entrou um segundo SVG de 326 px, sem as datas dos
  marcos (elas ficam na lista "Marcos"), trocado por media query.

## 3. Lista de metas (`metas`, `metas-lista-celular`)

**Objetivo.** Ver todas as metas por área da vida, com as pausadas no lugar delas e as concluídas
e encerradas à parte. Ver também quanto as metas ativas pedem juntas.

**O que funciona**

- Cada linha leva o percurso em miniatura: a mesma linguagem da meta aberta (cheio, tracejado,
  ritmo, folga), sempre com a contagem em texto ao lado. Não é uma barra sem escala.
- Os quatro estados aparecem lado a lado e todos com texto: No ritmo, Atrás do ritmo (com a medida
  "por 3 aulas"), Sem prazo e Pausada desde 02/10. Concluída e Encerrada ficam na seção final.
- A meta sem custo informado diz isso e oferece "Informar o custo" (regra da arquitetura: meta
  ativa precisa de ao menos um custo).
- O resumo do topo junta tempo e dinheiro numa frase e diz o que fica de fora da conta.
- A meta pausada mostra "Retomar" na própria linha.

**O que ainda falha**

| Achado | Gravidade | O que faria |
|---|---|---|
| O resumo diz "não cabe por 2 h", mas não leva a lugar nenhum | média | Ligar a frase ao "Ver se cabe" do conjunto, ou à meta que mais pesa |
| Cada área tem um título com filete de 2 px. Com áreas de uma meta só, a lista fica cheia de filetes | baixa | Se o dono tiver poucas metas, agrupar por estado em vez de área (filtro) |
| A miniatura não mostra a faixa de folga no Dia (wash de 1,19:1 sem contorno) | baixa | Aceito: a pílula diz o estado e a miniatura é `aria-hidden` |
| "Encerrada" e "Sem prazo" usam o mesmo tom neutro; só o ícone e o texto separam | baixa | Aceito pelo invariante 5: o texto carrega o estado |

**Iteração 1 → 2**

- No v1, a borda da faixa de folga pesava demais na escala pequena. Saiu a borda e a faixa ficou
  mais baixa.
- "Retomar" virou botão secundário, porque como link solto ficava desalinhado.
- No celular e no tablet, a linha virou título com a pílula à direita, depois o progresso e por
  fim o custo numa linha só. No v1 a pílula caía sozinha embaixo da miniatura.
- O resumo empilha no celular. No v1, a coluna da pílula espremia o texto em palavras soltas.

## 4. Ano (`ano`, `ano-celular`)

**Objetivo.** O almanaque de 2026 até hoje: números grandes do ano, a folha de cada mês, metas e
hábitos, e a porta para planejar 2027.

**O que funciona**

- A capa do almanaque é o topo da tela: "2026" em Newsreader, a ilustração da capa e a frase de
  marca "Planos que cabem.", que a B2a liberou para a capa do almanaque. Seis números com filete e
  uma linha de contexto cada, sem gráfico. O número é a figura.
- Cada número diz de onde vem e com que certeza ("estimadas pelo Reading Room", "medidas pelo
  Gaming Room"). É a regra do contrato das salas: nunca somar horas estimadas com medidas sem dizer.
- "Mês a mês" é uma tabela nativa com total. Os valores não levam sinal, porque o cabeçalho da
  coluna diz o que são, e outubro aparece como "Importado, 4 para revisar".
- Um primário só, no pé: "Planejar 2027".

**O que ainda falha**

| Achado | Gravidade | O que faria |
|---|---|---|
| A coluna dos números termina antes da capa e deixa um vão branco no cartão | baixa | Com dado real, entra um 7º número (ex.: hábitos) ou a capa encolhe |
| O ano usa `--step-6` (61 px), o maior token. Para a capa de um almanaque é tímido | média | Propor ao design system um passo maior só para a capa do Ano; não criei valor cru |
| No celular, a tabela esconde Entradas e Saídas (ficam mês, fechamento, sobra e livros) | baixa | Decisão consciente: o detalhe está no Mês. Falta o link "Ver o mês" em cada linha |
| A tela não fala da retrospectiva cruzada (F-43, V1) nem do plano de 2027 além do botão | média | Fica para quando o ritual do Ano for desenhado por inteiro; hoje é a "capa" |

**Iteração 1 → 2**

- A tabela invadia a coluna lateral: as colunas Livros e Metas se encostavam. A tabela passou a
  ocupar a largura toda, e Metas e Hábitos foram para baixo, lado a lado.
- As dez pílulas "Fechado" pesavam como alarme. Viraram ícone + texto sem fundo (`.state`), e a
  pílula fica só onde o estado varia.
- A capa encolheu (4fr em vez de 5fr) e a ilustração foi de 136 para 112 px.
- O total "Até agora" herdava o filete de baixo de `.ledger th`; foi corrigido.
- No celular, o almanaque não empilhava, porque a grade da tela vencia a regra de 719 px do kit.
  Agora a capa empilha, com a ilustração ao lado do texto, e os números ficam em duas colunas.
- As notas dos números estavam em `<p>` dentro do `<dl>` (HTML inválido) e viraram um segundo `<dd>`.

## 5. Salas (`salas`, `salas-celular`)

**Objetivo.** As duas portas em arco, uma aberta (Reading Room) e outra fechada (Gaming Room), e
as listas nativas de filmes, séries e cursos.

**O que funciona**

- A cor da sala fica só na borda do arco e no ponto, e o nome está sempre escrito com a descrição
  ("Livros", "Jogos"). Não há "by TomorrowPath".
- **Aberta e fechada diferem pela forma, não só pela cor.** A aberta tem borda contínua e a porta
  inteira é um link ("Abrir o Reading Room"). A fechada tem borda tracejada, fundo `--surface-2`,
  pílula "Sala fechada" e o texto da voz ("O Gaming Room não está rodando. Estes dados são da
  última consulta, ontem às 22:10."). No lugar do link há o botão "Tentar de novo". A sala fechada
  mostra o último dado e a data, nunca zero.
- As listas não se chamam "sala" (regra da arquitetura de marca). Cada uma tem uma casa por item:
  cheia é feito, meio cheia é em andamento, hachurada é desisti. A contagem e a porcentagem vêm em
  texto, e "desisti" fica no denominador e aparece à parte, como manda o modelo de dados.

**O que ainda falha**

| Achado | Gravidade | O que faria |
|---|---|---|
| Os ícones "Sala aberta" (arco) e "Sala fechada" (arco com maçaneta) se parecem a 16 px | média | O texto resolve, mas vale desenhar uma porta entreaberta para "aberta" |
| A porta aberta inteira é um link, então o nome acessível dela é longo (todo o texto do cartão) | média | No app: `aria-labelledby` apontando para o nome e para "Abrir o Reading Room" |
| A placa da capa é sóbria demais: um retângulo escuro com ponto. Na tela de Salas a capa real é o que dá cor | baixa | Com o resumo da sala (F-35), usar a capa real com o fallback de placa |
| Os estados de lista ("Quero ver", "Vendo", "Visto", "Desisti") não estão no glossário da B2a | média | Levar para `02-voz-e-tom.md`; "Desisti" vem do enum da arquitetura |

**Iteração 1 → 2**

- A lista do Kurosawa mostrava 3 filmes vistos, mas dizia "4 de 10". Entrou o quarto.
- "1 desisti" soava torto e virou "Desisti de 1".
- Na Noite, a placa da capa (`--room-plate`, noite-950) sumia no cartão (1,10:1). A capa ganhou
  contorno `--border-strong` (4,36:1 no Dia e 3,83:1 na Noite).
- Os links soltos ("Ver os 10 filmes", "Informar o custo", "Ver todas") ganharam alvo cheio
  (`.link-target`, 32 px no desktop e 44 px no celular).

## 6. Contraste dos pares novos

Medido por script a partir do `tokens.css` atual, resolvendo `var()` e compondo os tons
translúcidos sobre o fundo real. Fórmula WCAG 2.x. Só entram pares que a tabela §3.8 de
`03-identidade-visual.md` não cobre: quase todos vêm de componentes do kit postos sobre `--bg`
em vez de `--surface`.

| Uso | Par | Dia | Noite | Mínimo |
|---|---|---|---|---|
| Item ativo da navegação | `--fg` sobre `--accent-wash`@`--bg` | 8,30:1 | 11,47:1 | 4,5 |
| Ícone de status neutro fora de cartão | `--status-neutral` sobre `--bg` | 3,70:1 | 8,55:1 | 3 |
| Ícone de status em andamento fora de cartão | `--status-progress` sobre `--bg` | 5,37:1 | 8,11:1 | 3 |
| Ícone de status de atenção fora de cartão | `--status-attention` sobre `--bg` | 4,98:1 | 8,33:1 | 3 |
| Ícone de status concluído fora de cartão | `--status-done` sobre `--bg` | 9,74:1 | 14,82:1 | 3 |
| Texto da pílula sobre o wash, fora de cartão (pior caso dos quatro) | `--fg` sobre wash 10%@`--bg` | 8,26:1 | 11,54:1 | 4,5 |
| Percurso à frente na miniatura / casa vazia da lista | `--path-ahead` / `--border-strong` sobre `--bg` | 3,70:1 | 4,19:1 | 3 |
| Linha de ritmo na miniatura | `--path-pace` sobre `--bg` | 5,20:1 | 8,55:1 | 3 |
| "Aqui" na miniatura | `--accent` sobre `--bg` | 5,37:1 | 8,11:1 | 3 |
| Casa feita da lista | `--path-done` sobre `--bg` | 9,74:1 | 14,82:1 | 3 |
| Hachura "desisti" | `--fg-muted` sobre `--bg` | 5,20:1 | 8,55:1 | 3 |
| Borda da sala fechada | `--room-gaming` sobre `--surface-2` | 4,35:1 | 7,40:1 | 3 |
| Texto da sala fechada | `--fg-muted` sobre `--surface-2` | 5,67:1 | 7,10:1 | 4,5 |
| Contorno da capa (corrigido) | `--border-strong` sobre `--surface` | 4,36:1 | 3,83:1 | 3 |
| Borda da faixa de folga (corrigido) | `--path-pace` sobre `--path-slack`@`--surface` | 5,16:1 | 6,00:1 | 3 |
| Fato do "Ver se cabe" | `--fg` sobre `--surface-2` | 10,62:1 | 12,32:1 | 4,5 |
| Rótulo da navegação inferior | `--fg-muted` sobre `--surface` | 6,12:1 | 7,80:1 | 4,5 |

**Reprovados e corrigidos:** a placa da capa contra o cartão na Noite (`--room-plate` sobre
`--surface`, 1,10:1) e a borda da faixa de folga na Noite (`--path-ahead` sobre o wash, 2,94:1).

**Fora da regra de 3:1, de propósito:** o preenchimento da faixa de folga (1,19:1 no Dia e 1,30:1
na Noite). A borda desenha a região e o texto repete a faixa.

**Outras checagens de acessibilidade** (script no navegador, nas oito telas): nenhum id duplicado;
nenhuma imagem sem `alt` (logo e ilustração são decorativos, com `alt=""`); todo botão e link tem
nome; um `h1` por tela, sem salto de nível; alvos de botão, navegação e migalha com ≥ 32 px no
desktop e ≥ 44 px a 390 px. O foco usa o anel do kit, sem `outline` próprio. Os SVGs dos percursos
têm `role="img"` com `aria-label` completo; as miniaturas e as casas são `aria-hidden`, porque o
texto ao lado diz a mesma coisa. Não testei com leitor de tela real.

## 7. Decisões e desvios

| Tema | O que fiz | Por quê |
|---|---|---|
| Navegação no celular | `.bottom-nav` do kit com os quatro rituais (Hoje, Semana, Mês, Ano) e uma faixa de áreas no topo (Dinheiro, Tempo, Metas, Salas) | O kit diz "navegação inferior com os quatro rituais". Sem a faixa, Metas e Salas não teriam caminho no celular. **A D1b usa Hoje, Semana, Mês e Metas, sem Ano: o coordenador precisa escolher um dos dois** |
| Faixa de folga simétrica | `[esperado − 1, esperado + 1]` | A arquitetura (§5.3) define a faixa nos dois lados. O kit desenha só antes da linha de ritmo |
| Percurso no celular | segundo SVG de 326 px em vez de rolar o de 760 px | Rolar de lado a figura principal da tela, no celular, é pior que perder as datas dos marcos (elas estão na lista logo abaixo) |
| Alvo de 44 px | vem do `tokens.css` (até 719 px e `pointer: coarse`) | Usei o token; não redefini valor |
| Tabela do Ano no celular | esconde Entradas e Saídas | Na rua, o que interessa do ano é o fechamento e a sobra; o detalhe está no Mês |
| Porta fechada | `<div>` com botão, não `<a>` | A sala não está rodando, então não há para onde ir; um botão dentro de link seria HTML inválido |
| Casca das telas | uma navegação lateral própria, igual nas quatro telas | Não havia casca no kit nem tela do D1a pronta quando comecei. O coordenador deve unificar com a casca do D1a/D1b |

## 8. Dados de exemplo

Do apêndice do brief de produto: a meta de leitura (19 de 24, cerca de 4 h por semana), Japão
(R$ 7.200 de R$ 24.000, R$ 1.400 por mês), RPG (2 de 5, cerca de 60 h), Kurosawa (4 de 10, sem
prazo), hábitos e força, o que estou lendo e jogando, outubro (R$ 12.400,00 de entradas e
R$ 9.870,35 de saídas).

**Inventados para o draft, plausíveis e coerentes entre as telas:**

- R$ 90 por mês da meta de leitura e as datas dos marcos (14/03, 21/06, 03/10).
- 10 h livres para metas por semana. A arquitetura usa 8 h como hipótese; mudei para que a
  sugestão "4 h para o RPG" feche a conta.
- 6 h por semana para o RPG.
- As metas "Terminar o curso de japonês", "Aprender 12 músicas no violão", "Juntar R$ 10.000 de
  reserva" e "Curso de fotografia".
- As áreas da vida (Cultura, Viagens, Jogos, Música).
- Entradas e saídas de janeiro a setembro, 146 h jogadas, 33 revisões da semana.
- Os itens das listas de séries e cursos.

Os 170 h de leitura vêm do exemplo da B2a. As contas fecham: R$ 2.529,65 − R$ 1.400,00 −
R$ 90,00 = R$ 1.039,65; 4 + 6 + 2 = 12 h; com 4 h para o RPG, 4 + 4 + 2 = 10 h.

## 9. Limites deste trabalho

- O Playwright MCP estava ocupado por outro worker. As capturas usaram um script local com o
  Playwright que já estava no cache do npx (Chromium 1243), sem instalar nada.
- Avaliação visual minha, sem teste com o dono.
- Telas estáticas: os botões não fazem nada, e o resultado do "Ver se cabe" já aparece aberto.
