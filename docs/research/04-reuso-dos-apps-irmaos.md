## 1. Resumo

Recomendo manter os três apps independentes e começar o Tomorrow Path com links para as duas salas.
A integração de dados não é necessária para validar finanças, rotina e metas pessoais.
Quando houver uso concreto, acrescentar resumos somente leitura por HTTP no loopback, consumidos pelo backend do hub.
Reaproveitar seletivamente a infraestrutura e os componentes simples do Gaming Room, por cópia e adaptação.
Compartilhar primeiro o significado dos tokens; cada sala mantém seus valores, fontes e aparência.
Não adotar submódulos agora: organizam checkouts, mas não integram dados, componentes nem execução.
Adiar pacote de UI e monorepo; rejeitar leitura direta dos bancos e incorporação das telas por iframe.
O Reading Room continua privado, no repositório próprio, sem transferência de código para o fork público.

### Escopo, fontes e método

Auditoria estática em **24/10/2026**, sem executar apps, builds, testes, instalações ou consultas aos bancos reais. **Verificado** significa observado nos arquivos; não significa comportamento confirmado em execução. **Inferido/recomendado** identifica avaliação de projeto. Ausências significam “não encontrado nos routers, modelos e fontes examinados”, não impossibilidade técnica.

Abreviações usadas em todas as referências `arquivo:linha`:

| Prefixo | Raiz absoluta | Revisão auditada | Histórico disponível |
|---|---|---|---:|
| `RR/` | `C:/Users/Felipe/Documents/GitHub/stacks/librarian/webapp/` | `02dbf2c8d4808663c3587e5c5f0ce65cf9bc1e9e` | 255 commits |
| `GR/` | `C:/Users/Felipe/Documents/GitHub/gaming-room/` | `07eab5c29d1366e970237c72b40864ce494059e2` | 96 commits |

Contagem obtida com `git log --oneline` canalizado para `Measure-Object -Line`, equivalente PowerShell de `wc -l`; ela mede histórico disponível, não qualidade. Ambos começaram com `git status --short` vazio. A privacidade e o aninhamento do RR estão registrados em `RR/README.md:7`.

O ponto de partida foi `GR/docs/research/04-librarian-reuse-report.md`, de 12/10/2026. Este documento acrescenta a comparação com o Gaming Room atual, inventário medido, dados disponíveis para o hub e decisão entre sete formas de integração. Foram consultados os READMEs, ambos os `MASTER.md`, estilos, componentes, clientes, factories, bancos e routers indicados no brief, além dos 12 registros em `GR/docs/adr/`. As referências abaixo priorizam código atual quando um registro histórico é menos preciso.

## 2. Inventário de frontend

**Verificado.** Inventário completo dos arquivos TSX de produção em `frontend/src/components/`, agrupados por pasta; arquivos auxiliares TSX entram na mesma contagem. Não inclui views, shell, hooks, testes ou arquivos `.ts` auxiliares. “Linhas” conta linhas físicas, inclusive comentários e espaços: é tamanho aproximado de leitura, não estimativa de esforço. CSS é contado separadamente. `charts` tem uma folha compartilhada, contada uma vez na linha do grupo.

Na coluna de fontes, `C/` significa `frontend/src/components/` dentro do app indicado. Cada linha cita a pasta/arquivo que originou propósito, tamanho e imports. Dependências são **imports externos diretos**, incluindo tipos; todos também dependem do runtime React/JSX e, quando há CSS, do ambiente de tokens. Imports transitivos dos componentes locais não estão contabilizados. Legenda: `R` = react; `Router` = react-router-dom; `Query` = @tanstack/react-query; `Virtual` = @tanstack/react-virtual; `Lucide` = lucide-react; `Radix` = radix-ui. `hast` é import de tipo; as dependências declaradas ficam em `RR/frontend/package.json` e `GR/frontend/package.json`.

### Reading Room

| Componente(s) e fonte | Prop?sito | Linhas TSX / CSS | Imports externos diretos |
|---|---|---:|---|
| `RR/C/ActiveReaderBadge/` | Identifica leitor ativo secundário | 11 / 6 | — |
| `RR/C/AddToShelf/` | Adiciona livro a uma estante | 222 / 197 | R |
| `RR/C/Bookcase/` | Acervo em lombadas | 115 / 166 | R |
| `RR/C/BookRail/` | Faixa horizontal de livros | 49 / 43 | Router |
| `RR/C/BookSpine/` | Lombada procedural do livro | 88 / 91 | Router |
| `RR/C/CandidateList/` | Resultados de busca para aquisição | 210 / 216 | Query, R |
| `RR/C/charts/` | HBarList: gêneros; RatingDots: notas; SpineStackChart: lidos por mês (HBarList.tsx, RatingDots.tsx, SpineStackChart.tsx) | 236 / 217 | — |
| `RR/C/CoverCard/` | Capa com status e progresso | 182 / 425 | R, Router |
| `RR/C/CoverGrid/` | Grade/prateleira de livros virtualizada | 327 / 39 | R, Virtual |
| `RR/C/CoverPlaceholder/` | Livro desenhado quando falta capa | 24 / 134 | — |
| `RR/C/EmptyState/` | Estado vazio com ação | 23 / 25 | R, Router |
| `RR/C/ErrorState/` | Erro com nova tentativa | 22 / 28 | — |
| `RR/C/FilterBar/` | Filtros e ordenação do acervo | 150 / 115 | — |
| `RR/C/HolderMarks/` | Marca leitores que têm o livro no Kindle | 25 / 51 | — |
| `RR/C/KindleChip/` | Estado/sincronização Kindle no rodapé | 94 / 73 | Router |
| `RR/C/KindleStrip/` | Faixa de dispositivos Kindle | 62 / 44 | Router |
| `RR/C/OpenBook/` | Livro aberto e arte/virada de páginas (index.tsx, OpenBookArt.tsx) | 1748 / 1146 | R, Router |
| `RR/C/PageHeader/` | Título, contagem e ações da página | 22 / 26 | R |
| `RR/C/ReadersPanel/` | Cadastro e seleção de leitores | 156 / 67 | R |
| `RR/C/ReadingControls/` | Status, progresso e nota de leitura | 149 / 126 | R |
| `RR/C/ReadingDesk/` | Composição da mesa e livros | 531 / 937 | R, Router |
| `RR/C/RuleBuilder/` | Editor de regras de coleção inteligente | 327 / 110 | R |
| `RR/C/SearchBox/` | Busca textual com debounce | 118 / 84 | R |
| `RR/C/Section/` | Seção com título acessível | 19 / 7 | R |
| `RR/C/ShelfBand/` | Prateleira de livros da cena | 568 / 492 | R, Router |
| `RR/C/ShelfCard/` | Cartão de estante | 101 / 131 | R, Router |
| `RR/C/ShelfDialog/` | Cria/edita estante | 197 / 169 | R |
| `RR/C/Skeleton/` | Estado de carregamento | 24 / 43 | — |
| `RR/C/Stat/` | Valor e rótulo de estatística | 18 / 18 | — |
| `RR/C/StatusBadge/` | Status com texto e ícone | 53 / 60 | — |
| `RR/C/ThemeToggle/` | Alterna tema claro/escuro | 47 / 37 | — |
| `RR/C/ViewControls/` | Preferências de visualização | 110 / 93 | R |

