# 02 — Voz e tom: TomorrowPath

Identidade verbal, parte 2. Primeira versão (B2a) em 2026-10-24; revista no mesmo dia (B2a-2)
para o nome TomorrowPath e a metáfora do caminho. Base: `01-plataforma-de-marca.md`,
`01-decisao-de-direcao.md` (seção 9), o brief de produto e as regras de copy das salas (Gaming
Room `CLAUDE.md` e `MASTER.md` §6; Reading Room `MASTER.md` §7). Para quem constrói as telas.
Correções da revisão de marca B3a aplicadas em 24/10/2026 (C1a): vocabulário fixado logo abaixo
do resumo e tabela de correções no fim. Iteração 4 (V2, 25/10/2026): regras de manchete, rótulo e
subtítulo sem jargão (seção 6), com a reescrita de todas as telas; "marco" → "etapa" e "folga" →
"margem" na interface. Iteração 5 (V3, 25/10/2026): frase de marca "Trace your path." e onde ela
aparece (seção 1, "A frase de marca na tela").

## Resumo

- **Voz em quatro traços:** calma, concreta, sem culpa, honesta. Um amigo organizado: diz o
  número, diz o que dá para fazer, e para.
- **O tom muda com a situação, a voz não.** Notícia ruim fica mais curta e factual, nunca mais
  alarmada. Notícia boa confirma e sai da frente.
- **Regras das salas valem aqui:** sentence case, sem exclamação, sem emoji, erro com o que houve e
  o que fazer, a mesma ação com o mesmo nome em todo lugar.
- **Regras do TomorrowPath:** dinheiro com sinal e texto, não com cor; "3 h 20"; nenhuma palavra
  que culpe; o caminho fica na marca, e a tela fala de coisas concretas.
- **Frase de marca:** "Trace your path.", em inglês, só em quatro lugares junto do logotipo
  (abertura, Ajustes › Sobre, capa do almanaque, banner do `README`); nunca traduzida na tela.
- **Vocabulário fixado** (logo abaixo): os textos do fechamento do mês e os números do dia, que
  as telas copiam sem variar.
- **Manchete, rótulo e subtítulo** (seção 6): o teste da voz alta, as regras, os termos proibidos
  na tela e a reescrita antes → depois das 14 telas de `docs/design/drafts/`.
- **Glossário com 56 termos**, **17 exemplos antes/depois** e autoverificação no fim (seção 7).

## Vocabulário fixado

Escolhas fechadas na correção da revisão B3a. As telas, o MASTER e o ui-kit usam estes textos
sem variação. Se uma tela precisar de outro, o texto muda aqui primeiro.

### Fechamento do mês (F-17)

| O quê | Texto | Não usar |
|---|---|---|
| ritual | "fechamento do mês"; na navegação, **Mês** | balanço, conciliação |
| passos, nesta ordem | **Importado** · **Revisado** · **Fechado** | Revisando, Em revisão, Concluído, Conciliado |
| passo atual | o nome do passo não muda; ao lado vai o que falta: "Revisado: faltam 4 para revisar" · "Revisado: falta 1 para revisar" · "Revisado: nada para revisar" | "Revisando: 4 para revisar", "4 pendentes" |
| ação final (botão primário) | **"Fechar outubro"**, com o nome do mês em minúsculas; "Fechar o mês" só quando o mês não está na tela | "Concluir fechamento", "Concluir o fechamento", "Finalizar" |
| confirmação, se ainda há o que revisar | "Fechar outubro? 2 lançamentos ainda estão para revisar e vão entrar como estão." · [Fechar outubro] [Continuar revisando] | "Tem certeza?" · [OK] [Cancelar] |
| aviso depois | "Outubro fechado." | "Mês fechado com sucesso!" |
| desfazer (a arquitetura prevê reabrir o mês, `03-arquitetura.md` §4.1) | "Reabrir outubro" → "Outubro reaberto." | "Desfechar", "Editar mês" |
| pílula fora da tela do Mês | "Mês fechado", sempre com o objeto | "Fechado" sozinho perto de fatura ou sala |

"Revisando" só aparece como verbo de ação ("Continuar revisando"), nunca como nome de passo.

### Números do dia (F-22)

Três números, nesta ordem, com a fórmula de `03-arquitetura.md` §5.1. Lá as variáveis têm outros
nomes; o rótulo da tela é sempre o da primeira coluna.

| Na tela | Definição | Em `03-arquitetura.md` §5.1 | Apêndice, 24/10 |
|---|---|---|---|
| **Livre** | tempo sem compromisso na janela do dia, **já sem a margem de 30%** (arredondado para baixo) | `capacidade = floor(livre × (1 − folga))` | 4 h 43 |
| **Planejado** | soma das estimativas das tarefas abertas planejadas para o dia | `Σ estimativas` | 1 h 25 |
| **Sobra** (do dia) | Livre − Planejado | `saldo` | 3 h 18 |
| (só no detalhe) | tempo sem compromisso antes da margem | `livre` | 6 h 45 |

Regras:

- Forma curta: "Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18". Em frase: "Livre hoje: 4 h 43."
- O Livre leva a nota "já com 30% de margem" no detalhe ou na primeira vez que aparece; o
  detalhe completo é "6 h 45 sem compromisso, menos a margem de 30% (2 h 02)". Na B3a a palavra
  era "folga"; a decisão 20 do dono (iteração 4) a trocou por "margem" (seção 6.3).
- Sobra negativa: o rótulo "Sobra" sai e entra "Não cabe por 30 min." Nunca "Sobra −0 h 30" e
  nunca só cor.
- Tarefa sem estimativa não entra na conta e a tela diz: "2 tarefas sem estimativa ficaram fora
  da conta."
- "Sobra" sozinha é do dia, na tela Hoje. No Mês é sempre "sobra do mês" (nunca "Sobrou").

### Outros textos fixados nesta revisão

| O quê | Texto | Não usar |
|---|---|---|
| tarefa tirada do plano | estado **Deixada de lado**, ação **Deixar de lado** | Largada, largar (lê como a largada de uma corrida) |
| gênero da pílula | concorda com o objeto: hábito pausado, meta pausada, meta concluída | "Pausado" numa meta |
| palavra com dois sentidos na mesma tela | a pílula leva o objeto: "Mês fechado", "Fatura fechada", "Sala fechada"; "Dia encerrado" ao lado de meta "Encerrada" | "Fechado" ou "Encerrado" sozinhos |
| título da janela | página primeiro: "Hoje · TomorrowPath" | "TomorrowPath · Hoje" |
| câmbio | "US$ 19,99 → R$ 109,15 (cotação R$ 5,46)" | "US$ 19,99 a R$ 5,46" |
| estorno no leitor de tela | "estorno de R$ 64,90"; na tela, "+R$ 64,90" com o ícone de estorno | "entrada de R$ 64,90" |
| captura no celular sem conexão | "A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar." | "entra quando ele responder" |
| arquivo mandado do celular | "Enviar PDF da fatura" (enviar = do celular para o PC) | "Subir", "Fazer upload" |

## 1. A voz em quatro traços

| Traço | O que quer dizer | Faça | Não faça |
|---|---|---|---|
| **Calma** | notícia ruim no mesmo volume da boa; urgência só quando há prazo real | "Restaurantes passou do limite: R$ 812,40 de R$ 600,00." | "Atenção! Você estourou o orçamento!" |
| **Concreta** | número, data, nome da coisa e próximo passo; sem adjetivo vago nem imagem de caminho no lugar do dado | "Livre hoje: 4 h 43." | "Seu dia está bem cheio." / "Seu caminho de hoje está apertado." |
| **Sem culpa** | descreve o estado, não julga a pessoa; pausar e desistir são escolhas válidas | "3 tarefas ficaram abertas. Para cada uma: amanhã, outro dia ou deixar de lado." | "Você não concluiu 3 tarefas." / "Você saiu do caminho." |
| **Honesta** | só diz o que o produto faz; deixa claro de onde vem cada dado e quando foi lido | "Extrato importado do arquivo OFX. Última importação: 20/10." | "Sincronizado com seu banco." (no MVP é arquivo) |

Teste rápido para qualquer texto novo:

1. Tem número ou nome concreto? Se não, falta informação.
2. Diz o que fazer agora? Se não, falta o próximo passo (ou o texto é desnecessário).
3. Alguém lendo num dia ruim se sentiria cobrado? Se sim, reescreva.
4. O produto faz exatamente isso? Se não, corte.
5. Usou "caminho", "jornada", "rumo" ou "futuro" numa tela de trabalho? Troque pela coisa concreta.

### A metáfora na voz

O nome e os visuais já carregam o caminho; o texto não precisa repetir. Na interface, a imagem
aparece só em duas palavras que também são concretas: **percurso** (o desenho da meta) e
**ritmo**. Os pontos do percurso são **etapas** na tela; "marco" ficou só nos documentos de desenho
(seção 6.3). O caminho como imagem fica no símbolo, na abertura e na capa do almanaque; como
texto, a marca o diz em inglês, no nome e na frase de marca. "Amanhã" na tela é o dia seguinte e
nada mais.

### A frase de marca na tela

A frase de marca é **"Trace your path."** (`01` §5), em inglês, como o nome. É a única frase em
inglês do produto e mora na camada da marca; a voz desta seção vale para todo o resto, em pt-BR.

| Onde aparece | Como | Arquivo de referência |
|---|---|---|
| tela de abertura | logo abaixo de "TomorrowPath", centrada; a data de hoje vem depois | `.kit-splash` no ui-kit; `assets/brand/aplicacoes/abertura-*.png` |
| Ajustes › Sobre | ao lado do logotipo horizontal, antes dos dados da versão | `docs/design/drafts/ajustes.html` |
| capa do almanaque (Ano) | ao lado do ano, na capa; some abaixo de 720 px, onde a capa fica estreita | `docs/design/drafts/ano.html`; `assets/brand/aplicacoes/almanaque-2026-*.png` |
| banner do `README` | abaixo do logotipo, alinhada à esquerda dele | `assets/brand/readme-banner.svg`; `assets/brand/aplicacoes/readme-banner-*.png` |

Em nenhum outro lugar. Não vai para título de tela, estado vazio, aviso, notificação, botão, dica,
resumo da semana ou do mês, nem para o texto que o Claude escreve nas revisões.

