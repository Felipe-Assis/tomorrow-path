# 06 — Aplicações do TomorrowPath

**Resumo — 24/10/2026**

- Seis tamanhos de ícone do app, favicon ICO de três tamanhos e maskable de 512 px.
- Banner, capa do almanaque e abertura nos temas Dia e Noite.
- Logos derivados dos SVGs finais; frase e títulos compostos com Newsreader real, textos de apoio com Inter.
- Frase usada em todas as aplicações: **Trace your path.** (recompostas pela V3 em 2026-10-25; antes: "Um caminho que cabe.")
- Ilustrações da B1b reutilizadas; nenhuma nova geração nesta etapa.
- Dimensões, quadros do ICO e zona segura conferidos; revisão visual nos dois fundos.
- Entrega estática de planejamento, sem código de produto ou commits.

> Nota de 23/11/2026: os ícones do Reading Room e do Gaming Room, criados em 20/11 para o instalador da família,
> não estão neste documento. Eles ficam em [assets/brand/familia/](../../assets/brand/familia/README.md).

## 1. Conferência geral

![Ícones em tamanho real e ampliados, aplicações Dia e Noite e guia maskable](../../assets/brand/aplicacoes/conferencia.png)

[Abrir prancha de 1600 × 1880 px](../../assets/brand/aplicacoes/conferencia.png). Dia à esquerda; Noite à direita. O ícone do app aparece a 16, 32 e 512 px reais no arquivo; visualizar a 100% para avaliar essas escalas. Há ainda favicon a 16/32 px, ampliações de 16 px e as três aplicações reduzidas. A imagem mostrada pelo visualizador pode ser redimensionada.

## 2. Ícones

![Ícone do app em 512 px](../../assets/brand/icones/app-icon-512.png)

| Conjunto | Arquivos | Origem e uso |
|---|---|---|
| App | `app-icon-16.png`, `-32.png`, `-48.png`, `-180.png`, `-192.png`, `-512.png` | rasterizados diretamente de `assets/brand/app-icon.svg`, um por tamanho |
| Favicon | `favicon-16.png`, `-32.png`, `-48.png` e `favicon.ico` | desenho final de `assets/brand/favicon.svg`; o ICO contém os três tamanhos |
| Maskable | `app-icon-maskable-512.png` | símbolo do app inalterado; placa quadrada opaca para permitir a máscara da plataforma |

Os arquivos estão em [assets/brand/icones/](../../assets/brand/icones/). O [README dos ícones](../../assets/brand/icones/README.md) descreve cada exportação e contém o trecho proposto de `manifest.webmanifest`.

**Leitura a 16 px — avaliação visual:** o ícone reduzido preserva a silhueta da janela, mas caminho e sol ficam pouco definidos. O favicon próprio ocupa mais da placa e mantém um entalhe mais claro. Recomendo usar esse favicon em abas, como já determina a [identidade visual](03-identidade-visual.md), mantendo a redução literal do app no pacote para conferência. A leitura do caminho completo depende de tamanho maior; não é prova de reconhecimento por usuários.