Total: **32 grupos, 35 arquivos TSX, 6028 linhas TSX e 5416 linhas CSS**. A pasta citada cont?m o `index.tsx` e o CSS hom?nimo, salvo arquivos auxiliares nomeados na linha e `ThemeBoundary.tsx`.

### Gaming Room

| Componente(s) e fonte | Prop?sito | Linhas TSX / CSS | Imports externos diretos |
|---|---|---:|---|
| `GR/C/AchievementList/` | Lista virtualizada de conquistas | 177 / 175 | Lucide, R, Virtual |
| `GR/C/AchievementRing/` | Anel decorativo de progresso | 27 / 26 | — |
| `GR/C/AchievementsTab/` | Conquistas por cópia e sincronização | 146 / 39 | Lucide |
| `GR/C/ArtStudio/` | Editor de arte, painel de espaço e recorte (Cropper.tsx, index.tsx, SlotPanel.tsx) | 638 / 364 | Lucide, R, Radix, Router |
| `GR/C/BarList/` | Barras horizontais com valor textual | 50 / 104 | R |
| `GR/C/BoxArtPlaceholder/` | Caixa/cartucho quando falta arte | 60 / 180 | R |
| `GR/C/BulkBar/` | Ações sobre jogos selecionados | 96 / 51 | Lucide, R |
| `GR/C/Button/` | Botão e link com aparência de botão | 31 / 85 | R, Router |
| `GR/C/CapsuleArt/` | Capa compacta com fallback | 38 / 15 | R |
| `GR/C/ChartTable/` | Tabela equivalente ao gráfico | 43 / 44 | R |
| `GR/C/Checkbox/` | Checkbox nativo estilizado | 6 / 9 | R |
| `GR/C/Chip/` | Opção selecionável com contagem | 28 / 51 | Lucide, R |
| `GR/C/ChoiceMenu/` | Menu de escolhas com ícone | 74 / 115 | Lucide, R, Radix |
| `GR/C/CollectionDialog/` | Cria/edita coleção | 226 / 55 | R |
| `GR/C/CollectionsSidebar/` | Navegação e filtro por coleção | 114 / 174 | Lucide, R |
| `GR/C/CollectionTile/` | Mosaico de capas da coleção | 85 / 151 | Lucide, R, Router |
| `GR/C/CompleteGame/` | Conclusão, nota e resenha | 101 / 28 | Lucide, R |
| `GR/C/ConfirmDialog/` | Confirma ação e mantêm erro no diálogo | 65 / 21 | R |
| `GR/C/CopiesPanel/` | Cópias, posse, preço e campos editáveis | 391 / 93 | Lucide, R, Router |
| `GR/C/CustomFieldsPanel/` | Valores dos campos personalizados | 125 / 32 | R |
| `GR/C/Dialog/` | Modal nativo com gestão de foco | 117 / 29 | R |
| `GR/C/EmptyState/` | Estado vazio com ação | 51 / 79 | Lucide, R, Router |
| `GR/C/ErrorState/` | Erro com nova tentativa | 21 / 25 | Lucide |
| `GR/C/Fact/` | Par rótulo/valor e trava de edição | 26 / 9 | R |
| `GR/C/Field/` | Rótulo, dica e erro do campo | 56 / 56 | Lucide, R |
| `GR/C/FilterBar/` | Filtros, ordenação e grupos de jogos | 205 / 76 | Lucide, R |
| `GR/C/GameCard/` | Capa, metadados e seleção de jogo | 115 / 127 | Lucide, R, Router |
| `GR/C/GameGrid/` | Grade/lista/tabela virtualizada e seleção (index.tsx, rows.tsx) | 755 / 251 | Lucide, R, Router, Virtual |
| `GR/C/GameHero/` | Arte e logo do detalhe | 94 / 147 | R |
| `GR/C/GameShelf/` | Prateleira de jogos e estados de consulta | 120 / 81 | Lucide, R, Router |
| `GR/C/GroupHeader/` | Cabeçalho de grupo da biblioteca | 18 / 22 | — |
| `GR/C/JobProgress/` | Estado, estágio e progresso de tarefa | 59 / 85 | Lucide, R |
| `GR/C/JournalTab/` | Diário, jogadas e diálogos de edição (EntryDialog.tsx, index.tsx, Items.tsx, PlaythroughDialog.tsx) | 611 / 252 | Lucide, R |
| `GR/C/ListEditor/` | Editor de lista com inclusão/remoção | 143 / 92 | Lucide, R |
| `GR/C/LockMark/` | Indica campo protegido contra sync | 21 / 11 | Lucide |
| `GR/C/Markdown/` | Texto Markdown sem HTML cru/imagens | 71 / 47 | R, hast (tipo), react-markdown |
| `GR/C/MetadataSearch/` | Prévia de metadados e aplicação por campo | 298 / 114 | Lucide, R, Router |
| `GR/C/MonthChart/` | Horas mensais e tabela equivalente | 89 / 55 | R, recharts, recharts (tipo) |
| `GR/C/NotesEditor/` | Notas em texto com modo de edição | 105 / 59 | Lucide, R |
| `GR/C/PageHeader/` | Título, contagem e ações da página | 23 / 25 | R |
| `GR/C/PlatformBadge/` | ícone e nome da plataforma | 23 / 14 | Lucide |
| `GR/C/PopoverPanel/` | Painel contextual | 32 / 41 | R, Radix |
| `GR/C/RarityBar/` | Raridade de conquista com percentual | 19 / 31 | R |
| `GR/C/RatingStars/` | Entrada de nota por estrelas | 97 / 105 | Lucide, R, Radix |
| `GR/C/RuleBuilder/` | Editor de regras de coleção inteligente | 479 / 192 | Lucide, R |
| `GR/C/SavedViews/` | Gerencia filtros salvos | 187 / 118 | Lucide, R |
| `GR/C/ScreenshotGallery/` | Grade virtualizada e lightbox de capturas (index.tsx, Lightbox.tsx) | 449 / 237 | Lucide, R, Virtual |
| `GR/C/SearchBox/` | Busca textual com debounce | 76 / 42 | Lucide, R |
| `GR/C/Section/` | Seção com título acessível | 22 / 7 | R |
| `GR/C/Segmented/` | Grupo de opções selecionáveis | 43 / 87 | Lucide |
| `GR/C/Skeleton/` | Estado de carregamento | 37 / 82 | R |
| `GR/C/Stat/` | Valor e rótulo de estatística | 17 / 17 | — |
| `GR/C/StatusBadge/` | Status com texto e ícone | 34 / 42 | Lucide |
| `GR/C/StatusStrip/` | Ações/status do detalhe e lançamento | 149 / 112 | Lucide, R, Router |
| `GR/C/Tabs/` | Abas com navegação Radix | 22 / 36 | R, Radix |
| `GR/C/ThemeBoundary.tsx` | Contém falha do motor de tema preservando o restante da tela | 23 / 0 | R |
| `GR/C/ViewControls/` | Modo, tamanho de capa e campos visíveis | 127 / 123 | Lucide, R |
| `GR/C/YearHeatmap/` | Calendário de minutos jogados | 106 / 69 | — |

