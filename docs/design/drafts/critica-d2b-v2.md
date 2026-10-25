# Crítica D2b — Mês, iteração 2

Atualização F1b: as três telas usam os blocos K2 e os dados de `dados-do-dia.md`.
Os achados B5 e a nova verificação estão em **Correções da revisão B5**, no fim deste arquivo.
As seções anteriores a ela preservam o registro da composição D2b e da correção C3b.

Três HTML responsivos entregues: calendário, fechamento e importação.
O calendário segue a variante A, com seis semanas, quatro camadas e detalhe do dia.
O fechamento destaca a sobra e as categorias; a importação abre na correção do IOF.
A casca, o trilho de 84 px e as cores vêm do kit compartilhado, ligado por caminho relativo.
Os ícones novos e compactos da I2b estão integrados.
Verificação no Chromium: 30 combinações de tela/largura/tema, sem transbordamento horizontal,
sem erro de console, sem recurso ausente e sem requisição externa.
São estudos estáticos com dados fictícios: nenhuma leitura real, gravação ou conexão bancária.

## Entregas

| Tela | HTML | Capturas |
|---|---|---|
| Calendário | [mes-calendario.html](mes-calendario.html) | `.png`, `-noite.png`, `-1024.png`, `-768.png`, `-390.png`, `-1920.png` |
| Fechamento | [mes-fechamento.html](mes-fechamento.html) | mesmos seis sufixos |
| Importação | [mes-importacao.html](mes-importacao.html) | mesmos seis sufixos |

18 PNGs: Dia nas cinco larguras e Noite em 1440. Capturas de celular: 390 × 844,
primeiro quadro; demais: primeiro quadro na largura indicada × 900 px.
Os HTML abrem em Dia; `?theme=dark` abre Noite. Links entre vistas preservam o tema.
Arquivos antigos separados para celular foram retirados deste grupo; a v1 permanece em `../v1/`.

## Direção e responsabilidade

Referências lidas: [decisão §10/10.1](../../brand/01-decisao-de-direcao.md),
[voz e vocabulário](../../brand/02-voz-e-tom.md), [identidade](../../brand/03-identidade-visual.md),
[N1](../narrativa-e-hierarquia.md), [V1a](../../brainstorm/02a-visualizacoes-mes-e-semana.md),
[V1b](../../brainstorm/02b-visualizacoes-ano-e-situacionais.md),
[revisão das telas](../../brand/04-revisao-de-marca-telas.md),
[revisão da identidade](../../brand/04-revisao-de-marca-identidade.md),
[MASTER](../../../design-system/tomorrow-path/MASTER.md), kit, catálogo e ilustrações v2.

As skills frontend-design e frontend-design-premium orientaram composição, crítica e conferência;
a skill de orquestração foi usada para comunicação com o coordenador. O contrato local de planejamento
prevalece: nenhum DESIGN.md, componente de produto, dependência, commit ou arquivo de outro worker.
Sem Docker e sem processo de servidor novo; reutilizado o servidor existente da raiz na porta 8798.

## Calendário

- **Manchete:** “O conserto pesou no sábado.” Muda com a camada para responder ao dado mostrado.
- **Protagonista:** grade de 28/09 a 08/11; sábado 24 é hoje. Faixa ilustrada do Mês acima da grade.
- **Próximo passo:** revisar quatro lançamentos antes do fechamento da fatura em 28/10.
- **Mudança:** tela nova, baseada na recomendação A da V1a, sem a longa abertura do estudo.
  Aurora quantifica gastos variáveis; verde quantifica agenda/feitos. Contas fixas ficam fora do calor.
- **Iteração registrada:** a primeira composição deixava números e marcos apertados e escondia o
  detalhe resumido atrás da navegação inferior. Reduzi a faixa ilustrada, recolhi escala/tabela,
  coloquei o resumo do dia logo após a grade e usei os ícones compactos da I2b.
- Valores e números dos dias ficam em placas da superfície, sem texto diretamente sobre o calor.
  Setembro/novembro recebem fundo esmaecido e borda tracejada. Rótulos acessíveis têm a data e os valores.
- “Tudo” usa três linhas com ícone no desktop e pontos em posições fixas no celular. A legenda
  “Escala e marcos” continua disponível no celular; clicar no dia revela valores e categorias por nome.
- Ícones por arquivo: `calendario-conta-fixa.svg`, `calendario-feriado.svg` e
  `calendario-{fatura-fecha,vencimento,salario-entrada}-compacto.svg`.
- Tab entra na grade; setas e Home/End movem foco. Enter/Espaço selecionam. Folha usa `dialog`
  nativo, Escape e restauração de foco. Troca de mês não foi simulada: não há setas inertes.

