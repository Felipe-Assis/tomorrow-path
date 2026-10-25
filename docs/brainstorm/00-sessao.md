# Sessão de brainstorm: Tomorrow Path

Iteração 1, 2026-10-24. Escrita pelo coordenador antes da pesquisa voltar. As conclusões da
seção 5 eram provisórias; a seção 7 registra o que a pesquisa confirmou e o que mudou
(iteração 2).

## 1. Enquadramento

**O que estamos explorando.** Um app pessoal que junta dinheiro, tempo e interesses: importar
extratos e faturas e entender para onde foi o dinheiro; organizar o dia com tarefas e reuniões;
acompanhar metas, hábitos e o que estou lendo e jogando.

**Por que agora.** As duas primeiras "salas" já existem e funcionam: o Reading Room (livros,
255 commits) e o Gaming Room (jogos, release 1.1.0). Cada uma resolveu bem um interesse. O que
falta não é mais uma sala de hobby: é o lugar que liga as salas e cuida do que sustenta todas
elas, o dinheiro e o tempo.

**O que já sabemos.**
- O dono constrói apps pessoais local-first, em pt-BR, com barra alta de qualidade (TDD, a11y,
  design system documentado). Ritmo de trabalho com agentes orquestrados pelo Orca.
- O dinheiro passa por bancos brasileiros e cartão de crédito com fatura mensal. Hoje a
  organização é manual (planilhas).
- A agenda vive no Google (Calendar e Gmail).
- Livros: Calibre + Kindle, ~230 livros. Jogos: Steam (215), PSN, retrô.

**Restrições.** Uma pessoa desenvolvendo, com agentes. PC Windows. Dados do usuário ficam com
ele. Nada de nuvem obrigatória. Os dois apps prontos não podem regredir por causa do novo.

**Um bom resultado desta sessão.** Saber o que o produto é e o que não é, qual a primeira fatia
que vale construir, como ele conversa com as salas que já existem e qual a direção de marca.

## 2. O problema, de perto

### Três trabalhos que o usuário quer resolver

| Quando… | quero… | para… |
|---|---|---|
| a fatura do cartão fecha | entender em 10 minutos o que gastei, o que é parcela antiga e o que é novo | saber se o mês está sob controle sem abrir planilha |
| começo o dia | ver reuniões, tarefas e quanto tempo livre sobra de verdade | não prometer mais do que cabe |
| olho para a semana ou o mês | ver se estou vivendo o que quero (ler, jogar, aprender) e não só trabalhando e pagando contas | ajustar o rumo cedo, sem culpa |
| defino uma meta (viagem, 24 livros, zerar um RPG) | saber quanto ela custa em horas e em reais | fazer planos que cabem na vida real |
| chega dezembro | ver o ano inteiro: dinheiro, livros, jogos, metas | ter memória e orgulho do ano |

Trabalhos emocionais: **controle sem ansiedade** (o mês não é uma surpresa), **permissão**
(saber que sobra tempo e dinheiro para o hobby tira a culpa de usá-lo), **memória** (o ano em
revisão).

### Sintoma e causa

| Sintoma | Causa estrutural |
|---|---|
| "Não sei para onde foi o dinheiro" | dados espalhados em bancos, fatura em PDF; parcelamento distorce o mês; categorizar à mão cansa e a planilha é abandonada |
| "Meu dia sempre estoura" | agenda de trabalho e vida pessoal não se encontram; ninguém mostra a capacidade do dia |
| "Nunca tenho tempo para ler/jogar" | metas não estão ligadas a tempo nem a dinheiro; ficam como desejo |
| "Já tentei apps assim e larguei" | manutenção vira trabalho; nenhum ritual puxa o usuário de volta |

**A ideia que organiza tudo:** dinheiro, tempo e atenção são os três recursos. Toda meta gasta
algum deles. Quase todo app cuida de um recurso só (Mobills cuida de dinheiro, Sunsama de tempo,
Goodreads de leitura). O valor que só um hub pode entregar é **ligar cada meta ao que ela custa
em horas e reais**, e mostrar se o plano cabe.

