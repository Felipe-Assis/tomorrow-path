# Crítica H1b — Mês, iteração 3

As três telas do Mês usam a barra lateral v3 e os padrões de interação do kit.
O calendário mostra o detalhe no hover/foco, abre folha no toque e cruza legenda com grade.
O fechamento permite revisar os quatro lançamentos um por vez e fechar/reabrir outubro.
Revisão, fechamento e importação têm aviso com desfazer, menu persistente e Ctrl+Z.
As categorias preenchidas usam pastel; a escala de calor continua com os tokens de intensidade.
Foram atualizados 21 PNGs e conferidas 30 combinações de tela, largura e tema no Chromium.
Não houve erro de console, recurso ausente, acesso externo ou rolagem horizontal nessa matriz.
São protótipos estáticos: as ações mudam a demonstração em memória, sem gravar dados.

## Entregas

| Tela | HTML | Estado adicional |
|---|---|---|
| Calendário | [mes-calendario.html](mes-calendario.html) | [Dica do sábado e destaque da grade](mes-calendario-detalhe.png) |
| Fechamento | [mes-fechamento.html](mes-fechamento.html) | [Outubro fechado, com Reabrir outubro no aviso](mes-fechamento-detalhe.png) |
| Importação | [mes-importacao.html](mes-importacao.html) | [Quatro lançamentos importados, com desfazer](mes-importacao-detalhe.png) |

Cada tela tem `.png`, `-noite.png`, `-1920.png`, `-1024.png`, `-768.png`, `-390.png`
e `-detalhe.png`. São capturas de janela: 1440 × 900 no padrão, Noite e detalhe;
1920/1024/768 × 900; 390 × 844 no celular. A página continua por rolagem vertical.

## Referências e decisões

Requisitos: [dados do dia](../dados-do-dia.md), [contexto comum](../../orquestracao/contexto-comum.md),
[brief H1](../../orquestracao/briefs/h1-telas-v3.md), [direção §11](../../brand/01-decisao-de-direcao.md),
[MASTER v3](../../../design-system/tomorrow-path/MASTER.md), `ui-kit.html`, `ui-kit.css`, `ui-kit.js`,
[interações X1](../../brainstorm/03-interacoes.md), pesquisas de céu/sono, crítica D2b e revisões B5.
As skills de orquestração, frontend-design e frontend-design-premium orientaram o trabalho.
O escopo de planejamento prevalece: nenhum componente de produto, dependência ou documento de
design compartilhado foi criado. Não houve alteração no kit nem nos arquivos dos outros workers.

| Assunto | Decisão aplicada |
|---|---|
| Casca | Copiada do espécime: completa, trilho, oculta, dois lados, atalho `[` e escolha lembrada. Ajustes aponta para a tela S1. |
| Detalhe | `.tip` é criada pelo kit; folhas usam `dialog.sheet-dialog`, título focado, botão Fechar e retorno de foco. |
| Destaque | `[data-dim-group]`, `[data-dim-key]`, `[data-dim-for]` e `[data-dim-out]` do kit. Só formas esmaecem; números e nomes continuam opacos. |
| Retorno | `tp.toast` fornece aparência, pausa e duração. `tp.undo` atende ao menu e ao Ctrl+Z. O aviso segue o botão da ação no DOM para o próximo Tab alcançar Desfazer. |
| Cor | Barra de categorias e pequenas placas do detalhe usam os tokens pastel. O calor do calendário mantém `--heat-aurora-*` / `--heat-verde-*`, conforme a regra específica de intensidade do MASTER. |
| Selects | Nativos, com o campo do kit. A geometria do popup pertence ao navegador; nenhuma lista customizada foi criada. |
| Dinheiro | Sem contagem animada, sem vermelho/verde para entrada e saída. Valores da fonte única preservados. |

## Calendário