Os totais são os do apêndice do produto. A distribuição diária e os demais dias da agenda são a
simulação já documentada pela V1a, não dados reais nem uma nova estimativa financeira.

## Fechamento

- **Manchete:** “Outubro cabe, menos restaurantes.”
- **Protagonista:** folha do mês com sobra de R$ 2.529,65 e barra de categorias.
- **Próximo passo:** “Revisar 4 lançamentos”; depois, “Fechar outubro”.
- **Mudança:** quatro números grandes da v1 viraram uma sobra protagonista, duas referências
  menores e a fatura no apoio. A fila de selects sai da abertura, conforme N1 e feedback §10.
- **Iteração registrada:** a legenda em linha não cabia bem no celular e empurrava a ação.
  A versão final usa duas colunas, valores abaixo dos nomes e faixa ilustrada de 52 px no celular.
- Seis segmentos: Moradia, Mercado, Casa e manutenção, Educação, Restaurantes e Outros.
  Os cinco primeiros conservam a ordem relativa dos tokens; Outros é neutro. As demais categorias
  ficam em “Como calculamos”. Cada categoria exibida tem nome e ícone; Restaurantes tem hachura.
- O aviso de R$ 212,40 acima do limite preserva o dado; dinheiro não usa vermelho/verde para sinal.
- Em 1920, a revisão fica aberta ao lado; nas demais larguras, abre em diálogo/folha. A confirmação
  informa que a prévia vai até 24/10 e que a fatura continua aberta. Reabrir reinicia a demonstração.
- Selects nativos seguem o campo do kit: geometria do popup fica sob responsabilidade do navegador.

## Importação

- **Manchete:** “Li 4 lançamentos; 1 valor precisa de você.”
- **Protagonista:** a linha do IOF aberta, com trecho da fatura e campo de correção juntos.
- **Próximo passo:** “Conferir correção”, depois “Importar 4 lançamentos”.
- **Mudança:** a coluna de arquivo e a explicação dos formatos da v1 viraram uma linha e um detalhe
  recolhido. A linha problemática vem primeiro; as três leituras certas ficam recolhidas.
- **Iteração registrada:** o trecho e o campo em duas colunas ficavam estreitos no celular.
  A correção final empilha trecho, campo e ação; troquei “ao lado” por “no trecho da fatura”.
- O campo rejeita a entrada vazia com mensagem ligada por `aria-describedby` e foco no campo.
  Na demonstração, 4,37 é o único valor válido. O total passa de R$ 305,05 + IOF para R$ 309,42.
- Em 1920, um recorte textual ilustrativo do arquivo fica ao lado. Não é uma imagem de PDF real.
- Conta de destino usa o select nativo do kit. Importar e desfazer apenas mudam a prévia em memória.

## Responsivo

| Largura | Calendário | Fechamento | Importação |
|---|---|---|---|
| 390 | 42 células compactas; resumo e folha do dia | folha e próximo passo empilhados; legenda 2 colunas | cartão do IOF; trecho e campo empilhados |
| 768 | trilho 84 px; grade larga; dia em folha | folha larga e passo abaixo | prévia larga; correção em 2 colunas |
| 1024 | barra lateral; grade e painel abaixo | folha larga e passo abaixo | prévia em largura; colunas secundárias reduzidas |
| 1440 | grade e painel do dia ao lado | folha 2/3 e próximo passo 1/3 | correção ampla; leituras certas recolhidas |
| 1920 | grade cresce; painel 380 px | folha 7/12 e fila inline 5/12 | prévia e recorte do original lado a lado |

A casca foi copiada do kit, inclusive `.app-nav__logo`, `.app-nav__symbol`, `.area-strip`
e `.bottom-nav`; nenhum CSS local redefine o trilho. `tokens.css` e `ui-kit.css` continuam vivos.

**Orçamento de texto:** o coordenador esclareceu por `orca orchestration ask` que os limites da N1
se aplicam ao texto corrido, não aos dados estruturados (dias, valores, rótulos de tabela/grade).
A leitura literal anterior, que contava cada número como palavra, dava 86/209 no calendário,
41/70 no fechamento e 61/82 na importação (celular/desktop); não deve ser comparada ao teto de prosa.
Mantive as três manchetes com até nove palavras, apoios curtos e explicações recolhidas.

## Evidência e contraste

Conferência em 24/10/2026, Chromium via Playwright, servidor local existente 8798:

