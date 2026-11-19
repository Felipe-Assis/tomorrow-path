# Crítica D1b — TomorrowPath

Entregues seis HTML e doze PNGs: fechamento, importação e semana, em desktop e celular, nos temas Dia e Noite.
Os seis fluxos demonstrativos passaram nos testes; nenhuma chamada externa ou erro de console nas doze aberturas finais.
O fechamento preserva parcelas antigas, IOF separado e pagamento de fatura como transferência.
As versões de celular têm navegação inferior e alvos de toque de pelo menos 44 px, incluindo o rótulo dos checkboxes.
Houve captura, crítica e correção em cada tela, registradas abaixo.
São estudos de interface com dados fictícios e estado temporário: não leem arquivos nem gravam dados.

## Arquivos

Servir a raiz por HTTP. Cada HTML carrega as três folhas de estilo do kit e o símbolo por caminho relativo; `?theme=dark` abre a Noite. Não há dependências novas.

| Tela | HTML | PNG Dia / Noite | Captura |
|---|---|---|---|
| Fechamento | [mes-fechamento.html](mes-fechamento.html) | [Dia](mes-fechamento.png) · [Noite](mes-fechamento-noite.png) | 1440 × 900 |
| Importação | [mes-importacao.html](mes-importacao.html) | [Dia](mes-importacao.png) · [Noite](mes-importacao-noite.png) | 1440 × 900 |
| Semana | [semana.html](semana.html) | [Dia](semana.png) · [Noite](semana-noite.png) | 1440 × 900 |
| Fechamento celular | [mes-fechamento-celular.html](../v1/mes-fechamento-celular.html) | [Dia](../v1/mes-fechamento-celular.png) · [Noite](../v1/mes-fechamento-celular-noite.png) | 390 × 844 |
| Importação celular | [importacao-celular.html](../v1/importacao-celular.html) | [Dia](../v1/importacao-celular.png) · [Noite](../v1/importacao-celular-noite.png) | 390 × 844 |
| Semana celular | [semana-celular.html](../v1/semana-celular.html) | [Dia](../v1/semana-celular.png) · [Noite](../v1/semana-celular-noite.png) | 390 × 844 |

Os PNGs de celular mostram a primeira dobra; o HTML permite rolar até os detalhes restantes. As ações principais estão acima da navegação inferior. Os links Hoje, Metas, Ano e Salas dependem das entregas dos outros grupos; não alterei seus arquivos.

## Base e decisões

- Fontes locais, lidas em 24/10/2026: contexto comum, brief D1, decisão de direção, plataforma, voz, identidade visual, MASTER, tokens, fontes e kit; brief de produto e arquitetura. O kit foi aberto por HTTP antes do desenho.
- Reuso direto: `.month-sheet`, `.closing`, `.ledger`, `.week`, `.button`, `.field`, `.status-pill` e os símbolos SVG do kit. A folha concentra valores e revisão; as sete janelas mostram horas planejadas, com escala e valores escritos.
- A atualização enviada pelo coordenador foi incorporada: Casa e manutenção R$ 1.123,13, Educação R$ 890,00 e Presentes R$ 600,00. As dez categorias somam R$ 9.870,35.
- R$ 4.312,80 − R$ 1.180,00 = R$ 3.132,80 é o restante da fatura em classificação; não foi rotulado integralmente como compras novas. Compra internacional + IOF = R$ 113,52. A amostra da importação soma R$ 309,42 depois da correção.
- Horas da semana vêm do espécime do kit como complemento ilustrativo, não histórico real. Datas das linhas, nome do arquivo, página e linha do PDF são demonstrativos.
- Celular foi acrescentado após o aviso do coordenador, conforme F-02 a F-05. Não há fila offline nem transmissão real ao PC nestes estudos.
- O coordenador liberou o símbolo atual para as capturas finais. Uma eventual troca posterior do SVG pede recaptura. A placa clara fixa mantém legível a tinta do arquivo também à noite.

## Crítica e iterações

