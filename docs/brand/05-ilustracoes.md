# 05 — Ilustrações do TomorrowPath

**Resumo — 24/10/2026**

- Sete PNGs finais transparentes, conferidos nos temas Dia e Noite.
- Janela, horizonte e caminho seguem a atualização para **TomorrowPath**, recebida do coordenador durante o trabalho.
- A mesma arte serve aos dois temas; o céu fica opaco e a borda clara acompanha o contorno escuro.
- Cinco tintas exatas nos arquivos finais, sem texto, fotografia, rostos ou folhagem.
- A capa reserva espaço para título e ano compostos depois com a fonte real.
- Oito gerações originais preservadas separadamente; usar os PNGs corrigidos da raiz.
- Integração nas telas fica para a fase de produto.

## 1. Direção e arquivos

A decisão de nome encaminhada pelo coordenador em 24/10/2026 prevalece sobre os documentos anteriores. O caminho aparece em Metas e na capa, sem obrigar cada cena a repetir todos os elementos. As referências locais foram a [decisão de direção](01-decisao-de-direcao.md), a [plataforma](01-plataforma-de-marca.md), a [voz](02-voz-e-tom.md), a [exploração](00-exploracao.md) e seus prompts. Os [tokens](../../design-system/tomorrow-path/tokens.css) já existiam no início; a [identidade visual](03-identidade-visual.md) ficou disponível durante a conferência.

| Entrega | Dimensões | Uso |
|---|---|---|
| `01-hoje-dia-livre.png` a `06-mes-fechado.png` | 1254 × 1254 px cada | estados e aberturas |
| `07-capa-almanaque.png` | 1024 × 1536 px | camada ilustrada da capa |
| [conferencia.png](../../assets/brand/ilustracoes/conferencia.png) | 2240 × 1000 px | sete peças nos dois fundos |
| [originais/](../../assets/brand/ilustracoes/originais/) | oito PNGs do gerador | rastreio; não usar na interface |

São ilustrações, não ícones de navegação nem substitutos do logo. Recomendo 160–240 px de largura nos estados vazios, como decisão de design a confirmar nas telas. Usar `contain`, sem cortar proporção ou margens. A capa deve manter a área superior reservada.

## 2. Cor e temas

| Papel | Cor |
|---|---|
| Bruma, céu e contorno claro | `#E8EEEA` |
| Floresta, contorno e planos escuros | `#213F38` |
| Eucalipto, horizonte | `#35695B` |
| Pedra, planos secundários | `#53665F` |
| Branco, sol e papel | `#FFFFFF` |
| Fundo Dia | `#E8EEEA` |
| Fundo Noite | `#111917` |

A Noite usa o valor real de `--noite-950`, sem fundo provisório. Todos os RGB dos pixels visíveis dos sete PNGs finais pertencem às cinco tintas. O alfa pode suavizar a borda sobre o fundo; o redimensionamento da prancha também mistura cores nas bordas.

A borda bruma sustenta a forma na Noite; o contorno floresta faz isso no Dia. O céu claro permanece dentro da janela nos dois temas: mudar a aparência do app não muda a manhã representada. Não aplicar inversão ou filtros CSS.

## 3. Conferência nos dois fundos

![Sete ilustrações sobre Dia e Noite](../../assets/brand/ilustracoes/conferencia.png)

Linha superior: Dia. Linha inferior: Noite. Da esquerda para a direita: Hoje, Dinheiro, Metas, Salas, Volta, Mês e Ano. Sem legendas dentro da imagem.

## 4. Prompts e peças

Ferramenta nativa de geração de imagens do Codex, uma chamada por cena, sempre com `transparent_background=true`. Uma chamada adicional editou a capa usando a primeira versão como referência. Não foi usada API externa ou CLI de geração.

Cada prompt é o **bloco comum + complemento** abaixo. Para reuso, o nome no bloco comum foi atualizado para TomorrowPath; essa é a única normalização do texto original. A edição da capa já usou o nome novo. Os prompts estão em inglês porque foi esse o texto enviado à ferramenta.

### Bloco comum

```text
Use case: illustration-story. Asset: one standalone empty-state illustration for TomorrowPath, a calm personal planning app in Brazil. Style: very restrained flat geometric paper-cut shapes, clean smooth silhouettes, contemporary editorial architectural illustration. One window/horizon motif, very few objects, generous empty space, quiet domestic mood. NOT a logo or an app screen. Palette STRICTLY limited to solid #E8EEEA mist, #213F38 forest, #35695B eucalyptus, #53665F stone and #FFFFFF white. No gradients, textures, grain, shadows, lighting effects, photography, 3D, faces, people, plants, decorative foliage, recognizable landmarks, coins, bank cards, arrows, confetti, lettering, numbers, captions, watermarks or text of any kind. Transparent background outside the illustration; the central pale window sky stays opaque so the art reads on BOTH light #E8EEEA and dark #111917. Use a broad pale outer architectural edge next to a dark inner edge so silhouettes survive both backgrounds. Square canvas, entire artwork safely within central 72%, generous transparent margins.
```