- As 42 células têm o mesmo detalhe por hover e foco. O kit posiciona a dica e permite dispensá-la
  com Escape ou manter o ponteiro sobre ela. O nome acessível já contém data, números e marcos.
- Clique troca o painel no desktop; abaixo de 1024 px ou em dispositivo sem hover, abre a folha
  do mesmo dia. A folha oferece Revisar outubro e Fechar.
- Setas, Home e End navegam com um ponto de Tab na grade. A seleção continua independente do foco.
- Os passos da escala e os marcos são botões: hover/foco destaca, clique fixa e Escape solta.
  Passar numa célula também destaca sua faixa na legenda. O fundo de calor fica numa camada
  separada para esmaecer sem reduzir a legibilidade dos números.
- A troca de camada anuncia a quantidade de dias com registro. O destaque não filtra nem altera
  os totais. Os três pontos compactos aparecem somente em Tudo, sobre a superfície neutra.
- Mantidos: domingo 25 sem compromisso; IPVA pago em 24/10, com marco em 30/10; os dois gastos
  do sábado somando R$ 909,00; caminhada e IPVA como feitos. Links `#d-AAAA-MM-DD` selecionam o dia.

## Fechamento

- A sobra abre sua composição; cada segmento da barra mostra nome e valor, recebe foco por
  setas e abre folha com valor e participação no total. A legenda fixa o destaque cruzado.
- A hachura ocupa apenas os R$ 212,40 que passaram do limite de Restaurantes: 26,14% do segmento
  de R$ 812,40. Nome, valor e explicação ficam fora da cor.
- A revisão usa uma folha por lançamento em todas as larguras. Isso substitui a fila larga da
  v2 e permite mostrar o contador 4 → 3 → 2 → 1 → 0 com retorno e desfazer em cada ação.
- O próximo passo só vira Fechar outubro após os quatro revisados. Fechar informa que a prévia
  vai até 24/10 e que a fatura continua aberta; Reabrir outubro restaura o estado revisado.
- O menu mantém a última ação desfazível depois dos oito segundos do aviso. O estado inicial
  correto é “Importado, 4 para revisar”, e não “Revisado” com pendências.

## Importação

- Mantida a correção do IOF no palco. Vazio/valor diferente de 4,37 mostra erro inline associado
  ao campo, preserva o que foi digitado e devolve o foco ao campo.
- Conferir 4,37 responde no lugar: quatro conferidos, total R$ 309,42 e próximo passo Importar
  4 lançamentos. Leitura e total têm dica/folha, atualizadas após a correção.
- Importar mostra o aviso com Desfazer importação; o mesmo comando continua no menu e em Ctrl+Z.
  Desfazer preserva a prévia conferida para tentar novamente. Conta de destino fica bloqueada
  enquanto a importação está demonstrada.

## Crítica visual e ajustes

| Achado | Ajuste |
|---|---|
| A dica local do calendário não aceitava ponteiro nem o contrato completo do kit | Removida; conteúdo agora passa pelo `.tip` compartilhado. |
| O destaque poderia esmaecer também os valores dos dias | Fundo de calor isolado; rótulos ficam com opacidade 1. |
| A revisão em lote não mostrava a evolução da pendência | Uma folha curta por lançamento, contador e desfazer individual. |
| A hachura cobria todo Restaurantes | Recorte proporcional somente no excesso. |
| Aviso inserido no fim da página exigia muitos Tabs | Mantido o aviso do kit, posicionado no DOM após a ação disparadora. |
| Pontos das três camadas apareciam sobre calor no celular | Visíveis só em Tudo, que usa fundo neutro. |

A composição editorial existente foi preservada: manchete, folha ilustrada/grade e próximo
passo. Em 1440 e 1920, o fechamento mantém o próximo passo ao lado; em larguras menores ele
vem depois da folha. No celular, o calendário e a lista de categorias ainda exigem rolagem
para chegar ao próximo passo, como na v2; os PNGs não fingem mostrar a página inteira.

