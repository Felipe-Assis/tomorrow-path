# 10 — Revisão independente da iteração 4

Worker B8, 25/10/2026. Revisão somente leitura das 17 telas de `docs/design/drafts/` depois das ondas
T1, T2, D4 e D5. Base: `contexto-comum.md`, `docs/plan/06-decisoes-pendentes.md`, `dados-do-dia.md`
(tabela "Iteração 4"), `02-voz-e-tom.md` §6 e as críticas `critica-*-v4.md`. Skills:
`marketing:brand-review`, `design:design-critique`, `design:accessibility-review`.

## Resumo

1. **Voz:** a tabela 6.4 entrou nas 17 telas. Não sobrou "marco", "modo", "folga", "coube" nem
   "Rituais" em texto visível, e nenhuma manchete tem ponto e vírgula ou dois-pontos. Pela seção 6,
   **11 telas passam nas quatro camadas** e 6 têm uma camada para reescrever: Detalhe da meta, Salas,
   Semana e as três visões do Ano (Meses, Dias e Dinheiro).
2. **Investimentos** responde ao pedido do dono e é a melhor tela nova. Só que ninguém chega nela:
   "Dinheiro" continua desligado nas outras 16 telas. Ela também traz dois números que brigam com o
   resto: **R$ 7.410** da meta do Japão (as outras telas dizem R$ 7.200) e "Guardado R$ 35.250"
   (o Ano diz "R$ 7.200 guardados").
3. **Dias e Dinheiro** já são telas de verdade, dentro da casca, mas repetem a manchete do Meses. A
   camada "Tudo" dos Dias sai quase toda da mesma cor, e o Dinheiro tem 10 faixas identificadas só pela legenda.
4. **Dados reais:** Rio, Nubank, Inter, BB, OKX e conta de luz estão certos. Itaú e IPVA em outubro não
   aparecem mais. Sobram três conflitos de número: o IPTU e o IPVA do RJ não mudam fevereiro,
   o freela de 20/10 vale R$ 1.750 na Semana e R$ 2.000 no Calendário, e o arquivo da OKX é de 18/10 em
   Ajustes e de 20/10 em Investimentos.
5. **Navegador:** 204 combinações (17 telas × 6 larguras × 2 temas) sem erro de console, sem
   requisição externa, sem rolagem horizontal, com 1 `h1` e no máximo 1 primário visível.

## Como conferi

| O quê | Como |
|---|---|
| Telas | as 17 de `docs/design/drafts/*.html`, servidas por `python -m http.server 8843 --bind 127.0.0.1` (parado no fim) |
| Navegador | `playwright-core` 1.63 do cache do npx com o `chrome-headless-shell` 1243 já instalado, movimento reduzido, `?theme=` mais `prefers-color-scheme` |
| Larguras | 320, 390, 768, 1024, 1440, 1920 (altura 844 até 390, 900 acima) × Dia e Noite |
| Medido por script | console, requisições, respostas ≥ 400, `scrollWidth`, número de `h1` e de primários visíveis, posição do próximo passo, contraste de texto (WCAG), alvos menores que 24 px, controles sem nome, texto visível da manchete, do rótulo, do subtítulo e do próximo passo |
| Visto à mão | capturas de Investimentos, Dias e Dinheiro nos dois temas (1440, 768 e 390), Semana a 390 e Encerramento a 1440 |
| Texto | varredura do HTML (texto, `aria-label`, `data-tip-text`) atrás dos termos de §6.3, de ponto e vírgula, de dois-pontos e de hora no formato "9h45" |

Leitor de tela real, teclado virtual e zoom de 200% não foram testados.

## 1. Teste da voz alta, tela por tela

"Passa" quer dizer que eu diria a frase assim a alguém da casa. As reescritas estão na seção 4.