Na hora de escrever:

- copie a frase sem variar: "Trace your path.", com T maiúsculo e ponto final;
- marque o elemento com `lang="en"`, para o leitor de tela trocar de idioma (`01` §5, "Grafia");
- não traduza e não ponha legenda em português; não existe versão pt-BR para a tela;
- não faça eco à frase no texto da interface ("Seu caminho de hoje", "Trace sua semana");
- não a ponha no mesmo cartão de uma notícia ruim ("atrás do ritmo", "passou do limite", erro).

## 2. Tom por situação

O tom muda em três eixos: **tamanho** (quanto texto), **peso** (quanto destaque visual) e
**convite** (quantas opções). A voz é sempre a mesma.

| Situação | Estado de quem lê | Tom | Exemplo (título · texto · ações) |
|---|---|---|---|
| **Primeiro uso** | curioso, sem dado nenhum ainda | acolhedor e direto; um passo por vez; diz por onde começar e o que fica para depois | **Comece pelo dinheiro** · "Importe um extrato da conta (OFX ou CSV) ou a fatura do cartão em PDF. Agenda e salas você conecta depois, em Ajustes." · [Importar arquivo] [Conectar o Google Agenda] |
| **Vazio** | quer usar a tela, mas não há o que mostrar | o que é a tela + por que está vazia + como começar; nunca "Nada aqui" | **Nenhum lançamento em outubro** · "Importe o extrato ou a fatura do mês para começar o fechamento." · [Importar extrato ou fatura] |
| **Erro de importação** | frustrado, quer terminar o fechamento | factual e útil; o que houve, o que já foi salvo, o que tentar; o erro nunca é da pessoa | **Não deu para ler esta fatura** · "O PDF não segue o modelo que o TomorrowPath conhece para este cartão. Nada foi gravado. Se o banco oferecer, tente o CSV da fatura." · [Escolher outro arquivo] |
| **Sucesso discreto** | quer seguir em frente | uma linha, com o resultado em números; sem "parabéns", sem "sucesso" | "Extrato importado: 47 lançamentos novos, 38 já estavam no TomorrowPath. 5 para revisar." · [Revisar] [Desfazer importação] |
| **Limite perto** | atento, ainda dá para ajustar | informativo, sem alarme; mostra quanto resta | "Mercado: R$ 1.480,22 de R$ 1.600,00. Restam R$ 119,78 até o fim do mês." |
| **Limite estourado** (nome interno; na tela é "passou do limite") | incomodado ou indiferente | factual; o valor que passou e duas saídas; sem vermelho sozinho, sem "estourou" | "Restaurantes passou do limite: R$ 812,40 de R$ 600,00 (R$ 212,40 a mais)." · [Ver lançamentos] [Ajustar o limite] |
| **Meta fora do ritmo** | pode se sentir cobrado | neutro, com a medida e as opções, incluindo mudar a meta; "atrás do ritmo", nunca "atrasado" nem "fora do caminho" | **Ler 24 livros em 2026** · "17 de 24, atrás do ritmo por 2 livros. Para chegar em dezembro, seriam cerca de 6 h por semana." · [Manter] [Mudar a meta] [Tirar o prazo] |
| **Volta depois de dias sem abrir** | possivelmente culpado; quer recomeçar sem peso | gentil e prático; não conta os dias de ausência; oferece começar limpo | **Hoje, sábado, 24 de outubro** · "Ficaram 6 tarefas de dias anteriores." · [Revisar as 6] [Começar só com hoje] |
| **Sala fechada** | só quer ver o que está lendo ou jogando | explica sem tom de erro; mostra o último dado com data; não promete abrir a sala | **Sala fechada** · "O Gaming Room não está rodando. Estes dados são da última consulta, ontem às 22:10." · [Tentar de novo] |
| **Pedido de permissão do Google** | desconfiado com razão | transparente; o que lê, o que não faz, onde fica a chave, e o aviso que o Google vai mostrar | ver o texto completo abaixo |

### Texto completo: conectar o Google Agenda

> **Conectar o Google Agenda**
>
> O TomorrowPath vai pedir ao Google permissão só para **ler os eventos** das suas agendas, para
> mostrar reuniões e o tempo livre na tela Hoje.
>
> - Não cria, não muda e não apaga eventos.
> - Não lê e-mails.
> - A chave de acesso fica no cofre do Windows, neste PC.
>
> O Google vai mostrar o aviso "app não verificado". É esperado: este app é de uso pessoal e não
> passou pela verificação que o Google faz para apps públicos. Para continuar, abra
> "Avançado" e escolha seguir para o app.
>
> [Continuar no Google] [Deixar para depois]

Base: escopo `calendar.events.readonly` e a tela de app não verificado para uso pessoal estão em
`docs/research/02-rotina-e-agenda.md` §4 (fontes do Google citadas lá). **Inferido:** o nome exato
do link no aviso do Google ("Avançado") deve ser conferido na primeira conexão real. **Inferido:**
o Google mostra na tela de consentimento o nome dado ao app no projeto do Google Cloud; ele deve
ser "TomorrowPath", igual ao logotipo, para a pessoa reconhecer o pedido. Quando a V1 escrever
blocos numa agenda própria (F-42), este texto muda: passa a dizer que o TomorrowPath cria e edita
eventos só na agenda "TomorrowPath".

### Outras situações frequentes

| Situação | Texto |
|---|---|
| Hábito sem registro ontem | "Caminhada · força 72%. Ontem ficou sem registro; se der hoje, a força volta a subir." |
| Hábito pausado | "Violão pausado desde 02/10. O histórico fica guardado." · [Retomar] |
| Revisão da semana não feita | "A revisão desta semana ainda não foi feita. A versão curta leva 5 min." · [Fazer a versão curta] [Fazer a revisão completa] |
| Google pediu nova entrada | "O Google pediu para entrar de novo. A agenda mostra os eventos até a última sincronização, hoje às 09:12." · [Entrar no Google] |
| Tarefa capturada no celular sem conexão com o PC (F-05) | "A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar." |
| Carregando | "Lendo a fatura…" / "Buscando eventos da agenda…" (verbo no gerúndio, objeto concreto, reticências de um caractere) |
| Endosso numa sala | rodapé ou ajustes do Reading Room ou do Gaming Room, só com o resumo ativo (F-35): "Conectado ao TomorrowPath", na voz da sala; o resto do texto dela não muda |

## 3. Glossário pt-BR

**Preferir** é o termo da interface. **Evitar** são palavras que não aparecem na tela. A mesma
coisa tem sempre o mesmo nome, em todas as telas. Como escrever e dizer o próprio nome está em
`01-plataforma-de-marca.md`, seção 7.

### Dinheiro

| Preferir | Evitar | Nota |
|---|---|---|
| lançamento | transação, movimentação, registro | a linha de um extrato ou fatura |
| entrada | receita, crédito, ganho | sinal "+" em listas mistas |
| saída | despesa, débito, gasto (no rótulo) | "gasto" pode aparecer em frase corrida ("gastos da semana") |
| fatura | extrato do cartão, conta do cartão | do cartão; "extrato" é só da conta |
| extrato | relatório, histórico bancário | da conta corrente |
| parcela "2 de 3" (texto) / "2/3" (coluna) | prestação, cota | "parcela antiga" = de compra de meses anteriores |
| parcelas futuras | dívida, comprometimento | "R$ 2.940,00 em parcelas futuras até março" |
| estorno | reembolso, devolução, chargeback | valor que volta na fatura |
| transferência | movimentação interna, TED/PIX (no rótulo) | entre contas próprias; não é entrada nem saída |
| pagamento da fatura | despesa com cartão | é transferência; nunca conta como saída |
| compra internacional + IOF | taxa extra, encargo | mostrar moeda original: "US$ 19,99 → R$ 109,15" |
| categoria | classificação, tag, rubrica | |
| regra | automação, filtro inteligente | "Sempre que a descrição tiver…" |
| limite | orçamento, teto, meta de gasto | "meta" é só para Metas |
| conta | carteira digital, banco | corrente, cartão, carteira |
| importar | subir, fazer upload, sincronizar | no MVP, todo dado de banco é importado |
| desfazer importação | apagar, excluir lote | cada importação é um lote |
| fechar o mês / fechamento | conciliar, balanço, encerrar o mês, concluir o fechamento | passos Importado → Revisado → Fechado; botão "Fechar outubro" (ver "Vocabulário fixado") |
| para revisar | pendente, não categorizado, erro | |
| sobra do mês | saldo, lucro, resultado, sobrou | "saldo" se confunde com o saldo do banco; no Mês, sempre com "do mês" |

### Tempo

| Preferir | Evitar | Nota |
|---|---|---|
| agenda | calendário (na interface) | "Google Agenda" é o nome do produto em pt-BR |
| evento / reunião | compromisso, meeting | "reunião" quando tem outras pessoas |
| tarefa | to-do, item, afazer, pendência (no rótulo) | "pendência" só em frase ("o que ficou aberto") |
| hábito | rotina, desafio | |
| força (do hábito) | sequência, streak, ofensiva, recorde | nunca um contador que zera |
| encerrar o dia / encerramento | check-out, fechar o dia | "fechar" fica para o mês; pílula "Dia encerrado" |
| livre | disponível, ocioso, tempo livre (como rótulo) | tempo sem compromisso, já sem a margem: "Livre 4 h 43" |
| margem | folga, buffer, margem de segurança | os 30% guardados no plano do dia, já descontados do Livre: "já com 30% de margem" |
| planejado | agendado, comprometido, planejado até dormir | soma das estimativas das tarefas do dia: "Planejado 1 h 25" |
| sobra (do dia) | saldo, restante, tempo de sobra | Livre − Planejado: "Sobra 3 h 18"; negativa vira "Não cabe por …" |
| para amanhã / outro dia | adiar, procrastinar, reagendar | "amanhã" é sempre o dia seguinte |
| deixar de lado (tarefa) | largar, abandonar, cancelar, excluir | estado "Deixada de lado": sai da lista e fica no histórico |
| revisão da semana / versão curta | weekly review, revisão rápida | "versão curta (5 min)" |
| última sincronização | último sync, atualizado em | rótulo igual ao do Gaming Room |

### Metas

