# Guia do TomorrowPath

Como usar o que já está pronto. O app abre em `http://127.0.0.1:8792` (como instalar e rodar está em
[dev/rodar-e-verificar.md](dev/rodar-e-verificar.md)). Tudo fica neste PC: o banco é um arquivo local e as
chaves ficam no cofre do Windows.

Este guia cobre o dinheiro (importar, revisar e fechar o mês, investimentos), o tempo (Hoje, Semana, hábitos,
horários e céu), as metas e as salas.

## O que ainda não existe

Quatro coisas do plano ainda não estão no app. Ele funciona sem elas, e cada uma depende de um passo seu.

| O que | Como está hoje | O que falta |
|---|---|---|
| CSV dos bancos | Extrato e fatura entram só em OFX. Ao importar, a tela diz "Por enquanto, só OFX. CSV e PDF dos bancos chegam com os próximos leitores." | Você baixa os arquivos de cada banco (passo T-1, em [plan/09-fase-menos-1.md](plan/09-fase-menos-1.md) §2) e guarda em `C:/Users/Felipe/Documents/Extratos`, fora do repositório. Os leitores de CSV por banco (WP 1.4) vêm depois, com arquivos fictícios. Você confere cada um no seu PC. |
| Fatura do cartão em PDF | A fatura entra só em OFX, quando o banco oferece. Fatura em PDF não é lida. | O mesmo passo T-1, com as faturas em PDF. O leitor de PDF (WP 1.5) espera esses arquivos. |
| Agenda do Google | O Hoje diz "Sem agenda conectada, o dia conta só a janela e as tarefas." Os números usam só a janela do dia e as tarefas. | Você cria o projeto no Google Cloud e o cliente OAuth desktop (passo P-G, em [04 §1.2](plan/04-integracoes.md)). Depois vem a conexão pelo app. |
| Celular (PWA pelo Tailscale) e fila offline | O app só abre no PC. O envio de arquivo pelo celular também espera isso. | Você instala o Tailscale no PC e no celular (passo P-T, em [dev/celular.md](dev/celular.md)). Depois vêm a instalação no celular e a fila para quando o PC estiver desligado. |

Quando cada uma entrar, este guia ganha a seção dela.

## Fechar o mês, passo a passo

O fechamento junta tudo o que entrou no mês, deixa você conferir e guarda uma foto dos números. O alvo é fechar
em até 15 minutos. Os arquivos reais ficam fora do repositório (em `C:/Users/Felipe/Documents/Extratos`).
Esta seção substitui o roteiro manual de [plan/09-fase-menos-1.md](plan/09-fase-menos-1.md) §1, que era só
para medir o tempo de fechar à mão.

Os caminhos abaixo são as telas do app. Mês fica na barra lateral (tecla `3`), com três abas: Calendário,
Fechamento e Importação.

1. **Baixe os arquivos do mês.** Peça sempre o mês fechado.

   | Fonte | Arquivo | Como entra hoje |
   |---|---|---|
   | Conta e cartão do Nubank, do Inter e do Banco do Brasil | OFX do extrato, e da fatura quando o banco oferece | Mês › Importação |
   | Conta e cartão, quando o banco só dá CSV ou PDF | CSV ou PDF | Ainda não (veja "O que ainda não existe") |
   | B3 | Relatório Consolidado mensal, em Excel, da Área do Investidor | Dinheiro › Importar |
   | B3, para dividendos e negociações | Relatório de Movimentação ou de Negociação, em Excel | Dinheiro › Importar |
   | OKX | CSV de Funding History e de Trading History | Dinheiro › Importar |
   | Inter nos EUA (DriveWealth) | Extrato mensal em PDF, que chega por e-mail | Dinheiro › Importar |

   O Banco do Brasil só deixa baixar cerca de 60 dias por vez, e só no computador. Baixe todo mês para não
   perder dias.