Total: **58 grupos, 65 arquivos TSX, 7461 linhas TSX e 4809 linhas CSS**. A pasta citada cont?m o `index.tsx` e o CSS hom?nimo, salvo arquivos auxiliares nomeados na linha e `ThemeBoundary.tsx`.

Detalhamento dos grupos com mais de um TSX, nas mesmas pastas citadas: RR `charts/HBarList.tsx` 35 linhas, `RatingDots.tsx` 55 e `SpineStackChart.tsx` 146; `OpenBook/index.tsx` 615 e `OpenBookArt.tsx` 1.133. GR `ArtStudio/index.tsx` 89, `Cropper.tsx` 150 e `SlotPanel.tsx` 399; `GameGrid/index.tsx` 589 e `rows.tsx` 166; `JournalTab/index.tsx` 150, `EntryDialog.tsx` 169, `Items.tsx` 137 e `PlaythroughDialog.tsx` 155; `ScreenshotGallery/index.tsx` 260 e `Lightbox.tsx` 189. As dependências da tabela são a união dos imports desses arquivos.

### Pares equivalentes e divergência

**Verificado por leitura dos contratos e implementações.** A categoria “idêntico” exigiria o componente completo equivalente, incluindo CSS; nenhum dos pares abaixo é idêntico nesse sentido. `PageHeader` e `Stat` têm marcação e contrato equivalentes, mas CSS diferente. Os caminhos da tabela de inventário localizam as implementações dos pares.

| RR ↔ GR | Grau | Diferença relevante para reaproveitar |
|---|---|---|
| `PageHeader` ↔ `PageHeader` | Mesmo contrato com visual diferente | `title`, `count?`, `children?`; ambos deixam pluralização com quem chama. |
| `Stat` ↔ `Stat` | Mesmo contrato com visual diferente | `value` e `label`; tipografia e CSS próprios. |
| `ErrorState` ↔ `ErrorState` | Mesmo contrato com visual diferente | `message`, `onRetry?`; GR usa Lucide e `Button`. |
| `EmptyState` ↔ `EmptyState` | Diferente | GR exige `title`, aceita ícone e ação por callback; RR recebe texto e link opcional. |
| `Section` ↔ `Section` | Diferente | RR aceita `ariaLabel`; GR aceita `id` e associa o título por `aria-labelledby`. |
| `Skeleton` ↔ `Skeleton` | Diferente | Mesmas variantes básicas, mas GR acrescenta `columns`, outros defaults e marcação para título/metadado. |
| `SearchBox` ↔ `SearchBox` | Diferente | RR usa `initialValue` e escopo acervo/baixar; GR usa `value`, Enter e teclado virtual. Ambos fazem debounce. |
| `FilterBar` ↔ `FilterBar` | Diferente | Tipos, facetas e status vêm de modelos distintos; não basta trocar rótulos. |
| `ViewControls` ↔ `ViewControls` | Diferente | RR inclui lombadas/fundo; GR controla modos e campos dos jogos. |
| `CoverCard` ↔ `GameCard` | Diferente | RR recebe `Book`, fita/progresso e remoção da estante; GR recebe `GameSummary`, seleção, campos e posição de foco. |
| `CoverGrid` ↔ `GameGrid` | Diferente | Ambos virtualizam linhas; GR acrescenta seleção, grupos e linhas de tabela. |
| `CoverPlaceholder` ↔ `BoxArtPlaceholder` | Diferente | Livro de tecido versus caixa/cartucho por plataforma; preservar a reação a `onError`, não a metáfora. |
| `BookRail` ↔ `GameShelf` | Diferente | Prateleira de livros versus jogos com estados de consulta e ações próprios. |
| `ShelfCard` ↔ `CollectionTile` | Diferente | Pilha de capas versus mosaico; modelos e navegação diferentes. |
| `ShelfDialog` ↔ `CollectionDialog` | Diferente | Ambos editam coleções, mas regras, hooks e base modal divergem; GR já tem `Dialog` separado. |
| `RuleBuilder` ↔ `RuleBuilder` | Diferente | RR edita critérios de leitura; GR edita árvore de regras com grupos e negação. |
| `StatusBadge` ↔ `StatusBadge` | Diferente | Três estados de leitura versus sete estados de jogo; preservar texto/ícone, não fundir enums. |
| `charts/HBarList` ↔ `BarList` | Diferente | RR depende de `TagCount`; GR aceita rótulo React, valor, texto formatado, ranking e conteúdo anterior ao rótulo. |
| `charts/SpineStackChart` ↔ `MonthChart` | Diferente | Livros terminados por mês desenhados em lombadas versus horas em colunas Recharts e tabela equivalente. |
| `charts/RatingDots` ↔ sem par direto | Diferente | Distribuição de notas; `RatingStars` é entrada de nota, não gráfico equivalente. |
| `ThemeToggle` ↔ `app/ThemeSwitch` | Diferente | O equivalente do GR está fora de `components`; aparência também passa por providers/settings. Fonte adicional: `GR/frontend/src/app/ThemeSwitch/index.tsx`. |

