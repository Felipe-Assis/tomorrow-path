# Revisão de tela do WP V-3 (Ano): design e acessibilidade

- Revisor: Claude Opus 5.5, sessão separada, com `design:design-critique` e `design:accessibility-review`.
- Worktree `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-3-ano`, HEAD `e73459d`, diff `b26c192..HEAD`. A revisão foi só de leitura, e a worktree ficou limpa.
- Capturas: `npx playwright test e2e/ano.spec.ts` com `TOMORROW_PATH_E2E_PORT=8807` e `--output` no scratchpad da sessão. Resultado: 16 passed em 45 s. As capturas são as de `testInfo.outputPath` (Meses, Dias, Dinheiro e Prateleira, em Dia e Noite, a 1440 e a 390 px).
- Referências conferidas: `MASTER.md` §3 (invariantes), §5.2, §7 e §9; `tokens.css`; `docs/brand/02-voz-e-tom.md` §6; drafts `ano.html`, `ano-dias.html`, `ano-dinheiro.html` e `ano-prateleira.html` com os PNG de 1440 e 390; spec V-3; Task 18; linha V-3 do plano 05; relatório V-3.
- Nota de captura: nas capturas `fullPage`, a barra lateral e a faixa de áreas aparecem no meio da página. É efeito do elemento fixo na captura de página inteira, não defeito da tela.

## Veredito

**Não aprovado.** São 1 achado alto, 8 médios e 10 baixos. O aceite da linha V-3 pede "crítica sem item alto".

## Alto

### A1. Dinheiro a 390 px: o gráfico do protagonista fica ilegível
- **Tela e cenário:** Ano › Dinheiro, celular a 390 px, em Dia e Noite.
- **O que acontece:** o SVG de áreas empilhadas (`Dinheiro.tsx:51`, `.ano-chart svg { width: 100%; height: auto }`) é reduzido para cerca de 300 × 75 px. O eixo ("12 mil", "jan"…"out") fica com uns 3 px, e as faixas de categoria viram filetes. O protagonista da visão, que a decisão 18 pede "como tela de verdade para o dono avaliar", deixa de ser lido no celular.
- **Referência:** o MASTER §7 diz "Abaixo de 704 px o SVG rola no próprio contêiner". O draft `ano-dinheiro-390.png` troca o gráfico por uma barra horizontal por mês, com o total escrito ao lado. O critério WCAG 1.4.4 também vale para o texto do SVG.
- **Correção sugerida:** abaixo de 720 px, seguir o draft: uma linha por mês, com barra empilhada horizontal (pastel com filete, vão de 2 px) e o valor em texto à direita. A alternativa mínima é dar ao SVG uma largura mínima (por exemplo, 640 px) dentro de `.table-scroll`, com rolagem própria. O e2e a 390 px deve medir a altura do texto do eixo (≥ 12 px) ou a presença da versão em barras.

## Médio

### M1. O próximo passo não sobe no celular em Dias, Dinheiro e Prateleira
- **Tela e cenário:** Dias, Dinheiro e Prateleira a 390 px.
- **O que acontece:** só os Meses põem o `.next-step` logo depois da manchete quando a tela é estreita (`index.tsx`, `narrow && <Step/>`). Nas outras três visões, "Revisar os 4 lançamentos" e "Ver as salas" ficam depois do painel inteiro, abaixo da primeira dobra.
- **Referência:** MASTER §5.2, regra 2 (decisão 15 do dono): no celular a ordem é manchete → próximo passo → palco → apoio. Os drafts `ano-dias-390.png` e `ano-dinheiro-390.png` fazem isso.
- **Correção sugerida:** aplicar o mesmo `narrow` às quatro visões, mudando o DOM e não o `order`. O e2e no celular deve conferir que o `.next-step` vem antes do painel.

### M2. A colina a 390 px tem texto achatado, o sol vira oval e os postes não têm nome
- **Tela e cenário:** Meses, capa do almanaque, mais visível a 390 px.
- **O que acontece:** o SVG usa `preserveAspectRatio="none"` (`Meses.tsx`, `.ano-hill`). A 390 px, os rótulos "R$ 670" e "R$ 3.390" ficam com uns 5 px e achatados na horizontal. O sol fica oval. Os postes dos acontecimentos são só traços, sem ícone, e a lista "Sofá · março…" aparece embaixo, então é preciso adivinhar qual poste é qual.
- **Referência:** o draft `ano.png` e o `ano-390.png` põem o ícone e o nome em cada poste e "hoje, 24/10" ao lado do sol, e a 390 px tiram os valores. O MASTER, invariante 19, pede que a posição de hoje venha da linha, e não só do sol.
- **Correção sugerida:** desenhar rótulos e sol fora da escala distorcida, com HTML posicionado por `--at` ou um SVG com `xMidYMid meet` para essas marcas. Pôr o ícone do acontecimento no topo de cada poste, como no draft, e esconder os valores abaixo de 720 px.