| Tela | Objetivo e o que funciona | Problema na primeira captura | Correção realizada | Limitação restante |
|---|---|---|---|---|
| Fechamento desktop | Conferir exceções e concluir. Mês, valores, lançamentos, limites e ação têm ordem clara. | Página de 1150 px; conclusão abaixo da dobra. Tabela provocava transbordamento a 390 px. | Reduzi espaços sem diminuir as descrições; ação visível em 900 px. Ancorei os labels ocultos às células para não escaparem da rolagem da tabela. | Aprovação conjunta dos quatro lançamentos; não há seleção individual ou ajuste de limites. A fatura ainda aberta exige atenção à data de corte, escrita na confirmação. |
| Importação desktop | Corrigir um dado ilegível antes de gravar. Arquivo, conta, prévia e total têm lugares distintos. | Altura de 1154 px; IOF explicado em duplicidade; link pequeno no caminho de navegação. | Compactei as repetições e o trecho da fatura; erro junto ao campo; total da amostra separado da fatura completa. Removi o link pequeno redundante. | O seletor de arquivo é nativo, mas a prévia é fixa. Não demonstra leitura OFX, mapeamento CSV, duplicatas ou falha de envio. |
| Semana desktop | Rever antes de planejar. Sete janelas, três fases e opção curta tornam o ritual legível. | Altura de 1086 px; espaços grandes afastavam a ação principal. | Compactei blocos; fases são botões reais; avançar move o foco ao título da próxima fase. | Abre em Rever para mostrar o conteúdo; Limpar é acessível pelo primeiro botão. Não há histórico de tarefas feitas nem total semanal de gastos; Restaurantes está identificado como mensal. |
| Fechamento celular | Revisar um lançamento por vez, com valor, contexto e categoria próximos. | Marca com alvo de 30 px; detalhes parcialmente sob a barra inferior. | Marca com alvo de 44 px, espaços menores e reserva de rolagem; quatro lançamentos navegáveis, confirmação e ícones nas três etapas. | Detalhes exigem rolagem e disclosure. A categoria da parcela é sugestão demonstrativa, não regra aprendida. |
| Importação celular | Escolher PDF e conferir a prévia no aparelho. Erro ao lado do campo. | Barra inferior sobrepunha a borda do botão. | Reduzi o cabeçalho e mantive o botão inteiro acima da barra; espaço inferior permite acessar o restante ao rolar. | Não testado em aparelho físico nem com teclado virtual aberto. A implementação enviará ao PC; neste estudo nada é enviado. |
| Semana celular | Revisão curta válida com uma escolha por fase. | Botão sob a navegação; janelas sem horas visíveis. | Compactei espaços e indicação de hoje; reintroduzi horas e escala de 16 h. Três fases e conclusão visíveis acima da barra. | Revisão completa abre o HTML desktop responsivo. Notas extensas e retomada de rascunho não são demonstradas. |

Recomendo preservar a revisão de um lançamento por vez no celular e a tabela no desktop. O próximo teste com Felipe deve conferir se ele entende a diferença entre fechar o mês e a fatura fechar no banco, especialmente antes de 28/10.

## Acessibilidade e verificação

Revisão orientada pelas skills `design:design-critique` e `design:accessibility-review`, encontradas no plugin local `design`, e pelas skills de frontend design. A análise cobre o estudo visual; não equivale a uma certificação WCAG.