### 1. Hoje sem agenda

![Hoje sem agenda](../../assets/brand/ilustracoes/01-hoje-dia-livre.png)

[PNG final](../../assets/brand/ilustracoes/01-hoje-dia-livre.png).

- **Onde usar:** Hoje sem eventos, junto do texto que explica a agenda.
- **Leitura pretendida:** Céu aberto e horizonte baixo, com espaço livre sem cobrança.
- **Ajustes depois da geração:** Paleta limitada e resíduos do recorte removidos.

**Complemento do prompt:**

```text
Scene 1 of 7: a free day with no scheduled events. A single wide arched window with a completely open, quiet pale sky, one small white sun and one low gently curving eucalyptus horizon occupying only the bottom fifth. Deep broad sill, no shutters, no calendar, no furniture, no tasks. The open sky and large breathing space are the subject. Sparse flat cut-paper illustration, about five shapes.
```

### 2. Dinheiro antes da primeira importação

![Dinheiro antes da primeira importação](../../assets/brand/ilustracoes/02-dinheiro-sem-importacao.png)

[PNG final](../../assets/brand/ilustracoes/02-dinheiro-sem-importacao.png).

- **Onde usar:** Dinheiro antes de importar qualquer extrato ou fatura; junto de “Importar extrato ou fatura”.
- **Leitura pretendida:** Bandeja vazia e folha em branco. Sem saldo fictício, moedas ou cor de entrada.
- **Ajustes depois da geração:** Paleta limitada; céu, bandeja e papel mantidos opacos.

**Complemento do prompt:**

```text
Scene 2 of 7: money area before its first imported statement. An arched window behind one EMPTY shallow paper inbox tray sitting on a wide sill, with ONE blank sheet leaning beside the tray, folded corner and absolutely no lines or writing. The tray is visibly empty, no coins or bank symbols. Pale sky, a low simple horizon seen behind the paper; document and tray are the focal point. Flat screen-printed vector-like shapes, use only the five solid colors, absolutely no shading.
```

### 3. Metas sem nenhuma meta

![Metas sem nenhuma meta](../../assets/brand/ilustracoes/03-metas-sem-meta.png)

[PNG final](../../assets/brand/ilustracoes/03-metas-sem-meta.png).

- **Onde usar:** Abertura de Metas sem registros, com a ação de criar a primeira meta.
- **Leitura pretendida:** Percurso começando num marco aberto, sem pódio, alvo ou prazo implícito.
- **Ajustes depois da geração:** Paleta limitada e resíduos externos removidos. O caminho já atende ao conceito atualizado.

**Complemento do prompt:**

```text
Scene 3 of 7: goals area before the first goal exists. An arched window frames a low gently rising horizon with a short pale path beginning at the sill and disappearing around a curve. At the beginning is ONE small hollow circular waypoint, unfilled; the rest of the path is unmarked and open. No flags, summit, target, trophy, checkmarks, stairs or arrows. The visual means room to choose a direction, never pressure to achieve. Thick minimal flat shapes with opaque mist sky and a pale outer arch.
```

### 4. Salas fechadas

![Salas fechadas](../../assets/brand/ilustracoes/04-salas-fechadas.png)

[PNG final](../../assets/brand/ilustracoes/04-salas-fechadas.png).

- **Onde usar:** Salas quando ambas estiverem indisponíveis. Se apenas uma estiver fechada, usar seu cartão com texto e data da última consulta.
- **Leitura pretendida:** Duas portas fechadas e apagadas; nenhum acento de sala sugere disponibilidade.
- **Ajustes depois da geração:** Paleta limitada e falhas de alfa dentro dos painéis preenchidas. A extração automática havia produzido furos; ficaram só as duas maçanetas claras.

**Complemento do prompt:**

```text
Scene 4 of 7: two personal rooms are closed and unlit. Exactly TWO separate closed arched doors side by side, equal size, both dark forest panels. One simple small pale round door handle each. Pale broad arch surrounds and one pale common threshold maintain visibility on dark background. No window sky, no light leaking, no glowing edges, no color-coded room accent, no books, no controller, no lock, no error or warning symbol. Perfectly frontal flat elevations like cutout screenprint, no bevel or perspective.
```

### 5. Volta depois de dias sem abrir

![Volta depois de dias sem abrir](../../assets/brand/ilustracoes/05-volta-janela-aberta.png)