**Recomendação.** Começar pelos `PageHeader`, `ErrorState`, `Stat`, `Button`, `Field`, `Dialog`, `ConfirmDialog`, `Checkbox`, `ChartTable` e `BarList` do GR conforme a primeira tela exigir. Revisar textos ligados a jogos, tokens e dependências locais antes de copiar. `MonthChart` precisa mudar a unidade de horas e o contrato de buckets para finanças; `YearHeatmap` precisa mudar as faixas de minutos para hábitos. Não copiar grades, editor de regras, conquistas, tracker, Kindle ou a cena de leitura para “ganhar uma base”: resolvem outros problemas.

## 3. Tokens: nomes comuns, diferenças e contrato mínimo

**Verificado.** RR define o escuro em `RR/frontend/src/styles/tokens.css:9`, claro em `theme.css:165`, fontes em `fonts.css:32` e materiais em `materials.css:9`; não possui `modes.css`. GR concentra cores claras/escuras em `GR/frontend/src/styles/tokens.css:11`, aplica base/foco em `theme.css` e escala de Sala em `modes.css:5`.

### Interseção de nomes

O subconjunto abaixo é comum aos estilos globais dos dois apps; nomes iguais não obrigam valores iguais:

| Família | Tokens comuns | Diferença observada |
|---|---|---|
| Superfícies e texto | `--bg`, `--surface`, `--border`, `--fg`, `--fg-muted` | RR quente/papel; GR azul-escuro/papel-cinza. |
| Acento | `--accent`, `--accent-strong`, `--accent-wash` | Ouro no RR e plasma no GR. Não presumir que o acento serve como texto em qualquer fundo. |
| Fontes | `--font-display`, `--font-sans`, `--font-mono` | RR Fraunces/Inter/monoespaçada do sistema; GR Outfit/Inter/JetBrains Mono. |
| Escala | `--step--1`, `--step-0` a `--step-4` | RR usa valores diretos; GR calcula pela base/razão e troca escala no modo Sala. |
| Espaço | `--space-1` a `--space-6` | Valores iguais na base desktop: 4/8/16/24/32/48 px; GR os amplia na Sala. |
| Forma | `--radius-sm`, `--radius`, `--radius-lg`, `--radius-full` | `radius-lg` é 16 px no RR e 12 px no GR desktop. |
| Elevação | `--shadow-sm`, `--shadow-md`, `--shadow-lg` | Mesmos papéis, intensidades e alguns deslocamentos diferentes. |
| Movimento | `--motion-fast`, `--motion-base`, `--motion-shimmer`, `--ease-out` | Base de duração/easing comum, com extensões específicas. |

Fontes desta comparação: `RR/frontend/src/styles/tokens.css:11`, `RR/frontend/src/styles/fonts.css:33`, `GR/frontend/src/styles/tokens.css:15`, `GR/frontend/src/styles/modes.css:7`.

| Exclusivos relevantes | Localização | Tratamento recomendado |
|---|---|---|
| RR: `--ribbon`, `--ribbon-light`, `--status-finished`, `--status-failed`, `--shadow-contact`, `--mat-*` | `RR/frontend/src/styles/tokens.css:28`, `materials.css:10` | Permanecem da sala de leitura; não virar cores gerais do hub. |
| GR: `--surface-2/3`, `--border-strong`, `--accent-text`, `--on-accent`, `--danger`, `--on-danger` | `GR/frontend/src/styles/tokens.css:22` | Úteis para formulários; incorporar só com valores próprios e verificação de contraste. |
| GR: `--status-*` de jogos, `--platform-*`, `--gamepad-*`, `--trophy`, `--ratio-*`, `--veil-*` | `GR/frontend/src/styles/tokens.css:39` | Não fazem parte do núcleo compartilhado. |
| GR: `--focus-width`, `--focus-offset`, `--target-min`, `--opacity-disabled`, `--scale-*`, `--step-5`, `--space-7` | `GR/frontend/src/styles/tokens.css:77` | São extensões úteis, mas ausentes como contrato global no RR. |
| GR: fundo/textura e temas pessoais | `GR/frontend/src/styles/tokens.css:16`, `GR/core/themes.py`, `GR/frontend/src/styles/README.md:130` | Não copiar editor de temas sem requisito; o hub não precisa de modo TV. |

### Contrato proposto, sem mudança de aparência

**Recomendação:** documentar um contrato `room-ui v1` de nomes e significados, sem pacote nem folha CSS global compartilhada nesta fase. Núcleo obrigatório: superfícies/texto e acento da tabela, `--font-display`, `--font-sans`, `--step--1` a `--step-4`, `--space-1` a `--space-6`, `--radius-sm`, `--radius`, `--radius-lg`, `--motion-fast`, `--motion-base`, `--ease-out`. Sombras, mono e shimmer ficam opcionais, exigidos apenas pelo componente que os usar.

- Cada app fornece os valores no próprio tema. Nada de importar o `:root` do GR no RR ou de substituir Fraunces por Outfit.
- O contrato descreve função e unidade; tema e modo podem alterar números sem renomear tokens. Não exigir `data-mode` do RR.
- Cor de estado deve vir com texto/ícone. Reservas visuais de cada sala continuam locais. Isso preserva os invariantes de `RR/design-system/stacks-library/MASTER.md:51` e `GR/design-system/gaming-room/MASTER.md:66`.
- Componentes novos que exijam `--accent-text`, `--border-strong` ou foco parametrizado usam uma extensão explícita. Não mapear automaticamente `--accent-text` para `--accent`: o RR já documenta restrições de contraste em `RR/frontend/src/styles/README.md:31`.
- Quando houver pacote, limitar o CSS ao componente e declarar os tokens que consome. Sem reset, shell, fontes ou paleta globais dentro dele. Assim os apps existentes podem adotar um componente por vez.

## 4. Padrões de backend reaproveitáveis

**Verificado nas fontes; maturidade e decisão de cópia são inferidas.** “Mais maduro” aqui significa cobrir mais restrições relevantes ao Tomorrow Path, não quantidade de commits ou testes alegadamente verdes.