- 3 telas × 5 larguras × 2 temas = **30 combinações**, todas sem rolagem horizontal.
- As quatro camadas do calendário também foram alternadas nas dez combinações de largura/tema.
- Nenhum erro de console ou JavaScript; nenhuma requisição externa ou imagem/SVG ausente.
- Manchete e protagonista no primeiro quadro de 1440 e 390. No celular, o protagonista começa
  entre 193 e 257 px; no desktop, entre 180 e 275 px.
- Calendário: conta fixa, seleção, folha, Escape, devolução de foco e setas conferidos.
- Fechamento: revisão → fechamento conferidos; o botão final aparece depois da revisão.
- Importação: vazio inválido → 4,37 válido → amostra 309,42 → importar → desfazer conferidos.
- Alvos visíveis do conteúdo do calendário em 390 medidos: nenhum abaixo de 44 × 44 px.
- Inspeção visual dos PNGs em desktop, celular, trilho, Noite e expansão 1920; arquivos finais
  recapturados depois das correções e da integração dos tokens/ícones compartilhados.

Contrastes calculados no navegador, cores resolvidas dos tokens, fórmula de luminância WCAG:

| Par | Dia | Noite |
|---|---:|---:|
| Tinta / superfície | 11,46:1 | 13,53:1 |
| Texto secundário / superfície | 6,12:1 | 7,80:1 |
| Texto do botão / acento | 6,32:1 | 8,11:1 |
| Tinta / washes das 10 categorias | 9,11–9,79:1 | 10,95–12,16:1 |
| Primeiro passo Aurora / superfície | 2,05:1 | 2,11:1 |
| Primeiro passo verde / superfície | 2,05:1 | 2,27:1 |

Os dois últimos são intensidade visual, não contraste de texto. Número em placa, nome acessível,
legenda e detalhe do dia complementam a cor. Ícones dos chips ficam em tinta; categoria usa borda.

A auditoria estática genérica da skill foi executada com `--mode strict --no-write`: não passou
no repositório completo (626 apontamentos, incluindo v1 e trabalhos de outros grupos). Nos arquivos
D2b, aponta selects sem manifesto de ownership e handlers delegados que o scanner não reconhece.
A decisão de select nativo está registrada acima; os handlers foram exercitados no navegador.
Isso não equivale a certificação WCAG: leitor de tela real, teclado virtual, zoom 200% e contraste
forçado ficam para a validação do produto. Não há build/typecheck de app nesta fase de planejamento.

## Encerramento

- [x] Contexto e referências lidos.
- [x] Três protótipos compostos e iterados.
- [x] Depend?ncias C3b/I2b, matriz e fluxos conferidos; 18 PNGs recapturados e dimens?es exatas verificadas.
- [x] Crítica registrada; temporários próprios removidos.

Não foram criados containers, imagens Docker, dependências ou servidores. O servidor preexistente
foi preservado. Permanecem como decisões de produto a leitura real de arquivos, persistência,
troca de mês e validação com Felipe; não são implementações deste estudo.

## Ajustes da C3b

- Calendário: pontos de 8 px em posições fixas com `--layer-gasto`, `--layer-agenda` e
  `--layer-feito`; legenda de ícone e nome disponível também no celular. O alias
  `--cal-agenda-ink` passou a usar `--layer-agenda`.
- Amostras dos passos 1 e 2 das três legendas receberam `.heat-low` e a borda da escala.
  Os números dos dias e os valores continuam sobre placas de superfície, nunca sobre o calor.
- Gastos: percentis 40/65/85/95 por posto mais próximo, arredondados para cima em reais:
  R$ 181, R$ 290, R$ 523 e R$ 746. Os 22 dias positivos ficam em 9/6/4/2/1 por passo.
  A legenda explicita que o estudo usa outubro fictício, pois não dispõe de três meses de
  histórico; no produto, a referência será o gasto variável diário dos últimos três meses.
  Dias sem gasto e contas fixas ficam fora do cálculo; agenda e feitos conservam suas unidades.
- Fechamento e importação conferidos: não usam escalas de calor nem pontos de camada;
  nenhum ajuste de HTML necessário.
- Recapturados os 18 PNGs em Chromium: 1440 Dia/Noite e 1920, 1024, 768, 390 Dia.
  Sem transbordamento horizontal, imagem ausente ou exceção JavaScript. As quatro camadas
  foram alternadas nas seis configurações do calendário, mantendo as placas dos números.
  A captura final usou HTTP local para preservar as máscaras SVG; servidor e navegador encerrados.
- Nenhuma dependência, container ou commit criado. A limpeza do perfil temporário
  `tmp/d2b-fix-profile` foi bloqueada pela política automática; o coordenador assumiu
  explicitamente sua remoção após o encerramento do navegador.