| Tela | Rótulo | Manchete | Subtítulo | Próximo passo | Veredito |
|---|---|---|---|---|---|
| Hoje | Hoje · sábado, 24 de outubro · 08:40 · Céu limpo · 24° | Hoje sobram 3 h 18. | Livre 4 h 43 · Planejado 1 h 25 | Caminhada às 09:00, em 20 min | passa |
| Captura | igual ao Hoje | igual | igual | igual | passa |
| Encerramento | Encerramento do dia · … · 22:10 · Céu limpo · 22° (lua) | Ficaram 2 tarefas, e amanhã a agenda está vazia. | Conta de luz paga · Caminhada feita · Leitura sem registro | 2 tarefas ficaram abertas | passa; o próximo passo repete a manchete (B9) |
| Volta | Hoje · … · 08:40 · última abertura em 18/10 · clima | Ficaram 3 tarefas de dias anteriores. Nada se perdeu. | Marcar dentista · Revisar a proposta · Ligar para a tia | Começar só com hoje ou revisar as 3? | passa na manchete; a linha de apoio "Leva as 3 para Deixadas de lado" não (B5) |
| Semana | Semana · 19 a 25 de outubro | 13 tarefas feitas até agora. Restaurantes passou do limite. | 25 h 40 planejadas · R$ 842,23 de saídas · domingo livre | Restaurantes passou do limite em R$ 212,40 | **reescrever**: "domingo livre" e "segurar novembro" (M7) |
| Calendário | Mês · outubro de 2026 · 08:40 | Hoje tem o conserto do carro, R$ 780,00. | Saídas até ontem … · Fatura do Nubank fecha em 28/10 · Importado, 4 para revisar | Fatura fecha em 28/10, com R$ 4.312,80 até agora. | passa; repete a fatura e o "4 para revisar" (M10) |
| Fechamento | Mês · outubro de 2026 · 08:40 | Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite. | Entradas … · Saídas … · Importado, 4 para revisar | Faltam 4 lançamentos para revisar, depois fechar outubro | passa; "4 para revisar" aparece três vezes (M10) |
| Importação | Mês · outubro de 2026 · 08:31 | 4 lançamentos lidos e 1 valor para conferir. | Fatura do Nubank · fecha 28/10 · total lido R$ 309,42 | 4 lançamentos conferidos. | passa; "total lido" soa como máquina (B6) |
| Metas | Metas · 5 ativas | Cabem no dinheiro, mas faltam 2 h por semana. | Pedem 12 h por semana · 10 h livres para metas | Faltam 2 h por semana | passa |
| Detalhe da meta | Metas › Hobbies · Ler 24 livros em 2026 | Faltam 5 livros para 10 semanas, no ritmo. | 19 de 24 · até 31/12 · cerca de 4 h por semana | Grande Sertão: Veredas, 62% | **reescrever**: manchete, "19 de 24" e próximo passo (M6) |
| Ano (Meses) | Ano · 1º de janeiro a 24 de outubro de 2026 | 19 livros lidos e R$ 7.200 guardados. Faltam 68 dias. | Sobra do ano R$ 24.731 · japonês atrás do ritmo | Outubro está importado, com 4 lançamentos para revisar. | **reescrever**: "guardados" agora tem dois sentidos (A2) |
| Ano › Dias | igual ao Ano | igual ao Ano | igual | igual | **reescrever**: a manchete não fala dos dias (M1) |
| Ano › Dinheiro | igual ao Ano | igual ao Ano | igual | igual | **reescrever**: a manchete não fala do dinheiro (M1) |
| Prateleira | Ano · 1º de janeiro a 24 de outubro de 2026 | Já são 19 livros, 4 filmes e 2 jogos. | Salvador em julho · reserva de R$ 10.000 feita · última parcela do sofá · violão pausado | Grande Sertão: Veredas em 62% e Silksong em 18 h. | passa |
| Salas | Salas · sábado, 24 de outubro | Lendo Grande Sertão e jogando Silksong. | Reading Room aberta · Gaming Room fechada, última consulta ontem às 22:10 | (sem próximo passo, decisão 19) | **reescrever**: continua o par simétrico de §6.1 (M8) |
| Ajustes | Ajustes · sábado, 24 de outubro | O Banco do Brasil não atualiza desde 20/10. | Nubank e Inter atualizados hoje · Google Agenda sincronizada às 08:38 · Reading Room aberta, Gaming Room fechada | Reconectar o Banco do Brasil no Meu Pluggy | passa |
| Investimentos | Dinheiro · Investimentos · sábado, 24 de outubro | O que você guardou rendeu R$ 3.569,92. | Vale hoje R$ 38.819,92 · Guardado R$ 35.250,00 · R$ 912,61 abaixo do CDI em 12 meses | Atualizar o valor da Caixinha Japão | passa; a manchete não diz desde quando (B2) |

**O que ainda soa como jargão, termo interno ou IA** (fora das camadas acima):

| Onde | Texto | Problema |
|---|---|---|
| Volta, linha de apoio | "Leva as 3 para Deixadas de lado, com a data." | sem sujeito; nome de lista com maiúscula, como se fosse menu |
| Semana, próximo passo | "Mudar o limite ou segurar novembro?" | "segurar novembro" não se entende: o limite estourou em outubro |
| Detalhe da meta, próximo passo | "Somada às outras, esta meta passa 2 h por semana." | "passa" tem dois sentidos; a frase descreve uma conta, não o que fazer |
| Importação | "total lido" | termo de leitor de arquivo |
| Ano › Dinheiro | "base 2025 R$ 30.000,00" e "Base estimada de 2025: total anual × 10/12" | fórmula na tela; "base" é palavra de planilha |
| Ajustes, Metas, Semana, Fechamento, Detalhe | "Vale para este PC; no celular…", "Viagem e Kurosawa não pedem horas; o violão está pausado.", "Orçamento do eletricista; revisão da semana sugerida.", "Outros: Presentes R$ 600,00; Lazer…", "19 (esperado 19,5; de 18,5 a 20,5…)" | ponto e vírgula em texto visível, fora das camadas; as críticas T1 e T2 dizem que tinham tirado todos |
| Volta, dicas da linha do dia | "Dentro da janela das 8h às 18h" | hora fora do formato de §4 (o Hoje já diz 08:00) |
| Hoje, Captura, Encerramento, Volta (`aria-label`) | "acordou às 7h30", "9h às 9h45", "das 5h à 1h" | o leitor de tela ouve o formato antigo; quem vê lê 07:30 |
| Calendário (`aria-label` e dica) | "restaurantes passou do limite (r$ 600,00)", "r$ 4.312,80" | "R$" virou "r$" ao baixar a caixa da frase |