| Padrão | Onde está e diferença | Base preferida | Vale copiar? |
|---|---|---|---|
| SQLite e `user_version` | RR: `app/db.py:193` e `:200`; GR: `app/db.py:814`, `:847`, `:878`. GR define `busy_timeout`, transação explícita incluindo a versão e checagem de FKs em reconstrução; ambos têm backup. | GR | Sim, mecanismo reduzido. Não copiar schemas, funções SQL de catálogo nem migrations antigas. Criar histórico do hub. |
| Settings e factory | RR: `app/settings.py:4`, `app/main.py:17`; GR: `app/settings.py:12`, `app/main.py:103`. Ambos colocam configuração em `app.state`; GR tem prefixo de ambiente, valida caminhos e restringe host. | GR | Sim, com prefixo e diretórios próprios. Não copiar inicialização de provedores, tracker e catálogos. |
| Jobs retomáveis | RR: `app/services/acquisition.py:189`, `:242`, `:266`; GR: `app/jobs/queue.py:206`, `:226`, `:416`. Ambos marcam órfãos como falhos; GR oferece retry da mesma tarefa no estágio persistido, cancelamento e isolamento por item. | GR | Só quando importação longa justificar. Reaproveitar persistência/estágios e testes; não toda a fila de provedores. Reiniciar processo não implica retomada automática. |
| SSE | RR: `app/routers/acquisitions.py:285`, stream por job; GR: `app/jobs/broker.py:1`, `app/routers/events.py:17`, `:68`, um stream global com identificação de instância/reconexão. | GR | Útil para progresso do próprio hub. Para dois resumos pequenos, começar com leitura sob demanda; eventos não são armazenamento durável. |
| Cofre de segredos | GR: `core/providers/secrets.py:19`, `docs/adr/07-segredos.md`; RR declara `auth_token` em `app/settings.py:13`, mas sua factory não instala validação dele. Nenhum cofre equivalente localizado no RR. | GR | Sim quando existir credencial, com namespace `tomorrow-path/…`. Não ler o cofre dos irmãos nem transferir tokens pelo resumo. OAuth exigirá ciclo de expiração/renovação próprio. |
| Loopback, Host e origem | GR: `app/settings.py:15`, `app/security.py:96`, `:181`, `:187`; RR: `app/settings.py:11`, `app/main.py`. GR exige cabeçalho e origem admitida nas mutações e não habilita CORS. RR não tem middleware equivalente na factory. | GR | Sim. Trocar nome do cabeçalho, portas e limites por necessidades reais; preservar validação de Host/origem e caminhos. |
| Erro `{code, message}` | GR: `app/errors.py:31`, `:70`, `:97`; cliente `frontend/src/api/client.ts:135`. Envelope HTTP real é `{error: {code, message, details?}}`, não objeto solto. RR lança erros HTTP simples e seu cliente produz `Error` genérico (`frontend/src/api/client.ts:53`). | GR | Sim, inclusive tratamento de validação que não ecoa input sensível. Adaptar mensagens e códigos do domínio financeiro. |
| OpenAPI e tipos | RR: `gen_openapi.py:17`; GR: `scripts/gen_openapi.py:30`, `tests/test_openapi_sync.py`, `scripts/check.ps1:57`; ambos geram tipos por `frontend/package.json`. GR usa `TemporaryDirectory`, restaura settings e confere também types.ts no gate. | GR | Sim. Schema e tipos de cada app permanecem próprios; hub depende só do resumo versionado. Não importar `create_app()` de um irmão: factories inicializam bancos. |
| Harness de testes | RR: `tests/conftest.py:29`, `:109`, `frontend/playwright.config.ts`; GR: `tests/conftest.py:40`, `:48`, `:62`, `:128`, `tests/e2e_server.py`, `frontend/playwright.config.ts:45`. GR dispõe de cofre em memória, settings isolados e servidor E2E próprio. | GR | Sim, fixtures e guardas relevantes. Substituir fixtures de jogos por extratos sintéticos; vedar acesso a bancos e contas reais. Não copiar E2E do RR que depende de servidor externo. |
| Gate `check.ps1` | GR: `scripts/check.ps1:52` a `:80`, lint/formatação, tipos, testes, build e E2E. Não foi encontrado equivalente no RR; comandos ficam no README e package.json. | GR | Sim, enxuto e adequado às ferramentas escolhidas. Tempos de performance separados do gate normal. |
| `run_dev.ps1` | RR: raiz, `:43` e `:70`; GR: `scripts/run_dev.ps1:42`, `:67`, `:92`, acompanhamento de processos e limpeza. | GR | Sim, com portas próprias e limpeza apenas dos processos lançados pelo script. Não parar listeners preexistentes. |

**Restrição prática verificada:** os backends usam 8788/8790, mas ambos os frontends de desenvolvimento podem disputar 5173. GR fixa essa porta com `strictPort` e a allowlist de origem também cita 5173 (`GR/frontend/vite.config.ts:7`, `GR/app/security.py:29`); RR não fixa porta e usa proxy para 8788 (`RR/frontend/vite.config.ts:7`). Logo, preservar portas dos backends não resolve sozinho execução simultânea em desenvolvimento. Para experimentar o hub, usar as salas já disponíveis nas URLs de produção; se desenvolver três frontends ao mesmo tempo, definir portas e ajustar origem/proxy por app em tarefa própria.

## 5. Dados que as salas poderiam expor ao hub

**Verificado estaticamente.** Os endpoints abaixo existem nos routers; não foram chamados. O que falta é recomendação. Não há `GET /api/hub/summary` ou contrato comum nos routers examinados.