[PNG final](../../assets/brand/ilustracoes/05-volta-janela-aberta.png).

- **Onde usar:** Abertura de retorno, com revisar tarefas anteriores ou começar só com hoje.
- **Leitura pretendida:** Janela abrindo de manhã, sem contar dias de ausência.
- **Ajustes depois da geração:** Paleta limitada; céu opaco e limpeza dos resíduos no contorno. A faixa de luz é um recorte sólido.

**Complemento do prompt:**

```text
Scene 5 of 7: returning to the app after time away, gently opening a window in the morning. A central arched window with TWO hinged shutters visibly swung outward left and right. Between them a small white rising half-sun just above one low eucalyptus horizon against a pale mist sky. One crisp pale trapezoid of morning light crosses the sill, a flat solid shape rather than lighting effect. No clocks, calendars, accumulated papers or absence counters. The opening motion is suggested by the angle of the shutters only. Welcoming calm.
```

### 6. Fechamento do mês concluído

![Fechamento do mês concluído](../../assets/brand/ilustracoes/06-mes-fechado.png)

[PNG final](../../assets/brand/ilustracoes/06-mes-fechado.png).

- **Onde usar:** Após concluir o fechamento, junto da confirmação textual; sair da frente quando a pessoa continuar.
- **Leitura pretendida:** Caderno fechado e pequeno sinal de confirmação, sem confetes ou prêmio.
- **Ajustes depois da geração:** Paleta limitada e páginas opacas. O sinal não substitui o texto de estado.

**Complemento do prompt:**

```text
Scene 6 of 7: the monthly closing is complete, a discreet confirmation. A small arched window and quiet low horizon behind a CLOSED monthly ledger resting horizontally on its sill. The ledger has pale blank cover, dark forest spine, exactly one small dark forest CHECK MARK centered on the blank cover (a simple geometric tick, not text). One narrow flat eucalyptus bookmark tucked in. The closed ledger is foreground focus. No celebration, stars, confetti, badge, ribbon award, percentages, numbers or calendar grid. The tick is modest, around one tenth the cover width. Opaque flat color fields, not a realistic book.
```

### 7. Capa do almanaque do ano

![Capa do almanaque do ano](../../assets/brand/ilustracoes/07-capa-almanaque.png)

[PNG final](../../assets/brand/ilustracoes/07-capa-almanaque.png).

- **Onde usar:** Camada ilustrada da capa de Ano. Compor título e ano depois, com Newsreader real.
- **Leitura pretendida:** Janela, horizonte, caminho e páginas reunidas; área superior reservada.
- **Ajustes depois da geração:** A segunda geração acrescentou o caminho. O halo externo persistiu e foi removido por máscara geométrica do arco e peitoril, junto da correção de paleta.

**Complemento do prompt:**

```text
Scene 7 of 7: illustration layer for an annual almanac cover, NOT a book mockup. Portrait canvas approximately 2:3. Top THIRD completely empty and transparent, reserved for a real typeset title added later, DO NOT generate any title. In lower two thirds, one large broad arched window with two simple overlapping low horizons and a small off-center white sun. At the sill, two flat offset pale page-shaped layers with a single tiny index tab suggest collected months, without grids or markings. Architectural editorial cover composition, strict five colors, no scenery outside the arch, no illustrations above the arch, no perspective book, no border around the canvas. Pale outer arch remains visible on dark theme.
```

**Prompt de edição da capa:**

```text
Edit this annual almanac cover illustration for TomorrowPath. Keep the portrait canvas, top third empty for later real typography, arched window, low horizon, small white sun and blank pages on sill. REQUIRED corrections: REMOVE ALL GLOW, gradients, shadows, grain and fuzzy exterior haze. Exterior must be fully transparent with razor-clean geometric silhouette. Simplify into PURE FLAT solid fills from ONLY #E8EEEA #213F38 #35695B #53665F #FFFFFF. Add ONE narrow pale gently curving path starting behind the pages and receding toward the horizon, suggesting money/time/goals connected into a future path. No waypoint needed. Do not add any text, numbers, letters, logo, foliage or symbols. Make this a clean 2D screenprint illustration, no realistic light, no bevels. Broad pale outer border and dark inner arch must read equally well on light and dark backgrounds. No white fog around it.
```

O complemento da capa pede retrato e faixa superior vazia, substituindo a instrução de quadro quadrado do bloco comum. A saída final é retrato.

## 5. Acabamento e verificação

A correção de paleta prevista no briefing foi feita localmente com PowerShell/.NET, sem instalar dependências. Cada pixel foi associado à tinta mais próxima por distância RGB, sem pontilhamento. Isso removeu variações de cor e degradês acrescentados pelo gerador. Foram limpos resíduos semitransparentes isolados e preenchidos vazios internos acidentais no alfa. Na capa, uma máscara geométrica acompanhou arco e peitoril para remover o halo que sobreviveu à edição por imagem.

