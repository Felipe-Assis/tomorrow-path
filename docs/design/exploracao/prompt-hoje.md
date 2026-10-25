# Prompt comum — tela Hoje do Mirante (exploração D0)

> Nota posterior (2026-10-24): o dono decidiu o nome **TomorrowPath**. O texto abaixo é o prompt
> como foi usado na v1, com "Mirante"; a iteração v2 já troca o nome na navegação. Quem reusar
> este arquivo deve ler "Mirante" como TomorrowPath.

Este arquivo é o contexto enviado igual aos três modelos (subagentes). As restrições vêm de
`docs/brand/01-decisao-de-direcao.md` (§5 cor, §6 tipografia, §7 elemento-assinatura), da voz em
`docs/brand/02-voz-e-tom.md` e dos dados do apêndice de `docs/plan/01-product-brief.md`.

## Produto

Mirante (nome provisório): app pessoal, local-first, de planejamento de vida (dinheiro, tempo, metas e as "salas" de
livros e jogos). Uma pessoa, no Brasil, interface em pt-BR. Frase de marca: "Planos que cabem."
Regra-mãe: **um lugar, não um painel**. Chrome quieto, um único acento de UI, status nunca só por
cor. A tela Hoje é um ritual de 3 a 5 minutos de manhã: ver reuniões, tarefas e quanto tempo livre
sobra de verdade.

## Tela

Hoje, desktop 1440 px de largura, tema claro ("Dia").

## Estrutura (hierarquia herdada do esboço da exploração de marca, sem a fotografia)

1. **Navegação lateral** estreita e quieta: nome do produto "Mirante" em Newsreader, pequeno, no
   canto superior da navegação e sem destaque (o nome está em revisão e pode virar
   "TomorrowPath"; trate-o como texto trocável e não o repita em nenhum outro lugar da tela);
   itens Hoje (ativo), Semana, Mês, Ano; separador; Dinheiro, Tempo, Metas, Salas. Ícones de
   traço fino + rótulo.
2. **Cabeçalho**: "Hoje" grande em Newsreader e a data "Sábado, 24 de outubro" logo abaixo. Nada
   de foto, ilustração grande, avatar com saudação ou frase motivacional.
3. **Elemento-assinatura, ocupando a largura do conteúdo logo abaixo do cabeçalho: a linha do
   horizonte do dia.** Uma faixa horizontal que vai do acordar (07:00) ao dormir (23:00), com
   marcas de hora discretas. Eventos da agenda aparecem como blocos sólidos sobre a linha (cor
   tinta/eucalipto, com nome e horário); o tempo livre aparece como "céu aberto": área clara,
   vazia, sem preenchimento. Um marcador vertical fino de "agora" (08:40) com o rótulo "agora".
   Ao lado ou acima da faixa, a capacidade em texto: **"Livre: 3 h 20"** e, em texto menor,
   "depois de 30% de folga". A faixa substitui qualquer gráfico de barras: não adicionar outro
   gráfico de tempo.
4. **Tarefas de hoje**: lista curta com caixas de marcar, cada uma com o prazo em texto quando
   houver; ação "Adicionar tarefa".
5. **Dinheiro, resumo do mês** (outubro): fatura atual e fechamento, próximo vencimento, entradas
   e saídas com sinal e texto, uma categoria que passou do limite com o texto da voz.
6. **Salas**: duas portas em arco (um arco por sala), lado a lado: Reading Room · Livros, e Gaming
   Room · Jogos. Dentro de cada arco, a capa como placeholder em CSS (retângulo com título em
   texto, cor sóbria) e o progresso em texto. A cor da sala só na borda fina do arco.
7. **Uma meta**: com o progresso em texto e a indicação de ritmo.

## Dados (usar exatamente estes)

- Data: sábado, 24 de outubro de 2026. Agora: 08:40.
- Agenda: 09:00–09:45 Caminhada; 11:00–12:00 Almoço com a família; 15:00–16:30 Conserto do
  carro; 20:00–22:00 Jogo do campeonato (TV).
- Capacidade: "Livre: 3 h 20" (depois de 30% de folga).
- Tarefas: "Pagar IPVA" — vence 30/10; "Responder orçamento do eletricista"; "Separar livros para
  doar".
- Dinheiro em outubro: entradas + R$ 12.400,00; saídas − R$ 9.870,35. Fatura atual R$ 4.312,80
  (R$ 1.180,00 de parcelas antigas); fecha em 28/10, vence em 05/11 (próximo vencimento).
  "Restaurantes passou do limite: R$ 812,40 de R$ 600,00." 4 lançamentos para revisar.
- Lendo — Reading Room · Livros: "Grande Sertão: Veredas", 62%.
- Jogando — Gaming Room · Jogos: "Hollow Knight: Silksong", 18 h, 41% das conquistas.
- Meta: "Ler 24 livros em 2026" — 19 de 24, no ritmo, cerca de 4 h por semana.

## Visual (restrições duras)

- Cores: fundo `#E8EEEA` (bruma), superfície `#FFFFFF`, tinta `#213F38` (floresta), texto
  secundário `#53665F` (pedra), acento único `#35695B` (eucalipto). Linhas e divisórias em tons
  da própria bruma/pedra. Cores das salas só como identificador pequeno: ouro `#C8A45C` (Reading
  Room) e plasma `#4CC2FF` (Gaming Room), na borda do arco, nunca como texto ou fundo grande.
- Fontes: **Newsreader** para títulos, a marca e números grandes; **Inter** para toda a
  interface. Valores em dinheiro com `font-variant-numeric: tabular-nums`. Nenhuma outra fonte.
- Proibido: fotografia grande, ilustração decorativa, plantas, glassmorphism, gradientes
  chamativos, cards de KPI em grade, barras de progresso sem escala, verde/vermelho para entrada
  e saída de dinheiro (usar sinal +/−, ícone e texto), emoji, exclamação, frases motivacionais ou
  slogans inventados.
- Composição de "lugar": poucas superfícies, muito espaço, divisórias finas em vez de caixas com
  sombra, conteúdo agrupado por proximidade. O elemento-assinatura é o único ponto de destaque
  visual; o resto fica quieto.
- Texto em pt-BR, sentence case, números no padrão brasileiro ("R$ 4.312,80", "3 h 20",
  "24 de outubro").
- Estados sempre com texto ("no ritmo", "passou do limite"), nunca só com cor.