### M3. O seletor de visão quebra em duas linhas a 390 px
- **Tela e cenário:** as quatro visões no celular.
- **O que acontece:** "Meses · Dias · Dinheiro" ficam numa linha e "Prateleira" fica sozinha na segunda. O controle parece duas fileiras de abas.
- **Referência:** os drafts `ano-390.png`, `ano-dias-390.png` e `ano-dinheiro-390.png` usam quatro colunas iguais, com o ícone sobre o texto.
- **Correção sugerida:** abaixo de 720 px, usar `.ano-views` com `display: grid` e `grid-template-columns: repeat(4, 1fr)`, ícone em cima e o rótulo em `step--1`, mantendo 44 px de alvo.

### M4. Dias a 390 px: os rótulos dos meses se sobrepõem
- **Tela e cenário:** Dias, celular, grade mês por linha.
- **O que acontece:** a 719 px ou menos, `--cell: 8px` e `--gap: 2px`. As linhas têm 8 px, mas os rótulos "jan", "fev"… estão em `step--1`, uns 13–14 px. Os nomes encostam e se cobrem. A grade também fica menor do que a do draft.
- **Correção sugerida:** usar `--cell` de 9–10 px, como no draft `ano-dias-390.png`, e alinhar a altura da linha ao rótulo (por exemplo, rótulo de 11–12 px com `line-height: 1`, ou rótulo a cada linha com `grid-template-rows` maior que a fonte). A linha pode ter mais altura que a célula.

### M5. A nota da camada Tudo está errada na Noite
- **Tela e cenário:** Dias › Tudo, tema Noite.
- **O que acontece:** a nota diz "Dia escuro é dia cheio" (`Dias.tsx`, `NOTES.tudo`). Na Noite, a escala é invertida: `--heat-verde-5` é `#84c4ab`, o mais claro, e `--heat-verde-1` é `#21624d`. Então, na Noite, o dia cheio é o claro, e o texto diz o contrário do que a tela mostra.
- **Correção sugerida:** escrever sem cor ("Quanto mais forte a cor, mais cheio o dia"), ou apontar para a legenda "pouco → muito".

### M6. "O ano em números" a 1440: valores encostam e transbordam a coluna
- **Tela e cenário:** Meses, desktop a 1440 px com a barra completa.
- **O que acontece:** `.ano-fact__value` usa `step-4` com `nowrap` numa grade de 6 colunas de uns 175 px. "R$ 12.370" e "R$ 21.095" passam da coluna e quase se tocam ("R$ 12.370R$ 21.095"). Com valor de 6 dígitos (R$ 125.750), os valores se sobrepõem.
- **Referência:** o draft `ano.png` escreve "R$" menor que o número.
- **Correção sugerida:** escrever o "R$" em `step-1`, ou reduzir o valor para `step-3` com 6 colunas. Também dá para passar a 3 colunas abaixo de uns 1500 px de área útil. Vale testar com 6 dígitos.

### M7. A estante conta "item de lista" e "acontecimentos" em vez do nome da coisa
- **Tela e cenário:** Prateleira, estante por mês, em todas as larguras.
- **O que acontece:** um mês com Rashomon mostra "1 item de lista". Março mostra "2 acontecimentos" (sofá e notebook). A legenda diz "filme ou item de lista".
- **Referência:** `02-voz-e-tom` §6.1, "contagem no lugar da coisa", e §6.2, regra 5. O draft escreve "1 filme" e "2 livros · 1 jogo".
- **Correção sugerida:** contar pelo `domain` ("1 filme", "1 série", "1 curso"). Nos outros tipos, dar o nome ("Sofá · Notebook novo") ou o tipo no singular ("última parcela · meta concluída"). Na legenda, usar "filme" e "série" com o próprio ícone.