Não fiz vetorização automática. Os PNGs são os arquivos de uso; um SVG só valeria um redesenho manual posterior se a escala de aplicação justificar.

| Checagem | Resultado |
|---|---|
| Sete situações | sete PNGs finais, um por situação |
| Dois temas | PNG transparente conferido sobre os dois fundos reais |
| Paleta | cinco RGB permitidos por peça; nenhum RGB externo em pixels visíveis |
| Transparência | exterior transparente; céu, portas e papel opacos |
| Conteúdo | sem texto, rostos, fotografia, lugar reconhecível ou folhagem |
| Capa | caminho presente; título e ano não rasterizados |
| Salas | duas portas fechadas; falhas internas de transparência corrigidas |
| Revisão visual | prancha aberta e examinada após o acabamento |
| Escopo | este documento e a pasta de ilustrações; sem produto ou commits |

A conferência comprova os arquivos e sua leitura nos fundos usados. Não é teste de compreensão com pessoas nem validação de acessibilidade de uma interface. O estado continua escrito fora da arte; quando esse texto explica a situação, a imagem pode ser decorativa com `alt=""`. Na capa, título e ano precisam existir como texto real.

## 6. Proveniência e entrega

Arte gerada nesta sessão em 24/10/2026, sem referência fotográfica ou marca externa. Os oito PNGs em `originais/` registram as sete gerações e a segunda capa; contêm artefatos corrigidos nos finais. O cache original da ferramenta foi preservado no local administrado pelo Codex. Nenhuma dependência ou recurso Docker foi criado. Os scripts temporários de acabamento foram removidos.

- [x] Ler direção, voz, exploração e tokens disponíveis.
- [x] Gerar sete peças e guardar os PNGs.
- [x] Conferir paleta, transparência e leitura nos dois temas.
- [x] Documentar prompts, usos, ajustes e entregar a prancha.

**Próxima etapa fora deste briefing:** compor título/ano e aplicar as peças quando as telas forem implementadas.


## Nota da revisão de marca (B3a, M11)

As ilustrações são uma **exceção registrada** à regra do acento: o eucalipto aparece como
preenchimento das colinas, o que a interface não faz. Na próxima rodada de ilustrações, seguir o
símbolo: **meio sol** no horizonte (não sol inteiro) e caminho **sem ponto oco** no início, que
`03-identidade-visual.md` evita por lembrar ícone de rota. Peças afetadas: 01, 03, 06, 07.


## v2 — Protagonistas por ritual com Aurora

**Resumo — 24/10/2026**

- Seis temas desdobrados em 11 cenas: Hoje em três horários, Semana, Mês, Ano em quatro estações, Metas e fechamento.
- **33 PNGs transparentes finais:** cada cena em 1440 × 360, 768 × 320 e 390 × 260 px.
- Todos os recortes conferidos sobre Dia `#E8EEEA` e Noite `#111917`; a mesma arte serve aos dois temas.
- Aurora aquece o sol e detalhes; meio sol no horizonte, caminho sem ponto oco e três marcos sólidos em Metas.
- Semana mantém sete janelas; no celular elas se reorganizam em quatro + três.
- [Prancha de conferência](../../assets/brand/ilustracoes/v2/conferencia-v2.png), [prompts](../../assets/brand/ilustracoes/v2/prompts.json) e [verificação](../../assets/brand/ilustracoes/v2/verificacao.json).
- Entrega de planejamento: as artes são estáticas; horários, estações e capacidade não estão conectados a dados.

### Direção e uso