"Você traça o caminho." aparece na capa do Ano e em Ajustes › Sobre. Não é violação de voz, mas a
frase ainda espera a aprovação do dono (decisão 6). As duas críticas já avisam.

## 2. Telas novas

### Investimentos (`investimentos.html`)

**Responde ao pedido?** Sim. A pergunta "meus investimentos estão dando resultado?" tem resposta na
manchete, e o gráfico de 12 meses separa o que entrou do que rendeu, como a R11 pediu. Cripto (OKX) e
os bancos (CDB no Inter, Tesouro no BB, caixinha no Nubank) estão juntos. O aviso "não calcula
imposto e não sugere comprar nem vender" deixa claro o limite da tela.

| Funciona | Por quê |
|---|---|
| Manchete sobre o que rendeu, total no subtítulo | responde à pergunta do dono, não a "quanto eu tenho" |
| "Quanto vale", "Quanto você guardou", "O que rendeu (a diferença)", "Se tivesse ficado no CDI" | palavras comuns no lugar de aporte, rentabilidade e benchmark |
| Próximo passo de dado velho | é a única ação útil numa tela que não recomenda nada |
| Contas fecham | mês a mês, total por tipo e retirada de R$ 975 para Salvador em julho batem com Ano e Prateleira; R$ 1.800 por mês = R$ 1.400 (Japão) + R$ 300 (cripto) + R$ 100 (fundos) |

| Problema | Severidade |
|---|---|
| Ninguém chega na tela: "Dinheiro" tem `aria-disabled="true"` na barra lateral e na faixa de áreas de **todas as outras 16 telas**. O único caminho é Ajustes › OKX › "Ver os investimentos" | Alta (A1) |
| A meta do Japão diz **R$ 7.410 de R$ 24.000** aqui e **R$ 7.200 de R$ 24.000** em Metas e no Ano | Alta (A2) |
| "Guardado R$ 35.250,00" no subtítulo e "R$ 7.200 guardados" na manchete do Ano usam a mesma palavra para coisas diferentes | Alta (A2) |
| OKX: "arquivo importado em 20/10" aqui, "Último arquivo 18/10" em Ajustes e em `dados-do-dia.md` | Média (M4) |
| A manchete fala do resultado total, e o terceiro item do subtítulo fala de 12 meses | Baixa (B2) |
| A caixinha do Nubank foi "informada à mão", mas o Nubank sincroniza pelo Meu Pluggy hoje às 06:10. Quem lê vai perguntar por quê. **Inferido**: talvez o Open Finance não traga o saldo da caixinha. Isso não foi verificado nesta revisão | Baixa (B3) |
| Os números do subtítulo são `<b tabindex="0">`, sem papel de botão | Média (M9) |
| A 390, "Guardado" fica no fim de uma linha e "R$ 35.250,00" desce para a seguinte | Baixa (B2) |

### Ano › Dias (`ano-dias.html`)

**Responde ao pedido?** Em parte. Agora é tela de verdade: casca, segmentado, 365 células, consulta
por mês e dia com seletor nativo, tabela completa e próximo passo. "Hoje ainda está começando" e "O
dia 10 reúne R$ 3.200,00 de contas fixas" são frases boas. Segue a regra do tempo: o sábado aparece em
aberto, com a caminhada e o conserto ainda previstos.

| Problema | Severidade |
|---|---|
| A manchete é a do Meses ("19 livros lidos…"). A Prateleira tem manchete própria, e Dias e Dinheiro não. As quatro abas precisam seguir a mesma regra | Média (M1) |
| A camada "Tudo" é a padrão e sai quase lisa: dos 296 dias passados, 290 caem nos três níveis do meio (93, 119 e 78), 4 no mais claro e 2 no mais escuro. O texto "A intensidade reúne gastos, compromissos, tarefas e hábitos" não diz o que é um dia escuro | Média (M2) |
| Degraus vizinhos da escala com contraste de 1,36 a 1,45:1 entre si, e o mais claro com 2,05:1 sobre o cartão branco (1.4.11 pede 3:1). Comum em mapa de calor. A tabela "Tudo em tabela" e a consulta por data dão o valor exato | Baixa |

### Ano › Dinheiro (`ano-dinheiro.html`)

**Responde ao pedido?** Em parte. "Para onde foi o dinheiro" mostra os 10 meses por categoria, com
destaque, folha por mês e comparação com 2025. As somas fecham: Restaurantes R$ 5.770,00, Moradia
R$ 32.000,00, Educação R$ 8.900,00 e total R$ 101.018,75, igual ao Mês a mês do Ano.

| Problema | Severidade |
|---|---|
| Os impostos do RJ não estão nos números. O Ano diz que fevereiro "pesou" com o IPTU em cota única e a 2ª parcela do IPVA, mas fevereiro tem a **menor saída do ano (R$ 9.215,10)** e a segunda maior sobra (R$ 3.185). A T2 diz que o IPVA e o IPTU ficam em "Outros", e esta tela não tem "Outros" nem "Impostos" entre as 10 categorias | Alta (A3) |
| 10 faixas em pastel identificadas só pela legenda do topo. Duas são rosa e duas são azul-claro, e a faixa do meio não se compara sem clicar. No celular, os 10 chips ocupam o primeiro quadro inteiro antes do gráfico | Média (M3) |
| A tela fala só de saídas. Entradas (R$ 125.750), sobra e o que foi para investimentos (R$ 12.370 em 2026, pela tabela da D4) ficam de fora, e não há link para Investimentos | Média (M3) |
| Mesma manchete do Meses | Média (M1) |
| "base 2025" e "total anual × 10/12" | Baixa (B6) |

