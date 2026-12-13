# 07 — Iconografia do TomorrowPath

115 arquivos desenhados à mão: 112 conceitos e 3 variantes compactas, com grade de 24 × 24 e traço de 2 px (25 entraram na K4, §11; `clima-noite` na P3, §12; 12 categorias em 13/12, §13).
O conjunto usa horizonte, folha, percurso e porta em arco, seguindo a identidade existente.
Todos têm contorno monocromático, sem preenchimento nem cor fixa no SVG; categorias usam chips coloridos.
O [catálogo](../../assets/icons/catalogo.html) compara 16, 20, 24 e 32 px no Dia e na Noite; a seção I2b inclui 12 e 14 px.
A [captura completa](../../assets/icons/catalogo.png) registra a revisão visual em navegador local.
Lucide continua sendo a primeira escolha para ações genéricas na futura implementação.
Os desenhos próprios ficam para conceitos da marca ou distinções que precisam ser preservadas.
Ícone acompanha nome: nenhum desses sinais substitui texto, valor, data ou estado.
Esta pasta é a fonte dos ícones próprios: desde a revisão B3a o ui-kit usa estes desenhos (§7).

## 1. Direção adotada

**Recomendação I1, 24/10/2026:** usar uma família quieta de contornos. A repetição do horizonte
liga Hoje ao encerramento do dia; a porta em arco liga Salas aos dois estados de disponibilidade;
o percurso liga Metas à decisão de encerrar uma meta. O símbolo oficial continua em
`assets/brand/`: nenhum ícone desta pasta o substitui.

As decisões de marca e os termos vieram de [direção](01-decisao-de-direcao.md),
[identidade visual, seção 5](03-identidade-visual.md), [voz e tom](02-voz-e-tom.md),
[tokens](../../design-system/tomorrow-path/tokens.css) e da grade do
[ui-kit](../../design-system/tomorrow-path/ui-kit.html), lidos em 24/10/2026.
São referências internas verificadas nesta tarefa. As escolhas de metáfora abaixo são
propostas de desenho, não resultados de pesquisa com pessoas.

O brief já define o meio e a geometria. Considerei apenas Lucide, mas isso deixaria os rituais
e a ideia de caber sem desenho específico; também descartei miniaturas do logo, pois a estrada
em negativo não pertence a esta família de contornos. A combinação recomendada é Lucide nas
ações comuns e os próprios nos conceitos abaixo. Não há nova biblioteca ou dependência instalada.

## 2. Construção e uso

| Regra | Aplicação neste conjunto |
|---|---|
| Grade | `viewBox="0 0 24 24"`; dimensões naturais de 24 × 24. Coordenadas inteiras como ponto de partida; curvas podem usar meios pontos para equilíbrio. |
| Traço | 2 unidades, centralizado; `stroke="currentColor"`. A mesma espessura em todas as formas. |
| Terminações e juntas | `stroke-linecap="round"` e `stroke-linejoin="round"`. Sem pontas cortadas nem junções agudas. |
| Cantos | Retângulos com raio 2; curvas simples nos arcos. Dobras de papel e bandeiras mantêm a junção arredondada do traço. |
| Área óptica | Corpos principais entre 3 e 21; extensões pontuais entre 2 e 22. Com o traço, sobra ao menos 1 unidade até a borda. Centro percebido vale mais que simetria forçada em setas e percursos. |
| Espaço interno | Buscar 2 unidades livres entre elementos independentes. Se um detalhe virar massa a 16 px, afastar ou retirar antes de afinar o traço. Encontros intencionais, como lombada e moldura, formam uma única figura. |
| Preenchimento | `fill="none"` em todos. Pontos pequenos são segmentos curtos de ponta redonda, não uma segunda técnica de preenchimento. A exceção de meio disco do ui-kit não é usada aqui. |
| Redução | Escalar a figura inteira. O traço resulta em aproximadamente 1,33 / 1,67 / 2 / 2,67 px nos tamanhos 16 / 20 / 24 / 32. Não aplicar `non-scaling-stroke` neste conjunto. |
| Tamanho de uso | 20 ou 24 px na navegação; 16 px junto de texto em listas; 32 px em apresentação. A área clicável é independente do tamanho do desenho. |
| Cor | Herdar `--fg`; usar `--fg-muted` apenas em informação secundária com contraste conferido. Não codificar valores hexadecimais nos SVGs. |
| Nomes | Arquivos em minúsculas, sem acento e com hífen. O nome visível preserva pt-BR e nomes próprios, como Reading Room. |