## Correções da revisão B5

F1b, 24/10/2026. Calendário, Fechamento e Importação migrados para K2.
Todos os importantes da B5a aplicáveis a estas telas foram corrigidos na interface.
Os 18 PNGs foram substituídos: 1440 Dia/Noite e 1920, 1024, 768 e 390 Dia.
Verificação final: 30 combinações sem rolagem horizontal, erro de console, recurso ausente
ou requisição externa; fluxos conferidos em 390, 1440 e 1920.
O texto da revisão anterior acima é histórico; esta seção descreve a entrega atual.

### Achados críticos e importantes

| Achado | O que mudou | Estado |
|---|---|---|
| C1, duplicação do próximo passo | Removido o CSS local de `.next-step` nas três telas, inclusive suas variantes responsivas; a geometria vem só do kit. O defeito crítico original era das telas Hoje, fora da F1b | Corrigido preventivamente no Mês |
| I1, dados de 24 e 25/10 | Feito de 24/10 contém Caminhada e Pagar IPVA. Domingo fica sem compromisso na célula, tabela e folha; orçamento do eletricista aparece como tarefa e revisão semanal como sugestão | Corrigido |
| I3, manchetes do calendário | Tudo: “Quarta, 21 foi o dia mais cheio de outubro.”; Feito: “Segunda, 5: 5 coisas feitas.”. As frases longas usam `headline__title--long` | Corrigido |
| I5, passos sem ícones | Importado recebe ícone de concluído; Revisado, atenção; Fechado, passo futuro. Texto acessível explicita cada estado. A linha atual diz “Revisado: faltam 4 para revisar.”; ícones e nomes acompanham o avanço da demonstração | Corrigido |
| I6, vocabulário divergente | “Passou R$ 212,40 do limite.”, “Marcar 4 como revisados” e “Total lido”. “Para conferir” permanece para o valor não lido, distinto da revisão de categoria | Corrigido na interface; glossário fora do escopo |
| I7, narrador na Importação | “4 lançamentos lidos; 1 valor para conferir.”, com espaço inseparável entre 1 e valor e equilíbrio de linhas fornecido pelo kit | Corrigido na interface; registro verbal fora do escopo |
| I9, blocos de narrativa diferentes | `.page`, `.headline` e seus elementos, `.stage`/`.stage__frame`, `.next-step` e elementos canônicos nas três telas. O calendário usa `.heat-grid`/`.heat-cell`; chips categóricos e legendas também vêm do kit. Importação conserva a correção junto ao campo e revela o cartão de importar após conferir o IOF, com um único primário visível | Corrigido |
| I10, marcos sem nome à vista | A partir de 1024, ícone e nome dos marcos ficam abaixo da grade. Nas larguras menores, a legenda continua em detalhes e a folha escreve cada marco por extenso | Corrigido |

I2, I4, I8 e I11 pertencem ao grupo Hoje. Não foram alterados arquivos desse grupo.
A recomendação de registrar “para conferir” e o padrão da manchete em `02-voz-e-tom.md`
fica para o coordenador, pois o brief F1b autoriza apenas estas telas, seus PNGs e esta crítica.
Não há conflito de dados que exija decisão: a fonte única já define os fatos utilizados.

### Menores e dados compartilhados

| Achado | O que mudou |
|---|---|
| M1 | Rótulo “Mês · outubro de 2026 · 08:40”, com o ritual em negrito |
| M2 | `R$` nas entradas, saídas e em cada valor da legenda de categorias |
| M3 | “Ocupado das 08:00 às 18:00”; horários da camada Agenda também normalizados |
| M4 | Explicação da escala sem percentis na interface; “Total lido” e “Página 1” substituem termos de protótipo. O recorte textual do original continua sendo uma simulação, registrada aqui |
| M5 | Detalhe da Steam: “US$ 19,99 → R$ 109,15 (cotação R$ 5,46)” |
| M6 | Placeholder com `--fg-muted`, opacidade 1; contraste efetivamente medido de **6,12:1 Dia e 7,80:1 Noite** sobre o fundo do campo |
| M7 | Conta fixa mostra o ícone e “R$ 3.200”; texto usa o tamanho da célula K2. O tipo está no nome acessível e na folha |
| M8 | Títulos de seção para Folha do mês, Próximo passo, Para revisar e Para conferir; o último é oculto visualmente |
| M11 | `summary` respeita `--target-min`: pelo menos 32 px no desktop e 44 px no celular, medidos no navegador |
| M12 | Caminhada usa o coração da classe Saúde também no Feito |
| M15 | Próximo passo vem antes do detalhe do dia no DOM e fica ao lado da grade em 1440/1920; em 1440 termina em **y ≈ 410 px**, inteiramente na primeira dobra. Feito fica recolhido no painel |
| M16 | Setembro e novembro não recebem calor nem valores/pontos na grade; conservam número, marco, nome acessível e detalhe completo |
| M17 | A arte existente foi recortada por CSS numa faixa de **96 px**, ocupando a largura da folha, sem criar ou editar assets |
| Fonte única, IPVA | Marco de 30/10 diz “IPVA pago em 24/10 · vencia 30/10”. A ação Pagar IPVA foi retirada da agenda futura; célula, tabela e folha foram atualizadas juntas |
| Ícones de leitura | IOF tem categoria Lazer com `cat-chip`, ícone e nome; estado Para conferir/Conferido tem ícone e texto |

