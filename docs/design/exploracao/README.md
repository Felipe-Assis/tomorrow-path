# Exploração D0 — tela Hoje, três modelos lado a lado

Worker D0, 2026-10-24. Base: `docs/brand/01-decisao-de-direcao.md` (§5–§7), voz em
`docs/brand/02-voz-e-tom.md`, dados do apêndice de `docs/plan/01-product-brief.md`. Nome do
produto: **TomorrowPath** (decisão do dono no meio do trabalho; a v1 ainda diz "Mirante").

## Resumo

- Os créditos do Superdesign acabaram antes do primeiro draft. Com o aval do coordenador, os três
  drafts foram escritos por **três modelos Claude** (opus 5.5, sonnet 5.5, fable 5.1) em
  subagentes, com o mesmo prompt, e importados no canvas sem gastar créditos. **Não são os
  modelos do Superdesign.**
- Os três chegaram a um esqueleto parecido: horizonte numa faixa branca no topo, o resto direto
  no fundo bruma. A diferença está nos detalhes da linha e na densidade da parte de baixo.
- **Direção escolhida: fable** (a composição mais quieta, com cara de lugar), com dois detalhes do
  opus: rótulos dos eventos **abaixo** da linha e "acordar/dormir" nas pontas. Uma iteração (v2)
  foi feita nessa direção e está no mesmo draft do canvas.
- Para a D1, o problema mais sério é de dado, não de layout: **"Livre: 3 h 20" não bate com a
  faixa**, que mostra cerca de 9 h de céu aberto depois de agora (seção 5).
- Branch vertical × horizontal: não feito (era opcional; motivo na seção 6).

## 1. Canvas e IDs

| Item | Valor |
|---|---|
| Canvas | https://superdesign.dev/teams/a33b02dd-9db9-4610-90b3-645c591d5b04/projects/413607fa-161e-452b-a9bf-67b3e45291ed |
| Projeto | "Mirante — direção visual" · `413607fa-161e-452b-a9bf-67b3e45291ed` (título criado antes da troca de nome) |
| Estado para a D1 | `.superdesign/resume.json`, alvo `hoje`, draft ativo = fable v2 |

| Draft | Modelo (autor do HTML) | Draft ID | Versões | Prévia |
|---|---|---|---|---|
| Hoje — claude-opus-5-5 | `claude-opus-5-5` | `2f541bc1-dc6b-4bdc-95da-28d73d06486b` | v1 | https://p.superdesign.dev/draft/2f541bc1-dc6b-4bdc-95da-28d73d06486b |
| Hoje — claude-sonnet-5-5 | `claude-sonnet-5-5` | `2ea7fcd5-c7d3-4ea0-8394-205aa7a82a64` | v1 | https://p.superdesign.dev/draft/2ea7fcd5-c7d3-4ea0-8394-205aa7a82a64 |
| Hoje — claude-fable-5-1 | `claude-fable-5-1` | `86cdde5a-26ec-4c42-ae7a-4402b3a77a48` | v1, **v2 (iteração, ativa)** | https://p.superdesign.dev/draft/86cdde5a-26ec-4c42-ae7a-4402b3a77a48 |

## 2. Como foi feito

1. `create-project` criou o projeto. As três chamadas `create-design-draft` (claude-opus-4-8,
   gpt-5.6-sol e gemini-3.1-pro, este do plano gratuito) voltaram com "You're out of credits, so
   this generation was blocked." (**verificado**: saída do CLI v0.14.0, time "Personal").
2. O coordenador decidiu seguir sem o Superdesign como gerador. Três subagentes, um por modelo,
   receberam **o mesmo texto** e o mesmo contexto, `prompt-hoje.md`: estrutura, dados do apêndice
   e restrições duras (paleta da decisão §5, Newsreader + Inter, sem glassmorphism, sem cards
   KPI, sem verde/vermelho para dinheiro, capas em CSS, sem imagem).
3. Cada HTML foi importado com `import-design-draft --generated-by <modelo>`, sem créditos e sem
   avisos. A iteração foi importada com `--into` no draft do fable, que virou a v2 do mesmo draft
   (dá para reverter).