**Referência externa verificada:** o guia oficial Lucide descreve grade de 24 px, traço de
2 px, pontas e juntas arredondadas, margem mínima de 1 px e espaço de 2 px entre elementos.
Fonte: [Lucide — Design language](https://lucide.dev/contribute/icons/design-principles),
acesso em **24/10/2026**. A tabela acima é a aplicação proposta para TomorrowPath; não declara
aprovação destes desenhos pela equipe Lucide.

### Acessibilidade e incorporação futura

- Na navegação, manter nome visível. Em SVG inline decorativo, usar
  `aria-hidden="true" focusable="false"`; o texto fornece o significado.
- Os arquivos individuais têm `<title>` para identificação quando abertos. Se um desenho
  transmitir informação sozinho, dar nome acessível ao elemento e não depender só desse título.
- Um controle só com ícone precisa de nome acessível próprio, foco visível e explicação acessível
  por teclado. Os conceitos novos, como Desistir da meta e Ver se cabe, devem conservar o rótulo.
- Inserir o SVG inline para herdar a cor do texto. Um arquivo aberto por `<img>` não herda
  `currentColor` do documento pai; não usar filtros CSS para improvisar a cor no tema escuro.
- Estados sempre têm texto: “Importado”, “Revisado”, “Fechado”. Entrada e saída usam também
  sinal `+`/`−`. Não desenhar variantes de estado somente mudando a cor.

## 3. Quando usar Lucide ou desenho próprio

| Situação | Escolha recomendada |
|---|---|
| Buscar, somar, editar, excluir, expandir, voltar, ajustes | Lucide. Não ampliar esta pasta para duplicar o vocabulário comum. |
| Relógio, pausa, livro, controle, bandeira, transferência e seta de retorno | Na implementação, procurar primeiro o equivalente Lucide. Os espécimes manuais deste catálogo permitem avaliar o conjunto sem instalar dependências. Escolher uma origem por conceito e usá-la em todas as telas. |
| Hoje, Semana, Ano, Encerramento do dia, Metas, Salas e estados das salas | Preferir os próprios: preservam a relação entre horizonte, almanaque, percurso e arco. |
| Capacidade e folga, Desistir da meta, Ver se cabe | Preferir os próprios com texto: representam decisões específicas do TomorrowPath. |
| Fatura, parcela, moeda, regra, importação e estados do fechamento | Manter as distinções desta prancha. Um equivalente Lucide pode entrar se preservar o significado e passar na comparação a 16 px. |

Não afirmo que esses conceitos inexistem na Lucide: a decisão é de adequação ao conjunto.
Não misturar preenchidos, contornos de outra espessura ou uma segunda família de ícones.
Todos os arquivos desta entrega foram compostos manualmente; não foi baixado um pacote de ícones.

## 4. Inventário I1: 34 desenhos preservados

### Rituais — 5

| Arquivo em `assets/icons/` | Nome e significado | Desenho / cuidado |
|---|---|---|
| `hoje.svg` | Hoje — abrir o dia e ver o tempo livre. | Sol baixo separado do horizonte; não é alternador de tema. |
| `semana.svg` | Semana — revisar a semana. | Três vãos em sequência; abreviação visual, não contagem de dias. Na tela, a semana continua tendo sete dias. |
| `mes.svg` | Mês — folha do mês e seu fechamento. | Folha presa no topo, com uma marca interna; sem miniatura de 31 números. |
| `ano.svg` | Ano — almanaque anual. | Volume com lombada; distinto do livro aberto de Reading Room. |
| `encerramento-do-dia.svg` | Encerramento do dia — rever o que ficou aberto. | Lua sobre o horizonte; ação “Encerrar o dia”, nunca “Fechar o dia”. |

### Áreas — 4

| Arquivo | Nome e significado | Desenho / cuidado |
|---|---|---|
| `dinheiro.svg` | Dinheiro — lançamentos, faturas e limites. | Folha de registro; sem cifrão. |
| `tempo.svg` | Tempo — agenda, tarefas e hábitos. | Relógio neutro; não indica urgência. |
| `metas.svg` | Metas — percursos e próximos marcos. | Percurso numa curva só, subindo da base até o pé da bandeira; sem forma de "S" e sem pino de mapa. |
| `salas.svg` | Salas — escolher Reading Room ou Gaming Room. | Vão em arco, sem folha de porta; não usar como símbolo da marca. |

### Dinheiro — 8

| Arquivo | Nome e significado | Desenho / cuidado |
|---|---|---|
| `fatura.svg` | Fatura — documento mensal do cartão. | Folha com base recortada; não chamar de extrato. |
| `parcela.svg` | Parcela — parte de uma compra. | Cartão com três partes; o desenho não informa quantidade. Mostrar “2 de 3” ou “2/3”. |
| `transferencia.svg` | Transferência — entre contas próprias. | Duas setas em sentidos opostos; não contar como entrada ou saída. |
| `estorno.svg` | Estorno — valor que volta na fatura. | Seta de retorno; significado financeiro vem do rótulo. |
| `compra-internacional.svg` | Compra internacional — moeda original e conversão. | Moeda com duas meias setas opostas; sem símbolo monetário de um país. Mostrar moeda, conversão e IOF em texto. |
| `importar-arquivo.svg` | Importar arquivo — escolher e ler arquivo. | Seta entrando na folha; não sugere conexão com o banco. |
| `regra-de-categoria.svg` | Regra de categoria — condição associada a uma categoria. | Linhas de descrição chegando a uma etiqueta. O rótulo da ação pode ser “Criar regra”. |
| `limite.svg` | Limite — valor definido para uma categoria. | Medida com um término e uma barreira; sempre junto do valor. |

### Tempo e metas — 8

| Arquivo | Nome e significado | Desenho / cuidado |
|---|---|---|
| `capacidade-folga.svg` | Capacidade e folga — tempo planejado e espaço livre. | Recipiente aberto com trecho ocupado; não é gráfico quantitativo. Mostrar horas e folga. |
| `habito.svg` | Hábito — atividade recorrente. | Ciclo aberto em duas setas; não promete repetição automática. |
| `forca-do-habito.svg` | Força do hábito — constância acumulada. | Três apoios de alturas diferentes; símbolo fixo, não contador nem escala de pontuação. |
| `pausar.svg` | Pausar — interrupção temporária. | Duas barras dentro de círculo; mantém histórico. |
| `desistir-sem-culpa.svg` | Desistir da meta — encerrar preservando o feito. | A mesma curva de Metas termina antes de uma barra vertical curta, sem bandeira; sem X, lixeira ou bandeira caída. Estado textual: “Encerrada”. |
| `marco.svg` | Marco — etapa concreta do percurso. | Uma bandeira; sem troféu ou ranking. |
| `ritmo.svg` | Ritmo — cadência do plano. | Onda suave; não é batimento, nota ou urgência. A medida vem em texto. |
| `ver-se-cabe.svg` | Ver se cabe — comparar custo com horas e reais livres. | Bloco entre dois limites, com respiro; não afirma que já cabe. |

### Salas — 4

| Arquivo | Nome e significado | Desenho / cuidado |
|---|---|---|
| `sala-aberta.svg` | Sala aberta — disponível para consulta. | Folha de porta girada dentro do arco; não confirma atualização do dado. |
| `sala-fechada.svg` | Sala fechada — indisponível no momento. | Arco fechado na base com maçaneta; mostrar a data da última consulta. Não usar cadeado: não significa bloqueio de acesso. |
| `reading-room.svg` | Reading Room — livros. | Livro aberto; identificador de sala, não substituto do logo dela. |
| `gaming-room.svg` | Gaming Room — jogos. | Controle; identificador de sala, não substituto do logo dela. |

### Estados — 5

| Arquivo | Nome e significado | Desenho / cuidado |
|---|---|---|
| `importado.svg` | Importado — arquivo recebido. | Seta sobre bandeja; não indica revisão concluída. |
| `revisado.svg` | Revisado — revisão registrada. | Folha com visto; ainda não é mês fechado. |
| `fechado.svg` | Fechado — mês fechado. | Folha do mês com visto; distinto de sala fechada. |
| `sem-conexao-com-pc.svg` | Sem conexão com o PC — celular não alcança o PC. | Monitor com diagonal; não afirma ausência de internet. |
| `guardado-no-celular.svg` | Guardado no celular — registro salvo localmente. | Celular com visto externo; não confirma recebimento pelo PC nem cópia de segurança. |

## 5. Ícones que não devem existir

- Cifrão verde, saída vermelha e ganho dourado. O verde pertence à marca; dinheiro não ganha
  semântica por cor. Os montantes e seus sinais explicam a operação.
- Chama de sequência, medalha de produtividade, troféu de hábito, corrente quebrada ou
  caveira de tarefa atrasada. Constância não é competição; pausas não apagam o histórico.
- Lixeira, X de erro, rosto triste ou bandeira caída para desistir. Desistir da meta é uma
  escolha e conserva o feito; excluir é outra operação.
- Cadeado para sala fechada. Disponibilidade não é permissão.
- Nuvem com visto para “Guardado no celular”, ou raio de conexão para “Importado”. Esses
  desenhos fariam promessas de envio ou sincronização que o estado não dá.
- Pino de GPS como Metas, bússola genérica como marca, miniaturas do logo em toda navegação.
- Cor fixa de sala embutida no livro ou controle. Identificadores de cor, quando usados nas
  telas futuras, ficam na borda do arco e nunca são a única diferença.
- Ícone de força que perde barras após um dia sem uso. O arquivo é fixo; não é um medidor.
- Emojis, números minúsculos de calendário ou letras “R$” dentro do desenho a 16 px.

## 6. Catálogo e verificação

O HTML é um espécime estático com desenhos inline, sem requisições externas. As fontes e
`../../design-system/tomorrow-path/tokens.css` são locais. O único JavaScript cuida dos temas:
`?theme=dark` muda a página, e as declarações `:root` e `:root[data-theme="dark"]` da folha oficial
são aplicadas às placas Dia e Noite. Isso mantém a comparação lado a lado sem copiar valores
hexadecimais nem alterar os tokens compartilhados. Abra por servidor HTTP local para que a
leitura da folha de estilos pela CSSOM funcione; não usar `file://` como modo de revisão.

Cada nome abre seu SVG individual. Os novos desenhos aparecem primeiro; o conjunto I1 continua
logo abaixo. As medidas 16 / 20 / 24 / 32 se referem ao desenho, sem contar o respiro do chip.

### Evidência histórica I1, obtida em 24/10/2026

| Verificação executada | Resultado |
|---|---|
| Parse XML de cada arquivo e conferência dos atributos | 34 SVGs válidos; grade, traço, cor e terminação iguais em todos. |
| Varredura de conteúdo SVG | Apenas SVG, título, path, rect e circle; sem estilo, script, cor fixa ou referência externa. |
| Comparação geométrica do HTML com os SVGs | Atributos de todas as formas correspondem aos arquivos individuais. |
| Renderização local | Microsoft Edge headless `156.0.4314.42`, escala de dispositivo 1, servido por HTTP em `127.0.0.1` com porta temporária. |
| Amostras | 34 × 4 tamanhos × 2 temas = 272; dimensões renderizadas conferidas em 16, 20, 24 e 32 px. |
| Rede e execução | 39 requisições locais na carga e checagem dos links; zero requisição externa, resposta HTTP de erro ou exceção JavaScript. |
| Links e teclado | Os 34 SVGs e este documento retornaram HTTP 200. O primeiro link recebeu foco por Tab com contorno visível. |
| Temas | Dia: tinta `#213f38` sobre `#e8eeea`; Noite: tinta `#e3ece7` sobre `#111917`, conferidas no estilo computado. |
| Layout | Sem rolagem horizontal em larguras de 1440, 720 e 390 px. |
| Captura final | Captura I1 originalmente em 1440 × 4231 px; substituída pela captura I2 descrita na seção 8. |
| Revisão a 16 px | Todos os desenhos inspecionados em raster de escala 1 e ampliação de pixels 5×, sem suavização adicional. |

### Ajustes feitos depois de renderizar

| Achado | Ajuste manual |
|---|---|
| Raios de Hoje encostavam no arco do sol a 16 px. | Raios menores e mais afastados; horizonte preservado. |
| A marca interna da moeda parecia uma letra e formava massa. | Troca por duas meias setas simples; moeda e conversão permanecem explícitas no texto. |
| Direcional do controle encostava no contorno esquerdo. | Direcional deslocado para dentro; preservados os dois botões. |
| As placas chamadas Noite herdavam Dia porque o seletor oficial é de raiz. | Mapeamento local dos três tokens, seguido de nova captura e conferência dos estilos computados. |
| Revisão B3a (I5): Metas e Desistir da meta liam como a letra "S" a 16–24 px ("S²" e "S'"). | Metas: `M3 21c5-1 9-3 13-8` + bandeira `M16 13V3h5l-1.5 2.5L21 8h-5`. Desistir: `M3 21c4-1 8-4 12-8` + barra `M19 8v9`. Comparadas com a versão antiga e com a geometria sugerida na revisão a 16, 20, 24 e 32 px, Dia e Noite, ampliação de pixels 3× (Edge headless, escala 1). A sugestão da revisão (`M3 21c6 0 8-4 9-8s3-6 5-6`) ainda lia como "ʃ"; a curva mais aberta lê como rampa até a bandeira. |

**Limite da avaliação:** a leitura das silhuetas foi conferida por inspeção visual, não por teste
de reconhecimento com Felipe. Em 16 px, Metas, Desistir da meta, Força do hábito, Ritmo e Ver se
cabe precisam especialmente do nome. Metas e Desistir deixaram de ler como "S" (revisão B3a),
mas a 16 px Desistir fica leve, na metade de baixo da grade: o rótulo continua obrigatório. Salas e Sala fechada compartilham a moldura; a maçaneta
é um detalhe pequeno, então o texto de disponibilidade é obrigatório. Não é necessário mudar
o SVG conforme o tamanho para os usos com rótulo desta prancha.

A leitura das referências, a produção e a verificação foram concluídas. Os scripts de desenho
e inspeção, as imagens auxiliares e o perfil isolado do navegador foram removidos de
`assets/icons/tmp/` na entrega; o servidor e o navegador de teste foram fechados.
Não houve Docker, instalação de dependências, commit ou alteração nos repositórios irmãos.

## 7. Integração com o ui-kit

**Feita na revisão B3a (I6), 24/10/2026.** Esta pasta é a fonte; `03-identidade-visual.md` §5 e o
MASTER apontam para ela. O ui-kit trocou seus desenhos pelos daqui em Hoje, Semana, Mês, **Ano
(volume fechado, não mais o livro aberto)**, Dinheiro, Tempo, **Metas (percurso com bandeira, não
mais a bandeira isolada)**, Salas, Parcela, Estorno, **Compra internacional (moeda com setas, não
mais o globo)**, Importar arquivo, Pausar e Sem conexão com o PC, e ganhou Importado, Revisado e
Fechado para os passos e pílulas do fechamento. O livro aberto fica só para o Reading Room.
Continuam como espécime do kit, para trocar pelo Lucide na implementação: entrada, saída, em
andamento, concluído, atenção e erro. A escolha dos equivalentes Lucide nas ações comuns segue
para a implementação.


## 8. Iteração 2 — categorias e calendário

**Decisão I2, 24/10/2026:** acrescentar 28 desenhos, preservando os 34 da I1. O pedido e o
aceite vêm da [direção, seção 10](01-decisao-de-direcao.md#10-iteração-2-feedback-do-dono-2026-10-24)
e do [brief I2](../orquestracao/briefs/i2-icones-categorias.md), lidos nesta data.
As metáforas são propostas de desenho. A inspeção comprova geometria e renderização;
o reconhecimento por Felipe ainda não foi testado.

### Inventário novo: 10 + 8 + 7 + 3

Os prefixos deixam claro o contexto: `categoria-` identifica gastos; `classe-` identifica áreas
da vida; `calendario-` identifica camadas ou marcos; `modo-` identifica uma visão situacional.
Os dois primeiros grupos recebem cor categórica. Os dois últimos permanecem neutros.
Todos os arquivos abaixo ficam em `assets/icons/`.

#### Categorias de gasto

| Arquivo | Nome e significado | Token de cor |
|---|---|---|
| `categoria-moradia.svg` | **Moradia:** Aluguel, condomínio e despesas de moradia; telhado com porta. | `--cat-moradia` |
| `categoria-mercado.svg` | **Mercado:** Compras de alimentos; cesta aberta com alças. | `--cat-mercado` |
| `categoria-restaurantes.svg` | **Restaurantes:** Refeições fora de casa; garfo e faca. | `--cat-restaurantes` |
| `categoria-transporte.svg` | **Transporte:** Deslocamentos; veículo visto de frente. | `--cat-transporte` |
| `categoria-assinaturas.svg` | **Assinaturas:** Serviços recorrentes; cartões sobrepostos. Não indica renovação automática. | `--cat-assinaturas` |
| `categoria-lazer.svg` | **Lazer:** Passeios e entretenimento; ingresso com recortes laterais. | `--cat-lazer` |
| `categoria-saude.svg` | **Saúde:** Gastos de cuidado; maleta com cruz. | `--cat-saude` |
| `categoria-casa-manutencao.svg` | **Casa e manutenção:** Reparos e conservação; chave de boca. | `--cat-casa-manutencao` |
| `categoria-educacao.svg` | **Educação:** Cursos e materiais; capelo. | `--cat-educacao` |
| `categoria-presentes.svg` | **Presentes:** Compras para presentear; caixa com laço. | `--cat-presentes` |

#### Áreas da vida

| Arquivo | Nome e significado | Token de cor |
|---|---|---|
| `classe-trabalho.svg` | **Trabalho:** Tarefas profissionais; pasta com alça. | `--cat-vida-trabalho` |
| `classe-casa.svg` | **Casa:** Rotina doméstica; luminária de mesa. Diferente de reparos. | `--cat-vida-casa` |
| `classe-pessoal.svg` | **Pessoal:** Compromissos e cuidado consigo; pessoa. | `--cat-vida-pessoal` |
| `classe-saude.svg` | **Saúde:** Atividades de cuidado; coração simples, sem placar. | `--cat-vida-saude` |
| `classe-estudo.svg` | **Estudo:** Ler, praticar e aprender; lápis. | `--cat-vida-estudo` |
| `classe-dinheiro.svg` | **Dinheiro:** Organizar as finanças; carteira. Não representa entrada. | `--cat-vida-dinheiro` |
| `classe-hobbies.svg` | **Hobbies:** Projetos por interesse; pincel e ponta com tinta. | `--cat-vida-hobbies` |
| `classe-familia.svg` | **Família:** Tempo e tarefas com pessoas próximas; duas pessoas. | `--cat-vida-familia` |

#### Calendário: camadas e marcos

| Arquivo | Nome e significado | Token de cor |
|---|---|---|
| `calendario-gasto.svg` | **Gasto:** Camada de gastos; moeda com sinal de menos. Mostrar também valor com −. | `--fg` |
| `calendario-evento.svg` | **Evento:** Compromisso com horário; folha com bloco único. | `--fg` |
| `calendario-feito.svg` | **Feito:** Atividade concluída; visto solto. Não é revisão financeira. | `--fg` |
| `calendario-habito.svg` | **Hábito:** Ocorrência de hábito no dia; três marcas de cadência sob um arco aberto. Sem sequência perfeita. | `--fg` |
| `calendario-vencimento.svg` | **Vencimento:** Data de pagar; relógio junto da folha. Não afirma atraso. | `--fg` |
| `calendario-fatura-fecha.svg` | **Fatura fecha:** Fim do período de compras; cartão e barra de término. Não significa pago. | `--fg` |
| `calendario-salario-entrada.svg` | **Salário / entrada:** Recurso recebido; moeda com sinal de mais. Usar a mesma tinta de Gasto e valor com +. | `--fg` |

#### Modos situacionais

| Arquivo | Nome e significado | Token de cor |
|---|---|---|
| `modo-viagem.svg` | **Viagem:** Organizar dias fora; mala com alça. | `--fg` |
| `modo-mes-pesado.svg` | **Mês pesado:** Mês com muitos compromissos; folha com dois blocos, sem alarme. | `--fg` |
| `modo-revisao-domingo.svg` | **Revisão de domingo:** Pausa para olhar a semana; xícara sobre a linha de horizonte. | `--fg` |

### Cor e incorporação

- O catálogo usa os aliases oficiais C3, com `--cat-<nome>` no ícone e `--cat-<nome>-wash`
  no fundo. As classes usam `--cat-vida-<nome>` e seu `-wash`. Não há cores provisórias.
- O nome do chip usa `--fg`, inclusive na Noite. A tinta categórica foi medida como elemento
  gráfico (mínimo 3:1); não é apropriada automaticamente para texto pequeno (mínimo 4,5:1).
- Cor cheia com ícone claro não foi adotada neste catálogo. Se essa variante for criada,
  medir novamente o par específico em cada tema; não inverter o chip por suposição.
- No calendário, a categoria de uma compra e a camada Gasto são conceitos distintos. Usar
  `categoria-mercado.svg` junto de “Mercado” no detalhe; `calendario-gasto.svg` junto de
  “Gastos” na legenda. Sinal e valor continuam visíveis.
- Gasto e Salário / entrada usam a mesma tinta neutra, com − e + dentro da moeda. O rótulo
  informa se é salário ou outra entrada; o desenho não identifica a origem do dinheiro.
- `habito.svg` continua sendo o conceito geral de hábito na I1. `calendario-habito.svg`
  representa sua ocorrência no calendário; os três traços são fixos, nunca uma contagem.
- `calendario-fatura-fecha.svg` não significa pago, revisado ou mês fechado. Não trocar pelos
  ícones I1 `fechado.svg` e `revisado.svg`. Mostrar “Fatura fecha” e a data.
- Casa, Casa e manutenção e Moradia conservam desenhos diferentes mesmo quando compartilham
  uma família de cor. Área Dinheiro (`dinheiro.svg`) e classe Dinheiro (`classe-dinheiro.svg`)
  também têm contextos diferentes: navegação e classificação de tarefas, respectivamente.
- Em grade compacta de celular, usar o ícone a 16 px; para os três marcos de 12–14 px, usar as variantes da seção 9. Manter legenda e nome acessível; mostrar o
  nome completo no detalhe do dia. Um ícone de 16 px não define um alvo de toque de 16 px.

### Revisão e limites a 16 px

A prancha usa Newsreader nos títulos, Inter nos nomes e o fundo bruma já adotado. A assinatura
visual são os pares Dia / Noite: a mesma forma atravessa duas superfícies, com as cores C3.
Mantive os tamanhos reais lado a lado para tornar visível quando um detalhe fica pequeno.

Na primeira revisão, o rótulo do chip herdava a tinta categórica: vários pares serviam ao ícone,
mas não ao texto pequeno. O rótulo passou a `--fg` antes da captura entregue. Também troquei os
nomes provisórios de tokens pelos aliases oficiais `--cat-vida-*` e `--cat-casa-manutencao`.
A segunda revisão conferiu o raster a 16 px e os chips em 16 / 20 / 24 / 32 px.

Moradia, Mercado, Restaurantes, Transporte, Coração e Feito têm contornos diretos. Assinaturas
depende do empilhamento; Hobbies depende da ponta do pincel; Família perde a diferença de tamanho
entre as pessoas na leitura rápida. Hábito no calendário e Revisão de domingo são metáforas
menos universais e exigem nome. Evento e Mês pesado compartilham a folha, mas têm um bloco e
duas linhas, respectivamente; o rótulo deve confirmar a distinção. Esses limites não pedem uma
variante mais detalhada a 16 px: pedem texto próximo.

### Evidência I2, 24/10/2026

Verificação por script local, sem dependências instaladas: parse XML via Python, comparação
do HTML com cada SVG e navegação via Playwright já disponível, usando Microsoft Edge headless
156.0.4314.42 em escala 1. Servidor HTTP temporário limitado a `127.0.0.1`.

| Verificação | Resultado |
|---|---|
| XML e atributos | 62 SVGs válidos; os 28 novos usam grade 24 × 24, traço 2, `currentColor`, pontas e juntas redondas. |
| Correspondência do catálogo | 532 instâncias inline conferidas contra a geometria dos arquivos: 62 × 4 tamanhos × 2 temas, mais 18 × 2 chips com nome. |
| Novos desenhos | 28: 10 categorias de gasto, 8 classes de tarefa, 7 camadas/marcos e 3 modos. |
| Temas | Página padrão Dia e `?theme=dark`; ambas mantêm placas de comparação Dia e Noite. |
| Larguras | 390, 768, 1024, 1440 e 1920 px em ambos os temas, sem rolagem horizontal. |
| Links | 62 SVGs individuais retornaram HTTP 200. |
| Rede e execução | Zero requisição externa, erro HTTP ou exceção JavaScript. |
| Teclado | Primeiro link alcançado com Tab e foco `solid` visível; links dos desenhos têm altura mínima de 44 px. |
| Contraste dos chips | Ícone/fundo ≥ 3,04:1; texto/fundo ≥ 9,01:1. Valores obtidos das cores computadas no navegador. |
| Captura | `assets/icons/catalogo.png`, 1440 × 8191 px; página completa com os 62 desenhos e as duas placas por desenho. |
| Preservação | Nenhum dos 34 SVGs I1 foi redesenhado; nenhum arquivo de produto foi alterado. |

Contrastes por categoria, com arredondamento a duas casas. As classes reutilizam os mesmos
pares conforme o token da tabela de inventário.

| Categoria | Ícone Dia | Ícone Noite | Texto Dia | Texto Noite |
|---|---:|---:|---:|---:|
| Moradia | 4,46:1 | 3,36:1 | 9,47:1 | 9,98:1 |
| Mercado | 3,78:1 | 3,52:1 | 9,66:1 | 9,81:1 |
| Restaurantes | 3,58:1 | 3,41:1 | 9,65:1 | 10,16:1 |
| Transporte | 3,56:1 | 4,39:1 | 9,71:1 | 9,01:1 |
| Assinaturas | 4,18:1 | 4,04:1 | 9,57:1 | 9,36:1 |
| Lazer | 4,62:1 | 3,04:1 | 9,43:1 | 10,46:1 |
| Saúde | 4,14:1 | 3,99:1 | 9,56:1 | 9,34:1 |
| Casa e manutenção | 4,62:1 | 3,85:1 | 9,42:1 | 9,69:1 |
| Educação | 5,03:1 | 3,61:1 | 9,40:1 | 9,74:1 |
| Presentes | 3,88:1 | 4,18:1 | 9,61:1 | 9,28:1 |

Não foi feito teste de reconhecimento com pessoas nem nova simulação de daltonismo nesta
tarefa: a paleta pertence à C3. O conjunto preserva ícone e nome para que cores próximas não
sejam a única pista. A margem mínima de 3,04:1 em Lazer/Hobbies na Noite é pequena: qualquer
mudança no `wash` exige nova medição.

Os scripts e recortes auxiliares em `assets/icons/tmp/` foram removidos após a revisão.
Servidor e navegador temporários encerrados. Sem Docker, dependências novas ou commits.

## 9. Revisão I2b — marcos compactos do calendário

**24/10/2026.** Atende aos cinco pedidos da tabela I2 em
[Visualizações de Mês e Semana, seção 6](../brainstorm/02a-visualizacoes-mes-e-semana.md#6-o-que-a-c3-cor-e-a-i2-ícones-precisam-prover).
São dois conceitos novos e três variantes: 67 arquivos para 64 conceitos.
O [catálogo, seção I2b](../../assets/icons/catalogo.html#i2b) compara os novos arquivos
em 12, 14, 16 e 24 px, nos dois temas. A captura completa foi atualizada.

| Pedido | Arquivo / decisão | Uso e limite |
|---|---|---|
| Conta fixa / recorrente | `calendario-conta-fixa.svg`: folha com seta de retorno | Distingue recorrência do relógio de vencimento. Não afirma pagamento, atraso nem débito automático. Preferir 16 px ou mais; no celular, nome no detalhe do dia. |
| Feriado | `calendario-feriado.svg`: bandeirola triangular | Diferente da bandeira retangular de Marco. Exibir nome e localidade do feriado; não inferir dia livre. Preferir 16 px ou mais. |
| Fatura fecha, 12–14 px | `calendario-fatura-fecha-compacto.svg` | Retira a marca interna de pagamento e afasta a barra de término. Não significa fatura paga. |
| Vencimento, 12–14 px | `calendario-vencimento-compacto.svg` | Retira a folha e amplia o relógio. Reservado a marcos de vencimento; fora desse contexto pode ser lido como Tempo. |
| Salário / entrada, 12–14 px | `calendario-salario-entrada-compacto.svg` | Encurta o mais para aumentar o espaço até a moeda. Mesma tinta neutra de Gasto; mostrar valor com + e origem no detalhe. |
| Passou do limite | `limite.svg` no fundo `--status-attention` | Mesma geometria; a variante é de apresentação, não outro SVG. Ícone com `--surface`, rótulo e valor fora do fundo em `--fg`. |
| Noite na Semana | Reutilizar a lua `i-lua` do protótipo junto de “Noite” | Rótulo de período sem botão, foco ou ação. Alternador de tema nos ajustes, com nome “Mudar para tema Noite”. A lua isolada é ambígua; a distinção depende de posição, texto e comportamento. |

### Regra de redução

As variantes `-compacto` substituem seus originais apenas nos cantos de dia a 12–14 px.
Mantêm `viewBox` 24 × 24, traço 2, `currentColor`, pontas redondas e `fill="none"`.
O traço escalado mede 1 px a 12 e aproximadamente 1,17 px a 14; não aplicar traço fixo
nem engrossar via CSS. A melhoria vem de retirar detalhes e abrir espaço, não de afinar
a família inteira. A partir de 16 px, usar os originais. Não reduzir os demais ícones
por analogia: conta fixa e feriado aparecem menores no catálogo só para comparação.

Preservar legenda acessível, nome e data no detalhe do dia. O alvo de toque é a célula,
não o pequeno símbolo. Se houver muitos marcos, resumir a quantidade e abrir o detalhe,
sem empilhar vários desenhos no mesmo canto. Conta fixa descreve recorrência;
vencimento descreve data de pagar, mesmo quando os dois pertencem à mesma conta.

### Evidência e limites

- Inspeção visual das amostras reais de 12 e 14 px nos dois temas: cartão/barra, relógio
  e moeda/mais conservam suas partes separadas. Conta fixa tem mais detalhes e fica em 16 px ou mais.
- Fundo de atenção: `--surface` sobre `--status-attention` mediu **5,86:1 no Dia** e
  **7,61:1 na Noite**, calculados a partir do CSS resolvido. O texto permanece fora do fundo.
- XML dos 67 SVGs válido; grade, traço, cor e preenchimento conferidos. As 40 amostras dos cinco novos arquivos correspondem à geometria dos SVGs individuais.
- Catálogo capturado em Edge headless 156.0.4314.42, escala 1, largura 1440 px;
  larguras 390, 768, 1024, 1440 e 1920 verificadas em Dia e Noite sem rolagem horizontal
  e sem erros de JavaScript. Playwright existente, sem instalar dependências.
- Esta é revisão de desenho e renderização; não houve teste de reconhecimento com Felipe.
  Feriado e conta fixa ainda precisam desse aceite, assim como a lua no contexto da Semana.

Sem código de produto, commits ou Docker. Temporários da revisão removidos; servidor
local e navegador de captura encerrados.


## 10. Revisão I2c · Ano e retomada

**24/10/2026.** Dez desenhos para os pedidos da [seção 5, I2, do brainstorm do Ano](../brainstorm/02b-visualizacoes-ano-e-situacionais.md#5-o-que-a-c3-cor-e-a-i2-ícones-precisam-prover). Mantêm grade 24 × 24, traço 2, `currentColor`, ausência de preenchimento e pontas/juntas redondas. O [catálogo I2c](../../assets/icons/catalogo.html#i2c) compara 16, 20, 24 e 32 px no Dia e na Noite.

| Arquivo | Uso e limite |
|---|---|
| `filme.svg` | **Filme / cartaz:** Cartaz com sinal de reprodução; identifica filme, sem afirmar que foi assistido. |
| `livro-terminado.svg` | **Livro terminado:** Volume fechado com visto separado; manter título e data de término. |
| `exportar.svg` | **Exportar:** Seta saindo da folha; informar HTML ou Markdown no rótulo da ação. |
| `ano-caminho.svg` | **Caminho:** Percurso até o horizonte; visão do ano, sem pino de localização. |
| `ano-dias.svg` | **Dias:** Quatro células abertas ao detalhe; símbolo de grade, não contagem de dias. |
| `ano-relogio.svg` | **Relógio do ano:** Círculo com quatro marcas sazonais; não representa horário nem prazo. |
| `ano-prateleira.svg` | **Prateleira:** Volumes sobre apoio; marcos com capas, não biblioteca conectada. |
| `modo-volta.svg` | **Volta:** Janela aberta para retomar; não é voltar à página anterior. |
| `modo-fim-de-ano.svg` | **Fim de ano:** Almanaque e horizonte de encerramento; não significa mês fechado. |
| `modo-prazo-perto.svg` | **Prazo perto:** Percurso se aproximando da barra final; sem alarme ou afirmação de atraso. |

### Visões e distinções

A tabela de pedidos I2 enumera **Caminho, Dias, Relógio e Prateleira**; esses quatro desenhos foram entregues. O resumo do mesmo brainstorm recomenda Almanaque, Dias, Dinheiro e Prateleira, reservando Relógio a dezembro. Se essa recomendação for adotada, usar `ano-caminho.svg` para Almanaque/Caminho e o existente `dinheiro.svg` para Dinheiro; não criar um quinto conceito repetido. `ano.svg` permanece o ritual da navegação.

Livro terminado usa volume fechado e visto externo; Reading Room mantém seu livro aberto. O visto precisa do rótulo “Terminado” e da data: não usar a cor da sala para comunicar conclusão. Filme identifica o tipo de conteúdo, não uma ação de reproduzir vídeo nem seu estado de conclusão. Exportar é um espécime manual para a avaliação estática; na implementação, Lucide continua sendo a primeira opção para essa ação comum, conservando a direção da seta para fora e o formato no texto.

Os três modos usam tinta neutra e nome visível. Volta não é botão de voltar; a janela aberta indica retomada. Prazo perto não afirma atraso e precisa da data ou de “faltam N dias”. Fim de ano é uma revisão editorial, não o estado financeiro Fechado. A cor de interação continua sendo o eucalipto; esses desenhos não recebem Aurora ou cores de categoria por padrão.

### Legenda do mapa de calor

- **Sem registro:** ponto central de 4 px em uma área de 16 × 16 px, em `currentColor`, acompanhado de “Sem registro”. Não significa zero nem dia futuro.
- **Ainda não chegou:** contorno vazio de 16 × 16 px, borda de 1 px e raio de 2 px, acompanhado de “Ainda não chegou”. Não significa falta de dado passado.
- São marcas em CSS, preservadas como pede o brainstorm, não novos SVGs. O catálogo mostra ambas nos dois temas. A célula de dado zero deve ter valor e nome próprios; não reutilizar nenhum desses estados para zero.
- No mapa, expor data e estado no nome acessível ou no detalhe alcançável por teclado. Na legenda, as marcas são decorativas (`aria-hidden`) porque os nomes estão ao lado. Cor e opacidade não podem ser a única distinção entre passado sem dado e futuro.

### Revisão

Usar os novos desenhos a partir de 16 px, com nome; não reduzir para 12–14 px por analogia com os marcos compactos. As metáforas de Caminho, Relógio do ano, Volta e Fim de ano dependem especialmente de contexto. O reconhecimento por Felipe permanece pendente; a inspeção do catálogo verifica desenho e renderização, não compreensão por pessoas.


Evidência I2c: 77 SVGs passaram no parse XML e na conferência dos atributos da família; as 80 amostras dos dez novos desenhos correspondem aos arquivos individuais. Catálogo conferido em Edge headless via Playwright existente, escala 1, em 390, 768, 1024, 1440 e 1920 px nos dois temas, sem rolagem horizontal e sem exceções JavaScript. A captura completa atualizada mede 1440 × 10207 px. Inspeção visual das amostras confirmou os elementos separados a 16 px; Livro terminado e Fim de ano continuam dependendo do rótulo para distinguir estado de ritual.

Sem dependências instaladas, Docker, código de produto ou commits. Servidor local e navegador encerrados; scripts e recorte de inspeção temporários removidos.

## 11. Consolidação K4 · telas v3

**24/10/2026.** As telas da iteração 3 desenharam ícones inline, sem arquivo nesta pasta: os nove que a
[crítica S1](../design/drafts/critica-s1-v3.md) listou para Ajustes, os dois que a
[crítica H1a](../design/drafts/critica-h1a-v3.md) pediu (`i-acordar`, `i-clima-sem`), os do céu vivo e da
casca que a K3 pôs só no ui-kit (clima, nascer, pôr, lua, Ajustes, barra lateral) e cinco conceitos do
Ano e da Captura (PC, fila de envio, curso, série, encerrado). A K4 copiou cada desenho do `<symbol>`
da tela, sem redesenhar, para um arquivo com o cabeçalho da família (24 × 24, `fill="none"`,
`stroke="currentColor"`, traço 2, pontas e juntas redondas) e um `<title>`. O
[catálogo #k4](../../assets/icons/catalogo.html#k4) mostra os 25 a 16, 20, 24 e 32 px no Dia e na Noite;
os 16 que faltavam no sprite do ui-kit entraram nele (comentário "K4" no `<defs>`).

| Arquivo | Uso e limite |
|---|---|
| `celular.svg` | **Celular:** O celular pela tailnet (Ajustes › Integrações, mapa das conexões). Aparelho, não a fila de envio. |
| `pc.svg` | **PC:** Este PC, onde o app e as salas rodam. Par do celular no mapa das conexões; não é "desktop" como tela. |
| `conversa.svg` | **Conversa (Claude):** Acesso do Claude pelo MCP. Sempre com o nome "Claude" escrito; não vira ícone de chat genérico. |
| `pulseira.svg` | **Pulseira:** Sono e pulseira (em breve, R9). Só com o estado "Em breve" escrito enquanto não houver integração. |
| `cadeado.svg` | **Privacidade:** Seção Privacidade de Ajustes ("O que sai deste PC"). Não indica segurança garantida nem item bloqueado. |
| `dados.svg` | **Dados:** Banco local e cópias (Ajustes › Dados e cópias). Não é "nuvem". |
| `sobre.svg` | **Sobre:** Seção Sobre de Ajustes. Não é ajuda nem aviso: atenção usa o ícone de estado. |
| `banco.svg` | **Banco:** Instituição financeira conectada (Itaú, Nubank pelo Meu Pluggy). Sempre com o nome do banco. |
| `copia.svg` | **Cópia:** Cópia de segurança e "Copiar o endereço". Na implementação, a ação de copiar pode usar o Lucide. Espécime: na implementação, Lucide primeiro (§3). |
| `rede.svg` | **Na internet:** Serviços fora deste PC (Google, Open-Meteo, Anthropic). Não indica conexão ativa: o estado vem na pílula. |
| `acordar.svg` | **Acordar:** Ponta de sono da linha do dia ("acordou 07:30"). Não é alarme nem lembrete. |
| `lua.svg` | **Noite / dormir:** Botão "Noite" da barra e a ponta "dormir" da linha do dia. Não é a lua real do céu vivo. |
| `clima-limpo.svg` | **Céu limpo:** Selo de clima do Hoje. Sempre com o texto ("Céu limpo · 24°"). |
| `clima-nublado.svg` | **Nublado:** Selo de clima do Hoje, com o texto. |
| `clima-chuva.svg` | **Chuva:** Selo de clima do Hoje, com o texto. |
| `clima-neblina.svg` | **Neblina:** Selo de clima do Hoje, com o texto. |
| `clima-sem.svg` | **Sem previsão:** Sem rede ou sem clima: o céu segue só a hora. Círculo tracejado; sempre com "Sem previsão". |
| `nasce.svg` | **Sol nasce:** Tique do nascer na linha do dia e em "Céu de hoje", com a hora. |
| `poe.svg` | **Sol se põe:** Tique do pôr na linha do dia e em "Céu de hoje", com a hora. |
| `ajustes.svg` | **Ajustes:** Item Ajustes da barra lateral e da faixa do celular. Espécime: na implementação, Lucide primeiro (§3). |
| `barra-lateral.svg` | **Barra lateral:** Botão que recolhe, oculta ou mostra a barra ("Recolher", "Ocultar", "Menu"). Espécime: na implementação, Lucide primeiro (§3). |
| `fila.svg` | **Fila de envio:** Itens guardados no celular esperando o PC ("3 itens esperando o PC"). Não é lista de tarefas. |
| `curso.svg` | **Curso:** Tipo de conteúdo na prateleira e nas metas de estudo. Não indica conclusão. |
| `serie.svg` | **Série:** Tipo de conteúdo (série de TV) na prateleira, ao lado de Filme. |
| `encerrado.svg` | **Encerrado:** Item encerrado sem concluir (meta encerrada, série largada). Com texto; não é erro nem proibido. |

**Fora desta pasta, de propósito:** as ações genéricas que as telas também desenham (`i-mais`, `i-seta`,
`i-externo`, `i-recarregar`, `i-play`, `i-chevron`) ficam como espécime no sprite das telas e do kit e
vão para o Lucide na implementação (§3). `i-clima-sem` é o único com traço tracejado
(`stroke-dasharray="3 3"`): o tracejado é o significado ("sem dado"), como o futuro tracejado das metas.

**Revisão:** os 25 passaram no parse XML e na conferência de atributos da família; o catálogo foi
aberto no Chromium do Playwright a 390, 768, 1024, 1440 e 1920 px, nos dois temas, sem rolagem
horizontal, erro de console ou requisição externa (§10 do MASTER). O reconhecimento por Felipe
continua pendente, como nos lotes anteriores; `cadeado` (Privacidade), `rede` (Na internet) e
`encerrado` dependem do nome escrito ao lado.

## 12. P3 · céu limpo à noite

**25/10/2026.** O Encerramento do dia e o céu vivo do ui-kit usavam `i-clima-noite` só como `<symbol>`
inline ([crítica T1 v4](../design/drafts/critica-t1-v4.md), §6). O desenho foi copiado do símbolo, sem
redesenhar, para um arquivo com o cabeçalho da família e um `<title>`; o
[catálogo #clima-noite](../../assets/icons/catalogo.html#clima-noite) mostra 16, 20, 24 e 32 px no Dia e na
Noite, logo depois de Neblina.

| Arquivo | Uso e limite |
|---|---|
| `clima-noite.svg` | **Céu limpo à noite:** Selo de clima com o sol abaixo do horizonte e céu limpo ("Céu limpo · 22°"). Sempre com o texto. Lua com uma estrela; não substitui `lua.svg` (botão "Noite" e ponta "dormir"), que não tem estrela. |

No ui-kit, o selo do céu vivo troca `i-clima-limpo` por `i-clima-noite` quando o sol está abaixo do
horizonte e o clima é limpo; nublado, chuva e neblina mantêm o próprio ícone de dia e de noite.

## 13. Categorias que faltavam

**13/12/2026.** O Ano e o Diário mostram ícone ao lado de cada categoria. Entraram 12 desenhos da mesma
família: `categoria-viagens`, `-roupas`, `-compras`, `-software`, `-internet`, `-eletronicos`, `-impostos`,
`-taxas`, `-animais`, `-cuidados`, `-esportes` e `-identificar` (gasto sem categoria).

A escolha do ícone pelo nome da categoria fica em `frontend/src/app/categoryIcons.ts`. Categoria criada pela
pessoa é reconhecida por palavras do nome ("Farmácia" usa o de Saúde); sem palavra conhecida, vale a etiqueta.
O nome sempre aparece escrito ao lado. Estes 12 ainda não estão no catálogo HTML.