| Dado desejado | Endpoint/campo disponível hoje e fonte | O que falta ou exige cuidado |
|---|---|---|
| RR: lendo agora | `GET /api/stats`, campo `reading_now`; `RR/app/routers/stats.py:13`, `app/services/stats.py:37`, `:113`. Alternativa: `GET /api/books?status=reading`, `app/routers/books.py:56`. | Lista do stats limitada a oito; não significa sessão aberta em tempo real. Resumo deve informar leitor e instante de observação. |
| RR: progresso por livro | Lista/detalhe `GET /api/books/{book_id}` em `RR/app/routers/books.py:105`; `progress`, `progress_source`, `status_source`, `last_read_at` em `RR/app/models.py:28`. | Preservar fração 0–1 e fonte manual/Kindle/Calibre/nenhuma. Data ausente é desconhecida, não “agora”. |
| RR: metas de leitura | Não há recurso de metas no modelo `RR/app/models.py` nem nos routers; `GET /api/stats` fornece contagens, não alvo/prazo. | Guardar meta no Tomorrow Path e usar observações da sala para calculá-la. Não confundir estante inteligente com meta anual. |
| RR: backlog e próximos livros | `GET /api/books?status=unread` em `RR/app/routers/books.py:56`; `GET /api/shelves` em `app/routers/shelves.py:89`. | “Não lido” não equivale a intenção de ler em breve. Mostrar estante escolhida ou seleção explícita, não converter todo acervo em obrigação. |
| RR: páginas e horas | `GET /api/stats`; `totals.pages_read/minutes_read`, `RR/app/services/stats.py:7`, cálculo em `:63`. | São estimativas de páginas/duração multiplicadas pelo progresso, sem cronômetro ou série de sessões. Não somar como tempo efetivamente dedicado. |
| RR: ano em revisão | `finished_by_month`, `finished_undated` em `RR/app/services/stats.py:31`, `:73`; detalhe expõe `finished_at` (`app/models.py:61`). | Não há endpoint anual dedicado. Agregar meses por ano com indicação dos sem data; o schema não modela histórico de múltiplas releituras por livro/leitor. |
| RR: identidade do leitor | `GET /api/readers` em `RR/app/routers/readers.py:61`; stats usa leitor ativo, `app/routers/stats.py:16`; listagem também resolve ativo em `app/services/library.py:110`. | Selecionar Felipe por ID estável em resumo futuro. Não trocar leitor ativo via PUT só para consultar o hub. Hoje uma troca na sala muda os dados lidos. |
| RR: gastos com livros | Nenhum preço pago/moeda no `Book` (`RR/app/models.py:9`) nem recurso financeiro nos routers. `acquisitions` representa pipeline de aquisição (`app/routers/acquisitions.py:135`). | Manter lançamentos no Tomorrow Path; opcionalmente vincular livro por ID. Quantidade de downloads não é gasto, preço de capa tampouco. |
| GR: jogando neste momento | `GET /api/activity/now`, `GR/app/routers/activity.py:20`; sessão aberta do tracker, `app/models/session.py:60`. | Depende de observação do tracker; sala fechada não equivale a zero jogos ou zero tempo. |
| GR: jogos em andamento | `GET /api/games` com filtro de status; `GR/app/routers/games.py:24`, query em `GR/app/services/library.py:45`; status no modelo `app/models/game.py:36`. | Distinguir status editorial `playing` de sessão aberta. Não inferir percentual universal de conclusão a partir de horas. |
| GR: backlog e estimativa | `GET /api/stats/overview`, `GR/app/routers/stats.py:18`; `StatsBacklog` em `app/models/stats.py:34`. | `without_hltb` precisa acompanhar estimativa: cobertura incompleta não é zero horas para terminar. |
| GR: sessões e calendário | `GET /api/sessions`, `GET /api/activity/heatmap?year=…`; `GR/app/routers/activity.py:35`, `:27`; filtros/paginação em `app/models/session.py:32`. | Preservar `source`, fuso e sessões abertas; `from/to` da lista recortam pelo início, não são automaticamente totais de intervalo. |
| GR: horas acumuladas e por ano | `GET /api/stats/overview` e `/api/stats/by?dim=month&year=…`; `GR/app/routers/stats.py:18`, `:25`; semântica em `app/models/stats.py:23`. | Usar agregado do serviço; não somar total das cópias com sessões. Reconciliação já pertence ao app (`GR/docs/adr/08-sessoes.md`, `GR/app/services/stats.py`). |
| GR: ano em revisão | `GET /api/stats/year/{year}`, `GR/app/routers/stats.py:36`; sessões, minutos, jogos, conquistas, destaques e sequência em `app/models/stats.py:96`. | Resumo enxuto com ano/fuso e disponibilidade; zero retornado sem sessões não prova ausência de atividade fora da cobertura. |
| GR: progresso/conclusões | `GET /api/games/{game_id}/playthroughs`, `/history`, `/achievements`; `GR/app/routers/progress.py:22`, `games.py:94`, `achievements.py:37`. | Conquistas, término da campanha e status são medidas diferentes. Escolher qual alimenta cada meta. |
| GR: gastos com jogos | `GET /api/games/{game_id}/copies`, `GR/app/routers/copies.py:12`; `price_paid`, `currency`, `owned_since` em `app/models/game.py:59`; projeção em `app/services/copies.py:16`. | Há valores por cópia, não livro-caixa nem endpoint de despesas agregadas. Data de posse não prova data do pagamento; moeda pode faltar. Não duplicar lançamentos do cartão. |
| GR: desejos e preços | `GET /api/wishlist`, `GR/app/routers/wishlist.py:22`; preço-alvo, moeda e histórico em `app/models/wishlist.py:8`, `:27`, `:38`. | Cotação/desejo não é gasto realizado. Pode orientar orçamento futuro sem gerar transação financeira. |

### Contrato de sala proposto

**Proposta, ainda não implementada** (nota de 23/11/2026: implementada depois, nos WPs S-1 e S-2; o contrato congelado está em `docs/contracts/`)**:** cada sala oferecer `GET /api/hub/summary?year=2026` e, no RR, seleção explícita de leitor. Um JSON pequeno deve conter:

| Campo/conceito | Decisão proposta |
|---|---|
| Identificação | `schema_version: 1`, `room` com valor `reading` ou `gaming`, identificação do leitor quando aplicável. IDs externos ao hub sempre compostos por sala e ID de origem. |
| Atualidade | `generated_at` em UTC e datas reais das observações quando existirem; não inventar uma data de sync global. `fetched_at` pertence ao hub. |
| Conteúdo | Lista limitada de itens atuais com ID, título, caminho para abrir na sala e progresso com unidade/fonte; apenas métricas aprovadas da tabela acima. |
| Semântica | `measured`, `estimated` ou `unknown` por medida; minutos, frações e contagens explícitos. Ano e fuso do recorte presentes. |
| Ausências | Recurso não suportado omitido ou declarado como tal; valor desconhecido nulo; zero apenas quando a origem o apurou. |
| Limite | Sem notas pessoais completas, caminhos de disco, credenciais, extratos ou catálogo inteiro. Capas ficam opcionais no primeiro corte. |

**Fluxo recomendado:** navegador → API do Tomorrow Path → GET para destinos fixos `127.0.0.1:8788` e `127.0.0.1:8790`. O backend do hub traduz o resumo para a própria tela; não encaminha cookies, cabeçalhos de mutação ou requisições arbitrárias. Usar timeout curto, limite de corpo, sem redirects, e allowlist explícita de host/porta/caminho. O GET deve ser puro, sem iniciar sincronização de provedores. App indisponível produz “Sala fechada/indisponível” e, se houver cache, “Última consulta em …”, nunca números zerados silenciosamente.