## 3. Dados reais do dono

| Fato | Onde aparece | Situação |
|---|---|---|
| Rio de Janeiro | céu do Hoje, da Captura, do Encerramento e do Volta (nasce 05:13, põe 18:01); Ajustes "Rio de Janeiro, RJ" | certo. "São Paulo, SP" fica só como opção do seletor de cidade em Ajustes, de propósito |
| Nubank, Inter, Banco do Brasil | Ajustes (BB parou em 20/10, Nubank e Inter hoje), Importação e fatura do Nubank, Investimentos (CDB Inter, Tesouro BB, caixinha Nubank) | certo |
| OKX | Ajustes (por arquivo, sem chave de API) e Investimentos | **data do arquivo diverge**: 18/10 contra 20/10 (M4) |
| Conta de luz | Hoje, Captura (R$ 286,40, vence 30/10), Encerramento (paga às 10:02), Volta, Calendário (dia 30) | certo |
| Itaú | nenhuma ocorrência no HTML das 17 telas | certo |
| IPVA em outubro | nenhuma | certo. IPVA em 3 parcelas (jan a mar) e IPTU em fevereiro aparecem só no texto do Ano, **não nos valores** (A3) |
| Freela de 20/10 | Semana: R$ 1.750,00. Calendário: R$ 2.000,00 (e R$ 10.400 + R$ 2.000 = os R$ 12.400 de entradas de outubro) | **diverge** (M5) |
| Meta do Japão | Metas e Ano: R$ 7.200. Investimentos: R$ 7.410 | **diverge** (A2) |
| `dados-do-dia.md` | a tabela "Fatos" ainda diz "Pagar IPVA", "Itaú … 2 de 5 conexões" e "Clima: São Paulo". O topo diz que a tabela "Iteração 4" manda, mas uma próxima onda pode copiar a linha errada. Os dados novos da D4 (investimentos), da D5 (dias e categorias) e da T2 (IPVA, IPTU, Volta) não foram registrados | Média (M11) |

## 4. Achados por severidade, com correção

### Alta

**A1. Investimentos sem porta de entrada.** Em todas as telas, menos Investimentos e Ajustes,
"Dinheiro" é `<a class="app-nav__link" role="link" aria-disabled="true">`.

- Antes: `<a class="app-nav__link" role="link" aria-disabled="true">…Dinheiro</a>` (barra lateral e faixa de áreas, 16 telas)
- Depois: `<a class="app-nav__link" href="investimentos.html">…Dinheiro</a>` nas 16 telas e no `ui-kit.html`.
  No Ano › Dinheiro, acrescentar ao apoio: "Guardado em 2026 R$ 12.370 · Ver os investimentos".

**A2. "Guardado" com dois números e a meta do Japão com dois valores.** Eu seguiria a R10 §4.2: a
meta lê o que está na caixinha (R$ 7.410). E deixaria "guardado" só para o que entrou nos
investimentos.

| Tela | Antes | Depois |
|---|---|---|
| Ano, Dias, Dinheiro (manchete) | 19 livros lidos e R$ 7.200 guardados. Faltam 68 dias. | 19 livros lidos e R$ 7.410 para o Japão. |
| Ano (subtítulo) | Sobra do ano R$ 24.731 · japonês atrás do ritmo | Faltam 68 dias · Sobra do ano R$ 24.731 · japonês atrás do ritmo |
| Ano, "O ano em números" | Guardado para o Japão R$ 7.200 | Para o Japão R$ 7.410 (dica: "R$ 7.200 guardados e R$ 210 de rendimento") |
| Metas, linha e folha da viagem | R$ 7.200 de R$ 24.000 · Guardado R$ 7.200,00 | R$ 7.410 de R$ 24.000 · Na caixinha R$ 7.410,00 · Você guardou R$ 7.200,00 |

Se o dono preferir contar só o que guardou, o contrário vale: Investimentos passa a mostrar
"R$ 7.200,00 de R$ 24.000,00" e deixa o rendimento na linha de baixo. O que não pode é ficar como está.

**A3. Calendário do RJ só no texto.** Fevereiro "pesou", mas teve a menor saída do ano.

- Antes (Ano, dica de fevereiro e tabela): "Pesou: IPTU do Rio em cota única e a 2ª parcela do IPVA"
  com saídas de R$ 9.215,10. No Ano › Dinheiro não existe categoria para os dois impostos.
- Depois, de preferência: criar a categoria **Impostos** no Ano › Dinheiro, com o IPVA de janeiro a
  março e o IPTU em fevereiro. Somar esses valores às saídas desses meses e refazer as sobras, a colina e
  a "Sobra do ano". Registrar os valores em `dados-do-dia.md`.
- No mínimo, se não der para refazer os números: trocar "Pesou:" por "Teve:" nos três meses e mostrar
  o IPVA e o IPTU como linhas na folha do mês, dentro de uma categoria que exista.

### Média

**M1. Dias e Dinheiro sem manchete própria.** A Prateleira já tem a sua. As três outras abas devem
seguir a mesma regra.