| Preferir | Evitar | Nota |
|---|---|---|
| meta | objetivo, desafio, missão | |
| percurso (da meta) | caminho, trilha, rota, trajetória | o desenho da meta: linha feita, tracejado à frente, etapas e ritmo |
| etapa | marco, checkpoint, nível | pontos do percurso da meta: "etapa de 6 livros"; "marco" fica nos documentos de desenho |
| ritmo | performance, desempenho, meta diária | "no ritmo", "à frente", "atrás do ritmo" |
| atrás do ritmo | atrasado, devendo, em falta, fora do caminho | sempre com a medida: "por 2 livros" |
| custo (em horas e reais) | investimento, esforço | "pede 4 h por semana" |
| ver se cabe / cabe / não cabe | viável, inviável, factível, coube, couberam | a palavra da marca; só como veredito, no presente e com a medida (seção 6.2) |
| pausar | congelar, suspender, desativar | histórico fica guardado |
| desistir (da meta) | abandonar, falhar, fracassar, cancelar | ação válida; o estado depois é "encerrada" |
| concluir / concluída | vencer, conquistar, zerar (fora de jogos), chegar lá | "zerar" só quando a meta é de jogo |
| sem prazo | indefinida, em aberto | metas nascem sem prazo |
| área da vida | categoria, pilar, dimensão | |

### Geral

| Preferir | Evitar | Nota |
|---|---|---|
| caminho (só na marca) | jornada, trilha, rota, trajeto, "seu caminho" | símbolo, abertura, capa do almanaque; nunca em rótulo de tela. A frase de marca é em inglês ("Trace your path.") e não se traduz |
| Conectado ao TomorrowPath | by TomorrowPath, parte do TomorrowPath, integrado com o TomorrowPath | só nas salas que expõem o resumo (F-35) |
| sala / sala aberta / sala fechada | módulo, integração, app parceiro | |
| última consulta | cache, última leitura | dado de sala fechada |
| exportar dados | backup, download | CSV ou XLSX |
| enviar (do celular para o PC) | subir, fazer upload, sincronizar | "Enviar PDF da fatura"; no PC, o mesmo arquivo é importado |
| ajustes | configurações, preferências | igual às salas |
| início | home, dashboard, painel | se houver; o TomorrowPath abre em Hoje |
| o nome da coisa ou o fato (Prateleira; "última abertura em 18/10"; "em viagem") | modo (modo Prateleira, modo Volta, modo viagem) | "modo" fica para documentação e código |
| Hoje, Semana, Mês, Ano, sem título de grupo; "Ajustes › Horários" | ritual, rituais (na tela) | nos documentos, "ritual" continua sendo o nome do conceito |

Total: 20 + 14 + 12 + 10 = **56 termos**.

## 4. Regras de microcopy

### Forma

| Regra | Certo | Errado |
|---|---|---|
| sentence case em tudo: título, botão, rótulo, menu | "Fechar o mês" | "Fechar o Mês" |
| rótulo em caixa alta é efeito de CSS, não texto | escrever "Mais usados" e deixar o CSS subir a caixa | escrever "MAIS USADOS" no HTML |
| o nome do app nunca passa pela caixa alta do CSS | "Conectado ao TomorrowPath" em caixa normal | "CONECTADO AO TOMORROWPATH" |
| sem ponto de exclamação | "Mês fechado." | "Mês fechado!" |
| sem emoji, nem como ícone | ícone SVG + texto | "⚠️ Limite" |
| sem "Oops", "Ops", "Eita", mascote ou piada | "Não deu para ler esta fatura" | "Ops! Algo deu errado" |
| sem frase inspiracional sobre o futuro | a data e o próximo passo | "O amanhã começa hoje", "Rumo ao seu futuro" |
| botão começa com verbo e diz o objeto | "Importar extrato ou fatura" | "OK", "Enviar", "Continuar" sozinho |
| a mesma ação tem o mesmo nome no botão, no nome acessível e no aviso | botão "Desfazer importação" → aviso "Importação desfeita" | botão "Desfazer", aviso "Lote removido" |
| erro: o que houve + o que fazer, junto do campo | "Use só números, como 1.600 ou 1.600,00." | "Valor inválido." |
| confirmação diz o que acontece; botões com a ação | "Desistir da meta" / "Manter" | "Tem certeza?" / "OK" / "Cancelar" |
| sem adjetivo com gênero sobre a pessoa | nenhuma saudação; o título já é a data ("Hoje, sábado, 24 de outubro") | "Bem-vindo ao TomorrowPath", "Pronto?", "Obrigado" |
| "você" com moderação; nunca "nós"; o app como sujeito só quando diz a origem | "3 tarefas ficaram abertas." · "38 já estavam no TomorrowPath." | "Nós notamos que você deixou 3 tarefas abertas." · "O TomorrowPath importou seu extrato." |
| nome dado pela pessoa vai entre aspas curvas | Desistir de “Viagem ao Japão”? | Desistir de Viagem ao Japão? |
| reticências como um caractere | "Lendo a fatura…" | "Lendo a fatura..." |

### Números, dinheiro, datas e horas

| Tipo | Padrão | Exemplos |
|---|---|---|
| reais | `R$` + espaço inseparável + valor com ponto de milhar e vírgula decimal | R$ 1.480,22 · R$ 12.400,00 |
| centavos | sempre nas telas de Dinheiro; podem cair em números grandes do Ano e de metas quando redondos | R$ 4.312,80 (fatura) · R$ 24.000 (meta) |
| negativo | sinal de menos antes do `R$` (caractere U+2212, "−"); nunca só cor nem parênteses | −R$ 38,00 |
| positivo em lista mista | sinal de mais explícito | +R$ 12.400,00 |
| total com rótulo | o rótulo carrega o sentido, o valor fica sem sinal | Saídas R$ 9.870,35 |
| lista de um tipo só | itens da fatura ou da revisão ficam sem sinal; o título da lista diz o que são | Compras da fatura · PAG*JOSEMARIA R$ 38,00 |
| leitor de tela | nome acessível com a palavra, não o símbolo | "saída de R$ 38,00" |
| moeda estrangeira | código antes do valor, com a conversão ao lado; a cotação, quando aparece, vai entre parênteses depois | US$ 19,99 → R$ 109,15 (cotação R$ 5,46) |
| porcentagem | sem espaço | 62% · 41% das conquistas |
| data no título | dia da semana e mês em minúsculas, por extenso | sábado, 24 de outubro |
| data com outro ano | ano por extenso no fim | 24 de outubro de 2025 |
| data em tabela ou lista | dd/mm/aaaa; dd/mm quando o ano é o atual | 24/10/2026 · 30/10 |
| mês e ano compactos | mês abreviado minúsculo + barra | out/2027 |
| intervalo de dias | "de … a …" | 19 a 25 de outubro |
| hora | 24 h, dois dígitos, dois pontos | 09:30 · 14:00 |
| intervalo de horas | traço curto (–) sem espaços | 10:00–11:30 |
| duração | número + espaço + unidade; minutos depois das horas sem unidade | 3 h 20 · 45 min · 18 h · 1 h |
| contagem | número + substantivo, plural correto | 1 lançamento · 47 lançamentos · 19 de 24 livros |
| algarismos | valores em dinheiro com algarismos tabulares (regra visual da decisão de direção) | |

## 5. Exemplos antes e depois

Os "antes" são o texto que sairia por padrão (de um template, de outro app ou do gerador de
imagens). Os dados são os do apêndice do brief de produto; os marcados com * são variações
fictícias para mostrar o estado. Os exemplos 16 e 17 são novos nesta revisão e tratam do nome.