O navegador considera portas diferentes como origens diferentes; isso impede presumir que `fetch` entre as salas funcionará sem um contrato CORS. Fonte externa **verificada**: [MDN, política de mesma origem](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy), acesso em 24/10/2026. Ambos os clientes atuais usam mesma origem (`RR/frontend/src/api/client.ts:4`, `GR/frontend/src/api/client.ts:2`); recomendar chamada backend–backend é **inferência arquitetural**, não integração já existente.

“Rede local”, neste relatório, significa **loopback no mesmo PC**. Não abrir interfaces na LAN: GR restringe `host` a `127.0.0.1` (`GR/app/settings.py:15`); RR usa esse padrão (`RR/app/settings.py:11`). Acesso de celular ou outro computador seria outro requisito, com autenticação e exposição próprias. Um processo local autorizado consegue ler endpoints de leitura; esse desenho não pretende isolar programas maliciosos rodando no mesmo perfil Windows.

## 6. Opções de integração

Todas as classificações de esforço, risco e acoplamento são **inferidas**, relativas a este projeto e sem estimativa em dias. “Baixo” não significa custo zero. As bases factuais de ferramentas estão nas fontes após a tabela; fontes do código estão nas seções anteriores.

| Opção | Esforço | Risco para apps prontos | Acoplamento | Desenvolvimento no Windows | Privacidade: RR privado dentro de fork público | Execução local: 8788/8790 |
|---|---|---|---|---|---|---|
| a. Monorepo dos três | Alto: reorganizar histórico, caminhos, scripts e gates | Alto: migração estrutural sem necessidade do produto | Alto operacional; pode manter módulos separados, mas junta mudanças e releases | Um checkout; manutenção de vários ambientes continua. Caminhos atuais teriam de ser revistos | Exigiria destino privado e fronteira explícita com Stacks público; não mover código para o fork público | Não elimina processos/portas; pode manter 8788/8790, com hub em porta própria |
| b. Submódulos em workspace | Médio: pins, atualização e orientação para clones | Baixo se apps não forem alterados; médio por versões presas/desalinhadas | Baixo em execução, médio no Git | Mais etapas de clone/update; três ambientes continuam; não resolve porta do Vite | Mantém histórico separado, mas `.gitmodules` revela localização/URL; acesso privado continua necessário | Mantém 8788/8790; não inicia serviços nem integra APIs |
| c. Pacote UI/tokens | Médio/alto: extrair contratos, estilos e testes; migrar consumidores | Médio: CSS/global e novas versões podem afetar ambas as salas | Alto para contratos de componentes; baixo para dados | npm workspace liga pacotes locais; `file:` depende da árvore de pastas; git exige acesso e versão pinada. Nenhuma variante remove manutenção do pacote | Pacote privado e sem dados/código de domínio expostos. Não publicar extração do RR | Só frontend; mantém servidores e portas; não entrega integração de dados |
| d. Copiar e adaptar | Baixo para poucos padrões; aumenta com a lista copiada | Baixo para origem; divergência e correções ficam a cargo do hub | Nenhum em runtime; relação de procedência documentada | Simples: ambiente do hub independente. Registrar arquivo/revisão da origem e revisar correções manualmente | Copiar apenas o necessário para Tomorrow Path, mantendo restrição privada; não redistribuir para fora | Nenhuma dependência das salas para iniciar o hub; links preservam URLs |
| e. Apps separados com resumo local | Médio: contrato pequeno em cada sala, cliente e estados de indisponibilidade | Baixo/médio: mudança aditiva, mas requer testes em tarefa futura | Apenas JSON versionado e URLs; cada sala dona dos seus dados | Três serviços quando resumos estiverem ativos; hub continua útil com qualquer sala fechada | Código fica onde está; só resumo mínimo atravessa loopback, sem cofre nem banco | Backend do hub consulta 8788/8790; sem CORS amplo e sem bind LAN |
| f. Iframe / micro-frontend | Iframe parece baixo, mas esbarra em proteção; micro-frontend alto | Alto: foco, navegação, estilos e integração com shell teriam de ser revistos | Alto com UI e releases dos irmãos | Compõe três ambientes e complica depuração; micro-frontend exige contrato de montagem | Iframe conserva código separado, mas não garante autorização de leitura; micro-frontend amplia circulação de assets | GR bloqueia frames. Mudar isso exige decisão de segurança; portas diferentes continuam origens distintas |
| g. Ler SQLite diretamente | Protótipo parece baixo; manutenção alta | Alto se houver escrita; mesmo leitura fica frágil a schema e interpretação | Muito alto com schema, caminhos, regras e identidade de leitor | Acopla instalação e arquivos locais; snapshots/WAL precisam de tratamento correto | Hub ganha acesso amplo a dados que não precisa; RR também compõe dados do Calibre | Pode ler arquivos sem servidor, mas perde API/semântica; deixa de usar 8788/8790 e duplica regras |

**Fontes externas verificadas em 24/10/2026:**