**Zona segura — verificado:** raio de 204,8 px em uma imagem de 512 px, pela regra de 40% do [W3C, seção 2.3](https://www.w3.org/TR/2026/WD-appmanifest-20261016/#icon-masks), consultada em 24/10/2026. Nos pixels exportados, o símbolo chega a 188,16 px do centro; sobra margem radial de 16,64 px. O arquivo é opaco e não inclui a linha-guia da prancha. A norma consultada é um Working Draft; a instalação será testada na fase de produto.

## 3. Banner do README

![Banner no tema Dia](../../assets/brand/aplicacoes/readme-banner-dia.png)

![Banner no tema Noite](../../assets/brand/aplicacoes/readme-banner-noite.png)

| Item | Decisão |
|---|---|
| Arquivos | `readme-banner-dia.png` e `readme-banner-noite.png` |
| Tamanho | 1280 × 400 px cada |
| Onde usar | cabeçalho do README e apresentação curta do planejamento |
| Marca | assinatura horizontal final, largura 635 px; versão invertida na Noite |
| Texto | frase em Newsreader 400, 36 px, alinhada ao logotipo; áreas em Inter 400, 16 px |
| Fundo | bruma ou noite-950, sem textura |
| Ilustração | `01-hoje-dia-livre.png`, sem recorte ou alteração de cor, a 330 × 330 px |

O logo e a frase ocupam a esquerda; a janela fica separada à direita. O banner foi composto para a dimensão pedida de 1280 × 400, sem alterar o `readme-banner.svg` anterior de 1280 × 320. Não há frase promocional adicional.

**Prompt:** não houve geração nova. A ilustração é a saída final da B1b; seu prompt completo é o bloco comum mais o complemento “Hoje sem agenda” em [05 — Ilustrações, seção 4](05-ilustracoes.md#4-prompts-e-peças). Logo e texto foram adicionados localmente depois da arte.

## 4. Capa do almanaque

![Almanaque 2026 no tema Dia](../../assets/brand/aplicacoes/almanaque-2026-dia.png)

![Almanaque 2026 no tema Noite](../../assets/brand/aplicacoes/almanaque-2026-noite.png)

| Item | Decisão |
|---|---|
| Arquivos | `almanaque-2026-dia.png` e `almanaque-2026-noite.png` |
| Tamanho | 1200 × 1600 px cada |
| Onde usar | capa editorial do ritual Ano e referência para a futura exportação anual |
| Marca | assinatura horizontal final a 410 px de largura, com a frase em Newsreader 400, 29 px |
| Título | “Almanaque”, Newsreader 500, 96 px |
| Ano | “2026”, Newsreader 400, 170 px; ano de exemplo da fase de planejamento |
| Ilustração | `07-capa-almanaque.png` completa, ajustada proporcionalmente a 1000 × 1500 px |

A área superior transparente da ilustração permite compor título e ano acima da janela. A marca fica em área lisa, com espaço próprio, sem sobrepor a arte. O título e os algarismos vêm da fonte real; nenhum texto foi desenhado pelo gerador. Os pixels visíveis da arte ficam dentro da capa, inclusive as páginas do peitoril.

**Prompt:** reuso da capa final da B1b, que já contém o caminho. Os prompts original e de edição estão em [05 — Ilustrações, “Capa do almanaque do ano”](05-ilustracoes.md#7-capa-do-almanaque-do-ano). A imagem não recebeu nova geração nem alteração de conteúdo nesta etapa.

## 5. Tela de abertura

![Abertura no tema Dia](../../assets/brand/aplicacoes/abertura-dia.png)

![Abertura no tema Noite](../../assets/brand/aplicacoes/abertura-noite.png)

| Item | Decisão |
|---|---|
| Arquivos | `abertura-dia.png` e `abertura-noite.png` |
| Tamanho | 1440 × 900 px cada |
| Onde usar | referência visual da abertura do app |
| Marca | assinatura vertical final a 390 px de largura, centrada |
| Frase | Newsreader 400, 36 px, cor de texto secundário do tema |
| Data | “Sábado, 24 de outubro de 2026”, Inter 400, 17 px; exemplo fixo |
| Fundo | cor plana do tema, sem ilustração adicional |

O espaço vazio mantém a abertura calma. A data fica perto da base; não há progresso fictício nem controle simulado. A peça documenta a aparência: não define duração, carregamento ou navegação. **Prompt:** não se aplica; composição local de SVG e fontes.

## 6. Composição e reprodução

**Entradas locais verificadas em 24/10/2026:**

- [Assinatura horizontal](../../assets/brand/tomorrowpath-assinatura-horizontal.svg), [horizontal invertida](../../assets/brand/tomorrowpath-assinatura-horizontal-invertida.svg), [vertical](../../assets/brand/tomorrowpath-assinatura-vertical.svg) e [vertical invertida](../../assets/brand/tomorrowpath-assinatura-vertical-invertida.svg), já em curvas.
- [Newsreader](../../design-system/tomorrow-path/fonts/newsreader-latin-standard-normal.woff2) e [Inter](../../design-system/tomorrow-path/fonts/inter-latin-wght-normal.woff2), nas pastas existentes do design system. O caminho `fonts/` do briefing é relativo a essa pasta, não à raiz do repositório.
- [Tokens](../../design-system/tomorrow-path/tokens.css) e os PNGs finais da [B1b](../../assets/brand/ilustracoes/).

Ferramentas locais já disponíveis: PyMuPDF para rasterizar SVG, fontTools para instanciar as fontes reais em memória e Pillow para compor texto, arte e ICO. Aplicações compostas a 2× e reduzidas uma vez com Lanczos; ícones rasterizados diretamente na dimensão final. Newsreader com tamanho óptico 72 nos textos grandes. O logotipo mantém as curvas e o kerning do SVG final, sem recomposição.

| Cor | Dia | Noite |
|---|---|---|
| Fundo | `#E8EEEA` | `#111917` |
| Texto principal | `#213F38` | `#E3ECE7` |
| Texto secundário | `#53665F` | `#A7B7B0` |
| Logo | versão tinta | versão bruma `#E8EEEA` |

As ilustrações mantêm suas cinco tintas e transparência originais. A suavização de texto, SVG e redimensionamento produz misturas nas bordas; não foi introduzida uma nova cor de design. A área de proteção embutida nos SVGs foi preservada e há espaço adicional em volta das assinaturas.

Para recompor, usar as dimensões e tamanhos das tabelas, manter a proporção dos SVGs e PNGs e atualizar somente os textos de ano/data quando houver nova edição. Os PNGs de aplicação são referências estáticas: título, data e frase devem voltar a ser texto real na implementação.

## 7. Verificação e limites

| Checagem | Resultado |
|---|---|
| Ícones do app | 16, 32, 48, 180, 192 e 512 px, dimensões verificadas |
| ICO | três quadros 16/32/48; igualdade pixel a pixel com os PNGs de favicon |
| Maskable | 512 px, RGB opaco, símbolo inteiro dentro do círculo seguro |
| Aplicações | seis PNGs, dimensões exatas do briefing |
| Prancha | dois fundos reais, tamanhos pedidos e três famílias de aplicação |
| Revisão visual | prancha, banner e abertura examinados; sem sobreposição ou texto cortado |
| Proveniência | SVGs finais e fontes locais; prompts das ilustrações ligados às peças originais |
| Escopo | somente os diretórios de saída e este documento; sem alteração dos SVGs de origem |

Scripts e miniaturas temporários removidos ao concluir. Nenhuma dependência foi instalada e nenhum recurso Docker foi criado. A avaliação de reconhecimento pelo dono e a integração em navegador/instalação continuam fora desta entrega de planejamento.