### Perguntas "como poderíamos" (HMW)

1. Como poderíamos transformar o fechamento da fatura num ritual de 10 minutos em vez de uma
   tarefa temida?
2. Como poderíamos mostrar num olhar se hoje, a semana e o mês estão no rumo, sem virar painel
   de KPIs?
3. Como poderíamos ligar cada meta ao custo em tempo e dinheiro, para que os planos sejam
   realistas?
4. Como poderíamos capturar gastos e hábitos no celular sem construir um app de celular?
5. Como poderíamos manter o app útil depois de duas semanas sem abrir, com uma volta sem culpa?
6. Como poderíamos aproveitar as salas existentes sem amarrar o ciclo de release delas?
7. Como poderíamos deixar interesses virarem metas sem transformar hobby em obrigação?

## 3. Divergir: formas possíveis do produto

| # | Forma | Ideia | O que tem de bom | O que preocupa |
|---|---|---|---|---|
| A | Super app | um monolito que absorve Reading Room e Gaming Room e soma finanças e rotina | um banco só, cruzamentos fáceis | migração enorme de dois apps prontos; integrações de plataforma (Kindle MTP, Steam VDF) num processo só |
| B | A casa e as salas | hub que mostra Hoje/Semana/Mês/Ano, é dono de finanças, rotina e metas; as salas seguem como apps e expõem um resumo por API local | reaproveita tudo sem tocar no que está pronto; cada sala evolui no próprio ritmo | o hub depende das salas estarem rodando; contrato a manter |
| C | Rituais em vez de módulos | não há "módulo de finanças"; há rituais: planejar o dia (5 min), fechar o dia, revisão semanal, fechamento do mês, almanaque do ano. Cada tela pertence a um ritual | resolve o abandono: o ritual chama o usuário de volta | exige disciplina de design; difícil achar "onde está" uma coisa |
| D | Diário automático (inverso) | em vez de planejar, registrar: uma linha do tempo do que aconteceu (gastos, sessões de jogo, livros, reuniões), montada sozinha; o plano nasce de olhar para trás | zero digitação; memória forte | não ajuda a decidir o amanhã |
| E | Só finanças primeiro | construir a sala de dinheiro como app próprio, igual às outras; o hub vem quando houver 3+ salas | foco, valor rápido | adia a visão de vida inteira, que é o pedido |
| F | O calendário como espinha | tudo vira tempo: metas viram blocos recorrentes no Google Calendar, contas viram eventos | o celular já está coberto pelo Google | fica refém da API do Google; finanças não cabem em calendário |
| G | Não construir tarefas (remover) | o Google Tasks/Calendar continua sendo o lugar das tarefas; o hub só lê e reflete | nada de reinventar um Todoist | depende de quanto o Google Tasks atende |
| H | Assistente sobre os dados | um servidor MCP sobre os dados do hub (e das salas), para perguntar ao Claude "quanto gastei com jogos este ano?" ou "planeje minha semana" | barato de fazer, alto valor para quem já vive no Claude | precisa de dados limpos antes |
| I | Almanaque anual | o produto é um livro do ano: plano de janeiro, páginas mensais, retrospectiva de dezembro, imprimível | identidade forte, ritual anual | pouco uso no dia a dia |

## 4. Provocar

**O argumento mais forte contra.** Apps "tudo em um" morrem porque manter o sistema vira um
segundo emprego. O dono já mantém dois apps. Somar finanças, rotina e metas são três produtos.
O risco é construir um hub bonito que abre duas vezes. Resposta: ancorar em dois gatilhos que já
existem e não dependem de força de vontade, a **fatura mensal** (obrigatória) e a **agenda do
dia** (vem sozinha do Google, zero digitação).

**Quem vai odiar isso?** O próprio usuário no dia 5 de cada mês, diante de 200 lançamentos para
categorizar. Logo: importar, aplicar regras, sugerir categoria e pedir revisão só das exceções.
O ritual tem que caber em 10 minutos.