### M8. Áreas do gráfico de Dinheiro identificadas só pela cor
- **Tela e cenário:** Dinheiro, desktop, em Dia e Noite.
- **O que acontece:** as quatro áreas empilhadas não têm rótulo direto. Para saber qual faixa é Mercado ou Casa e manutenção, é preciso casar a cor da área com a do chip lá em cima. A ordem bate, mas o chip fica longe.
- **Referência:** o MASTER, invariante 20, diz que a cor categórica vai sempre com ícone e nome junto da marca. O MASTER §7 fala em "rótulo direto seletivo". O draft `ano-dinheiro.png` põe o nome de cada faixa à direita. Pelo WCAG 1.4.1 (uso de cor), a tabela existe, mas o gráfico sozinho depende de cor.
- **Correção sugerida:** escrever o nome de cada faixa no fim da área, em `--fg-muted` sobre `--surface`, como no draft.

## Baixo

1. **Chips de categoria com fundo pastel cheio** (Dinheiro): no Noite, os blocos azul, oliva, marrom e roxo pesam mais que o gráfico. O MASTER (invariante 20) diz que o fundo do chip é o `-wash`. Correção: usar `--cat-*-wash` no chip e a cor cheia só na borda.
2. **Linha de hoje e sol na colina** (Meses): a linha vertical é tracejada em `--fg-muted` e o sol fica solto no topo da faixa, sem anel de 2 px de `--surface`. O MASTER pede a linha de hoje em `--aurora` (invariante 21, "Céu das estações") e o anel no sol (invariante 19).
3. **Dias, células:** o dia futuro usa contorno `--border-strong` (o MASTER pede `--border`). O "hoje" usa anel `--accent`, enquanto o kit usa `--aurora` em `.heat-cell`. Vale alinhar com o kit ou registrar a exceção.
4. **Camadas de Dias** em `div role="group" aria-label`: a invariante 9 pede `<fieldset><legend>` para grupo segmentado.
5. **Gráfico de Dinheiro sem dica no hover e no foco** (MASTER §7 e §9). A tabela cobre o conteúdo, mas o padrão do kit pede a dica.
6. **Legenda de Gastos (Dias):** os cortes (R$ 100…R$ 1.000) ficam no parágrafo de baixo, longe da escala (o MASTER pede que fiquem escritos na legenda). A 1440 px, "hoje" cai sozinho numa segunda linha.
7. **Consulta de um dia:** os `<select>` têm fonte menor que 16 px, e no iOS isso dá zoom ao focar. O draft usa `step-0`.
8. **Prateleira a 390 px:** "1 acontecimento" encosta na borda da célula, e "2 acontecimentos" quebra em duas linhas. Isso some se o M7 for corrigido.
9. **Pontuação em textos de apoio:** "Junta gastos, feito e hábitos; a agenda fica de fora…" usa ponto e vírgula, e "Livros e jogos aparecem na contagem do ano: as salas ainda não mandam…" usa dois-pontos de revelação. A §6.1 se aplica à tela toda. Usar ponto final ou "porque".
10. **Rótulo sem o ícone do Ano** que o draft põe antes de "Ano · …". Além disso, as Metas do apoio reusam o `GoalRow` grande da tela Metas, enquanto o draft usa uma linha compacta. O apoio fica bem mais longo que no draft, mas o reuso é razoável.

## O que funciona

- As manchetes conferem com `V§6` 6.4 e passam no teste da voz alta. Não aparece "marco", "modo", "ritual" nem "folga" em nenhuma visão, e o e2e confere isso.
- O axe não acha violação séria nem crítica em Dia e Noite nas quatro visões. Os alvos têm 44 px a 390 px, não há rolagem horizontal, e o e2e cobre os três pontos.
- Todo gráfico tem equivalente em texto: "Ver em tabela", "Tudo em tabela", "Consultar um dia" com `role="status"` e "Tudo em lista". Estado de mês sempre tem ícone e texto.
- A Noite está bem resolvida em tudo que não é texto sobre a escala: céu das estações, calor Aurora e superfícies.
- Só há tokens, sem hex. A ilustração da estação e a frase em `lang="en"` sem itálico seguem a correção pedida no draft.
- O seletor de visão é `.segmented--nav` com links e `aria-current="page"`. As camadas usam `aria-pressed`, e visão e camada ficam na URL.

## Prioridade para o autor

1. A1: no celular, o gráfico de Dinheiro deve seguir o draft de 390 px (barras horizontais por mês).
2. M1 e M3: subir o próximo passo e pôr o seletor em quatro colunas no celular, nas quatro visões.
3. M2 e M4: tirar a distorção da colina e corrigir os rótulos da grade de Dias a 390 px.
4. M5, M6, M7 e M8: corrigir a nota da Noite, a coluna dos números, a contagem pelo nome e os rótulos diretos das áreas.