4. Exportação: HTML autocontido, **sem CDN**. O CSS que o Tailwind gerou foi embutido, os ícones
   viraram SVG inline e as fontes vêm de `../../../design-system/tomorrow-path/fonts.css`, junto
   com `tokens.css`. Os PNG foram feitos com Playwright a 1440 px, página inteira, a partir desses
   arquivos (fontes locais).

Limites: o canvas guarda a versão com CDN, porque precisa de URLs públicas. Os arquivos desta
pasta são a fonte. Ninguém revisou os drafts a olho além de mim, pelas capturas.

## 3. Crítica comparativa (v1)

Critérios do brief, nota de 1 (fraco) a 3 (bom):

| Critério | opus 5.5 | sonnet 5.5 | fable 5.1 |
|---|---|---|---|
| Hierarquia: o que se lê primeiro | 2 · "Livre: 3 h 20" fica à direita, e o olho cai antes em "Do acordar ao dormir" | 3 · "Livre: 3 h 20" no alto à esquerda, dentro da faixa | 3 · "Livre: 3 h 20" no alto à esquerda, logo acima da faixa |
| Legibilidade da linha do horizonte | 3 · rótulos abaixo da linha deixam o céu vazio; ícone em cada bloco; sol e lua nas pontas | 2 · rótulos acima dos blocos ocupam o céu; a legenda faz a faixa parecer gráfico | 2 · faixa baixa (cerca de 180 px) e marcas de hora em todas as horas; blocos em eucalipto, a cor do acento |
| Fidelidade à decisão (§5–§7, voz) | 3 · tudo na paleta; acrescentou "Próximo: Caminhada às 09:00, em 20 min" (não está no prompt, mas segue a voz) | 2 · legenda "Compromisso", termo que o glossário manda evitar (usar evento/reunião) | 2 · acento usado para dados (blocos), quando deveria ficar para "agora" e ações |
| "Lugar, não painel" | 2 · três colunas embaixo, mais denso; "Dinheiro" fica estreito e quebra "R$ 812,40" em duas linhas | 2 · duas linhas, mas sobra um vazio grande sob as tarefas; a legenda puxa para dashboard | 3 · duas linhas, rótulos de seção discretos, muito espaço; a mais calma |
| Dinheiro (sinal e texto, sem cor) | 3 | 3 | 3 |
| Salas como arcos | 3 · arco como porta, capa e número dentro | 3 · arco com capa, texto ao lado | 3 · arco com capa, texto ao lado |

Notas por draft:

- **opus**: tem a melhor linha do horizonte. Com os rótulos embaixo e uma linha guia fina, a
  caminhada de 45 min continua legível e o céu fica só céu. Perde na parte de baixo: três colunas
  apertadas, e o número da fatura em Newsreader grande compete com o "Livre".
- **sonnet**: a faixa é correta, mas a legenda (Compromisso / Livre, céu aberto / Agora)
  transforma o elemento-assinatura em gráfico com chave de leitura. A metáfora deveria se
  explicar sozinha. Em "Dinheiro", o rótulo "Vence em, próximo vencimento" junta dois rótulos
  com uma vírgula e fica estranho de ler.
- **fable**: a página mais "lugar": quase só tipografia, divisórias finas e uma superfície
  branca. A faixa precisa de mais altura e menos marcas, e os blocos devem sair do acento.

Acessibilidade (contraste calculado com a fórmula WCAG; **verificado** por cálculo):

| Par | Contraste | Uso |
|---|---|---|
| pedra `#53665F` sobre bruma `#E8EEEA` | 5,20:1 | texto secundário, passa AA |
| eucalipto `#35695B` sobre branco | 6,32:1 | "agora", links, passa AA |
| branco sobre floresta `#213F38` | 11,46:1 | ícones nos blocos |
| ouro `#C8A45C` / plasma `#4CC2FF` sobre bruma | 2,00:1 / 1,71:1 | só a borda do arco; o nome da sala vai em texto ao lado, então a cor não carrega informação sozinha (decisão §5) |

## 4. Direção escolhida e a iteração (v2)