| # | Tela ou ritual (ID) | Antes | Depois | Por quê |
|---|---|---|---|---|
| 1 | Hoje, plano do dia (F-22) | "Hoje cabe aqui." | "Livre 4 h 43 · Planejado 5 h 13. Não cabe por 30 min." · [Mover uma tarefa] * | a frase do gerador afirma o que o número pode desmentir; o número responde |
| 2 | Hoje, encerramento (F-22) | "Você não concluiu 3 tarefas hoje." | "3 tarefas ficaram abertas. Para cada uma: amanhã, outro dia ou deixar de lado." | descreve o estado e já dá as saídas |
| 3 | Hábitos (F-23) | "Você quebrou sua sequência de 12 dias." | "Caminhada · força 72%. Ontem ficou sem registro; se der hoje, a força volta a subir." | força em vez de streak; nenhum "quebrou" |
| 4 | Hábitos, pausa (F-23) | "Hábito desativado." | "Violão pausado desde 02/10. O histórico fica guardado." · [Retomar] | pausar é escolha, e o histórico não some |
| 5 | Hoje, volta depois de dias (F-22) | "Você não abre o app há 9 dias. 6 tarefas atrasadas." * | "Hoje, sábado, 24 de outubro. Ficaram 6 tarefas de dias anteriores." · [Revisar as 6] [Começar só com hoje] * | não conta a ausência; oferece recomeço limpo |
| 6 | Semana (F-24) | "Revisão semanal atrasada há 3 dias." * | "A revisão desta semana ainda não foi feita. A versão curta leva 5 min." · [Fazer a versão curta] [Fazer a revisão completa] | troca cobrança por uma opção menor |
| 7 | Mês, importação (F-11) | "Sucesso! Arquivo importado." | "Extrato importado: 47 lançamentos novos, 38 já estavam no TomorrowPath. 5 para revisar." · [Revisar] [Desfazer importação] * | o resultado em números; sem exclamação; desfazer ao lado; o nome aparece porque diz a origem |
| 8 | Mês, fatura em PDF (F-13) | "Erro ao processar o arquivo." | "Não deu para ler esta fatura. O PDF não segue o modelo que o TomorrowPath conhece para este cartão. Nada foi gravado. Se o banco oferecer, tente o CSV da fatura." | o que houve, o que foi salvo e o que tentar; o limite é do app, não da pessoa |
| 9 | Mês, revisão de lançamento (F-16) | "Transação não categorizada." | "PAG*JOSEMARIA · R$ 38,00 · sem categoria." Depois da escolha: "Sempre que a descrição tiver “PAG*JOSEMARIA”, usar Restaurantes?" · [Criar regra] [Usar só desta vez] | termo do glossário; a correção vira regra |
| 10 | Mês, pagamento da fatura (F-14) | "Despesa: pagamento fatura R$ 4.312,80" | "Pagamento da fatura de outubro · R$ 4.312,80 · transferência da conta corrente para o cartão. Não entra nas saídas." | evita o erro mais comum dos apps: contar a fatura duas vezes |
| 11 | Mês, parcelas (F-14) | "AMAZON MARKETPLACE R$ 157,90 2/3" | "Amazon Marketplace · parcela 2 de 3 · R$ 157,90 · compra de setembro." * | separa parcela antiga de compra nova, como o ritual pede |
| 12 | Mês, limites (F-18) | "⚠️ Você estourou o orçamento de Restaurantes!" | "Restaurantes passou do limite: R$ 812,40 de R$ 600,00 (R$ 212,40 a mais)." · [Ver lançamentos] [Ajustar o limite] | sem emoji, sem exclamação, sem "estourou"; valor e saídas |
| 13 | Mês, fechar o mês (F-17) | "Tem certeza que deseja fechar o mês?" · [OK] [Cancelar] | "Fechar outubro? 2 lançamentos ainda estão para revisar e vão entrar como estão." · [Fechar outubro] [Continuar revisando] * | diz a consequência; botões com a ação |
| 14 | Metas, ritmo (F-32) | "Você saiu do caminho da sua meta de leitura." | "Ler 24 livros em 2026: 17 de 24, atrás do ritmo por 2 livros. Para chegar em dezembro, seriam cerca de 6 h por semana." · [Manter] [Mudar a meta] [Tirar o prazo] * | a metáfora do nome vira cobrança se for para a tela; medida concreta, custo em horas e três saídas |
| 15 | Metas, desistir (F-32) | "Excluir meta? Todo o seu progresso será perdido." · [Excluir] | "Desistir de “Zerar 5 jogos do backlog de RPG”? A meta sai das contas de ritmo e fica no histórico como encerrada, com os 2 jogos zerados." · [Desistir da meta] [Manter] | desistir não é apagar nem fracassar; o que foi feito continua contando |
| 16 | Abertura, primeiro uso (sem ID no brief) | "Bem-vindo ao TomorrowPath! Comece sua jornada rumo ao futuro." | Logotipo + a frase de marca, "Trace your path." (`01` §5, com `lang="en"`). Abaixo: **Comece pelo dinheiro** · "Importe um extrato da conta (OFX ou CSV) ou a fatura do cartão em PDF." · [Importar arquivo] | saudação com gênero, exclamação e "jornada" saem; o caminho fica na frase de marca, e a tela vai direto ao primeiro passo |
| 17 | Rodapé de uma sala (F-35) | "Reading Room by TomorrowPath" | "Reading Room" no título, sem mudança; no rodapé ou nos ajustes, só com o resumo ativo: "Conectado ao TomorrowPath" | a sala mantém o nome; o endosso só diz que a ligação existe |

Notas de cálculo dos exemplos fictícios: no 14, com o ritmo do apêndice (19 livros em cerca de
170 h até 24/10, ou ~9 h por livro), 7 livros em ~10 semanas dão ~6 h por semana. No 1, o Livre
(4 h 43) é o do apêndice, já sem a margem de 30% (`03-arquitetura.md` §5.1); o Planejado de 5 h 13
é fictício, para mostrar o dia que não cabe: 313 − 283 = 30 min.

Um exemplo extra de uso da palavra da marca, fora da lista: o botão da meta que calcula o custo
se chama **"Ver se cabe"**, e a resposta segue a voz: "Cabe. R$ 1.400 por mês deixam R$ 1.129,65
de sobra em outubro." * (conta fictícia sobre outubro do apêndice: R$ 12.400,00 − R$ 9.870,35 −
R$ 1.400,00, supondo uma meta nova que ainda não está nas saídas).

## 6. Manchete, rótulo e subtítulo

Iteração 4 (V2), 25/10/2026. Responde à decisão 20 do dono (`docs/plan/06-decisoes-pendentes.md`):
"menos jargão e menos cara de IA: frases diretas, como se diria a alguém; sem termos internos nem
trocadilho com a marca". As camadas (manchete, protagonista, próximo passo, apoio) são as de
`docs/design/narrativa-e-hierarquia.md` §2; aqui ficam as regras de texto. A tabela 6.4 reescreve as
telas de `docs/design/drafts/` e será aplicada nos HTML por outra onda.

### 6.1 O teste da voz alta

Antes de qualquer regra: leia a manchete em voz alta, como se contasse a alguém da casa o que a
tela mostra. Se você não falaria assim, reescreva. "Hoje sobram 3 h 18." passa. "29 marcos: 19
livros, 4 filmes, 2 jogos." não passa: ninguém fala "29 marcos, dois-pontos".

Sinais de cara de IA encontrados nas telas atuais. Cada um é motivo para reescrever:

| Sinal | Exemplo que saiu | Por quê |
|---|---|---|
| dois-pontos com lista | "29 marcos: 19 livros, 4 filmes, 2 jogos." | resumo seguido de desdobramento é estrutura de relatório |
| dois-pontos com revelação | "Uma conexão pede atenção: o Itaú." | suspense de manchete de portal; diga a coisa direto |
| ponto e vírgula | "Ficaram 2 tarefas; a agenda de amanhã está vazia." | não se fala ponto e vírgula; use "e", vírgula ou duas frases |
| par simétrico | "Lendo Grande Sertão; jogando Silksong." | duas orações espelhadas soam geradas |
| contagem no lugar da coisa | "1 meta atrás do ritmo", "uma conexão", "o maior gasto" | a pessoa diz o nome: japonês, Banco do Brasil, o conserto do carro |
| termo interno | "marco", "modo Prateleira", "folga de 1 livro" | ver 6.3 |
| piscadela com a marca | "A semana *coube*" | trocadilho; "cabe" só como veredito literal (6.2, regra 6) |
| rótulo telegráfico | "Feito 1 de 3 · Hábitos 1 de 2" | não diz o quê; "Conta de luz paga · Caminhada feita" diz |
| tarefa com sentimento | "3 tarefas esperaram" | antropomorfismo; "ficaram" |
| adjetivo de aviso | "pede atenção" | o fato já avisa: "parou de atualizar em 20/10" |
| ênfase tipográfica na frase | *coube* em itálico | a manchete não pisca para o leitor |

### 6.2 Regras

**Manchete (o `h1`)**

1. Responde à pergunta do ritual numa frase completa, com sujeito e verbo, ou com o número que já
   é a resposta. Até 9 palavras; números contam como palavra.
2. Uma ideia. A segunda vai para o subtítulo ou para o próximo passo.
3. Sem dois-pontos e sem ponto e vírgula. Para juntar duas coisas: "e", vírgula ou duas frases
   curtas ("13 tarefas feitas até agora. Restaurantes passou do limite."). Dois-pontos só dentro de
   um título de obra ("Grande Sertão: Veredas").
4. O número dentro da frase ("Ficaram 2 tarefas"), não na frente como rótulo ("2 tarefas: ficaram").
5. O nome da coisa, não a categoria: o conserto do carro, o Banco do Brasil, japonês. Contagem só
   quando a contagem é a resposta ("13 tarefas feitas").