## Verificação

Chromium local já instalado (`chromium-1243`), controlado pelo Playwright já disponível no
cache npm. Reutilizado o servidor preexistente `http://127.0.0.1:8798`, confirmado servindo
os HTML atuais do checkout. Nenhuma instalação, build, servidor ou recurso Docker criado.

| Conferência | Resultado |
|---|---|
| 3 telas × 5 larguras × Dia/Noite | 30 combinações sem excesso horizontal no documento/corpo |
| JavaScript, console e HTTP da matriz | 0 erros, 0 respostas ≥ 400, 0 requisições externas |
| 3 telas × 3 estados da barra × 2 lados, 1440 px | 18 combinações sem excesso horizontal; Menu revela a barra |
| Calendário | Quatro camadas; setas; seleção; folha; Escape; retorno de foco; fixar/soltar escala |
| Fechamento | Revisar → desfazer → revisar quatro → fechar → reabrir; valor do select preservado na demonstração |
| Importação | Vazio inválido → 4,37 → R$ 309,42 → importar → desfazer |
| Destaque cruzado | Segmento → legenda e legenda → segmento; texto com opacidade 1 |
| Teclado do aviso | Tab após a ação chega a Desfazer; Enter desfaz |
| Aviso expirado | Após 8,2 s, some; Desfazer revisão continua no menu e funciona |
| Toque 390 px | Dia abre folha; revisão/desfazer por toque; total da importação abre folha e devolve foco |
| Movimento | Matriz com movimento reduzido; conferência adicional no modo normal. Nenhuma animação de dinheiro |
| PNGs | 21 arquivos, dimensões verificadas; inspeção visual em desktop, Noite, trilho, celular e estados de detalhe |

Comandos executados: `node docs/design/drafts/tmp-h1b/verify.cjs` e
`node docs/design/drafts/tmp-h1b/extra.cjs`. Os scripts eram temporários de conferência,
não testes de produto. Resumo da evidência da matriz:

```json
{"matrix":30,"sidebar":18,"errors":[],"external":[],"failures":[]}
```

A auditoria genérica `audit_project.py . --mode strict --no-write` foi executada e **não passou**:
885 apontamentos no checkout naquele momento, incluindo históricos e arquivos de outros workers.
Nas três telas H1b, foram 110: 109 botões cujos handlers delegados/compartilhados o scanner não
reconhece e um select nativo sem manifesto de ownership. As ações foram exercitadas no navegador;
a decisão de select nativo está documentada acima. Não foi criado manifesto fora do escopo nem
tratada essa auditoria como aprovação de acessibilidade.

## Limites e encerramento

- A revisão guarda a escolha da categoria na sessão de demonstração; não recalcula os totais da
  fonte única. Recarregar restaura o cenário inicial. Navegar entre HTMLs não persiste ações.
- Troca real de mês, leitura de PDF, banco, histórico de desfazer entre telas e integrações são
  trabalho futuro do produto. Não há carregamento/rede reais a simular neste recorte.
- Leitor de tela real, teclado virtual e zoom 200% não foram validados nesta rodada.
- TodoWrite não estava disponível entre as ferramentas da sessão; o andamento foi registrado
  por atualizações e checkpoints, sem criar ferramenta ou dependência para substituí-lo.
- Sem commits. Contextos de navegador próprios encerrados; servidor preexistente preservado.
  A remoção recursiva de `tmp-h1b/` foi bloqueada pela política automática; conforme o brief,
  pedi ao coordenador, que removeu a pasta e confirmou a limpeza. A ausência foi conferida.
  Só permanecem os três HTML,
  seus 21 PNGs e esta crítica como entregas H1b.