**O que não estamos vendo? O celular.** As salas de leitura e jogos funcionam local-first porque
a atividade acontece no PC (Calibre, Kindle por cabo, Steam). Dinheiro e rotina acontecem na
rua. Esta é a tensão estrutural do projeto. Saídas possíveis, da mais barata à mais cara:
1. usar o Google Calendar e o Google Tasks como superfície de captura no celular;
2. ler no Gmail os e-mails de notificação de compra do cartão (captura automática de gastos);
3. um bot de mensagem para registrar gasto ou hábito em uma linha;
4. PWA acessada pela VPN doméstica (Tailscale) para consultar o "Hoje".
Um app nativo de celular fica fora.

**E se o contrário fosse verdade?** "O hub não deveria ter dados próprios, só visões." Vale para
tarefas e agenda (o Google já guarda). Não vale para finanças: ninguém guarda esses dados de um
jeito usável, e é aí que o hub precisa ser dono.

**A versão 10x.** Um "chefe de gabinete" pessoal: prepara a revisão semanal, concilia a fatura,
sugere o que ler ou jogar com o tempo livre da semana e rascunha o orçamento do mês. A forma H
(MCP) é o primeiro degrau barato dessa versão.

**Armadilha a evitar: paridade de recursos.** Não é para clonar YNAB, Sunsama e Todoist. Cada
recurso entra só se servir a um ritual.

## 5. Convergir (provisório)

Minha recomendação, a validar com a pesquisa:

1. **Forma B organizada pela forma C.** Um hub federado cujas telas são rituais (Hoje, Semana,
   Mês, Ano), não módulos. Dinheiro, tempo, metas e salas são fontes de dados; as telas são os
   momentos em que o usuário decide algo.
2. **Finanças é a primeira peça nova.** Tem gatilho mensal natural, nenhuma ferramenta atual é
   dona desses dados, e o pedido começa por aí. Fica **dentro** do repositório do hub (um
   processo, um banco), porque metas precisam cruzar com orçamento e com tempo.
3. **As salas existentes ficam como estão.** Integração por um "contrato de sala": cada app expõe
   um resumo somente leitura e links profundos; o hub lê pela rede local e guarda a última
   leitura para funcionar com a sala desligada. Sem submódulos, sem ler o SQLite dos outros.
   (A auditoria A1 vai confirmar ou derrubar isso.)
4. **Tempo sem reinventar tarefas.** Agenda e tarefas vêm do Google; o hub mostra a capacidade do
   dia e escreve blocos de tempo para metas. Tarefas próprias só se o Google Tasks não bastar.
5. **Metas são a cola.** Uma meta pode ter custo em horas e em reais, pode apontar para itens das
   salas (um livro, um jogo) e tem o progresso calculado a partir dos dados (livros terminados,
   horas jogadas, valor guardado) sempre que possível, sem registro manual.
6. **Celular pela porta dos fundos.** Google como superfície de captura, e-mails de compra como
   fonte automática; bot e PWA ficam para depois.
7. **MCP somente leitura cedo.** Expor os dados ao Claude custa pouco e serve ao dono desde a
   primeira semana.

### Suposições mais arriscadas e o teste mais barato

| Suposição | Se estiver errada… | Teste barato antes de construir |
|---|---|---|
| Dá para importar fatura e extrato de forma confiável | o ritual mensal não fecha em 10 min | pegar as 3 últimas faturas e extratos reais e ver os formatos disponíveis (OFX/CSV/PDF) |
| O usuário faz o ritual mensal | finanças vira mais uma planilha abandonada | fazer um fechamento manual guiado por um roteiro escrito no próximo vencimento |
| A API do Gmail é viável para app pessoal não verificado | captura automática de gastos cai | pesquisa R2 + criar um projeto OAuth de teste |
| As salas rodando junto não são um incômodo | o hub mostra buracos | medir quantas vezes por semana as salas estão abertas; testar cache da última leitura |
| O hub é aberto todo dia | vira o almanaque de dezembro | colocar o "Hoje" como página inicial do navegador por duas semanas, com um protótipo estático |

## 6. Registro