| Visão | Antes | Depois (sugestão, valores das tabelas da tela) |
|---|---|---|
| Dinheiro | 19 livros lidos e R$ 7.200 guardados. Faltam 68 dias. | A moradia levou R$ 32.000 dos R$ 101 mil do ano. |
| Dias | igual | Todo dia 10 saem R$ 3.200 de contas fixas. (Ou a frase da camada aberta, se a manchete acompanhar o filtro) |

O subtítulo de cada visão traz os totais que a manchete não disse. A sobra do ano e o japonês ficam no Meses.

**M2. "Tudo" como camada padrão dos Dias.** Abrir em **Gastos**, que tem escala própria e explicada
(cinco faixas em reais), e deixar "Tudo" por último ou tirar. Se ficar:

- Antes: "A intensidade reúne gastos, compromissos, tarefas e hábitos."
- Depois: "Dia escuro é dia cheio: muito gasto, muita agenda ou muita coisa feita. Para ver uma coisa só, escolha a camada."

**M3. Ano › Dinheiro difícil de ler.** Destacar as 3 maiores (Moradia, Mercado, Casa e manutenção),
juntar as outras 7 em "Outras" com o mesmo tom neutro e pôr o nome na ponta direita de cada faixa a
partir de 1000 px. No celular, recolher os chips num "Categorias (10)". No topo do apoio, acrescentar
"Entrou R$ 125.750 · saiu R$ 101.018,75 · guardado R$ 12.370".

**M4. Data do arquivo da OKX.**

- Antes (Investimentos): "arquivo importado em 20/10 e cotação de hoje às 08:00"
- Depois: "arquivo importado em 18/10 e cotação de hoje às 08:00", igual a Ajustes e a `dados-do-dia.md`.
  Conferir também a tabela da D4 ("arquivo de 20/10").

**M5. Freela de 20/10.**

- Antes (Semana, marca de terça e dica): "Freela entrou na terça, R$ 1.750,00"
- Depois: "Freela entrou na terça, R$ 2.000,00". É o valor do Calendário, e com ele as entradas de
  outubro fecham em R$ 12.400. Registrar em `dados-do-dia.md`.

**M6. Detalhe da meta.**

| Camada | Antes | Depois |
|---|---|---|
| manchete | Faltam 5 livros para 10 semanas, no ritmo. | Faltam 5 livros em 10 semanas, e você está no ritmo. |
| subtítulo | 19 de 24 · até 31/12 · cerca de 4 h por semana | 19 de 24 livros · até 31/12 · cerca de 4 h por semana |
| próximo passo | Reading Room · lendo agora · "Grande Sertão: Veredas, 62%" · "Somada às outras, esta meta passa 2 h por semana." · [Ajustar 2 h] | "Faltam 2 h por semana para todas as metas" · "Tirar 2 h do RPG resolve. Ele leva 15 semanas em vez de 10." · [Ajustar 2 h]. O livro de agora vai para o apoio |

**M7. Semana.**

| Camada | Antes | Depois |
|---|---|---|
| subtítulo | … · domingo livre | … · domingo sem agenda (há 1 tarefa de 25 min no domingo) |
| próximo passo | R$ 812,40 de R$ 600,00 até agora. Mudar o limite ou segurar novembro? | R$ 812,40 de R$ 600,00 até agora. Subir o limite ou gastar menos em novembro? |

**M8. Salas.** O ponto e vírgula saiu, mas o par simétrico de §6.1 ficou.

- Antes: "Lendo Grande Sertão e jogando Silksong."
- Depois: "Você está lendo Grande Sertão e jogando Silksong."

**M9. Número clicável sem papel de botão** (WCAG 4.1.2). Em Investimentos ("R$ 38.819,92",
"R$ 35.250,00"), Metas ("12 h") e Semana ("25 h 40"), o gatilho é `<b tabindex="0" class="num-trigger">`.
O leitor de tela anuncia texto, não um controle. Ano, Hoje e Encerramento já usam `<button>`.

- Antes: `<b class="num-trigger tip-trigger money" tabindex="0" …>R$ 38.819,92</b>`
- Depois: `<button type="button" class="num-trigger tip-trigger money" …>R$ 38.819,92</button>`

**M10. Repetição no Mês.**

| Tela | Antes | Depois |
|---|---|---|
| Fechamento | subtítulo "Importado, 4 para revisar"; título "Faltam 4 lançamentos para revisar, depois fechar outubro"; linha "Importado hoje às 08:31, 4 para revisar." | linha de baixo: "O lote de hoje chegou às 08:31 e leva uns 10 minutos." |
| Calendário | subtítulo "Fatura do Nubank fecha em 28/10"; título "Fatura fecha em 28/10, com R$ 4.312,80 até agora."; botão "Revisar 4 lançamentos" | título: "Faltam 4 lançamentos de outubro para revisar"; linha: "A fatura do Nubank fecha em 28/10, com R$ 4.312,80 até agora."; subtítulo sem a fatura: "Saídas até ontem R$ 9.870,35 · Importado, 4 para revisar". O título passa a dizer o que o botão faz |