As demais simulações diárias já presentes no calendário foram preservadas. A escala numérica
continua calculada a partir do outubro fictício, como registrado na C3b; a frase dos três meses
descreve a regra de produto pedida pela B5, não uma alegação de histórico real neste protótipo.

### Adoção K2 e responsivo

- Removidos `.d2`, `.d2-head`, `.eyebrow`, títulos soltos e definições locais de próximo passo.
- Removido o CSS das variantes B/C/D que não eram usadas no calendário. As células agora recebem
  somente o passo de calor por `--heat`; número, valores, marcos e pontos usam a estrutura K2.
- O CSS restante descreve composição de colunas, recorte da arte e conteúdo específico do Mês.
  O `main` recebe largura de 100% para preencher a coluna da casca; tipografia, espaçamento da
  página e limites de largura continuam no kit.
- Ordem: manchete → palco → próximo passo → apoio. A legenda recolhida e a tabela alternativa
  foram movidas para apoio; no celular o mês não repete o título já presente no rótulo.
- Importação começa com a correção do valor dentro do palco, conforme a exceção expressa da B5.
  Após conferir 4,37, o botão de correção some e o cartão exibe “Importar 4 lançamentos”, com foco
  no botão. A regra de `[hidden]` evita que o `display` dos botões revele as duas ações juntas.
- Nenhuma prosa nova extensa na abertura. A leitura manual, excluindo navegação e dados
  estruturados, permanece abaixo de 35 palavras no primeiro quadro móvel e 45 no desktop;
  manchetes têm até 9 palavras. Explicações e os detalhes de leitura continuam recolhidos.
- A grade e o próximo passo empilham em 1024 e abaixo. O kit mantém células de 88 px no desktop
  e 52 px na grade compacta; nessas larguras há rolagem vertical para o próximo passo.

### Verificação desta correção

Chromium via Playwright, servidor próprio da raiz em `127.0.0.1:8822`:

- 3 telas × 5 larguras × 2 temas: **30 combinações**. Tanto documento quanto corpo sem excesso
  horizontal; nenhum erro de JavaScript/console, resposta HTTP ≥ 400, imagem ausente ou acesso externo.
- Quatro camadas do calendário alternadas em todas as larguras e temas. Células de outro mês
  continuam sem calor; domingo 25 fica sem compromisso.
- 390, 1440 e 1920: folhas de 25/10 e 30/10, Escape e navegação por seta conferidos;
  seta à direita em 24/10 leva a 25/10. Feito de 24/10 aberto e conferido.
- Fechamento: revisão em diálogo e fila larga → Fechar outubro → estado fechado, com ícones
  atualizados. Importação: vazio inválido → 4,37 → total de R$ 309,42 → importar → desfazer.
- Após corrigir o IOF, há exatamente um botão primário visível: Importar 4 lançamentos.
- 18 PNGs conferidos por dimensões: cinco de 1440/1920/1024/768 × 900 por tela, incluindo
  1440 Noite, e um de 390 × 844 por tela. São capturas da primeira janela, não da página inteira.
- Inspeção visual das capturas em 390, 768, 1440 Dia/Noite e 1920. Nenhum arquivo de produto,
  dependência, container, commit ou área de outro worker foi criado ou alterado.

Não equivale a certificação de acessibilidade; leitor de tela real e zoom continuam fora desta
rodada. Os fluxos permanecem demonstrações estáticas em memória, sem gravação nem leitura de banco.

Limpeza: servidor F1b da porta 8822 encerrado, contextos de navegador próprios fechados e
`docs/design/drafts/tmp-f1b/` removida. Nenhum recurso temporário desta correção permaneceu;
recursos e arquivos preexistentes de outros trabalhos foram preservados.