Esta seção segue a [decisão de direção, §10](01-decisao-de-direcao.md#10-iteração-2-feedback-do-dono-2026-10-24) e a nota M11 acima. A restrição de cinco tintas das peças v1 não se aplica ao conjunto v2. O verde permanece na paisagem como exceção de ilustração; Aurora não vira cor de controle.

Recomendo uma única cena protagonista abaixo da manchete do ritual e antes do próximo passo. Não sobrepor textos ou controles ao caminho, ao céu ou ao sol. Números, datas, estados e nomes continuam como texto real, conforme a aplicação v1 descrita em [06 — Aplicações](06-aplicacoes.md). Essas peças substituem a camada ilustrada quando se desejar a direção v2; não alteram os arquivos de aplicação anteriores.

O horário ilustrado é independente do tema: escolher Noite na interface não transforma a manhã em noite. As estações são interpretações visuais para o contexto brasileiro, sem neve ou paisagem turística; não representam todos os climas do país. Não fixar a troca de estação ao primeiro dia de um trimestre: a imagem de abertura de um período é uma escolha editorial, não uma data astronômica.

### Arquivos, usos e recortes

A pasta [v2](../../assets/brand/ilustracoes/v2/) contém os arquivos de uso na raiz. Cada prefixo abaixo recebe `-1440x360.png`, `-768x320.png` e `-390x260.png`. Os links abrem respectivamente as três exportações.

| Cena | Arquivos: larga · média · celular | Uso | Enquadramento no celular |
|---|---|---|---|
| Hoje · manhã | [1440](../../assets/brand/ilustracoes/v2/01-hoje-manha-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/01-hoje-manha-768x320.png) · [390](../../assets/brand/ilustracoes/v2/01-hoje-manha-390x260.png) | Topo de Hoje ao começar o dia; sol baixo à esquerda. A manchete de capacidade e o próximo passo ficam como texto real fora da arte. | Paisagem central; mantém o meio sol à esquerda e a curva inicial do caminho. |
| Hoje · tarde | [1440](../../assets/brand/ilustracoes/v2/02-hoje-tarde-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/02-hoje-tarde-768x320.png) · [390](../../assets/brand/ilustracoes/v2/02-hoje-tarde-390x260.png) | Topo de Hoje durante a tarde; campo quente adicional e sol à direita diferenciam a cena sem escrever o horário. | Paisagem central; mantém meio sol à direita e caminho. |
| Hoje · noite | [1440](../../assets/brand/ilustracoes/v2/03-hoje-noite-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/03-hoje-noite-768x320.png) · [390](../../assets/brand/ilustracoes/v2/03-hoje-noite-390x260.png) | Topo de Hoje à noite; lua crescente e céu escuro. Esta cena pode aparecer no tema Dia. | Paisagem central; mantém lua, três estrelas e caminho. |
| Semana | [1440](../../assets/brand/ilustracoes/v2/04-semana-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/04-semana-768x320.png) · [390](../../assets/brand/ilustracoes/v2/04-semana-390x260.png) | Topo de Semana; sete janelas e chão ascendente sugerem o ritmo planejado. Nesta fase a imagem é fixa, sem codificar horas reais. | Quatro janelas na primeira linha e três na segunda, lidas da esquerda para a direita; todas presentes. |
| Mês | [1440](../../assets/brand/ilustracoes/v2/05-mes-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/05-mes-768x320.png) · [390](../../assets/brand/ilustracoes/v2/05-mes-390x260.png) | Abertura editorial de Mês, antes do calendário e da revisão; folha do almanaque com paisagem. | Folha completa, sem cortar a dobra. Margem vertical maior para preservar o objeto. |
| Ano · verão | [1440](../../assets/brand/ilustracoes/v2/06-ano-verao-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/06-ano-verao-768x320.png) · [390](../../assets/brand/ilustracoes/v2/06-ano-verao-390x260.png) | Capa do almanaque e abertura de período com verão; sol amplo, planos verdes e nuvem. | Paisagem central; meio sol, caminho e parte da nuvem. |
| Ano · outono | [1440](../../assets/brand/ilustracoes/v2/07-ano-outono-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/07-ano-outono-768x320.png) · [390](../../assets/brand/ilustracoes/v2/07-ano-outono-390x260.png) | Capa e virada de período com outono; faixa de terra e céu mais quieto, sem folhas de bordo. | Paisagem central; preserva faixa terrosa e caminho. |
| Ano · inverno | [1440](../../assets/brand/ilustracoes/v2/08-ano-inverno-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/08-ano-inverno-768x320.png) · [390](../../assets/brand/ilustracoes/v2/08-ano-inverno-390x260.png) | Capa e virada de período com inverno; bruma baixa e verdes frios, sem neve. | Paisagem central; preserva faixas de bruma e meio sol. |
| Ano · primavera | [1440](../../assets/brand/ilustracoes/v2/09-ano-primavera-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/09-ano-primavera-768x320.png) · [390](../../assets/brand/ilustracoes/v2/09-ano-primavera-390x260.png) | Capa e virada de período com primavera; campo ameixa sugere floração de forma abstrata. | Paisagem central; mantém faixa ameixa e caminho. |
| Metas | [1440](../../assets/brand/ilustracoes/v2/10-metas-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/10-metas-768x320.png) · [390](../../assets/brand/ilustracoes/v2/10-metas-390x260.png) | Abertura de Metas com percurso ascendente e três marcos sólidos; progresso real continua em dados e texto acessíveis. | Paisagem central; os três marcos permanecem visíveis, sem ponto oco. |
| Fechamento do mês | [1440](../../assets/brand/ilustracoes/v2/11-fechamento-mes-1440x360.png) · [768](../../assets/brand/ilustracoes/v2/11-fechamento-mes-768x320.png) · [390](../../assets/brand/ilustracoes/v2/11-fechamento-mes-390x260.png) | Confirmação depois do fechamento; livro fechado, sinal de confirmação e meio sol. Exibir com confirmação escrita. | Paisagem central; mantém livro inteiro, marca de confirmação e meio sol. |

**Regras dos recortes:** nas faixas larga e média, a silhueta inteira fica centralizada com margem transparente mínima de 8 px, sem deformar a proporção. Nas paisagens de celular, um recorte central 3:2 aproxima horizonte e caminho e deixa as laterais do arco fora de quadro; a margem mínima é de 4 px. Semana usa composição de sete recortes da mesma arte, em duas linhas; Mês mantém a folha inteira. As caixas têm as dimensões exatas pedidas, mas a imagem opaca não ocupa obrigatoriamente toda a caixa.

Para 1024 px, escolher a faixa média ou larga conforme o espaço disponível no layout; para 1920 px, centralizar a larga com largura máxima de 1440 px. Evitar ampliar o PNG além da resolução exportada. A seleção futura pode usar `picture`; não aplicar um `object-fit: cover` adicional que corte o recorte já escolhido. Estas orientações não constituem uma implementação responsiva do produto.

### Conferência Dia e Noite

![Onze cenas nos três recortes, sobre os fundos Dia e Noite](../../assets/brand/ilustracoes/v2/conferencia-v2.png)

[Prancha de 2240 × 3096 px](../../assets/brand/ilustracoes/v2/conferencia-v2.png). Cada linha mostra uma cena: três tamanhos no Dia à esquerda e os mesmos três na Noite à direita. As legendas existem só na prancha; as 33 artes não contêm texto.

A moldura clara sustenta a leitura na Noite. O céu, o caminho e o papel permanecem opacos; só o exterior é transparente. Não usar inversão, filtro CSS ou mistura de cor sobre a arte. A prancha confirma a leitura dos arquivos nos fundos escolhidos, não mede contraste de controles nem comprova compreensão por usuários.

### Cor e acabamento

| Papel | Referência usada |
|---|---|
| Floresta e campos verdes | `#213F38`, `#35695B` e sálvia `#8A9C95` |
| Moldura, papel e céu claro | `#E8EEEA`, `#F4F7F5` |
| Aurora | base `#E59A5C`; campos claros em pêssego |
| Céu noturno | `#18221F` |
| Outono | campo de terra, referência `#B8652F` |
| Primavera | campo ameixa, referência `#954D90` |

A C3 publicou `--aurora-400: #E59A5C` e `--aurora-soft` com essa mesma base nos [tokens](../../design-system/tomorrow-path/tokens.css), verificados localmente em 24/10/2026. Os prompts pedem tintas planas, mas os rasters preservam pequenas variações tonais do gerador; **não são uma paleta RGB exata nem uma validação das categorias C3**. Não há textura pesada. Os planos são amplos e os detalhes ficam concentrados no motivo do ritual.

A exportação local com Pillow foi autorizada pelo coordenador na mensagem `msg_2280406a756a`, respondendo à pergunta `msg_5f5d8eef8f32`. Os originais foram copiados do diretório administrado pelo Codex. O acabamento recortou resíduos externos da extração de fundo, sem repintar as cores ou substituir o alfa interno. Depois foram feitos os enquadramentos, redução proporcional com Lanczos e composição da prancha. Em Metas, a primeira geração tinha um furo de transparência no campo direito; uma edição pela própria ferramenta corrigiu a falha e simplificou as laterais. A tentativa anterior foi preservada em `originais/descartados/`.

### Prompts

Ferramenta **nativa image_gen do Codex**, com `transparent_background=true`: 11 chamadas de geração, uma por cena, e uma edição corretiva de Metas. Não houve CLI de geração, API externa ou instalação de dependências. Cada prompt de geração é o **bloco comum + complemento da cena**, exatamente registrados abaixo e em [prompts.json](../../assets/brand/ilustracoes/v2/prompts.json).

**Bloco comum**

```text
Use case: illustration-story. One standalone editorial hero illustration for TomorrowPath, personal life planning in Brazil. Sophisticated flat cut paper architectural landscape; wide low panoramic composition inside one broad rounded arch/window, layered gently curved horizons and an ivory path, very few large shapes. Solid matte fills only, no gradients, no texture, no glow, no shadows, no 3D. Palette forest #213F38, eucalyptus #35695B, sage #8A9C95, mist #E8EEEA, warm white #F4F7F5, Aurora orange #E59A5C and its light peach tone. Sun ALWAYS a true half-disc with flat bottom touching horizontal horizon, never full circle. Transparent exterior; interior sky opaque. Broad light mist outer edge adjacent to dark forest edge ensures readability on both #E8EEEA and #111917. 3:1 landscape canvas, artwork fills width, transparent safety margin 4%; path and sun in central 55% for responsive crop. No text, no lettering, no numbers, no branding, no faces, no people, no tourist landmarks, no money icons, no foliage decoration, no dotted path, no hollow waypoint, no map pin.
```

**Hoje · manhã — `01-hoje-manha`**

```text
Morning. Quiet pale peach sky, low Aurora half-sun specifically LEFT of center behind level horizon, three large layered green fields, a broad light winding path starting foreground center, open air and generous clear sky. Low wide arch like an open view.
```

**Hoje · tarde — `02-hoje-tarde`**

```text
Afternoon. Warm ivory sky and warm peach upper field, Aurora half-sun just RIGHT of center touching a high distant horizon, richer broad eucalyptus foreground and gently bending light path. Warm calm afternoon rather than sunset.
```

**Hoje · noite — `03-hoje-noite`**

```text
Night. Opaque sky #18221F inside broad arch, one simple pale CRESCENT MOON left of center and exactly three tiny stars. No sun. Layered dark forest and muted sage horizons, warm pale Aurora path, light mist outer rim to read on both themes. No glow.
```

**Semana — `04-semana`**

```text
Weekly rhythm: exactly SEVEN small adjacent rounded arch windows, equal width, one horizontal row, even gaps, all seven fully visible. Continuous ground silhouette rises progressively from left to right across all seven windows as a metaphor of planned time. Quiet pale sky; tiny Aurora half-sun in only one window. No charts, no grid, no ticks, no days or writing. The seven frames and shared rising ground ARE the subject, entire composition within canvas.
```

**Mês — `05-mes`**

```text
One landscape almanac paper leaf, front-facing with a small folded lower-right corner and two offset blank page layers behind it. Within page one wide rounded window contains an Aurora half-sun at horizon, green fields and ivory winding path. Paper leaf is broad and horizontal, with thin dark edge. Absolutely no calendar grid, numbers, holes, binding, typography or marks.
```

**Ano · verão — `06-ano-verao`**

```text
Brazilian summer seasonal almanac illustration: broad warm ivory sky, strong Aurora half-sun at horizon, broad lush deep green and eucalyptus rolling fields, a simple light curved path, one broad flat pale cloud indicating humid summer. Abstract Brazilian landscape, no beach, no palm tree, no landmark. Warm full forms; no foliage decoration.
```

**Ano · outono — `07-ano-outono`**

```text
Brazilian autumn seasonal almanac illustration: pale warm mist sky, Aurora half-sun at horizon, layered muted sage hills and one broad earthy terracotta #B8652F field among forest green, light curved path. No fallen maple leaves, no bare trees, no northern-hemisphere clichés. Quieter dryer earth tones, clean broad cutouts.
```

**Ano · inverno — `08-ano-inverno`**

```text
Brazilian winter seasonal almanac illustration: cool mist sky, muted sage and deep forest low hills, two broad flat low mist bands, small Aurora half-sun sitting on the horizon, ivory winding path. NO snow, NO icy peaks, no leafless trees. Mild restrained abstract cool-season landscape, no gradients.
```

**Ano · primavera — `09-ano-primavera`**

```text
Brazilian spring seasonal almanac illustration: pale mist sky and fresh sage/eucalyptus fields, Aurora half-sun sitting on horizon, ivory curved path, one broad muted plum #954D90 field as an abstract flowering band, not individual flowers. No petals, leaves, garden objects, decorative foliage. Fresh broad planes, not a tourist scene.
```

**Metas — `10-metas`**

```text
A broad ivory path climbs gently from foreground to a level horizon inside a low wide arch. Exactly THREE small solid squared milestone stones beside the path, filled shapes, different distances, clearly not circular map markers. Aurora half-sun touches horizon near path destination. No flags, no trophies, no target, no hollow dots, no dotted line. Calm room for progress, broad forest and sage fields.
```

**Fechamento do mês — `11-fechamento-mes`**

```text
Monthly closing complete: in front of a wide rounded window landscape, a CLOSED horizontal ledger with opaque ivory cover and forest spine, single modest dark geometric CHECK MARK centered on cover, one narrow Aurora bookmark. Behind ledger a clear Aurora HALF-SUN with flat bottom touching horizon, sage and eucalyptus fields, no full sun. No confetti, no award, no text, no numbers, no calendar grid.
```

**Edição corretiva de Metas**

```text
Edit this illustration. Repair the accidental transparent hole in the dark green foreground at the lower RIGHT: all landscape INSIDE the arch must be completely OPAQUE. Remove the shrub-like scalloped shapes on left and right, replacing them with simple smooth solid forest green fields. Preserve the same wide arch, pale inner sky, half-sun on horizon, rising ivory path and EXACTLY THREE solid orange milestone stones. Make exterior completely transparent and clean, no white fragments beyond the arch edge. Flat solid clean paper-cut shapes, no texture, no lighting, no gradients, no text, no people. Preserve composition, aspect ratio and colors.
```

### Verificação e limites

| Checagem | Resultado |
|---|---|
| Cobertura | 6 temas, 11 cenas e 33 PNGs finais |
| Dimensões | 11 arquivos em cada tamanho; 1440 × 360, 768 × 320, 390 × 260 |
| Alfa | todos RGBA com pixels totalmente transparentes e totalmente opacos |
| Fundos | todos os 33 recortes vistos em Dia e Noite na prancha, 66 aplicações |
| Conteúdo | nenhum texto, rosto ou paisagem turística; meio sol nas cenas diurnas e lua na noturna |
| Semana | sete janelas no desktop e no celular; terreno ascendente como metáfora estática |
| Metas | três marcos sólidos, caminho sem ponto oco; falha interna corrigida pela ferramenta |
| Proveniência | 11 originais selecionados e uma tentativa de Metas preservada; prompts completos |
| Escopo | somente esta seção e `assets/brand/ilustracoes/v2/`; sem produto, commits ou Docker |

Quando a manchete e o texto próximo já explicarem o conteúdo, usar `alt=""`. Se a arte levar informação que o texto não contém, fornecer alternativa textual equivalente. O livro com marca de confirmação nunca é a única indicação de mês fechado. O chão da Semana não representa horas reais; qualquer visualização de capacidade futura deverá ter escala, números e nomes próprios.

As peças estão prontas para revisão e composição nos protótipos. Permanecem para a fase de produto a escolha automática por horário, a conexão dos dados da Semana, a troca editorial de estações e a avaliação com a pessoa usuária. Arquivos temporários de exportação removidos ao concluir; cache original de geração preservado sob gestão do Codex.


## Diário e Caminho (09/11/2026)

Três peças da segunda onda de 09/11, no estilo da v2 (arco, horizonte, meio sol Aurora, caminho). Mesma
arte nos dois temas. Texto da tela fora da arte, sempre.

| Arquivo | Uso | Leitura pretendida |
|---|---|---|
| [`10-diario-vazio.png`](../../assets/brand/ilustracoes/10-diario-vazio.png) | Diário sem nenhum dia | caderno aberto com o caminho passando entre as páginas; nada escrito ainda |
| [`11-primeira-pedra.png`](../../assets/brand/ilustracoes/11-primeira-pedra.png) | Primeiro encerramento da vida, no Encerramento | a primeira pedra à beira do caminho; sem medalha nem comemoração |
| [`12-lanterna.png`](../../assets/brand/ilustracoes/12-lanterna.png) | Reservada para outra tela | lanterna acesa à beira do caminho; companhia e não cobrança |

Geradas a 1254 px, com alguns pontinhos soltos nas bordas. Acabamento com Pillow: pontinhos isolados e rebarbas
da borda removidos (abertura morfológica e maior peça conectada do alfa), área transparente recortada e redução
com Lanczos para 640 px no lado maior. PNG RGBA, cópias iguais em `assets/brand/ilustracoes/` e
`frontend/public/ilustracoes/`. A paleta reduzida foi descartada: em planos escuros o gradiente fino do gerador
virava mancha. Conferidas sobre Dia `#E8EEEA` e Noite `#111917`. Decorativas, com `alt=""`.

### Hoje sem astro ? complemento B4b (24/10/2026)

Conforme a [decis?o ?10.1](01-decisao-de-direcao.md#101-pend?ncias-da-n1-decididas-2026-10-24), usar no Hoje as nove variantes `assets/brand/ilustracoes/v2/hoje-ceu-{manha,tarde,noite}-{1440x360,768x320,390x260}.png`. Elas substituem, nesse uso, as vers?es com sol ou lua listadas acima: o marcador ?agora? da tela representa o astro.

Edi??o local autorizada com Pillow a partir dos nove recortes existentes: remo??o do sol ou da lua e recomposi??o do c?u; na tarde, continuidade do campo p?ssego. Mantidos enquadramentos, dimens?es e canal alfa id?ntico ao de cada fonte, incluindo o exterior transparente; as tr?s estrelas da noite permanecem. Os nove resultados foram conferidos visualmente e validados como PNG RGBA nos tr?s tamanhos. Originais, vers?es anteriores e prancha v2 permanecem como registro; a prancha anterior ainda mostra os astros. Nenhuma nova gera??o, arquivo tempor?rio ou altera??o no produto.