6. "Cabe" e "não cabe" só como veredito, no presente, com a medida e sem destaque ("Cabem no
   dinheiro, mas faltam 2 h por semana."). "Coube", "couberam" e qualquer forma em itálico ou
   negrito não existem. Quando houver palavra comum, ela ganha: "sobram", "passou do limite", "dá
   para".
7. Sem termo interno quando há palavra comum (6.3). O caminho fica na marca. "Percurso" e "ritmo"
   continuam, porque são palavras comuns usadas no sentido comum.
8. Sem adjetivo de avaliação, sem exclamação, sem pergunta retórica. Pergunta só quando o próximo
   passo é uma escolha real ("Começar só com hoje ou revisar as 3?").
9. Sem ênfase tipográfica dentro da manchete. O número pode ser um botão de dica, com a mesma
   aparência do resto.
10. Quando a manchete muda com o dado (Metas tem uma antes e outra depois do ajuste), cada versão
    passa pelo mesmo teste.

**Rótulo (a linha acima da manchete)**

1. Ritual · período · hora (só onde a hora muda a leitura: Hoje, Encerramento, Mês) · clima (só no
   Hoje e no Encerramento). Separador "·".
2. Sem estado interno ("modo Volta", "modo Prateleira"). Se o estado importa, entra como fato
   ("última abertura em 18/10"). Se a aba já está marcada (Prateleira), não se repete no rótulo.
3. A forma curta do celular tira o que o título da janela já diz: "sáb, 24/10".
4. Em tela de detalhe, o rótulo é a trilha: "Metas · Hobbies · Ler 24 livros em 2026".

**Subtítulo (a linha abaixo)**

1. É a única camada onde a lista é permitida: de 2 a 4 itens separados por "·", sem verbo.
2. Cada item diz o quê e quanto: "Livre 4 h 43", "Conta de luz paga", "japonês atrás do ritmo".
   Nunca "N de M" sem o quê.
3. Não repete o número da manchete. Traz os números por trás dela ou os nomes das coisas que ela
   resumiu ("Marcar dentista · Revisar a proposta · Ligar para a tia").
4. Quando a tela não tem subtítulo (as três do Mês), ele pode entrar com os totais que a manchete
   não disse.

**Título do próximo passo**

1. Uma frase do mesmo tipo da manchete, ou a ação ("Reconectar o Banco do Brasil no Meu Pluggy").
   Nunca o nome da camada ("Próximo passo").
2. O botão começa com verbo e diz o objeto (§4).

### 6.3 Termos proibidos na tela e substitutos

| Termo | Onde estava | Substituto | Nota |
|---|---|---|---|
| marco, marcos | Ano: manchete da Prateleira, "Marcos em lista", "Os 29 marcos de 2026", coluna Tipo, dica "5 marcos no caminho". Metas: "marco de 6 livros" | no Ano, a coisa pelo nome ("última parcela do sofá", "viagem a Salvador", "meta concluída"); a lista vira "Tudo em lista" e "O que aconteceu em 2026"; a coluna Tipo diz parcela, meta, viagem ou hábito. Em Metas, **etapa** ("etapa de 6 livros", "próxima etapa") | inverte a escolha B2a, que preferia "marco" a "etapa". `03-identidade-visual.md` e `07-iconografia.md` chamam os pontos do percurso de marcos; como nome de desenho pode ficar nos documentos, não no texto da tela |
| modo | "modo Prateleira", "modo Volta", "modo viagem", "Modo de demonstração" | o nome da aba (Prateleira), o fato ("última abertura em 18/10"), "em viagem", "Demonstração do céu" | "modo" fica para documentação e código |
| ritual, rituais | título do grupo da navegação (Hoje, Semana, Mês, Ano); "Ajustes › Rituais" | grupo da navegação sem título (o `aria-label` do `<nav>` pode ser "Períodos"); **"Ajustes › Horários"** | nos documentos, "ritual" continua |
| palco, protagonista, manchete, próximo passo, apoio, recolhido, zona | só em documentos; "Próximo passo" apareceu como título no Fechamento | nunca na tela; o título do próximo passo diz o passo | |
| folga | "já sem a folga de 30%", "Folga 20% 30% 40%" (Ajustes), "folga de 1 livro" (Metas), "hábito com folga de 30 min" (Ano) | **margem**: "já com 30% de margem", "Margem do dia: 20%, 30% ou 40%"; em Metas, "até 1 livro atrás ainda conta como no ritmo"; em hábitos, "até 30 min depois ainda conta" | inverte a B3a, que preferia "folga" a "margem"; manda a decisão 20 do dono |
| coube, couberam | Semana | "sobrou", "deu", "fechou"; o veredito só no presente e com a medida | |
| Caminho (aba do Ano) | seletor "Caminho · Dias · Dinheiro · Prateleira" | **Meses** | `01` §2, regra 2: "caminho" não é rótulo de interface |
| "pede atenção", "com erro" | Ajustes | o que aconteceu: "parou de atualizar em 20/10" | |
| "Feito N de M", "Hábitos N de M" | Encerramento | o nome do que foi feito | |
| "N marcos", "1 meta", "uma conexão", "o maior gasto", "1 escolha" | Ano, Ajustes, Calendário, Semana | a coisa pelo nome | |
| "esperaram" (tarefas) | Volta | "ficaram" | |
| "9h45", "10h05" | Hoje, próximo passo | "09:45", "10:05" (§4) | |

Dados do dia que a tabela 6.4 troca junto (`dados-do-dia.md`, "Iteração 4"): Itaú → Banco do
Brasil; São Paulo → Rio de Janeiro; Pagar IPVA → Pagar a conta de luz (R$ 286,40, vence 30/10, paga
às 10:02).

### 6.4 Antes → depois, tela por tela

Catorze arquivos HTML de `docs/design/drafts/`, lidos em 25/10/2026. "Rótulo" é a linha
`headline__kicker` (forma longa; a curta segue a regra 3), "manchete" é o `h1`, "subtítulo" é
`headline__sub`; "próximo passo" é o título do cartão. "igual" quer dizer que o texto já passa.

| Tela | Camada | Antes | Depois | Por quê |
|---|---|---|---|---|
| Hoje (`hoje.html`) | rótulo | Hoje · sábado, 24 de outubro · 08:40 · Céu limpo · 24° | igual | |
| | manchete | Hoje sobram 3 h 18. | igual | passa no teste da voz alta |
| | subtítulo | Livre 4 h 43 · Planejado 1 h 25 | igual | vocabulário fixado |
| | próximo passo | Caminhada às 09:00, em 20 min · "Depois, 1 h 15 livre: cabem IPVA e orçamento." · "Pagar IPVA às 9h45 e Responder orçamento do eletricista às 10h05" | Caminhada às 09:00, em 20 min · "Depois ficam 1 h 15 livres para a conta de luz e o orçamento." · "Pagar a conta de luz às 09:45 e responder o orçamento do eletricista às 10:05, depois da caminhada" | sem dois-pontos; "cabem" trocado por palavra comum; IPVA → conta de luz; hora no formato de §4 |
| Captura no celular (`hoje-captura-celular.html`) | rótulo | Hoje · sábado, 24 de outubro · 08:40 · Céu limpo · 24° | igual | |
| | folha | Anotar tarefa | igual | |
| | próximo passo (atrás da folha) | o mesmo do Hoje | o mesmo do Hoje | |
| Encerramento (`hoje-encerramento.html`) | rótulo | Encerramento do dia · sábado, 24 de outubro · 22:10 · Céu limpo · 24° | igual no texto; ícone de noite e leitura das 22:00 (decisão 13) ficam com a onda das telas | a temperatura das 22:00 não está em `dados-do-dia.md`; quem aplicar acrescenta lá |
| | manchete | Ficaram 2 tarefas; a agenda de amanhã está vazia. | Ficaram 2 tarefas, e amanhã a agenda está vazia. | sem ponto e vírgula |
| | subtítulo | Feito 1 de 3 · Hábitos 1 de 2 | Conta de luz paga · Caminhada feita · Leitura sem registro | diz o quê, não "N de M" |
| | próximo passo | 2 tarefas ficaram abertas · "Pagar IPVA foi feita." | 2 tarefas ficaram abertas · "A conta de luz foi paga às 10:02." | IPVA → conta de luz |
| Volta (`modo-volta.html`) | rótulo | Hoje · sábado, 24 de outubro · modo Volta · última abertura em 18/10 | Hoje · sábado, 24 de outubro · última abertura em 18/10 | "modo" sai; o fato fica |
| | manchete | 3 tarefas esperaram; nada se perdeu. | Ficaram 3 tarefas de dias anteriores. Nada se perdeu. | sem ponto e vírgula; tarefa não espera |
| | subtítulo | 3 tarefas de dias anteriores · o resto é o dia de hoje | Marcar dentista · Revisar a proposta · Ligar para a tia | os nomes, em vez de repetir o número da manchete |
| | próximo passo | Começar só com hoje ou revisar as 3? | igual | pergunta com escolha real |
| Semana (`semana.html`) | rótulo | Semana · 19 a 25 de outubro | igual | |
| | manchete | A semana *coube*: 25 h 40 planejadas, 13 feitos até agora. | 13 tarefas feitas até agora. Restaurantes passou do limite. | sem trocadilho, sem itálico, sem dois-pontos; "feitos" sem substantivo virou "tarefas feitas" |
| | subtítulo | Falta 1 escolha, restaurantes · domingo pela frente | 25 h 40 planejadas · R$ 842,23 de saídas · domingo livre | os números que a manchete não disse; "1 escolha" era termo interno |
| | próximo passo | Restaurantes passou do limite | Restaurantes passou do limite em R$ 212,40 | a manchete já diz o fato; o cartão acrescenta a medida |
| Calendário (`mes-calendario.html`) | rótulo | Mês · outubro de 2026 · 08:40 | igual | |
| | manchete | O maior gasto do mês vem hoje: o conserto. | Hoje tem o conserto do carro, R$ 780,00. | sem dois-pontos de revelação; a coisa pelo nome, com o valor |
| | subtítulo | (não há) | Saídas até ontem R$ 9.870,35 · Fatura fecha em 28/10 · Importado, 4 para revisar | regra 4 do subtítulo: os totais que a manchete não disse |
| | próximo passo | Fatura fecha em 28/10. | Fatura fecha em 28/10, com R$ 4.312,80 até agora. | a data sozinha não pede ação; o valor diz por que olhar |
| Fechamento (`mes-fechamento.html`) | rótulo | Mês · outubro de 2026 · 08:40 | igual | |
| | manchete | Outubro cabe, menos restaurantes. | Sobram R$ 2.529,65 em outubro. Restaurantes passou do limite. | mesma forma do Hoje ("Hoje sobram 3 h 18."); "cabe" trocado pela palavra comum |
| | subtítulo | (não há) | Entradas R$ 12.400,00 · Saídas R$ 9.870,35 · Importado, 4 para revisar | |
| | próximo passo | Próximo passo | Faltam 4 lançamentos para revisar, depois fechar outubro | o nome da camada não é título |
| Importação (`mes-importacao.html`) | rótulo | Mês · outubro de 2026 · 08:31 | igual | |
| | manchete | 4 lançamentos lidos; 1 valor para conferir. | 4 lançamentos lidos e 1 valor para conferir. | sem ponto e vírgula |
| | subtítulo | (não há) | Fatura Nubank · fecha 28/10 · total lido R$ 309,42 | a origem do arquivo (dados do dia: a fatura do exemplo é do Nubank) |
| | próximo passo | 4 lançamentos conferidos. | igual | |
| Metas (`metas.html`) | rótulo | Metas · 5 ativas | igual | |
| | manchete (antes do ajuste) | Cabem no dinheiro; no tempo, faltam 2 h. | Cabem no dinheiro, mas faltam 2 h por semana. | sem ponto e vírgula; "cabe" como veredito, com a medida |
| | manchete (depois do ajuste) | Cabem no dinheiro e no tempo. | Agora cabem todas, no dinheiro e no tempo. | frase que se diz |
| | subtítulo | Pedem 12 h por semana · livres para metas 10 h | Pedem 12 h por semana · 10 h livres para metas | ordem natural |
| | próximo passo | Faltam 2 h por semana · Tudo cabe | Faltam 2 h por semana · Agora tudo cabe | |
| Detalhe da meta (`metas-detalhe.html`) | rótulo | Metas · Hobbies · Ler 24 livros em 2026 | igual | trilha |
| | manchete | No ritmo: faltam 5 livros em 10 semanas. | Faltam 5 livros para 10 semanas, no ritmo. | sem dois-pontos; o estado fecha a frase |
| | subtítulo | 19 de 24 · até 31/12 · folga de 1 livro | 19 de 24 · até 31/12 · cerca de 4 h por semana | "folga" sai; o custo em horas é o dado útil (dados do dia) |
| | próximo passo | Reading Room · lendo agora · Grande Sertão: Veredas, 62% | igual | os dois-pontos são do título do livro |
| Ano (`ano.html`) | rótulo | Ano · 1º de janeiro a 24 de outubro de 2026 | igual | |
| | manchete | Faltam 68 dias: 19 livros e R$ 7.200 guardados. | 19 livros lidos e R$ 7.200 guardados. Faltam 68 dias. | sem dois-pontos; duas frases curtas, 9 palavras |
| | subtítulo | Sobra do ano R$ 24.731 · 1 meta atrás do ritmo | Sobra do ano R$ 24.731 · japonês atrás do ritmo | a coisa pelo nome |
| | seletor de visão | Caminho · Dias · Dinheiro · Prateleira | Meses · Dias · Dinheiro · Prateleira | "caminho" não é rótulo |
| | próximo passo | Outubro está importado, com 4 lançamentos para revisar. | igual | |
| Prateleira (`ano-prateleira.html`) | rótulo | Ano · 1º de janeiro a 24 de outubro de 2026 · modo Prateleira | Ano · 1º de janeiro a 24 de outubro de 2026 | a aba marcada já diz |
| | manchete | 29 marcos: 19 livros, 4 filmes, 2 jogos. | Já são 19 livros, 4 filmes e 2 jogos. | o exemplo do dono; sem "marcos", sem dois-pontos; o resto dos 29 vai para o subtítulo |
| | subtítulo | 1 viagem · 1 meta concluída · última parcela do sofá · violão pausado | Salvador em julho · reserva de R$ 10.000 feita · última parcela do sofá · violão pausado | as coisas pelo nome |
| | lista recolhida | Marcos em lista · Os 29 marcos de 2026 | Tudo em lista · O que aconteceu em 2026 | |
| | próximo passo | Grande Sertão: Veredas em 62%; Silksong em 18 h. | Grande Sertão: Veredas em 62% e Silksong em 18 h. | sem ponto e vírgula |
| Salas (`salas.html`) | rótulo | Salas · sábado, 24 de outubro | igual | |
| | manchete | Lendo Grande Sertão; jogando Silksong. | Lendo Grande Sertão e jogando Silksong. | sem ponto e vírgula |
| | subtítulo | Reading Room aberta · Gaming Room fechada desde ontem, 22:10 | Reading Room aberta · Gaming Room fechada, última consulta ontem às 22:10 | rótulo de sala fechada de `01` §10 |
| Ajustes (`ajustes.html`) | rótulo | Ajustes · sábado, 24 de outubro | igual | |
| | manchete | Uma conexão pede atenção: o Itaú. | O Banco do Brasil não atualiza desde 20/10. | sem dois-pontos de revelação; o banco certo |
| | subtítulo | Conectadas 3 · Salas 1 de 2 abertas · Com erro 1 · Não conectadas 1 | Nubank e Inter atualizados hoje · Google Agenda sincronizada às 08:38 · Reading Room aberta, Gaming Room fechada | diz quem, não quantos |
| | próximo passo | Meu Pluggy · Itaú · O Itaú não atualiza desde 20/10 | Meu Pluggy · Banco do Brasil · Reconectar o Banco do Brasil no Meu Pluggy | a manchete já deu o fato; o cartão dá a ação |
| | seção | Ajustes › Rituais · Folga 20% 30% 40% · Cidade do céu: São Paulo, SP | Ajustes › Horários · Margem do dia: 20%, 30% ou 40% · Cidade do céu: Rio de Janeiro, RJ | 6.3 e dados do dia |

Fora da tabela, mas na mesma onda: "modo viagem" no Ano vira "em viagem"; "Modo de demonstração"
vira "Demonstração do céu" e vai para Ajustes › Sobre (decisão 14); a dica de teclado "5 marcos no
caminho" vira "5 acontecimentos na linha do ano".

## 7. Autoverificação (`marketing:brand-review`)

### Rodada 4 (V3, iteração 5), 25/10/2026

Revisão com a skill `marketing:brand-review` sobre a frase de marca escolhida pelo dono, "Trace your
path.", e sobre tudo o que a V3 mudou: `01` §5, este arquivo (seção 1, "A frase de marca na tela";
glossário; exemplo 16), `03-identidade-visual.md`, `01-decisao-de-direcao.md` §3, o brief de produto,
o `README.md`, o banner SVG, os PNG de aplicação e as linhas da frase no ui-kit, em Ajustes e no Ano.
Guia: `01` §2, §5 e §7 (metáfora, frase e nome), este arquivo §1 e §6, e as decisões 6 e 21.
Buscas feitas no repositório: "Você traça o caminho", "traçado por você", "Um caminho que cabe",
"You draw the path", "Trace your path" e "tagline".