- Submódulos mantêm repositórios/históricos separados e registram a revisão usada pelo superprojeto; clone/atualização precisam considerar submódulos. Fonte: [manual oficial do Git](https://git-scm.com/docs/gitsubmodules).
- Workspaces npm vinculam pacotes locais a partir de um projeto raiz. Fonte: [documentação oficial de workspaces](https://docs.npmjs.com/cli/using-npm/workspaces/). Dependências por git e caminho local são formas de resolução do package.json: [referência oficial do npm](https://github.com/npm/cli/blob/latest/docs/lib/content/configuring-npm/package-json.md). A preferência entre elas neste projeto é inferida.
- `X-Frame-Options: DENY` impede incorporação em frames. Fonte: [MDN, X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options). Aplicação concreta verificada: `GR/app/security.py:117` envia DENY e `:73` define `frame-ancestors 'none'` para o frontend.

**Por que não ler SQLite, mesmo somente leitura?** O RR agrega Calibre, enriquecimento e estado do leitor (`RR/app/services/library.py:75`, `:110`); GR agrega cópias e reconcilia sessões (`GR/app/services/stats.py`, `GR/docs/adr/08-sessoes.md`). Reimplementar essas regras no hub cria duas interpretações. Além disso, os dois usam WAL (`RR/app/db.py:196`, `GR/app/db.py:819`), e o próprio GR orienta backup em vez de copiar somente `app.db` aberto (`GR/README.md:305`). A recomendação é evitar esse acoplamento; nenhum banco foi aberto nesta auditoria.

**Sincronização de cópias:** escolher a variante d **sem script automático de sobrescrita**. Anotar origem/revisão e revisar diffs quando houver correção útil. Um futuro script pode apenas comparar arquivos e emitir relatório; copiar de volta automaticamente apagaria adaptações e aumentaria o risco para as salas.

## 7. Recomendação e ordem dos próximos passos

### Agora

1. Validar o núcleo do Tomorrow Path sem depender das salas: importação financeira, rotina e metas. Usar links para `http://127.0.0.1:8788/` e `http://127.0.0.1:8790/`, sem prometer abrir processos. O hub precisa ser útil sozinho.
2. Ao começar implementação, copiar apenas o padrão necessário do GR, com registro de arquivo e revisão, começando por configuração, persistência, erros, proteção local e harness. Para UI, selecionar componentes pela primeira tela real, não copiar a pasta inteira.
3. Definir tokens próprios respeitando o núcleo semântico da seção 3. Manter a ideia de “um lugar” dos dois MASTERs, sem transformar orçamento ou rotina em mais uma biblioteca de capas.
4. Confirmar quais dois ou três dados o usuário consulta com frequência. Se “o que estou lendo/jogando” poupar troca de telas, aprovar um corte somente leitura do contrato de sala. Esta auditoria não autoriza nem implementa alterações nos irmãos.
5. Nessa tarefa futura, criar o resumo no GR primeiro e no RR depois, com leitor explícito; consumir pelo backend do hub. Cobrir versão incompatível, sala fechada, timeout, lista vazia, dado desconhecido, progresso estimado e falha parcial. Não ampliar CORS como atalho.
6. Só então ligar observações às metas do hub. O Tomorrow Path é dono de metas, prazos, orçamento e transações; salas continuam donas de progresso e atividade. IDs e datas de origem permitem atualizar sem duplicar.

### Adiar

- Pacote UI até haver componentes realmente estáveis e correções repetidas nos três apps. Compartilhar nomes de tokens já entrega consistência sem publicação/versionamento de pacote.
- SSE entre salas, cache persistente, busca global e comando único que inicializa os três processos até existir incômodo recorrente de uso. Começar com leitura sob demanda e links.
- Revisão anual unificada até resolver medido versus estimado, múltiplos leitores, cobertura das sessões, releituras e fuso.
- Escrita do hub nas salas. Se surgir necessidade, desenhar comandos específicos e confirmar seus efeitos separadamente da leitura de resumos.

### Não fazer

- Não fundir repositórios agora nem extrair a árvore privada do RR para o fork público.
- Não usar iframe como integração, não desativar proteção de frame e não compartilhar bancos ou credenciais.
- Não tratar preço de desejo como gasto, nem contagem de aquisição como compra, nem total de horas como sessão de hoje.
- Não impor uma enumeração universal de status ou um componente universal para livros, jogos, tarefas e contas.

**Resposta direta sobre submódulos:** eu não usaria. Para trabalhar nos três diretórios, basta abri-los no IDE como pastas independentes; submódulo só se justificaria por uma exigência concreta de reproduzir um conjunto fixo de revisões. Se essa exigência aparecer, criar um workspace privado apontando para os repositórios privados reais, sem usar o fork público como contêiner. Mesmo nesse caso, a integração de produto continuaria sendo o contrato HTTP da opção e, e não o submódulo.

## 8. Riscos, perguntas abertas e conferência

| Risco/pergunta | Consequência | Decisão recomendada ou próxima verificação |
|---|---|---|
| Qual leitor do RR representa Felipe? | Leitor ativo global pode mudar e trocar métricas do hub | Resolver ID explícito no contrato; não realizar PUT para selecionar leitor durante GET. Fontes: `RR/app/routers/readers.py:76`, `app/routers/stats.py:16`. |
| O hub será sempre privado? | Código derivado do RR carrega a restrição de circulação da origem | Manter esta auditoria e eventual cópia no Tomorrow Path; não propor publicação. A política do RR está em `RR/README.md:7`. |
| As salas ficam abertas durante o dia? | Resumo pode estar indisponível; tracker não observa fora do lifespan | Exibir estado de disponibilidade. Não iniciar apps automaticamente no primeiro corte; `GR/app/main.py:83`, `GR/docs/adr/08-sessoes.md`. |
| Como nomear tempo estimado de leitura? | Comparar com horas medidas sugere precisão inexistente | Rótulo explícito e nenhuma soma cruzada por padrão; `RR/app/services/stats.py:63`. |
| Como atribuir gastos a livros/jogos? | Lançamento bancário e preço por cópia podem duplicar despesa | Financeiro como fonte do realizado; vínculo manual opcional. `GR/app/models/game.py:59` não substitui transações. |
| A origem usa versão de contrato diferente? | Atualização independente pode quebrar o resumo | `schema_version`, validação de resposta e erro por sala; não acoplar o hub a todo OpenAPI do irmão. |
| Reuso do cliente GR com cancelamento | O `catch` de rede converte falhas de fetch em `ApiError(network)` | Se o hub precisar distinguir abort de offline, ajustar e testar essa diferença ao copiar; `GR/frontend/src/api/client.ts:170`. |
| Copiar CSS leva dependências ocultas | Tokens ausentes e estilos globais podem alterar controles | Revisar imports locais e tokens consumidos de cada componente; inventário mostra imports diretos, não closure de dependências. |
| App encerrado versus falha de contrato | Uma mensagem genérica pode ocultar regressão | Distinguir indisponível, incompatível e resposta inválida. Manter rotina/finanças disponíveis em qualquer caso. |
| Rodar três frontends no Windows | 5173 conflita e origem recusada pode bloquear mutações | Planejar portas/proxies em tarefa própria; não alterar `strictPort` sem ajustar allowlist. `GR/frontend/vite.config.ts:7`, `GR/app/security.py:29`. |

### Conferência da entrega

- O único arquivo produzido por esta auditoria é `docs/research/04-reuso-dos-apps-irmaos.md`.
- Revisão estática: inventário dos dois apps, comparação de tokens, padrões de backend, matriz de dados com linhas, sete opções com seis critérios, recomendação e perguntas abertas.
- Nenhum servidor, build, teste, instalador ou container foi executado; nenhum banco ou cofre foi aberto; nenhum conteúdo dos bancos pessoais foi consultado; nenhum commit foi feito.
- Conferência final em 24/10/2026: `git status --porcelain=v1 --untracked-files=all` retornou vazio nos dois repositórios irmãos. As oito seções estão presentes, o inventário contém 90 grupos e todas as referências com prefixo RR/GR apontam para caminhos existentes. Não foram criados arquivos temporários.