2. **Importe o extrato ou a fatura.** Em Mês › Importação, escolha a conta, escolha o arquivo OFX e leia a
   prévia. Nada é gravado antes de você conferir. Cada linha parecida com uma que já está no app aparece em
   "Para conferir", e você diz "É o mesmo lançamento" ou "São lançamentos diferentes". Depois use
   "Importar N lançamentos". Se o arquivo já foi importado, o app avisa e mostra o lote em "Últimas
   importações". Dá para descartar a prévia ou desfazer uma importação, desde que os lançamentos dela não
   tenham sido editados depois.

3. **Importe os investimentos.** Em Dinheiro › Importar, mande o relatório da B3 (informe o mês e marque que
   conferiu), os CSVs da OKX e o extrato da DriveWealth. Cada um tem prévia antes de gravar. Veja
   "Investimentos" abaixo.

4. **Revise os lançamentos.** Em Dinheiro › Lançamentos, a fila de revisão mostra um lançamento por vez, com a
   categoria. Corrija a categoria quando precisar e use "Marcar como revisado", ou "Pular por agora". Ao
   corrigir, o app oferece criar uma regra e mostra quantos lançamentos ela alcança. Em Mês › Importação, o
   botão "Confirmar os N com categoria por regra" confirma de uma vez os que as regras já categorizaram.

5. **Confira o que não é gasto.** Pagamento de fatura e transferência entre contas suas não entram nas saídas.
   O pagamento da fatura é uma transferência, e as compras do cartão já estão na própria fatura. Estorno
   reduz o gasto da categoria, e IOF de compra em dólar fica ligado à compra. Se o app propuser uma
   transferência, confirme em Dinheiro › Lançamentos.