| Verificação | Evidência em 24/10/2026 |
|---|---|
| Ambiente | Playwright local e Chromium headless existentes; HTTP em `127.0.0.1:8931`. Nenhuma instalação ou container. |
| Console e rede | 12 aberturas finais, seis telas × dois temas: zero erros, zero avisos, zero respostas HTTP ≥ 400 e zero requisições externas. |
| Fluxos desktop | Importado → revisado → fechado usando Enter; erro de IOF com foco no campo; correção 4,37 → total R$ 309,42 → importar → desfazer; três fases da semana e conclusão da curta. |
| Fluxos celular | Quatro revisões → fechar; erro → corrigir → importar → desfazer; concluir revisão curta. |
| Larguras | 21 verificações: desktop em 1440, 1024, 768, 720 e 390; celular em 390 e 375. Sem transbordamento horizontal do documento após a correção. Tabelas rolam no próprio contêiner. |
| Teclado | Primeiro Tab em “Pular para o conteúdo”; foco com contorno sólido nas seis telas. Controles nativos, sem modal ou armadilha de foco. |
| Alvos | Controles desktop ≥ 32 px; versões de celular ≥ 44 px. Checkboxes incluem o rótulo clicável. |
| Semântica | `lang="pt-BR"`, títulos, main, navegação nomeada, tabelas com cabeçalhos; todos os campos com label; erro associado por `aria-describedby`; respostas com `role="status"`. |
| Limites da auditoria | Reflow a 720 px cobre a largura equivalente ao desktop de 1440 com zoom de 200%; não foi testado zoom real. NVDA e teclado virtual não foram testados. |
| Movimento | Nenhuma animação adicionada. |

### Contrastes medidos

Cores efetivas do navegador, luminância relativa sRGB e `(Lmais clara + 0,05) / (Lmais escura + 0,05)`. Não criei cores novas; são pares usados nas composições adicionais ou conferidos para elas. Texto normal exige 4,5:1; contornos e ícones informativos, 3:1.

| Uso / par | Dia | Noite | Resultado |
|---|---:|---:|---|
| Texto do aviso: `fg` / `surface-2` | 10,62 | 12,32 | Passa |
| Apoio no aviso: `fg-muted` / `surface-2` | 5,67 | 7,10 | Passa |
| Contorno de erro: `danger` / `surface` | 6,29 | 6,66 | Passa |
| Atenção: `status-attention` / `surface-2` | 5,43 | 6,92 | Passa |
| Contorno: `border-strong` / `surface-2` | 4,04 | 3,48 | Passa |
| Foco: `accent` / `surface-2` | 5,86 | 6,74 | Passa |
| Botão: `on-accent` / `accent` | 6,32 | 8,11 | Passa |
| Apoio sobre hover: `fg-muted` / `surface-3` | 4,72 | 6,29 | Passa |

Barras de limite são neutras e acompanhadas de valor, limite e diferença. Estados têm ícone e texto. A borda decorativa suave não identifica nenhum controle sozinha.

## Limites do estudo

- Interações locais e transitórias: recarregar ou trocar de tema reinicia a demonstração. O seletor de arquivo não lê o documento escolhido.
- A correção de IOF aceita o valor do exemplo, 4,37, para que a demonstração não apresente uma soma válida com dados diferentes dos exibidos. O app deverá validar valores reais e preservar a origem.
- A versão curta permite concluir sem preencher tudo; o estudo não torna a revisão menor obrigatoriamente exaustiva.
- Backend, deduplicação, persistência de regras, offline, PWA, envio ao PC e integrações permanecem fora deste brief de design.
- Sem Superdesign, fontes ou imagens remotas, commits, Docker ou alterações nos repositórios irmãos.

## Andamento

- [x] Ler contexto, brief, marca, kit e contratos de dados; abrir o kit por HTTP.
- [x] Desenhar os três HTML desktop usando os componentes existentes.
- [x] Capturar e fazer a primeira iteração das telas desktop.
- [x] Acrescentar três versões para celular, requisito recebido do coordenador.
- [x] Capturar, criticar e corrigir as versões de celular; conferir os dois temas e teclado.
- [x] Registrar evidências e exportar os doze PNGs.
- [x] Limpar temporários, parar o servidor próprio e preparar o relato ao coordenador.

Limpeza: removida somente `docs/design/drafts/tmp/d1b`; servidor próprio da porta 8931 encerrado e porta sem listener. Preservados os recursos preexistentes e arquivos dos outros workers.

TodoWrite não está exposto nesta sessão. Esta lista registra o andamento sem criar arquivos fora da área autorizada.