**Avaliação geral.** A frase passa na voz se ficar onde as regras a põem: junto do logotipo, com ponto
final, sem exclamação. O risco que a V2 apontou (imperativo de coach) é real em texto de tela e
pequeno numa assinatura; por isso a seção 5 de `01` não dá à frase nenhum lugar dentro de aviso,
tarefa ou notícia ruim. O inglês não vaza para a interface: a frase é a única linha em inglês além
de nomes próprios, e não tem versão em pt-BR na tela.

| # | Problema | Onde | Gravidade | Correção feita |
|---|---|---|---|---|
| 1 | a capa do Ano mostra a frase em itálico (`.capa__tag { font-style: italic }`, `ano.html` linha 39). Só existe o arquivo redondo da Newsreader, então o navegador inclina a letra à força, e a grafia nova pede redonda | `docs/design/drafts/ano.html` | média | **não corrigido:** o brief libera só a linha da frase nesse arquivo. Fica para o coordenador: trocar para `font-style: normal` e refazer `ano.png`, `-noite`, `-1920`, `-1024`, `-768`, `-detalhe` e `-folha` (a 390 a frase não aparece) |
| 2 | a tabela de riscos dizia "pausar ou desistir também é traçar", o mesmo aforismo que a B2a-2 cortou ("pausar e desistir também são caminhos") | `01` §5 | média | reescrito: "pausar e desistir seguem sendo escolhas", como no pilar 3 |
| 3 | Ajustes › Sobre já mostrava a frase desde a V4 sem estar na lista de lugares (apontado em `critica-t1-v4.md`) | `01` §5 e §7; este arquivo | média | Sobre entrou na lista oficial: são quatro lugares |
| 4 | a regra do inglês na interface citava "Meu Pluggy" e "Google Agenda" como nomes em inglês | `01` §5, regra 4 | baixa | lista refeita só com nomes em inglês |
| 5 | "o Narrador leria 'Trace' com regras do português" estava sem a marca de inferido | `01` §5, grafia | baixa | marcado como inferido; o critério da WCAG segue verificado na fonte |
| 6 | o `alt` do banner no `README` era só "TomorrowPath" | `README.md` | baixa | "TomorrowPath. Trace your path.", igual ao `<title>` do SVG |

**Conferência das peças.**

| Peça | Como foi feita | Resultado |
|---|---|---|
| `readme-banner.svg` | frase convertida em curvas com a mesma instância da Newsreader da frase anterior (opsz 24, peso 400) e o kerning GPOS da fonte, na mesma origem; antes, o mesmo método reproduziu a frase antiga contorno por contorno | rasterizado e conferido; `<title lang="en">` |
| 6 PNG de aplicação (banner, abertura, almanaque × Dia e Noite) | a linha antiga apagada com a cor plana do fundo e a frase nova composta a 2× com Newsreader opsz 72, peso 400, e reduzida com Lanczos; mesma linha de base, mesmo alinhamento (à esquerda no banner e no almanaque, centrada na abertura), cores `#53665F` e `#A7B7B0` | 0 de resíduo da frase antiga fora da área nova; o resto da peça não mudou |
| `conferencia.png` | as seis miniaturas trocadas na mesma posição e escala (localizadas por comparação com o logotipo, erro médio ≤ 0,4) | conferido a olho |
| `ano*.png` (7 capturas) | Chromium do Playwright 1.63, movimento reduzido, mesmas larguras e estados (dica do FF VI com foco, folha do FF VI) | só os pixels da frase mudaram; 0 erro de console, 0 falha de rede, sem rolagem horizontal |
| `specimen-light.png` e `specimen-dark.png` | só a seção Aplicações recapturada e colada na mesma posição (a página tem a mesma altura de antes) | topo e fim da seção batem com erro 0 |
| `lang="en"` | lido no DOM de `ano.html`, `ajustes.html` e `ui-kit.html` | presente e visível nos três |

**Fica para o coordenador** (arquivos fora desta parte, ainda com a frase antiga):

| Arquivo | Linha | O que trocar |
|---|---|---|
| `design-system/tomorrow-path/MASTER.md` | 47 e 94–95 | "Você traça o caminho." e "Um caminho que cabe." → "Trace your path.", com `lang="en"` |
| `design-system/tomorrow-path/ui-kit.html` | 335 (`.kit-tagline` na seção do logo) e 528 (espécime de tipo h1) | "Um caminho que cabe." → "Trace your path." |
| `docs/brand/06-aplicacoes.md` | 8 e as tabelas das seções 3 a 5 | "Frase usada em todas as aplicações: Um caminho que cabe." → "Trace your path." (os PNG já estão recompostos) |
| `docs/plan/06-decisoes-pendentes.md` | 15 e 35 | decisões 6 e 21 como resolvidas (a linha 47 já diz "Trace your path") |
| `docs/README.md` | 54 | "proposta: 'Você traça o caminho.'" → "Trace your path." |
| `docs/design/dados-do-dia.md` | 95 | idem |
| `.superdesign/design-system.md` | 82 | "Um caminho que cabe." → "Trace your path." |
| `docs/design/interacoes/04-marco-do-ano.html` | 120 | `.almanac__motto` → "Trace your path.", com `lang="en"` |
| `docs/design/drafts/ano.html` | 39 | itálico da `.capa__tag` (achado 1) |
| `design-system/tomorrow-path/specimen-mobile.png` | — | não foi tocado: a página a 390 px já não bate com o kit atual (altura e posições diferentes), então trocar só a seção deixaria a imagem errada. Precisa de recaptura inteira |

Os briefs, as críticas e as revisões antigas (`critica-*`, `04-revisao-*`, `10-revisao-v4.md`) citam
as frases anteriores como histórico e ficam como estão. Observação sem relação com a frase: na
prancha de abas do kit, no tema Noite, a aba sobre a placa clara fica com texto de baixo contraste.

**Riscos de afirmação.** Uma afirmação nova sobre terceiros: o critério 3.1.2 da WCAG e as exceções
dele, lidos na fonte em 25/10/2026. A raiz comum de "trace" e "traçar" e o comportamento do Narrador
estão marcados como inferidos.