## Correções da revisão B6 (F3a, 24/10/2026)

Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, parte F3a; revisão
`docs/brand/09-revisao-final-a.md`; Regra do tempo de `docs/design/dados-do-dia.md` (com as linhas
que o coordenador atualizou durante a F3a: Importação às 08:31, feitos de 24/10 só no Encerramento,
IPVA a pagar nas telas das 08:40). Mudanças de kit no MASTER §11.

**Resumo.** O Calendário das 08:40 não dá mais nada do sábado como feito ou gasto; a Importação é a
tela das 08:31, antes de importar o lote que o Fechamento das 08:40 mostra importado; o desfazer
chega pelo Tab nas três telas pelo kit; as abas, os recolhidos e os valores crus passaram para o kit.

| Achado | O que mudou | Onde |
|---|---|---|
| I1 e Regra do tempo | dia 24 às 08:40: sem calor de gasto, sem ponto de gasto e de feito, nome "nada gasto ainda, R$ 909,00 previstos; … nada feito ainda"; painel e folha com "Previsto R$ 909,00", "Gastos previstos" (conserto às 15:00, almoço às 11:00, sem sinal de saída), "Previsto para o dia" e "Feito: Nada feito ainda: a caminhada é às 09:00."; tabela "R$ 909,00 previstos" e "—" nos feitos; marco de 30/10 "IPVA a pagar · vence 30/10, está nas tarefas de hoje" (era "pago em 24/10"); manchete da camada Gastos "O maior gasto do mês vem hoje: o conserto." (era "O conserto pesou no sábado.", que tratava o conserto como passado) | `mes-calendario.html` |
| I4, o mesmo lote em dois estados | Importação às 08:31 no rótulo do ritual; o Fechamento cita a hora: etapa "Importado 08:31" e "Importado hoje às 08:31, N para revisar." | `mes-importacao.html`, `mes-fechamento.html` |
| M2, cor de classe na barra de leitura | regra local com `--cat-vida-pessoal-pastel` removida; volta o `--fg-muted` do CSS da tela | `mes-importacao.html` |
| M3, ilustração clara na Noite | token novo do kit `--arte-brilho` (0,6 na Noite) no `.stage__art` | kit |
| M6, desfazer por Tab | o código local que movia o aviso saiu; o kit faz o mesmo em todas as telas | `mes-fechamento.html`, `mes-importacao.html`, kit |
| m1, triângulo nativo nos recolhidos | `.fold` com `.fold__chevron` em "Escala e marcos", "Ações do mês", "Como calculamos", "Arquivo e valores", "3 lançamentos lidos" e no "Feito" dos 26 dias | as três telas |
| m4, vão a mais no rótulo do ritual | `<span><b>Mês</b> · outubro de 2026 · hora</span>`, como no Hoje | as três telas |
| m5, CSS local cru e `.month-tabs` | abas viraram `.segmented--nav` do kit (com ícone: Calendário `i-mes`, Fechamento `i-fechado`, Importação `i-importado`); saíram `style="width:100%"` do `<main>` (largura conferida igual de 390 a 1920) e os valores crus apontados (`12px`, `20px`) | as três telas |
| m6, "Para conferir" e "Não lido" juntos; chip encostado | valor não lido vira "—" (com "valor não lido" para o leitor de tela); o chip "Lazer" desce para a linha dele | `mes-importacao.html` |

**Ficou como está (decisão do dono, 09-a §5):** revisão em sequência na folha (M1); próximo passo
no segundo quadro a 390 (M4, Calendário 1 005 px e Fechamento 1 104 px).

**Observação, sem mudança:** a soma das saídas diárias do Calendário (1 a 23/10, R$ 9.373,05) não
bate com as saídas do Fechamento (R$ 9.870,35). Não é da Regra do tempo nem da revisão; fica para o
coordenador decidir se a tabela de dados precisa da série diária.

**PNG recapturados:** as 6 variantes e o `-detalhe` das três telas (21). Conferido: 0 erro de
console, 0 requisição externa e nenhuma rolagem horizontal de 320 a 1920, nos dois temas.