**Base: fable.** É a que melhor cumpre a regra-mãe. Os defeitos dela são de ajuste fino, e a
estrutura está certa; os defeitos do opus estão na estrutura de baixo, que é mais difícil de
consertar sem refazer.

Mudanças da v2 (`hoje-fable-v2.*`), feitas pelo mesmo modelo, fable 5.1:

1. "TomorrowPath" pequeno no canto da navegação, e em nenhum outro lugar.
2. Rótulos dos eventos **abaixo** da linha, com guia de 1 px (do opus); o céu fica só com os
   blocos e o "agora".
3. Blocos em tinta `#213F38` com ícone branco; o eucalipto fica para "agora" e ações.
4. Céu mais alto (cerca de 160 px), horas de 2 em 2 com marcas menores nas ímpares, "acordar"
   e "dormir" com sol e lua nas pontas.
5. "Próximo: Caminhada às 09:00, em 20 min" à direita do "Livre: 3 h 20".
6. Fatura um degrau abaixo do "Livre" (28 px); títulos de seção em Newsreader 20 px.
7. Status da meta com ícone e texto ("✓ no ritmo"); "Abrir sala →" em cada sala.

O que ainda falta na v2 (para a D1):

- "acordar" e "dormir" ficaram em eucalipto. Passar para pedra: são rótulo, não ação.
- O rótulo "agora 08:40" encosta na borda da área de "passado". Dar respiro ou pôr o rótulo
  embaixo, junto das horas.
- As capas em CSS das duas salas ficaram parecidas (retângulo escuro). Na tela real, a capa
  vem da sala e resolve isso.

## 5. Problema de dado: "Livre: 3 h 20" não bate com a faixa

Conta com os dados do apêndice (sábado, agora 08:40, dormir 23:00):

- de 08:40 às 23:00: 14 h 20;
- eventos: 45 min + 1 h + 1 h 30 + 2 h = 5 h 15;
- céu aberto: 9 h 05; descontando 30% de folga: cerca de **6 h 20**.

A faixa mostra 9 h de céu e o número diz 3 h 20. Lido com atenção, o elemento-assinatura
desmente a si mesmo. Opções (recomendo a primeira):

1. **Mostrar na faixa o que o "livre" desconta**: rotina fixa (refeições, deslocamento) como
   blocos claros tracejados e a folga como faixa fina no fim do dia. O número passa a ser a soma
   do céu que sobra.
2. Corrigir o apêndice para cerca de "Livre: 6 h 20". É mais simples, mas o dia fica com cara de
   folgado demais para ilustrar o produto.

Isso é decisão de produto (fórmula de capacidade da F-22), não de layout. Fica para o
coordenador e para a D1.

## 6. O que não foi feito

- **Branch vertical × horizontal** (opcional no brief): não feito. A 1440 px a faixa horizontal
  funciona bem e é a decisão §7. A versão vertical faz mais sentido no Hoje do celular (PWA,
  F-41), e vale testar quando essa tela for desenhada.
- **Modelos do Superdesign**: não usados, por falta de créditos. Se o crédito voltar, a D1 pode
  rodar `iterate-design-draft --mode branch` a partir do draft ativo para comparar com outros
  fornecedores.
- `.superdesign/design-system.md` não foi tocado (é da B2b). Ele apareceu durante este trabalho;
  a D1 deve acrescentá-lo a `contextFiles` em `resume.json`.

## 7. Arquivos

| Arquivo | O que é |
|---|---|
| `prompt-hoje.md` | contexto comum enviado aos três modelos |
| `hoje-opus-v1.html` / `.png` | draft do claude-opus-5-5 |
| `hoje-sonnet-v1.html` / `.png` | draft do claude-sonnet-5-5 |
| `hoje-fable-v1.html` / `.png` | draft do claude-fable-5-1 |
| `hoje-fable-v2.html` / `.png` | iteração na direção escolhida |
| `../../../.superdesign/resume.json` | projeto, drafts e contexto para a D1 continuar |

Os HTML abrem servidos a partir da raiz do repositório (por exemplo
`python -m http.server` na raiz e `/docs/design/exploracao/hoje-fable-v2.html`), para os
caminhos relativos das fontes funcionarem. Aberto direto do disco também funciona no navegador.