**Ideias que seguem:** B + C (hub federado por rituais); finanças primeiro, dentro do hub;
contrato de sala; metas com custo em tempo e dinheiro; MCP somente leitura.

**Perguntas para a pesquisa:** formatos de exportação dos bancos e Open Finance para pessoa
física (R1); Gmail e Calendar para app pessoal, e o problema do celular (R2); por que apps tudo
em um falham (R3); o que dá para reaproveitar e se submódulos fazem sentido (A1).

**Deixado de lado por enquanto:** multiusuário, recursos sociais, app nativo de celular,
gestão de carteira de investimentos além do patrimônio total, saúde e exercício, gamificação no
estilo Habitica.

## 7. Iteração 2: o que a pesquisa confirmou e o que mudou

Revisão do coordenador depois da onda 1 (`docs/research/01` a `05`).

### Confirmado

| Hipótese da iteração 1 | Evidência |
|---|---|
| Hub federado, não suíte | Os "Life OS" morrem de configuração e manutenção; os que duram puxam dados de outros apps e têm uma ação diária curta (R3 §5, 12 evidências com fonte) |
| Finanças primeiro, dentro do hub | Nenhum app brasileiro trata bem fatura, parcela e pagamento de fatura; é a reclamação mais comum (R1 §2–3) |
| Salas independentes, sem submódulos | A auditoria do código das duas salas chegou à mesma conclusão por outro caminho (A1 §6–7) |
| Google como fonte da agenda | Calendar só leitura é barato e estável com `syncToken` (R2 §4) |
| Sem culpa | Estudos sobre streak que zera e a regra "não falhe duas vezes" (R2 §3); metas sem prazo por padrão (R3 §6) |

### Mudou

| Antes | Depois | Por quê |
|---|---|---|
| E-mails de compra no Gmail como captura automática | **Gmail fora** | escopos restritos, token de 7 dias em teste, risco de bloqueio (R2 §4.2). O Meu Pluggy cobre o "gasto antes da fatura" de forma legal e gratuita (R1 §3.3) |
| Sincronização bancária parecia impossível sem agregador pago | **Meu Pluggy na V1** | o titular acessa os próprios dados do Open Finance por API, até 5 conexões, sem custo |
| "Não construir tarefas" | **Tarefas locais mínimas** | o Google Tasks não modela hábito nem ligação com meta; a PWA resolve a captura no celular (R2 §5) |
| Celular "pela porta dos fundos" (Google, bot) | **PWA por Tailscale Serve na V1** | é a única opção com HTTPS real sem abrir porta; o bot perde mensagens com o PC desligado mais de 24 h (R2 §5) |
| Livros e jogos lidos das salas desde o início | **Links primeiro, contrato de resumo no fim do MVP** | o hub precisa ser útil sozinho; o contrato é pequeno, mas mexe em dois apps prontos (A1 §7) |
| Interesses "como metas" de forma genérica | **Unidade honesta e listas finitas** | metas por contagem são manipuladas (livros curtos); horas e listas com % funcionam melhor (R3 §6) |

### Novo

- **"Caber" é a ideia central.** A pergunta que liga dinheiro, tempo e metas é "isso cabe?": no
  dia, no mês, no ano. Virou a ideia da marca (`docs/brand/01-decisao-de-direcao.md` §3).
- **Nome: TomorrowPath.** A exploração propôs "Mirante" (o ponto alto da casa); o dono ficou com o nome original, porque "Path" é o caminho que conecta tudo até o futuro. O caminho passou a fazer parte do conceito visual, junto da janela e do horizonte.
- **A linha do horizonte do dia** como elemento-assinatura do Hoje: a metáfora da marca vira a
  visualização da capacidade.

### Próximos testes baratos (antes de código)

1. Pegar as faturas e extratos dos últimos 3 meses e conferir os formatos (define F-13).
2. Fazer um fechamento de mês guiado só por roteiro escrito, cronometrado.
3. Usar o protótipo estático do Hoje (drafts do Superdesign) como página inicial do navegador por
   uma semana e anotar o que faltou.