**M11. `dados-do-dia.md` desatualizado.** Apagar ou riscar, na tabela "Fatos", as linhas que a
"Iteração 4" substituiu: Tarefas (Pagar IPVA), Feito em 24/10, IPVA, Meu Pluggy (Itaú, 2 de 5) e Clima
(São Paulo). Acrescentar os dados pendentes da D4, da D5 e da T2, mais as decisões de A2, A3, M4 e M5.
O arquivo é do coordenador.

**M12. Hora no formato antigo no que não se vê** (§4; WCAG 1.3.1, coerência entre o que se lê e o
que se ouve).

- Antes (`aria-label` da linha do dia em Hoje, Captura, Encerramento e Volta): "Linha do dia, das 5h à
  1h; acordou às 7h30, dormir às 0h30; janela pessoal das 8h às 18h: 4 compromissos…"
- Depois: "Linha do dia, das 05:00 à 01:00. Acordou às 07:30, dormir às 00:30. Janela das 08:00 às 18:00,
  com 4 compromissos, 1 fora dela. Use as setas."
- O mesmo nos blocos ("Caminhada, 09:00 às 09:45…") e nas dicas visíveis do Volta ("Dentro da janela das
  08:00 às 18:00"). No Calendário, corrigir "r$" para "R$".

### Baixa

| # | Onde | Antes | Depois |
|---|---|---|---|
| B1 | Ajustes, Metas, Semana, Fechamento, Detalhe | ponto e vírgula em texto visível (lista na seção 1) | "e", vírgula ou duas frases. No Fechamento: "Outros: Presentes R$ 600,00, Lazer R$ 389,90…" |
| B2 | Investimentos | "O que você guardou rendeu R$ 3.569,92." · a 390, "Guardado" separado do valor | "O que você guardou já rendeu R$ 3.569,92." (o "já" diz que é o acumulado). `nowrap` em cada item do subtítulo, como nas telas do Mês |
| B3 | Investimentos, caixinha | "Caixinha informada à mão em 20/10" | se for verdade, explicar: "A caixinha não vem pelo Meu Pluggy. Você informou R$ 7.410,00 em 20/10." (conferir antes) |
| B4 | Ano, Dias, Dinheiro, Calendário, Fechamento | botões "Revisar os 4 de outubro", "Revisar os 4 lançamentos" e "Revisar 4 lançamentos" para a mesma ação | "Revisar os 4 lançamentos" em todas |
| B5 | Volta, linha de apoio | Leva as 3 para Deixadas de lado, com a data. Dá para trazer de volta. | Começar só com hoje põe as 3 de lado, com a data. Dá para trazer de volta. |
| B6 | Importação; Ano › Dinheiro | total lido R$ 309,42 · base 2025 R$ 30.000,00 · "Base estimada de 2025: total anual × 10/12" | R$ 309,42 no total · 2025: R$ 30.000,00 · "2025 contado como 10 meses, para comparar com outubro de 2026" |
| B7 | Detalhe da meta, rótulo | Metas › Hobbies · Ler 24 livros em 2026 | Metas · Hobbies · Ler 24 livros em 2026 (§6.2, rótulo 4) |
| B8 | Semana a 390 | próximo passo depois do palco (y = 588; o palco começa em 237) | marcar `data-next-first` no cartão (decisão 15; a T1 já tinha avisado). O primário ainda cabe no primeiro quadro |
| B9 | Encerramento | título "2 tarefas ficaram abertas" repete a manchete | "Para quando ficam o orçamento e os livros?" (pergunta com escolha real: Amanhã, Outro dia, Deixar de lado) |
| B10 | Captura | o formulário da captura está dentro do `div.headline__kicker`, e o leitor de tela ouve o formulário antes do `h1` | levar a folha para depois do `header` ou para um `dialog` |
| B11 | Hoje, Encerramento, Volta, Investimentos, Prateleira, Detalhe | alvos estreitos: blocos da linha do dia com 10 a 18 px de largura, colunas do gráfico com 23 px a 390, lombadas com 18 px, etapa com 14 × 14 | há equivalente em lista ou tabela em todas, o que atende 2.5.8 (WCAG 2.2) pela exceção. Ficam abaixo dos 44 px da skill. Aceito para o protótipo |
| B12 | primário abaixo da dobra a 1440 × 900 | Ajustes (915 px), Encerramento (1063), Ano › Dinheiro (1099) | no Dinheiro, a altura do gráfico pode cair de ~300 para ~240 px. Nos outros dois, o cartão está logo abaixo do palco, aceitável |

## 5. Acessibilidade

**Padrão:** WCAG 2.1 AA, mais 2.5.8 da 2.2 como referência. **Data:** 25/10/2026.

| Critério | Resultado |
|---|---|
| 1.4.3 Contraste de texto | Nenhuma falha confirmada. O script apontou 43 candidatos, todos em rótulos sobre o céu ou sobre a linha do dia, onde o fundo é gradiente em pseudoelemento e o cálculo cai no branco do `body`. Na captura do Encerramento, o texto é claro sobre o céu escuro e se lê bem |
| 1.4.11 Contraste não textual | escala do mapa de calor: 1,36 a 1,45:1 entre degraus, 2,05:1 no mais claro sobre branco. Coberto pela tabela e pela consulta |
| 1.3.1 / 4.1.2 | M9 (gatilho sem papel), M12 (hora no `aria-label`), B10 (ordem do formulário). Chips do Dinheiro com `aria-pressed`, consulta de Dias com `label`, `lang="pt-BR"`, link para pular ao conteúdo e um `h1` em todas as telas |
| 1.1.1 | nenhuma `img` sem `alt`. O script apontou "controles sem nome" só dentro de `details` fechados, onde `innerText` vem vazio. Não é falha |
| 2.5.5 / 2.5.8 | B11 |
| 1.4.10 Reflow | sem rolagem horizontal de 320 a 1920 nos dois temas |
| Não testado | NVDA, teclado virtual do Android, zoom de 200% |

## 6. Para o coordenador

| Prioridade | O quê | Quem |
|---|---|---|
| 1 | Decidir o valor da meta do Japão (A2): R$ 7.410, como eu faria, ou R$ 7.200 | dono ou coordenador |
| 2 | Ligar "Dinheiro" nas 16 telas e no kit (A1) | T1 e T2 |
| 3 | IPVA e IPTU nos números do Ano (A3), freela (M5), OKX (M4) | T2, D4, D5 |
| 4 | Manchetes próprias de Dias e Dinheiro (M1), "Tudo" (M2), leitura do Dinheiro (M3) | D5 |
| 5 | Reescritas de voz: M6, M7, M8, M10, B1, B4 a B7, B9 | T1 e T2 |
| 6 | Limpar e completar `dados-do-dia.md` (M11) | coordenador |
| 7 | M9 e M12 (acessibilidade) | kit e T1 |

Nada foi editado além deste arquivo. O servidor da porta 8843 foi parado. Os scripts e as capturas
ficaram na pasta temporária da sessão, fora do repositório, e foram apagados no fim.

## Correções da revisão 10

Worker P4, 25/10/2026. Decisões do coordenador: a meta do Japão conta o que foi **guardado**
(R$ 7.200 de R$ 24.000) em todas as telas; só Investimentos mostra também o valor de hoje
(R$ 7.410); "Dinheiro" abre `investimentos.html` até existir uma tela de contas.

**Alta**

| # | O que mudou |
|---|---|
| A1 | "Dinheiro" virou link para `investimentos.html` na barra lateral e na faixa de áreas das 16 telas e no `ui-kit.html` (casca e molduras de celular). MASTER §5.1 registra a regra. O Ano › Dinheiro ganhou o apoio "Guardado em 2026" com "Ver os investimentos" |
| A2 | "Guardado" quer dizer só o dinheiro que você pôs, sempre com o destino ou o período. Ano: "19 livros lidos e R$ 7.200 guardados para o Japão." e subtítulo "Faltam 68 dias · Sobra do ano R$ 21.095 · japonês atrás do ritmo". Investimentos: "Guardado ao todo R$ 35.250,00"; o bloco da viagem diz "R$ 7.200,00 guardados de R$ 24.000,00" (barra em 30%, faltam R$ 16.800,00) e "Hoje ela vale R$ 7.410,00, porque rendeu R$ 210,00"; o próximo passo diz que a meta conta só os R$ 7.200,00. Salvar um novo valor da Caixinha não mexe mais na meta |
| A3 | IPVA do RJ em 3 parcelas de R$ 750,00 (23/01, 20/02, 20/03) e IPTU do Rio em cota única de R$ 1.386,00 (06/02) entraram nas saídas. Janeiro passa a R$ 11.730,40 (sobra R$ 670), fevereiro a R$ 11.351,10 (R$ 1.049) e março a R$ 10.390,75 (R$ 2.009). Saídas do ano R$ 104.654,75, sobra do ano R$ 21.095, média R$ 2.110. No Ano: colina, rótulo de mínimo, bandeiras de março, dicas, folha e tabela do Mês a mês. Nos Dias: os 4 dias, com nível de gasto, "Tudo" e texto ("dos quais R$ 750,00 do IPVA"). No Dinheiro: categoria Impostos, com hachura no gráfico e linha na tabela e na folha do mês |

**Média**

| # | O que mudou |
|---|---|
| M1 | Dias: "Todo dia 10 saem R$ 3.200 de contas fixas." e "296 dias até hoje · 34 sem saída · IPTU em 06/02, R$ 1.386". Dinheiro: "A moradia levou R$ 32.000 dos R$ 105 mil que saíram." e "Entradas R$ 125.750 · Guardado em 2026 R$ 12.370 · IPVA e IPTU R$ 3.636". A sobra do ano e o japonês ficam só no Meses |
| M2 | Dias abre em Gastos; "Tudo" foi para o fim, com o texto "Dia escuro é dia cheio: muito gasto, muita agenda ou muita coisa feita. Para ver uma coisa só, escolha a camada." |
| M3 | Dinheiro com 5 faixas: Moradia, Mercado e Casa e manutenção com cor, Impostos em hachura e "Outras 7" em tom neutro. Nome na ponta de cada faixa a partir de 1000 px, total do ano em cada chip (5 chips em vez de 10, então o celular não precisa recolher) |
| M4 | OKX: "arquivo importado em 18/10" em Investimentos, igual a Ajustes |
| M5 | Freela de 20/10 é R$ 2.000,00 também na Semana (marca e dica) |
| M6 | Detalhe da meta: "Faltam 5 livros em 10 semanas, e você está no ritmo.", "19 de 24 livros · até 31/12 · cerca de 4 h por semana", próximo passo "Faltam 2 h por semana para todas as metas" com "Tirar 2 h do RPG resolve. Ele leva 15 semanas em vez de 10." O livro de agora foi para o apoio ("Lendo agora") |
| M7 | Semana: "domingo sem agenda" e "Subir o limite ou gastar menos em novembro?" |
| M8 | Salas: "Você está lendo Grande Sertão e jogando Silksong." |
| M9 | Os números clicáveis viraram `<button>` em Investimentos, Metas, Semana e no kit |
| M10 | Fechamento: a linha de baixo diz "O lote de hoje chegou às 08:31 e leva uns 10 minutos." Calendário: título "Faltam 4 lançamentos de outubro para revisar", linha "A fatura do Nubank fecha em 28/10, com R$ 4.312,80 até agora." e o subtítulo sem a fatura |
| M11 | `dados-do-dia.md` sem as linhas substituídas (Pagar IPVA, Itaú, São Paulo, freela de R$ 1.750) e com uma seção nova: palavras (guardado, vale hoje, rendeu), meses de 2026 com os impostos, categorias do ano, Dias, investimentos da D4 e a meta do Japão |
| M12 | Hora no formato 00:00 nos `aria-label`, nos títulos e nas dicas de Hoje, Captura, Encerramento, Volta e do kit; a linha do dia lida em frases curtas, sem ponto e vírgula |

**Baixa**

| # | O que mudou |
|---|---|
| B1 | Ponto e vírgula fora do texto visível em Ajustes, Metas, Semana, Fechamento e Detalhe; também nas dicas do Calendário (viraram "·") e no texto do destaque da grade |
| B2 | "O que você guardou já rendeu R$ 3.569,92."; itens do subtítulo de Investimentos sem quebrar |
| B4 | "Revisar os 4 lançamentos" em Ano, Dias, Dinheiro, Calendário e Fechamento (no Fechamento, "Revisar o último lançamento" quando falta um) |
| B5 | Volta: "Começar só com hoje põe as 3 de lado, com a data. Dá para trazer de volta." |
| B6 | Importação: "R$ 309,42 no total" e "Total do arquivo"; Dinheiro: "2025: R$ 30.000,00" e "2025 contado como 10 meses, para comparar com 2026 até outubro." |
| B7 | Rótulo do detalhe: "Metas · Hobbies · Ler 24 livros em 2026" |
| B8 | Semana: o próximo passo vem logo depois da manchete no celular (`data-next-first`) |
| B9 | Encerramento: "Para quando ficam o orçamento e os livros?" |
| B10 | Captura: a folha saiu do rótulo e fica depois do `h1` e do subtítulo; no desktop continua ancorada embaixo do "Anotar" |
| B12 | Dinheiro: gráfico mais baixo e meses numa linha a partir de 1000 px. A 1440 × 900 o primário termina em y = 894 (era 1099) |

**Fora da lista, achado na conferência.** Com as tabelas abertas, Investimentos e Calendário rolavam
na horizontal a 320 e 390 px. O kit agora dá ao `.stage` uma coluna `minmax(0, 1fr)` e ao recolhido
aberto do pé `min-width: 0`; o Calendário fez o mesmo no `.calendar-support` e no `.month-layout`.

**Conferência.** 17 telas e o kit × 320, 390, 768, 1024, 1440 e 1920 × Dia e Noite (216
combinações), fechadas e com todos os `details` abertos: 0 erro ou aviso de console, 0 requisição
externa, 0 resposta ≥ 400, 0 rolagem horizontal, 0 `<use>` sem símbolo, 1 `h1` por tela e nenhum
"Dinheiro" desligado. `playwright-core` 1.63 com `chromium_headless_shell-1243`, movimento reduzido,
servidor `127.0.0.1:8851` parado no fim.

**Capturas.** Os 134 PNG de `docs/design/drafts/`, com o mesmo nome, largura e recorte (página
inteira onde já era). Mudaram de estado: `ano-dias-detalhe` mostra 06/02 (o IPTU) e
`ano-dinheiro-detalhe` mostra fevereiro (os impostos). No kit: `specimen-light`, `-dark` e `-mobile`
(faixas costuradas), `specimen-barra-trilho`, `-barra-oculta-direita`, `-barra-direita-noite`,
`specimen-sistema-escuro`, `specimen-trilho`, `specimen-interacao` (ainda mostrava "Rituais") e
`specimen-folha-390`. Os recortes sem a casca (`specimen-apoio`, `-ceu-*`, `-pastel-*`,
`-narrativa-*`) não mudam e ficaram.

**Ficou de fora**

| O quê | Por quê |
|---|---|
| B3, a Caixinha "informada à mão" | não verifiquei se o Open Finance do Nubank traz o saldo das caixinhas; ficou registrado em `dados-do-dia.md` como não verificado |
| B11, alvos estreitos | aceito para o protótipo, como a revisão já dizia |
| `aria-label` dos dias do Calendário com ponto e vírgula | só o leitor de tela ouve, como pausa; não estava na lista |
| tabela da D4 em `critica-d4-v4.md` ainda diz "arquivo de 20/10" | o arquivo é da crítica da D4, fora da lista que eu podia editar; `dados-do-dia.md` já diz 18/10 |
| "Você traça o caminho." | continua esperando a decisão 6 do dono |