### Rodada 3 (V2, iteração 4), 25/10/2026

Revisão com a skill `marketing:brand-review` sobre este arquivo e `01-plataforma-de-marca.md`, depois
das mudanças desta rodada (frase de marca, seção 6, glossário). Guia: `01` §2, §6 e §8 (metáfora,
pilares, personalidade), este arquivo §1, §4 e §6, e as decisões 6 e 20 do dono. Buscas feitas nos
dois arquivos: "Um caminho que cabe", "folga", "marco", "modo", "ritual", "coube", "Itaú", "São
Paulo", "IPVA", ponto de exclamação, "jornada", "rumo", "seção 6" (referências antigas à
autoverificação, que passou a ser a seção 7) e as variantes do nome.

**Avaliação geral.** A voz não mudou; o que mudou foi o lugar onde ela falhava: a manchete. As
telas tinham a voz certa no corpo e um `h1` escrito como título de relatório (dois-pontos, ponto e
vírgula, contagem de categoria, termo de desenho). A seção 6 trata disso com um teste único (ler em
voz alta) e regras curtas, e a tabela 6.4 mostra que todas as 14 telas cabem nas regras sem perder
o número. Na frase de marca, o risco era trocar um aforismo por outro; a escolha ("Você traça o
caminho.") passa nos seis critérios porque é declarativa, sem destino e sem imperativo. Problemas
encontrados e corrigidos:

| # | Problema | Onde | Gravidade | Correção feita |
|---|---|---|---|---|
| 1 | "O que fica em aberto" dizia que a frase de marca estava resolvida, o que contradiz a reabertura pelo dono | `02` §7, itens 1 e 3 | alta | itens reescritos: reaberta em 25/10/2026, proposta em `01` §5, arquivos que ainda trazem a frase antiga listados para propagação |
| 2 | depois de inserir a seção 6, as referências "seção 6" apontavam para a autoverificação | `01` §11; `02` resumo | média | renumeradas para seção 7; as referências novas (6.2, 6.3) conferidas uma a uma |
| 3 | "folga" sobrevivia na prosa do propósito e do pilar 1 depois de a interface passar a "margem" | `01` §1 e §6 | média | trocado por "margem" |
| 4 | a tabela 6.4 inventava a temperatura das 22:00 (22°) para o rótulo do Encerramento | `02` §6.4 | média | linha refeita: o texto fica igual; o dado novo fica para quem aplicar, em `dados-do-dia.md` |
| 5 | manchete do Ano com 10 palavras ("Faltam 68 dias, com 19 livros lidos e R$ 7.200 guardados.") | `02` §6.4 | baixa | duas frases, 9 palavras |
| 6 | item 6 do "em aberto" explicava Livre com "folga" | `02` §7 | baixa | "margem", mantendo o nome da variável `folga` da arquitetura |
| 7 | as opções em inglês da frase de marca eram gêmeas das em pt-BR e inflavam a lista de 12 | `01` §5 | baixa | marcadas como gêmeas; só a 8 fica como tradução oficial; os critérios 1 e 4 se medem em pt-BR |

**O que não foi mexido, e por quê.**

- Os exemplos de §2 e §5 usam dois-pontos no corpo de cartões ("Restaurantes passou do limite:
  R$ 812,40 de R$ 600,00"). A regra 3 de §6.2 é da manchete; no corpo, dois-pontos antes de um número
  é leitura normal. Ficam.
- "marco aberto" na tabela da revisão B3a e "marco" nas colunas "antes" e "evitar" são histórico ou
  contraexemplo.
- "estoura" em `01` §1 é prosa interna sobre o produto; na tela continua "passou do limite".

**Decisões que invertem rodadas anteriores** (para quem ler o histórico): "marco" → "etapa" desfaz a
escolha da B2a; "folga" → "margem" desfaz a da B3a. As duas vêm da decisão 20 do dono. Os documentos
de desenho (`03-identidade-visual.md`, `07-iconografia.md`, MASTER, ui-kit) seguem chamando os pontos
do percurso de marcos como nome de desenho; o texto que aparece na tela é o daqui.

**Riscos de afirmação.** Nenhuma afirmação nova sobre terceiros. Os "antes" da tabela 6.4 foram
lidos nos 14 HTML de `docs/design/drafts/` em 25/10/2026; os "depois" usam só dados de
`dados-do-dia.md` ("Iteração 4" e "Fatos"). A hora da sincronização do Google Agenda (08:38) e o
estado do Meu Pluggy (Banco do Brasil parado desde 20/10; Nubank e Inter atualizados hoje) vêm de lá.

**Fica para o coordenador** (arquivos fora desta parte): a propagação da frase de marca listada em
`01` §5; a troca de "marco" por "etapa", de "folga" por "margem", de "Rituais" por "Horários" e da
aba "Caminho" por "Meses" nos HTML, no MASTER e no ui-kit (onda das telas); a temperatura das 22:00
em `dados-do-dia.md`; conferir se `01-decisao-de-direcao.md` §7 e `docs/plan/01-product-brief.md`
usam "marco" ou "folga" em texto de tela.

### Rodada 2 (B2a-2, troca de nome), 24/10/2026

Revisão com a skill `marketing:brand-review` sobre este arquivo e `01-plataforma-de-marca.md`,
usando como guia a decisão de direção (§1, §2, §4 e §9), as regras de copy das salas e o brief
B2a-2. Buscas feitas nos dois arquivos:

- **nome anterior:** aparece uma vez, na nota sobre a troca de nome no topo do `01`;
- **variantes do nome** ("Tomorrow Path", "tomorrowpath", "TP", "TomorrowPath App"): só na coluna
  do que não usar;
- **palavras proibidas** ("experiência", "jornada", "potencializar", "revolucionar"), ponto de
  exclamação e emoji: só nas colunas "errado", "antes" e "não dizer", como contraexemplo;
- **"caminho" em texto de tela:** só na frase de marca e na abertura (exemplo 16).

**Avaliação geral:** a troca de nome não mexe na voz; o risco era a metáfora vazar para a tela e
virar cobrança ("saiu do caminho") ou frase inspiracional ("rumo ao futuro"). Os dois arquivos
agora deixam o caminho na marca e mantêm a tela concreta. Problemas encontrados e corrigidos:

| # | Problema | Onde | Gravidade | Correção feita |
|---|---|---|---|---|
| 1 | "Planos que cabem." não conversa com um nome em inglês: quem lê pt-BR não encontra "caminho" em lugar nenhum | `01`, seção 5 | alta | frase de marca trocada para "Um caminho que cabe.", com reavaliação e três alternativas |
| 2 | a palavra "amanhã" teria dois sentidos na tela (o dia seguinte em "Para amanhã" e o futuro do nome) | `01` seções 2, 5 e 10; `02` glossário | alta | regra: na interface, "amanhã" é só o dia seguinte; alternativa C descartada por isso |
| 3 | a metáfora podia virar culpa: "fora do caminho", "saiu do caminho" | `01` seções 8 e 10; `02` seções 1, 2 e 3 | alta | entraram nas colunas do que não dizer; exemplo 14 passou a usar esse "antes" |
| 4 | dois nomes para o desenho da meta ("caminho" e "percurso") | `01` seção 2; `02` glossário | média | "percurso" na interface, como em `03-identidade-visual.md`; "caminho" só na marca |
| 5 | pilar 3 tinha virado "pausar e desistir também são caminhos", aforismo de coach | `01`, seção 6 | média | voltou a "Pausar e desistir são escolhas." |
| 6 | pronúncia misturava "tomorrow" britânico com "path" americano | `01`, seção 7 | baixa | duas pronúncias coerentes, as duas aceitas |
| 7 | a regra "o nome só aparece para dizer a origem" não cobria os exemplos de permissão e de exportação da própria tabela | `01`, seção 7 | baixa | regra ampliada: origem do dado, o que o app faz ou não faz, o que está ligado |
| 8 | exemplo 16 citava F-00, que é o esqueleto técnico, não a tela de abertura | `02`, seção 5 | baixa | marcado "sem ID no brief" |
| 9 | exemplo 17 inventava um rótulo "Último envio às…" nas salas, que não existe no contrato F-35 | `02`, seções 2 e 5 | baixa | ficou só "Conectado ao TomorrowPath" |
| 10 | "caixa alta por CSS" apagaria o P do nome | `01` seção 7; `02` seção 4 | baixa | regra nova: o nome nunca passa por `text-transform: uppercase` |

### Rodada 1 (B2a), 24/10/2026

Onze correções, todas mantidas nesta versão: pilar 4 sem "tudo fica no seu PC" (V1 leva dados
para fora por escolha, F-40 e F-44); promessa "num ritual curto" em vez de "em poucos minutos";
contagem do glossário; botões sempre com verbo; nenhuma saudação; exemplo 1 com rótulos e
dois-pontos; "atrás do ritmo por…" unificado; regra de sinal para listas de um tipo só; "limite
estourado" só como nome interno; conta do "Ver se cabe" marcada como fictícia; resumos curtos.

### Riscos de afirmação

A única afirmação comparativa ("nenhum dos apps estudados liga meta a custo em horas e reais") é
de uso interno e vem da síntese da pesquisa, com fontes lá. "Google Agenda" foi verificado na
fonte (`01`, seção 9) e a exceção da WCAG 3.1.2 para nomes próprios também (`01`, seção 7). O
rótulo exato do link no aviso do Google e o nome mostrado na tela de consentimento estão
marcados como inferidos. Existe um banco chamado Tomorrow (decisão de direção, §1; fonte
https://www.tomorrow.one/en-EU/banking/, acesso em 24/10/2026, via `00-exploracao.md`); para uso
pessoal não pesa, e se o produto um dia for público a busca de marca é refeita.

### O que fica em aberto

1. ~~**Frase de marca**~~ **Resolvido em 25/10/2026 (V3):** o dono escolheu "Trace your path."
   (decisão 21). A decisão de direção, o brief, o banner, as aplicações, o ui-kit, Ajustes e Ano já
   usam a frase; o que falta propagar fora desta parte está na rodada 4, acima.
2. ~~**Frase interna**~~ **Resolvido em 24/10/2026:** a decisão de direção (§3) e o brief já dizem
   "ver o caminho até o amanhã e decidir o próximo passo".
3. ~~**Banner do README**~~ **Resolvido em 25/10/2026 (V3):** `readme-banner.svg`, os PNG de
   `assets/brand/aplicacoes/` e `03-identidade-visual.md` trazem "Trace your path.".
4. **Estado depois de desistir:** "Encerrada", porque "desistida" não existe em bom português e
   "Abandonada" pesa. Se o dono preferir o vocabulário do Gaming Room ("Abandonado"), basta trocar
   na tabela de estados.
5. **Erro de fatura em PDF:** os leitores por banco vão definir o texto exato ("o modelo que o
   TomorrowPath conhece para este cartão" pode virar o nome do cartão).
6. **Nomes das variáveis do dia:** em `03-arquitetura.md` §5.1, `livre` é o tempo **antes** da
   margem (a variável se chama `folga`); na tela, "Livre" é o tempo **depois** da margem (a `capacidade` de lá). A tabela do
   "Vocabulário fixado" faz a ponte. Renomear as variáveis da arquitetura evitaria o tropeço na
   implementação; o arquivo não é da C1a, a troca fica com o coordenador.

## Correções da revisão B3a

Parte C1a (verbal e produto) da revisão `04-revisao-de-marca-identidade.md`, aplicada em
24/10/2026. Arquivos alterados: este, `01-plataforma-de-marca.md`, `01-decisao-de-direcao.md` e
`docs/plan/01-product-brief.md`. "C1b" quer dizer que o achado (ou a parte dele) está nos arquivos
da outra parte; "coordenador" quer dizer que o arquivo não está na lista de nenhuma das duas.

### Importantes

| Achado | O que mudou | Onde |
|---|---|---|
| I1 passo "Revisando" × "Revisado" | **Corrigido na parte verbal.** Passos fixados: Importado · Revisado · Fechado; o passo atual mostra "Revisado: faltam 4 para revisar". "Revisando" só como verbo ("Continuar revisando"). MASTER §5, `03` §2 e ui-kit ficam com a C1b; `.superdesign/design-system.md` linha 60 com o coordenador | aqui, "Vocabulário fixado"; `01-plataforma` §10 (estados); `01-decisao` §7; brief, tabela de rituais |
| I2 ação "Concluir fechamento" × "Fechar o mês" | **Corrigido na parte verbal.** Botão "Fechar outubro"; "Fechar o mês" só sem o mês na tela; "concluir o fechamento" entrou na coluna "evitar". MASTER e ui-kit ficam com a C1b | aqui, "Vocabulário fixado", glossário (Dinheiro) e exemplo 13; `01-plataforma` §10 (rituais e estados); `01-decisao` §7; brief, tabela de rituais |
| I3 Livre, Planejado e Sobra (definições e números) | **Corrigido.** Uma definição para cada número, ligada às variáveis de `03-arquitetura.md` §5.1 (Livre = `capacidade`, Sobra = `saldo`), e os números do apêndice (4 h 43 · 1 h 25 · 3 h 18). "Livre hoje: 3 h 20" virou 4 h 43; o exemplo 1, marcado como fictício, foi refeito sobre o Livre do apêndice. O glossário ganhou "sobra (do dia)". Os números do ui-kit ficam com a C1b | aqui, "Vocabulário fixado", §1, glossário (Tempo), exemplo 1 e nota de cálculo; `01-plataforma` §5; `01-decisao` §7; brief, tabela de rituais e apêndice |
| I4 promessas maiores que o produto | **Corrigido.** "Entram sozinhos" → "entram por arquivo, agenda e salas são lidas sozinhas"; "fecha o mês em 10 minutos" → "revisa só o que as regras não resolveram e fecha o mês"; "fatura revisada em 10 minutos" → "em até 10 minutos depois que as regras aprendem"; "toda meta diz" → "cada meta pode dizer". Também alinhei ao critério de sucesso (≤ 15 min no 1º mês, ≤ 10 a partir do 3º) a tabela da promessa, a linha "a fatura fecha" e o tempo-alvo do Mês no brief | `01-plataforma` §1, §4 e pilares 1 e 2; brief, "Para quem e para quê", princípio 2 e tabela de rituais |
| I5 a I10 | Não são da C1a (ícones, foco, horizonte, estado vazio, câmbio e estorno no kit). Para I10, o formato do câmbio e o texto do estorno no leitor de tela estão fixados aqui, para a C1b usar | C1b; aqui, "Vocabulário fixado" e §4 (moeda estrangeira) |

### Terminologia (seção 5 da revisão)

| Conceito | O que mudou | Onde |
|---|---|---|
| passo do fechamento | Revisado (ver I1) | "Vocabulário fixado" |
| ação de fechar o mês | Fechar outubro (ver I2) | "Vocabulário fixado" |
| números do dia | Livre, Planejado, Sobra (ver I3) | "Vocabulário fixado", glossário |
| resultado do mês | "sobra do mês"; "sobrou" na coluna "evitar". O texto do ui-kit fica com a C1b | glossário (Dinheiro), "Vocabulário fixado" |
| câmbio | formato com a cotação entre parênteses | §4, "Vocabulário fixado" |
| sinal do valor | já estava certo aqui (−R$ 38,00, sem espaço); o espaço vem do ui-kit, C1b | — |
| ícone de Ano e de Metas | o ícone da área Metas na plataforma passou de "marco aberto" a "percurso com bandeira", apontando para `07-iconografia.md`; o resto é da C1b | `01-plataforma` §10 (áreas) |
| Listas | ficam em Salas; saíram de Metas no brief | brief, "Áreas" |
| título da janela | página primeiro (M5) | `01-plataforma` §7 |
| tarefa largada | Deixada de lado (M7) | ver M7 |
| gênero das pílulas | concorda com o objeto (M6) | ver M6 |
| palavras evitadas em texto interno | "ajustar o rumo" → "ajustar cedo"; "se atrasou" → "se a semana apertou" | brief, "Para quem e para quê" |

### Promessas (seção 6 da revisão)

| Afirmação | O que mudou | Onde |
|---|---|---|
| "entram sozinhos", "fecha o mês em 10 minutos", "toda meta diz" | ver I4 | — |
| "Os dados ficam no seu PC" | "Os dados ficam no seu PC; o celular só guarda o que você anotou até o PC responder." | `01-plataforma`, pilar 4 |
| "Integrações externas só leem" | "No MVP, integrações externas só leem", com a ressalva da F-42; o mesmo na linha "agenda" do que o produto não é | brief, princípio 3; `01-plataforma` §3 |
| "nenhum dos apps estudados liga meta a custo" | mantido como uso interno, como a revisão recomenda | — |
| licença OFL e "não lê A" | não são da C1a (`03` §1.1 e §1.3) | C1b |

### Menores

| Achado | O que mudou | Onde |
|---|---|---|
| M1 "Mirante" no corpo da decisão | **Corrigido.** Logotipo, tema, áreas e tipografia dizem TomorrowPath; "Hoje cabe aqui." registrada como descartada. Os nomes das explorações ("exploração Mirante", "Mirante 02") e dos arquivos antigos ficam, porque são histórico | `01-decisao` §3, §4, §5, §6 |
| M2 itens em aberto já resolvidos | **Corrigido.** Marcados como resolvidos em 24/10/2026, depois de conferir a decisão, o brief, o `readme-banner.svg` e `03` | `01-plataforma` §3 e §5; aqui, §6 "O que fica em aberto", itens 1 a 3 |
| M3 README vazio | **Não corrigido pela C1a:** `README.md` não está na lista de nenhuma das partes. Durante esta rodada ele foi preenchido fora da C1a (banner e frase de marca); falta o coordenador conferir o pitch de `01-plataforma` §6 e o estado do projeto | coordenador |
| M4 `<title>` das variantes do logo | **Não corrigido:** `assets/brand/` não está na lista de nenhuma das partes | coordenador |
| M5 ordem do título da janela | **Corrigido.** "Ajustes · TomorrowPath", página primeiro; a linha "título da janela" ficou separada da abertura | `01-plataforma` §7; "Vocabulário fixado" |
| M6 gênero das pílulas | **Corrigido na parte verbal:** regra escrita. O texto do MASTER (invariante 5) fica com a C1b | `01-plataforma` §10; "Vocabulário fixado" |
| M7 estado "Largada" | **Corrigido.** Estado "Deixada de lado", ação "Deixar de lado"; "largar" foi para a coluna "evitar". O valor interno `largada` em `03-arquitetura.md` não é texto de tela e não foi tocado | `01-plataforma` §10; glossário (Tempo); §1 e exemplo 2; brief, encerramento |
| M8 "fechado" e "encerrar" com mais de um sentido | **Corrigido.** A pílula leva o objeto quando há ambiguidade na mesma tela ("Mês fechado", "Fatura fechada", "Sala fechada", "Dia encerrado") | `01-plataforma` §10; "Vocabulário fixado"; glossário |
| M9 ícones do Mês no kit | não é da C1a | C1b |
| M10 tema "Automático" | não é da C1a (`03` §3.3 e MASTER invariante 6). Ajustes > Aparência já está na lista de áreas da plataforma | C1b |
| M11 ilustrações | **Não corrigido:** `05-ilustracoes.md` não está na lista de nenhuma das partes | coordenador |
| M12 "Sobrou", "ele" ambíguo e "enviar" | **Corrigido na parte verbal.** "Sobra do mês" fixada; a frase da captura offline entrou em §2 e no "Vocabulário fixado"; "enviar (do celular para o PC)" entrou no glossário. O texto do ui-kit fica com a C1b | glossário (Dinheiro e Geral); §2 "Outras situações"; "Vocabulário fixado" |
| M13 Listas em dois lugares | **Corrigido.** Metas sem "listas"; Salas com "Listas: filmes, séries e cursos" | brief, "Áreas" |
| M14 banco Tomorrow sem fonte | **Corrigido.** Fonte e data de acesso citadas | `01-decisao` §1; aqui, §6 "Riscos de afirmação" |
| M15 dois `<h1>` no kit | não é da C1a | C1b |

Contagem do glossário refeita: Tempo ganhou "sobra (do dia)" e trocou "largar" por "deixar de
lado"; Geral ganhou "enviar". Total 54.