6. **Veja o fechamento.** Em Mês › Fechamento, a manchete diz quanto sobrou no mês ("Sobram R$ 2.529,65 em
   outubro."), com entradas, saídas, categorias e limites. A barra de cada categoria que passou do limite
   mostra o excesso em texto. O que ainda falta (lançamento sem categoria, fatura sem conferir, prévia aberta)
   aparece na lista "Falta no mês", e o botão de fechar só funciona quando ela está vazia.

7. **Feche o mês.** O botão "Fechar outubro" (o nome muda com o mês) confere as contas e as faturas listadas e
   grava o fechamento. Os números do mês passam a vir dessa foto e não mudam mais, nem quando você importa
   outro arquivo ou o dólar muda. Se um arquivo trouxer lançamentos de um mês já fechado, eles ficam fora do
   fechamento.

8. **Reabra só se precisar.** "Reabrir" pede um motivo e libera a correção. O fechamento anterior fica no
   histórico. Depois da correção, feche de novo.

Se fechar antes do fim do mês (a fatura do Nubank fecha no dia 24), o fechamento usa só os dados conhecidos
até aquele dia. Os investimentos entram avaliados na mesma data.

## Dinheiro

O dinheiro fica na barra lateral, em Dinheiro, com seis telas e Investimentos à parte.

- **Contas.** Conta corrente, cartão e carteira, com o saldo e a data dele. O cartão mostra "fecha dia 24 ·
  vence dia 1". Saldo inicial não é receita. As contas de investimento (B3, OKX, DriveWealth) ficam à parte,
  e a importação delas exige que a conta exista antes. Arquive em vez de apagar.
- **Lançamentos.** Todos os lançamentos do mês, com a fila de revisão e a categoria. Um lançamento novo
  nasce "para revisar" e só entra nos totais definitivos depois de revisado. Lançar à mão é exceção, no bloco
  "Lançar à mão" de Mês › Importação.
- **Categorias.** Saídas e Entradas, com dois níveis (filha sob a mãe).
- **Regras.** Uma regra põe a categoria nos lançamentos que se repetem ("Sempre que a descrição tiver "UBER",
  usar Transporte."). Vale a primeira regra que combina, na ordem de prioridade, e nunca muda uma categoria
  que você já revisou. A tela mostra quantos lançamentos do mês receberam categoria por regra.
- **Limites.** Um limite por categoria e por mês. A barra diz "Restam R$ 119,78" ou "Passou R$ 212,40", com
  ícone e texto. Defina o limite na mãe ou nas filhas do mesmo mês, nunca nos dois.
- **Importar.** Investimentos (B3, OKX e DriveWealth). Extrato e fatura de banco entram por Mês › Importação.

**Fatura, parcela e dólar.** A fatura do cartão mostra as compras, as parcelas ("3/10"), os estornos e os
pagamentos. Parcela futura aparece como compromisso do mês, com a origem dela (informada ou estimada). Compra
em dólar guarda o valor original, o valor em reais e a cotação. O IOF pode ser um lançamento à parte.

**Contas fixas e calendário.** Em Mês › Calendário, o mês vai do dia 1 ao fim, com o ciclo da fatura marcado. A
camada Vencimentos vem desligada. Nela você cadastra contas fixas (nome, dia do mês, valor esperado) e liga
cada uma à saída real do mês. A conta ligada sai da cor do dia, mas continua no total gasto.

**Exportar.** Em Ajustes › Exportar você baixa tudo em CSV ou XLSX. A exportação não leva chaves nem senhas.

## Investimentos

Investimentos mostra quanto você guardou e quanto vale hoje, mês a mês, com a origem e a data de cada
número. O app só acompanha: não recomenda, não calcula imposto e não mostra cotação ao vivo.

- **Quanto você guardou** é o dinheiro que saiu de você de verdade. Para a OKX, depósito menos saque em
  reais. Para os EUA, os reais que saíram na remessa. Para a B3, compras menos vendas e resgates, pelo valor
  do arquivo. Queda de preço não reduz o guardado.
- **Quanto vale hoje** usa a posição mais recente e a cotação do último dia útil. Valor sem dado aparece como
  "sem dado", nunca como zero. Quando a cotação é antiga, o valor vem marcado como estimado.
- **Aplicação, resgate e remessa** são transferência entre a conta corrente e a de investimento. Nunca gasto
  nem receita.
- **Onde está o dinheiro.** A tela separa B3, cripto na OKX (trading, funding e staking) e a conta
  internacional do Inter, em reais e em dólar.

**B3.** Baixe na Área do Investidor o Relatório Consolidado do mês e importe em Dinheiro › Importar › Relatório
da B3. Informe o mês e marque que conferiu: o app avisa se as datas de dentro do arquivo não batem. Reimportar
o mesmo mês troca as posições daquele mês. Aba ausente no arquivo quer dizer "sem informação", nunca posição
zero. O relatório de Movimentação e o de Negociação (também em Excel) trazem dividendos e compras e vendas do
ano. A prévia diz que anos serão substituídos ("Substituir 2026"), e as posições mensais, os lançamentos
manuais e os outros anos ficam como estão. Direito e recibo de subscrição, contrato futuro e linha sem
cadastro correspondente não entram, e a prévia diz por quê.

**OKX por arquivo.** Importe o CSV de Funding History e o de Trading History em Dinheiro › Importar. Arquivos
que se sobrepõem não duplicam nada. Depósito ou saque de cripto muda a quantidade, mas não o guardado, com o
aviso "entrada sem valor em reais". Rendimento de staking aparece à parte, somado por dia e moeda.

**OKX pela API.** Em Ajustes › OKX você conecta uma chave só de leitura (chave, segredo e passphrase). Os três
ficam no cofre do Windows, e o app recusa uma chave que não seja exatamente `read_only`. Depois de conectar,
apague as linhas da OKX do `.env`. A atualização vem uma vez por dia e também pelo botão "Atualizar agora".
Sem rede, o app mantém a última leitura e mostra "Sem atualização desde" a data. Se a soma da carteira
diferir mais de 2% da avaliação da própria OKX, ele avisa.

**Inter nos EUA (DriveWealth).** Importe o extrato mensal em PDF em Dinheiro › Importar › Extrato da
DriveWealth. A prévia mostra o resumo do extrato, a soma das posições e a diferença, e você aceita a
diferença antes de importar. Para cada ativo novo, a prévia pergunta se é ação, ETF ou REIT. Em Investimentos
você informa uma vez o custo inicial das posições vindas da Apex ("Informar custo inicial"), que fica marcado
como estimado. Sem o extrato, "Informar saldo" guarda o saldo em dólar e a PTAX de venda à mão.

**Cotações.** Em Ajustes › Cotações, a chave do Tiingo (fechamento diário de ações e ETFs dos EUA) fica no
cofre. A PTAX de venda, do Banco Central, não precisa de chave. O Alpha Vantage pode entrar como reserva. Fim de
semana não tem pregão nem PTAX, então vale o último dia útil, sempre com a data.

**Reserva de emergência.** Em Metas, a reserva se liga aos investimentos (veja "Reserva de emergência ligada
aos investimentos"). A meta também pode ser dividida entre mais de uma fonte.

## Banco pelo Meu Pluggy (opcional)

Em Ajustes › Meu Pluggy você pode ligar o Meu Pluggy como fonte opcional de contas e cartões, no lugar de
baixar o arquivo. Vem desligado. Você precisa do Client ID, do Client Secret (guardado no cofre do Windows) e
do código da conexão de cada banco (Item ID), e dá para ligar até 5 bancos. A busca roda ao abrir o app quando
a última passou de 12 h, e pelo botão "Atualizar pelo Meu Pluggy". O que chega entra como prévia, que você continua em
Mês › Importação, em "Últimas importações", e só vira lançamento depois de confirmado, como num arquivo. Um lançamento que sumiu do
banco fica marcado, e você escolhe "Manter lançamento" ou "Apagar lançamento". Se o banco parar de
atualizar, o app diz desde quando. Os lançamentos já importados continuam no app. Por enquanto, só em reais, e o sinal de crédito do
cartão ainda não foi conferido com dados reais.

## Hoje

O Hoje responde quanto do dia sobra. A frase principal traz o número ("Hoje sobram 3 h 18.") e o subtítulo mostra
de onde ele vem: "Livre 4 h 43 · Planejado 1 h 25".

- **Livre** é o tempo da janela do dia que não está ocupado, já descontada a margem (veja "Horários").
- **Planejado** é a soma das estimativas das tarefas marcadas para hoje.
- **Sobra** é Livre menos Planejado. Se passar, a tela diz "Não cabe por 30 min.", em texto.
- Tarefa sem estimativa fica fora da conta, e a tela avisa quantas ficaram de fora.

Embaixo da frase principal ficam a linha do dia (do acordar ao dormir, com a hora de agora), o próximo passo e o
resumo de tarefas, hábitos, dinheiro (a fatura que fecha hoje, por exemplo) e salas. Marque tarefa feita e
hábito do dia direto ali.

**Volta.** Se você ficou pelo menos um dia inteiro sem abrir o app e há tarefas de dias anteriores, o Hoje
mostra a lista delas e deixa escolher: começar só com hoje, trazer para hoje ou deixar de lado. Dá para
desfazer a escolha.

**Encerrar o dia.** Depois do fim da janela, o próximo passo vira "Encerrar o dia". A tela mostra o que ficou
aberto e você decide, tarefa por tarefa: amanhã, outro dia ou deixar de lado. Uma linha de diário é opcional.
Tudo é aplicado de uma vez. Se alguma tarefa mudou enquanto você decidia, nada é aplicado pela metade. Um
dia encerrado pode ser reaberto. As tarefas que você não mexeu depois voltam ao que eram, e a tela lista as
que ficaram como estavam.

## Tarefas e captura rápida

Anote uma tarefa de qualquer tela pelo botão **Anotar** ou pela tecla `N`. Só o título é obrigatório. A
estimativa, o dia planejado, o vencimento e a área da vida podem ser preenchidos depois. A tarefa nasce
aberta e pode ficar feita ou **deixada de lado**. Deixar de lado tira a tarefa do plano sem apagar o
histórico.

A lista completa fica em Tempo › Tarefas. Se a gravação falhar, o texto continua na tela para você tentar de
novo, sem perder o que escreveu.

## Hábitos

Em Tempo › Hábitos, cada hábito tem um gatilho ("depois do café"), uma versão mínima ("só abrir o livro") e
uma frequência: todo dia, ou um número de vezes por período (3 vezes por semana, por exemplo).

- A **força** é um percentual que sobe devagar quando você faz e desce devagar quando não faz. Não existe
  sequência que zera: faltar um dia não apaga o que você construiu.
- A **versão mínima** conta como feito.
- **Hábito de 3 vezes por semana** não cobra os dias sem marca. O que conta é o total do período fechado.
- **Pausar** congela o hábito. Os dias pausados não contam como falta.
- Dias de hoje em aberto não punem: só a marca positiva entra na conta.
- Trocar a frequência vale a partir de hoje e não reescreve o passado. O período que estava aberto no
  momento da troca fica fora da conta.

A frase principal conta o que foi marcado hoje ("Hoje teve Caminhada."). Os sete últimos dias aparecem de relance
em cada linha.

## Semana

A Semana é uma revisão guiada em três fases, com o tempo de cada uma na tela: limpar (5 min), rever (5 a 10
min) e planejar (5 a 10 min). Na tela, as sete janelas mostram o planejado por dia e por área. A partir de 1024
px também dá para ver em faixas, a um toque.

- A **versão de 5 min** conta como revisão.
- Cada troca de fase grava o rascunho. Se você sair no meio, a Semana abre onde parou.
- Os gastos da semana não incluem transferências. As saídas sem categoria ou sem revisão ficam à parte.
- Ao concluir, a tela guarda uma foto dos números daquela semana. Ela não muda depois.
- Semana futura não pode ser revisada. A semana vai de segunda a domingo.

## Horários: janela do dia, margem e sono

Em Ajustes › Horários você diz a que horas seu dia começa e termina, dia da semana por dia da semana. É a
base das contas do Hoje e da Semana.

- **Janela do dia.** Horas em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.
- **Margem do dia.** 20%, 30% ou 40% do tempo livre são deixados de reserva. O padrão é 30%. Dá para
  mudar a margem de um dia só.
- **Janela de sono.** Vem desligada. Ligada, acordar e dormir viram as pontas da linha do dia, e o registro da
  noite pode ser feito à mão (hora de dormir e de acordar). Desligada, nada sobre sono aparece nem é pedido.
- **Noite curta.** Com o sono ligado e uma noite abaixo do limite que você escolheu (padrão: 6 h), o Hoje
  oferece, só pela manhã, subir a margem do dia para 40%. A escolha vale para o dia e não se repete.
- Um hábito de regularidade (como "Acordar até 07:30, 5 de 7 dias") pode ser marcado sozinho pelo sono
  registrado. Dia sem registro de sono não reduz a força.

Os horários de sono não saem do PC e não ficam no navegador.

## Céu e clima

O fundo do Hoje é um céu que segue a hora: sol e lua são calculados neste PC para o Rio de Janeiro, sem
internet. De manhã cedo e no fim da tarde as cores mudam, e à noite aparecem estrelas e a lua.

- **Clima.** Vem ligado. O app pergunta o tempo ao Open-Meteo, no máximo uma vez por hora, e só a cidade
  sai do PC. O clima só tira cor e luz do céu (nuvem, chuva), nunca acrescenta. Se o Open-Meteo falhar e
  houver um contato configurado em `TOMORROW_PATH_WEATHER_CONTACT`, o app usa o MET Norway no lugar.
- **Sem clima.** Se a leitura tiver mais de 6 h, ou o clima estiver desligado, o céu segue só a hora e o
  chip do tempo some. Para desligar, vá em Ajustes › Integrações › Clima.
- **Demonstração.** Em Ajustes › Sobre você escolhe uma hora e um tempo e vê o céu no Hoje, sem mudar nada.
- O céu não usa imagem e as nuvens e a chuva não se mexem.

## Metas

Em Metas ficam as metas por área da vida (as áreas são simples e você cria as suas). Cada meta tem uma
unidade (item, livro, jogo, filme, página, minuto ou reais), um alvo, a data de início e um prazo opcional.

- **Cabe ou não cabe.** Ao criar a meta você diz quanto ela custa em tempo e em dinheiro. A tela compara com
  o tempo livre das suas janelas (as de Ajustes › Horários) e com o orçamento do mês. A frase principal diz as duas
  coisas, por exemplo "Cabem no dinheiro, mas faltam 2 h por semana." Quando o motivo de não caber é
  falta de dado, a tela diz qual. Sem janelas configuradas, ela pede os horários. A agenda do Google ainda
  não entra na conta.
- **Ritmo.** Se a meta tem ritmo (3 livros por mês) ou prazo, a tela diz se você está no ritmo. Meta sem
  prazo e sem ritmo não mostra "atrás" nem "adiantada".
- **Pausar ou desistir.** As duas coisas são normais e ficam no histórico. A pausa suspende o ritmo, e as
  duas aparecem sem vermelho.
- **Etapas.** Dividem a meta em partes. Concluir uma etapa não soma progresso se ele vem de outra fonte.
- **De onde vem o progresso.** Cada meta tem uma fonte só: você mesmo, uma lista, uma sala ou uma carteira.
  O progresso é sempre o último valor lido, nunca a soma de leituras.

### Listas

Uma lista finita (filmes, séries, cursos) tem itens que passam por "quero", "em andamento", "concluído" e
"desisti". O percentual é concluídos sobre o total. Quem desistiu continua no total e aparece à parte. Se
você tirar um item, o app avisa que o total muda e pede confirmação.

### Meta de leitura e de jogo

Uma meta em livros, páginas, jogos ou minutos de jogo, com início e prazo no mesmo ano, pode contar pelo
resumo da sala (botões **Contar pelo Reading Room** e **Contar pelo Gaming Room**). O número vem do resumo do
ano que a sala publica. Se a sala sair do ar, a meta mantém o último valor, com a data. Para voltar a preencher à mão,
desligue a ligação com a sala. O app guarda a última medida.

### Reserva de emergência ligada aos investimentos

A reserva de emergência é uma meta na área Dinheiro. Em Investimentos você escolhe quais contas e ativos
formam a reserva ("Escolher os investimentos da reserva"). O progresso é o **guardado**, que é o dinheiro
que você de fato colocou, e não o valor de mercado de hoje. Cripto mostra um aviso, porque o depósito não tem
valor em reais. Um mesmo ativo não pode ser a fonte principal de duas metas.

Quem já tinha um alvo de reserva em Ajustes encontra uma meta chamada "Reserva de emergência" com esse alvo.
Os ativos não são ligados sozinhos: você escolhe.

## Salas

A tela Salas mostra as portas do Reading Room e do Gaming Room, abertas ou fechadas, com um resumo de cada
uma: o que você está lendo ou jogando e os números do ano. Os mesmos itens aparecem no Hoje, como "lendo" e
"jogando".

- O app só pergunta à sala o resumo, no endereço local fixo. Ele não abre o banco da sala nem inicia a
  sala por você.
- Sala fechada mostra o último resumo com a data: "Última consulta ontem às 22:10". Quando a sala não mede
  um dado, ele aparece como "sem dado", nunca como zero.
- O app consulta uma sala no máximo a cada 5 minutos. Você pode pedir de novo, mas ele espera 60 segundos entre
  tentativas.
- No Reading Room você escolhe qual leitor entra no resumo. Isso não muda o leitor ativo da sala.
- Livros e jogos continuam nas salas. O preço que você pagou por um jogo não vira lançamento no dinheiro.
- Horas de leitura do Reading Room não são medidas e vêm como "sem dado". As horas de jogo são medidas.
- Cada sala precisa estar na versão que publica o resumo para o app lê-lo. Versão que o app não conhece
  aparece como "sala com versão incompatível".

## Se algo parecer errado

- O app diz o que aconteceu e quando foi a última atualização. Nada de "erro" sem explicação.
- Os números do Hoje vêm da janela, das tarefas e das estimativas. Se estiverem estranhos, confira
  Ajustes › Horários.
- Para sair do app com os dados, use Ajustes › Exportar. A exportação não leva chaves nem senhas.
