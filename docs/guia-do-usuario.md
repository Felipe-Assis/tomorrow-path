# Guia do TomorrowPath

Como usar o que já está pronto. O app abre em `http://127.0.0.1:8792` (como instalar e rodar está em
[dev/rodar-e-verificar.md](dev/rodar-e-verificar.md)). Tudo fica neste PC: o banco é um arquivo local e as
chaves ficam no cofre do Windows.

Este guia explica o primeiro uso (Começar), o dinheiro, o tempo, o Diário, o celular, o Ano, as metas, as áreas da vida, as salas e a ligação com o Claude. Os passos que dependem de você estão em "Passos que dependem de você".

## O que ainda não existe

Algumas coisas do plano ainda não estão no app. Ele funciona sem elas.

| O que | Como está hoje | O que falta |
|---|---|---|
| Perfis prontos por banco | CSV e XLSX de qualquer banco ou planilha entram pelo mapeamento de colunas (veja "Importar planilha ou extrato em CSV ou XLSX"). O app não traz um perfil pronto para cada banco. | Você baixa os arquivos de cada banco (passo T-1, em [plan/09-fase-menos-1.md](plan/09-fase-menos-1.md) §2) e guarda em `C:/Users/Felipe/Documents/Extratos`, fora do repositório. Com eles, os perfis por banco (WP 1.4) viram perfis salvos do mesmo formato. Você confere cada um no seu PC. |
| Outros layouts de fatura em PDF | O layout Inter validado já tem leitor local; outros layouts e bancos ainda não. | Amostras de outros meses/layouts permitem ampliar o leitor e seus testes. PDF escaneado ou protegido por senha não é aceito nesta entrega. |
| PDF de banco sem leitor dedicado, com IA | A sugestão opcional para mapear CSV/XLSX existe; ler outros PDFs por IA continua adiado. | O leitor local do Inter continua disponível. Outros PDFs precisam de amostra e de uma entrega própria; a sugestão de colunas não cria um leitor de PDF. |
| Widget do Windows e bot de mensagem | Não existem. | Ficam para depois. |

Quando cada uma entrar, este guia ganha a seção dela.

## Passos que dependem de você

O app já tem tudo isto pronto, mas nada disto foi feito ainda na sua conta. Cada item diz o que ele destrava.
Nenhum é obrigatório: sem eles, o app mostra "sem dado" ou "sem atualização" em vez de inventar número.

| Passo | O que destrava | Como |
|---|---|---|
| Projeto e cliente do Google | Eventos no Hoje e na Semana, tarefas do Google Tasks e blocos de tempo | Veja “Google Agenda, Google Tasks e blocos de tempo”. Crie o projeto, conecte e confira a primeira leitura. |
| Tailscale no PC e no celular | Usar o app no celular | Veja "Celular e fila offline" e [dev/celular.md](dev/celular.md). |
| Chave da OKX | Saldos e rendimentos todo dia, sem baixar CSV | Crie na OKX uma chave só de leitura (sem Trade e sem Withdraw). Em Ajustes › OKX, cole a chave, o segredo e a passphrase. Depois apague essas linhas do `.env`. O app recusa uma chave que não seja exatamente `read_only`. Se um dia deixar de usar o app, apague a chave na OKX. |
| Chave do Tiingo | Cotação dos ativos americanos | Crie a chave grátis em tiingo.com e cole em Ajustes › Cotações. Depois apague a linha do `.env`. A PTAX não precisa de chave. |
| Chave do Last.fm | Músicas mais ouvidas no Ano | Crie a chave em last.fm/api/account/create e cole em Ajustes › Last.fm, com o seu usuário. |
| Os 12 extratos da DriveWealth | Posição e dividendos dos EUA mês a mês | Baixe pelo app do Inter os extratos mensais em PDF dos últimos 12 meses. Importe um por vez em Dinheiro › Importar. Só o de setembro de 2026 foi visto até agora, então um mês com compra, venda ou remessa pode trazer um tipo de linha que o app ainda não conhece; ele aparece na prévia, sem importar. |
| Gadgetbridge com Syncthing | Hora de dormir e de acordar sem digitar | Veja "Sono pela pulseira". |
| Login do Claude da automação | Rascunho da revisão da semana e do mês | Veja "Revisão agendada pelo Claude". |
| Tarefa no Agendador do Windows | A revisão rodar sozinha | Veja "Revisão agendada pelo Claude" e [dev/automacao.md](dev/automacao.md). |

Até lá, faltam estas conferências com dados reais: a primeira leitura da OKX, o primeiro PDF real da DriveWealth,
o sinal do cartão no Meu Pluggy, a primeira leitura do Google e o Host do Tailscale.

## Começar: o primeiro uso

Na primeira vez que você abre o app (o app ainda não tem conta, lançamento, tarefa, hábito nem meta), ele abre
em **Começar**. Depois que há qualquer dado, abre no Hoje. Dá para voltar à página quando quiser pelo link
"Ver como começar", que aparece em Ajustes, nas telas vazias de Dinheiro, Mês e Investimentos e no Hoje
enquanto não há nenhum dado.

São seis passos, sempre nesta ordem. Cada um mostra "Feito" ou "Ainda não" (ícone e texto) e a ação seguinte.
Não há barra de progresso nem contagem do que falta.

1. **Seu dia.** Toque em 7–17, 8–18 ou 9–19 para dizer a que horas o seu dia começa e termina. "Outro horário"
   leva a Ajustes › Horários. Os mesmos botões aparecem no Hoje enquanto não há horário.
2. **Cadastrar as contas.** Leva a Dinheiro › Contas.
3. **Trazer o histórico.** Leva a Mês › Importação (veja "Carga histórica"). Fica "Feito" quando há lançamento de
   um mês anterior ao atual.
4. **Importar o mês atual.** Leva à mesma tela.
5. **Carregar a rotina.** "Carregar a planilha" ou "Colar uma lista de tarefas".
6. **Fechar o mês.** Leva a Mês › Fechamento. No começo do mês, enquanto o mês atual está vazio, leva ao mês
   anterior.

Enquanto faltar algum passo, quem sai do Começar por um desses botões encontra "Voltar aos passos" na tela de destino.

### Carga de rotina por planilha

Em Começar › Carregar a planilha, você traz tarefas, hábitos e metas de uma vez.

1. Baixe o modelo (`modelo-rotina.xlsx`). Ele tem as abas Leia-me, Tarefas, Hábitos e Metas, cada uma com uma
   linha de exemplo.
2. Preencha e envie o arquivo (XLSX ou CSV). São até 2.000 linhas por aba. Os cabeçalhos não diferenciam
   maiúscula nem acento. A data pode ser `dd/mm/aaaa` ou `aaaa-mm-dd`. Colunas com asterisco são obrigatórias.
   - **Tarefas:** Tarefa*, Para quando, Prazo, Quanto tempo (min), Área da vida.
   - **Hábitos:** Hábito*, Gatilho, Mínimo, Vezes, A cada (dias), Começa em.
   - **Metas:** Meta*, Área da vida*, Tipo* (item, livro, jogo, filme, página ou minuto), Alvo*, Começa em,
     Prazo, Tempo que falta (min)*. Meta em reais não entra por aqui.
3. Leia a prévia, que conta o que entra em cada aba. Linha com erro mostra a linha, o título e o motivo. Linha
   que já existe fica de fora (tarefa com o mesmo título e dia, hábito com o mesmo nome, meta com o mesmo
   título). Áreas da vida novas aparecem listadas.
4. **Carregar a planilha** só aparece sem erro e com algo novo. Entra tudo ou nada.
5. Em "Cargas feitas" há **Desfazer carga**. Se algum item foi editado depois da carga, o app não apaga nada e
   diz quantos mudaram.

Para poucas tarefas, cole a lista (veja "Tarefas e captura rápida").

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
   | Conta e cartão, quando o banco só dá CSV ou planilha | CSV ou XLSX | Mês › Importação, com mapeamento de colunas |
   | Fatura Inter | PDF com texto, no layout validado | Mês › Importação, em uma conta de cartão em reais |
   | Fatura em PDF de outro layout/banco | PDF | Ainda não (veja "O que ainda não existe") |
   | B3 | Relatório Consolidado mensal, em Excel, da Área do Investidor | Dinheiro › Importar |
   | B3, para dividendos e negociações | Relatório de Movimentação ou de Negociação, em Excel | Dinheiro › Importar |
   | OKX | CSV de Funding History e de Trading History | Dinheiro › Importar |
   | Inter nos EUA (DriveWealth) | Extrato mensal em PDF, que chega por e-mail | Dinheiro › Importar |

   O Banco do Brasil só deixa baixar cerca de 60 dias por vez, e só no computador. Baixe todo mês para não
   perder dias.

2. **Importe o extrato ou a fatura.** Em Mês › Importação, escolha a conta, escolha o arquivo (OFX, CSV,
   XLSX ou PDF da fatura Inter; para CSV e XLSX veja a próxima seção) e leia a prévia. Nenhum lançamento é importado antes de você confirmar. Cada linha parecida com uma que já está no app aparece em
   "Para conferir", e você diz "É o mesmo lançamento" ou "São lançamentos diferentes". Depois use
   "Importar N lançamentos". Se o arquivo já foi importado, o app avisa e mostra o lote em "Últimas
   importações". Dá para descartar a prévia ou desfazer uma importação, desde que os lançamentos dela não
   tenham sido editados depois.

3. **Importe os investimentos.** Em Dinheiro › Importar, mande o relatório da B3 (informe o mês e marque que
   conferiu), os CSVs da OKX e o extrato da DriveWealth. Cada um tem prévia antes de gravar. Veja
   "Investimentos" abaixo.

4. **Revise os lançamentos.** Em Dinheiro › Lançamentos, a fila de revisão mostra um lançamento por vez, com a
   categoria. Corrija a categoria quando precisar e use "Marcar como revisado", ou "Pular por agora". Ao
   corrigir, o app oferece criar uma regra e mostra quantos lançamentos ela alcança. Em Mês › Fechamento,
   **Confirmar N lançamentos com categoria pela regra** confirma de uma vez os que as regras já categorizaram.
   Se você rodar um modelo local (veja "Sugestão de categoria por um modelo local"), um lançamento sem
   categoria e sem regra ganha o botão "Sugerir categoria".

5. **Confira o que não é gasto.** Pagamento de fatura e transferência entre contas suas não entram nas saídas.
   O pagamento da fatura é uma transferência, e as compras do cartão já estão na própria fatura. Estorno
   reduz o gasto da categoria, e IOF de compra em dólar fica ligado à compra. Se o app propuser uma
   transferência, confirme em Dinheiro › Transferências (veja "Transferências entre contas"). Se a lista
   "Falta no mês" disser que uma fatura está sem conciliar, abra "Ver a fatura" (veja "Fatura do cartão").

6. **Veja o fechamento.** Em Mês › Fechamento, a manchete diz quanto sobrou no mês ("Sobram R$ 2.529,65 em
   outubro."), com entradas, saídas, categorias e limites. A barra de cada categoria que passou do limite
   mostra o excesso em texto. O que ainda falta (lançamento sem categoria, fatura sem conferir, prévia aberta)
   aparece na lista "Falta no mês", e o botão de fechar só funciona quando ela está vazia. Os alertas ficam
   nessa mesma tela, uma linha cada, e não impedem o fechamento: "Netflix cobrou duas vezes R$ 44,90, em 05/10 e
   07/10." (mesma conta, mesmo valor, até 3 dias de distância) e "Netflix subiu de R$ 39,90 para R$ 44,90." (uma
   cobrança no mês, igual nos dois meses anteriores, e maior agora). Parcela, estorno e transferência não geram
alerta. Ao fechar, os alertas entram na foto do mês e só mudam se você reabrir.

   A mesma tela lista **As maiores compras do mês**: até cinco, com data, categoria e valor. Estorno ligado à
   compra desconta do valor, mesmo quando cai em outro mês, e a compra estornada por inteiro sai da lista.
   De compra parcelada, só a primeira parcela entra. No mês atual, a tela também diz quanto dá para gastar
   por dia até o fim do mês (veja "Hoje").

7. **Feche o mês.** O botão "Fechar outubro" (o nome muda com o mês) confere as contas e as faturas listadas e
   grava o fechamento. Os números do mês passam a vir dessa foto e não mudam mais, nem quando você importa
   outro arquivo ou o dólar muda. Se um arquivo trouxer lançamentos de um mês já fechado, eles ficam fora do
   fechamento.

8. **Reabra só se precisar.** "Reabrir" pede um motivo e libera a correção. O fechamento anterior fica no
   histórico. Depois da correção, feche de novo.

Se fechar antes do fim do mês (a fatura do Nubank fecha no dia 24), o fechamento usa só os dados conhecidos
até aquele dia. Os investimentos entram avaliados na mesma data.

## Importar a fatura Inter em PDF

O Inter fornece essa fatura apenas em PDF. O app lê localmente o layout validado com a amostra de outubro de 2026. Outros layouts, PDFs sem texto e arquivos protegidos por senha são recusados nesta entrega; a leitura não usa IA nem envia o arquivo a um serviço externo.

1. Em **Mês › Importação**, escolha uma conta de cartão ativa em reais e o PDF.
2. Confira total impresso, soma dos lançamentos lidos e diferença. Se não conferirem, nenhum lançamento é importado; descarte a prévia e confira o arquivo.
3. Informe e confirme o mês em que a fatura entra no orçamento (competência) e o fechamento; se a data não aparecer no PDF, confira no app do Inter. Não use a data de corte da próxima fatura nem deduza a competência apenas pelo vencimento. Parcelas antigas entram na competência confirmada, preservando a data original da compra e sem exigir recuar a abertura da conta.
4. Revise os lançamentos parecidos com os existentes e confirme a importação. Conflitos de datas ou de fatura existente exigem correção explícita; o app não substitui a fatura anterior em silêncio.
5. Use **Revisar fatura** para categorizar e conciliar. “Total do PDF confere” confirma a leitura; não substitui a revisão dos itens.

O pagamento do ciclo anterior aparece separado, só para conferência. Ele não vira receita nem novo pagamento: confira e vincule o pagamento pelo extrato no fluxo de transferências. Projeções da próxima fatura não entram como gastos atuais. IOF já presente nas linhas não é somado novamente pelo resumo de encargos.

No celular, escolha **Fatura Inter em PDF** em **Enviar para o PC**. A prévia continua no PC; o arquivo não fica na fila offline. O desfazer respeita edições, pagamentos posteriores e meses fechados, como as demais importações.

## Importar o extrato da conta Inter ou do Banco do Brasil em CSV

1. Baixe o extrato da conta corrente em CSV no site ou app do banco. Em **Mês › Importação**, escolha a conta corrente e o
   arquivo. Não há colunas para mapear. Se o saldo não fechar entre duas linhas, o app diz quais e não grava nada.
2. Em **O que há no extrato**, informe seu nome completo, igual ao do extrato, e salve. Só um Pix com o nome
   inteiro igual conta como Pix entre suas contas. Parente com o mesmo sobrenome não conta.
3. Confira os grupos. **Fora dos gastos e das entradas** traz transferências e investimentos. **Entram no mês** traz
   o resto. Abra um grupo para ver as contrapartes e mudar o tipo de uma delas, por exemplo uma previdência em
   débito automático que é **Transferência**. O app lembra nas próximas importações.
4. Importe. Reimportar um período que se cruza não duplica. Duas linhas iguais no mesmo dia são mantidas.
5. Em **Conferir transferências**, abra cada grupo, escolha a outra conta e confirme todos de uma vez.

**Banco do Brasil.** O CSV mensal da conta corrente segue os mesmos passos. Importe um mês por vez: **Importar outro
arquivo** mantém a conta escolhida, e seu nome fica salvo. "BB Rende Fácil" aparece como um grupo só, e você confirma
tudo de uma vez com a conta de investimento que criar para ele. Pix rejeitado ou devolvido anula o original, mesmo que ele
já estivesse no app, se os dois aparecem no arquivo novo. Quando não dá para saber qual Pix foi devolvido, a devolução fica para revisar.

**Para conferir.** Se o banco usar um tipo de lançamento que o app não conhece, ele aparece no alto da prévia, fora dos
gastos. Diga ali o que ele é.

Use sempre o mesmo formato para a mesma conta: o app não reconhece como repetido um período que já entrou por OFX.

**Pix entre seus bancos.** Depois de importar os dois extratos, **Transferências › Para confirmar** junta a saída de um
com a entrada do outro. **Confirmar os N pares de uma vez** cobre os que não têm dúvida.

**Pagamento de fatura.** Se as compras do cartão não estão no app, o pagamento conta como um gasto só, na categoria
"Fatura sem detalhe". Se estão, ele é transferência. Quando a fatura chega depois, **Dinheiro › Transferências ›
Pagamentos de fatura** mostra o par, com mês e valores. Até você confirmar, o app avisa que o gasto pode estar em
dobro. Se desfizer a importação da fatura, o pagamento volta a ser um gasto só.

Para desfazer um extrato com transferências confirmadas, **Desfazer importação** oferece antes desfazer essas
transferências.

## Importar planilha ou extrato em CSV ou XLSX

Mês › Importação aceita `.ofx`, `.csv`, `.xlsx` e `.xls` (o app olha o conteúdo, não a extensão: um arquivo XLSX com extensão `.xls` é aceito). CSV e XLSX passam por um
mapeamento, porque cada banco e cada planilha tem colunas diferentes. O app nunca grava um arquivo cujo formato ele não reconhece, só por palpite.

**Confira a moeda da conta antes de escolher o arquivo.** O extrato OFX precisa indicar reais (BRL). Se faltar a moeda, houver um lançamento em outra moeda ou o status do extrato impedir a leitura, peça um novo OFX em BRL ao banco. A prévia e o histórico mostram o motivo da recusa. Uma compra no exterior pode trazer o valor original em dólares quando o lançamento da conta já está em reais. Se a prévia foi criada na versão anterior do leitor, confira o histórico e gere uma nova prévia antes de confirmar.

O PDF da fatura Inter e os extratos reconhecidos do Inter e do Banco do Brasil também exigem conta em reais. Para uma conta em dólares, use um CSV ou uma planilha de mapeamento genérico. Nesse mapeamento, os valores sem indicação de moeda seguem a conta de destino. O aplicativo não converte os valores.

Confira a moeda no cabeçalho e nas células de valor, débito e crédito. Por exemplo, uma coluna em reais com o valor original da compra em dólares continua pertencendo à conta em reais. No Excel, todas as partes numéricas de um mesmo formato precisam ser compatíveis com a conta. Se o formato mostra US$ em valores positivos e R$ em negativos, confirme a moeda no extrato e corrija o formato em uma cópia antes de importar. Trocar o símbolo não converte o valor.

A amostra mostra apenas parte do arquivo. A prévia confere todas as linhas usadas, depois de aplicar as regras de ignorar. Se uma regra estiver errada, corrija o perfil e gere outra prévia. Se a conta ou o perfil tiver mudado depois da leitura, descarte a prévia antiga e leia o arquivo de novo.

1. Escolha a conta (ou **Nova conta**, ao lado do seletor: nome, tipo, saldo e data de abertura) e o arquivo.
2. **Arquivo já conhecido.** Se o cabeçalho bate com um perfil salvo, a tela diz "Reconhecido como “nome do
   perfil”" e oferece **Ver a prévia**, **Editar o perfil** e **Criar outro perfil**. Se mais de um perfil bate,
   você escolhe qual.
3. **Arquivo novo.** A tela abre o mapeamento, já preenchido com o palpite da leitura. Você vê uma amostra de até
   30 linhas e escolhe, para cada campo, a coluna do arquivo:
   - Data (e o formato dela).
   - Descrição (até 3 colunas juntas).
   - Valor numa coluna só, ou Débito e Crédito em duas.
   - Parcela, Categoria, valor e moeda originais (opcionais).
   - Separador decimal, a regra do sinal (a tela mostra um exemplo, como "Esta linha vira saída de R$ 120,50")
     e os textos de linhas a ignorar (como "Saldo anterior").
   - A linha do cabeçalho e a aba, quando o XLSX tem mais de uma.

   Ao lado, as 5 primeiras linhas úteis aparecem já convertidas, com "Data não lida" ou "Valor não lido" quando o
   mapeamento não serve. A leitura do arquivo é feita pelo app; esta prévia serve só para você conferir.
4. Dê um **Nome do perfil** e escolha **Salvar perfil e ver a prévia**. Na próxima vez, o mesmo tipo de arquivo é
   reconhecido.
5. A prévia é a de sempre: o que é novo, o que parece repetido ("Para conferir"), importar ou descartar. Desfazer
   continua em "Últimas importações".

Se a leitura falhar (linha inválida, coluna ou aba que sumiu, formato diferente), o perfil volta para edição com
o motivo. O `.xls` antigo do Excel 97-2003 é recusado, com a mensagem para salvar como `.xlsx`. Arquivo grande demais ou inválido também é
recusado, sem gravar nada.

Os perfis ficam em **Ajustes › Importação de planilhas**: lista com a origem e o último uso, **Renomear** e
**Apagar**. Um perfil usado por uma importação confirmada não pode ser apagado, e a tela explica o que fazer.
Nada do arquivo, da amostra ou do mapeamento fica guardado no navegador.

**Pelo celular** não há mapeamento de colunas. Para extratos bancários em XLSX ou CSV, faça o mapeamento no PC, em
Mês › Importação.

### Carga histórica

Para trazer o histórico de uma planilha antiga, escolha **Histórico (planilha antiga)** em vez de "Extrato do mês"
na prévia de CSV ou XLSX. A tela sugere começar pelos últimos 12 meses.

- **Categorias.** O app lista os textos de categoria da planilha, agrupados sem diferença de maiúscula ou acento,
  com a quantidade de cada um. Para cada texto você escolhe uma categoria que já existe, **Criar categoria nova**
  (nome e tipo), **Deixar sem categoria** ou **Usar o nome da planilha**. Esta última é a opção padrão. Cada linha
  procura uma categoria ativa de mesmo nome e tipo (entrada ou saída). Se houver mais de uma ou nenhuma, o
  lançamento fica sem categoria para revisão. As regras de categoria se aplicam quando a célula está vazia.
- **Data de corte.** Se a planilha tem meses que o app já tem, a tela mostra quais meses já estão no app e sugere um
  corte no último dia antes do primeiro mês ocupado. O campo **Importar até** muda a data, e **Importar sem data
  de corte** traz tudo. Linhas depois do corte ficam fora da prévia, da checagem de repetidos e do total, e a tela conta
  quantas ficaram.
- **Data de abertura.** Se há linhas anteriores à abertura da conta, a tela avisa e oferece **Mover a abertura
  para dd/mm/aaaa**. Esses lançamentos antigos ficam fora do saldo; os lançamentos desde a abertura entram
  normalmente no cálculo. A importação não muda a data nem o saldo de abertura da conta.
- **Backup.** Antes de confirmar a carga histórica, o app faz uma cópia do banco. Se a cópia falhar, nada é
  importado: confira o espaço disponível e tente novamente. Repetir a confirmação de um lote já confirmado não
  cria outra cópia nem repete os lançamentos.
- **Resultado.** Lançamento com categoria entra já revisado; os outros ficam para a fila de revisão. A tela diz
  quantos de cada. Dá para desfazer em "Últimas importações", como em qualquer importação.

Mudar o corte ou as categorias gera outra prévia do mesmo arquivo, e a anterior é descartada. Para mudar, o app
pede o arquivo de novo.

## Fatura do cartão

Cada fatura tem a sua tela. Ela abre por "Ver a fatura", na lista "Falta no mês" de Mês › Fechamento. O título
diz em que pé ela está: conciliada em tal dia, falta revisar, sem total impresso, "bate" ou a diferença em reais.

- **Totais.** Total impresso, lançamentos ligados, saldo anterior e ajustes (quando houver), diferença, pago e
  restante.
- **Conciliar fatura.** Confere os lançamentos com o total impresso. Se há diferença, o app não concilia e diz quanto é. Se há lançamento por revisar, o botão vira "Revisar os N lançamentos". Depois de conciliar, a
  tela oferece "Voltar ao fechamento".
- **Editar fatura.** Muda o total impresso, o dia em que a fatura fecha e o dia em que vence. Salvar desfaz
  a conciliação: concilie de novo depois.
- **Parcelas.** A tabela mostra "Parcela 3 de 10" pela parcela ligada ao lançamento, nunca pela descrição. Em
  "Editar" da compra parcelada você muda descrição, data, número de parcelas, valor total, mês da primeira
  parcela, o valor (informado ou estimado) e se a compra foi cancelada.
- **Estorno e IOF.** Em Dinheiro › Lançamentos, no detalhe do lançamento, um estorno sem compra e uma despesa sem
  IOF têm **Ligar à compra**. Quem já está ligado pode ser desligado. O estorno ligado segue a categoria da
  compra. O IOF fica à parte ou incluído no valor da compra.
- **Mês fechado.** Se o mês da fatura está fechado, a tela diz "<Mês> está fechado" e não deixa conciliar nem editar.

Sem conciliar a fatura, o fechamento do mês fica parado em "Fatura sem conciliar".

## Transferências entre contas

Em Dinheiro › Transferências, o app só **sugere** pares: uma saída e uma entrada de contas suas. Nada vira
transferência sem a sua confirmação.

- **Para confirmar.** Cada sugestão mostra "De conta para conta", as duas pontas (Saída e Entrada, com data e
  descrição), o valor e "Por que apareceu". **Confirmar transferência** liga as duas pontas.
- **Pagamento de fatura.** Se a entrada é num cartão, o app procura a fatura certa (a do cartão de destino, com
  vencimento perto da data). Com uma fatura que bate, o botão confirma o pagamento dela. Com mais de uma, você escolhe
  antes. Sem nenhuma, a tela pede para importar a fatura.
- **Lote.** Com 2 ou mais transferências do mesmo valor, entre contas suas e com até 1 dia entre a saída e a entrada (até 3 no Pix entre Inter e Banco do Brasil), aparece
  "Confirmar os N pares de uma vez", com a lista e a soma antes de confirmar. Pagamento de fatura fica fora do lote. O app confirma uma por uma e para no
  primeiro erro, dizendo quantas entraram.
- **Confirmadas.** A lista mostra cada transferência com **Desfazer**. Transferência e pagamento de fatura não
  entram nas saídas.
- Se algo mudou enquanto você olhava (outra aba, mês fechado), a linha avisa e a lista é atualizada.

## Dinheiro

O dinheiro fica na barra lateral, em Dinheiro, com oito telas: as sete abaixo e Investimentos, que tem seção
própria neste guia. A tela Importar, dos investimentos, abre por outros caminhos.

- **Contas.** Conta corrente, cartão e carteira, com o saldo e a data dele. O cartão mostra "fecha dia 24 ·
  vence dia 1". Saldo inicial não é receita. As contas de investimento (B3, OKX, DriveWealth) ficam à parte,
  e a importação delas exige que a conta exista antes. Arquive em vez de apagar.
- **Lançamentos.** Todos os lançamentos do mês, com a fila de revisão e a categoria. Um lançamento novo
  nasce "para revisar" e só entra nos totais definitivos depois de revisado. Lançar à mão é exceção, no bloco
  "Lançar à mão" de Mês › Importação.
- **Possíveis repetidos.** Se a mesma compra parece ter entrado duas vezes (pelo PDF e pelo OFX, por exemplo),
  Lançamentos mostra o aviso com a contagem, de todos os meses. Cada par aparece lado a lado, com o motivo.
  Escolha qual fica e use **É o mesmo**: o outro é anulado e sai dos totais. **São diferentes** guarda a resposta
  e o par não volta, nem no alerta de cobrança repetida do Fechamento. Nada é anulado sem você decidir, e em
  "Decididos" dá para desfazer as últimas 20 decisões. Se você desfizer a importação do que foi anulado, a resposta
  deixa de valer e a próxima importação pergunta de novo. O app não anula um lançamento de mês fechado, de fatura
  conciliada ou ligado a parcela, transferência, estorno, IOF ou conta fixa, nem quando o banco deu um identificador
  para cada um, e diz o motivo. Uma renda, ou um pagamento de fatura, que você digitou e o que veio do banco
  aparecem como par possível mesmo com nomes diferentes. Contas diferentes não são comparadas, nem arquivos seguidos da mesma fonte sem dias em comum.
- **O que se repete.** Quanto volta todo mês, pelos últimos 12 meses completos: valor fixo (a última cobrança),
  hábito e gasto espalhado por categoria (a média por mês). Abra uma linha para ver os meses e ir aos lançamentos de cada um.
  O que parou aparece marcado e fora da soma. Só entram lançamentos revisados, sem parcelas.
- **Categorias.** Saídas e Entradas, com dois níveis (filha sob a mãe).
- **Regras.** Uma regra põe a categoria nos lançamentos que se repetem ("Sempre que a descrição tiver "UBER",
  usar Transporte."). Vale a primeira regra que combina, na ordem de prioridade, e nunca muda uma categoria
  que você já revisou. A tela mostra quantos lançamentos do mês receberam categoria por regra.
- **Limites.** Um limite por categoria e por mês. A barra diz "Restam R$ 119,78" ou "Passou R$ 212,40", com
  ícone e texto. Defina o limite na mãe ou nas filhas do mesmo mês, nunca nos dois.
- **Transferências.** Sugestões, confirmação e lote (veja "Transferências entre contas").
- **Importar.** Investimentos (B3, OKX e DriveWealth). Não está no menu de Dinheiro: abra por **Importar
  investimentos**, em Mês › Importação, ou pelos botões de importar em Investimentos. Neste guia ela aparece
  como "Dinheiro › Importar". Extrato e fatura de banco (OFX, CSV, XLSX e a fatura Inter em PDF) entram por
  Mês › Importação.

**Fatura, parcela e dólar.** A fatura do cartão mostra as compras, as parcelas ("3/10"), os estornos e os
pagamentos. Parcela futura aparece como compromisso do mês, com a origem dela (informada ou estimada). Compra
em dólar guarda o valor original, o valor em reais e a cotação. O IOF pode ser um lançamento à parte.

**Contas fixas e calendário.** Em Mês › Calendário, o mês vai do dia 1 ao fim, com o ciclo da fatura marcado. A
camada Vencimentos vem desligada. Nela você cadastra contas fixas (nome, dia do mês, valor esperado) e liga
cada uma à saída real do mês. A conta ligada sai da cor do dia, mas continua no total gasto.

Quando a mesma despesa aparece três meses seguidos e ainda não é conta fixa, o Calendário mostra "Contas que se
repetem". **Virar conta fixa** cria a conta com o nome, o dia e o valor sugeridos. **Agora não** tira a sugestão
da tela. Nada é criado sem o seu toque.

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

**OKX por arquivo.** Em Dinheiro › Importar, confira um CSV de Funding History ou Trading History por vez.
A prévia indica quantas transferências internas ficaram de fora. Os rendimentos do mesmo dia e moeda
aparecem somados. Por isso, o número de movimentos pode ser menor que o de linhas do arquivo.

Depósito ou saque de cripto altera a quantidade e fica fora do guardado, mesmo com valor em reais.
Se faltar o valor, a prévia indica a ausência. Em Trading, uma taxa negativa representa uma cobrança e
uma positiva indica devolução. Confira na ordem da OKX qual moeda pagou a taxa antes de comparar os
valores. Em telas estreitas, role a tabela para o lado. Ao confirmar arquivos que se sobrepõem, a sala
confere os identificadores para evitar repetições.

**OKX pela API.** Em Ajustes › OKX você conecta uma chave só de leitura (chave, segredo e passphrase). Os três
ficam no cofre do Windows, e o app recusa uma chave que não seja exatamente `read_only`. Depois de conectar,
apague as linhas da OKX do `.env`. A atualização vem uma vez por dia e também pelo botão "Atualizar agora".
Sem rede, o app mantém a última leitura e mostra "Sem atualização desde" a data. Se a soma da carteira
diferir mais de 2% da avaliação da própria OKX, ele avisa.

**Inter nos EUA (DriveWealth).** Importe o extrato mensal em PDF em Dinheiro › Importar › Extrato da
DriveWealth. A prévia mostra o resumo do extrato, a soma das posições e a diferença, e você aceita a
diferença antes de importar. Para cada ativo novo, a prévia pergunta se é ação, ETF ou REIT. Em Investimentos
você informa uma vez o custo inicial das posições vindas da Apex ("Informar custo inicial"), que fica marcado
como estimado. Sem o extrato, "Informar saldo" guarda o saldo em dólar e o câmbio informado à mão.
Confira a taxa e a data no detalhe da conta. **USD/BRL informado** identifica uma taxa digitada.
Quando há uma fonte declarada, o nome indica a origem registrada. Se essa informação faltar,
a tela mostra apenas o par de moedas. USDT/BRL e USD/BRL são cotações distintas.

**Cotações.** Em Ajustes › Cotações, a chave do Tiingo (fechamento diário de ações e ETFs dos EUA) fica no
cofre. A PTAX de venda, do Banco Central, não precisa de chave. O Alpha Vantage pode entrar como reserva. Fim de
semana não tem pregão nem PTAX, então vale o último dia útil, sempre com a data.

**CDI e inflação.** Em Ajustes › Cotações você pode ligar "CDI e inflação" (vem desligado). O app busca as
séries do Banco Central uma vez por dia. No detalhe de um investimento, "Comparado com o CDI e a inflação" diz
quanto os mesmos aportes e retiradas teriam rendido no CDI e quanto precisariam render para acompanhar o IPCA.
Cada aporte conta na data em que aconteceu. O IPCA vai até o último mês publicado, e a tela diz qual. Se faltar
dado (aporte em real sem valor, histórico incompleto), a comparação fica "sem dado". O percentual ponderado
pelo tempo aparece só no detalhe, escrito por extenso, sem anualizar, com o rótulo "aproximado" e as datas das
fotos usadas.

**Moeda que a OKX não cota.** Para uma moeda sem par em reais nem em USDT na OKX, o app busca o preço na
CoinGecko (sem chave, uma vez por dia). O preço aparece como estimado e com o aviso "Powered by CoinGecko". Se
o símbolo servir a mais de uma moeda, o app não grava preço e avisa em Ajustes › Cotações.

**Uma conta ou ativo dividido entre metas.** Em Investimentos, o mesmo ativo pode alimentar mais de uma meta
(a reserva e uma viagem, por exemplo). Você dá um percentual a cada meta e a soma precisa ser 100%. Os centavos
são repartidos sem sobra nem falta, e o guardado de cada meta é a sua parte.

**Reserva de emergência.** Em Metas, a reserva se liga aos investimentos (veja "Reserva de emergência ligada
aos investimentos").

## Banco pelo Meu Pluggy (opcional)

Em Ajustes › Meu Pluggy você pode ligar o Meu Pluggy como fonte opcional de contas e cartões, no lugar de
baixar o arquivo. Vem desligado. Você precisa do Client ID, do Client Secret (guardado no cofre do Windows) e
do código da conexão de cada banco (Item ID), e dá para ligar até 5 bancos. A busca roda ao abrir o app quando
a última passou de 12 h, e pelo botão "Atualizar pelo Meu Pluggy". O que chega entra como prévia, que você continua em
Mês › Importação, em "Últimas importações", e só vira lançamento depois de confirmado, como num arquivo. Um lançamento que sumiu do
banco fica marcado, e você escolhe "Manter lançamento" ou "Apagar lançamento". Se o banco parar de
atualizar, o app diz desde quando. Os lançamentos já importados continuam no app. Por enquanto, só em reais, e o sinal de crédito do
cartão ainda não foi conferido com dados reais. Se a conta mudar de tipo durante uma consulta, confira o vínculo antes de pedir uma prévia nova. Uma fatura de cartão não pode ser confirmada em uma conta corrente.

## Google Agenda, Google Tasks e blocos de tempo

As três ligações com o Google já estão prontas e foram testadas num ambiente simulado, sem a sua conta. Falta criar o projeto na
sua conta, conectar e conferir a primeira leitura real. Cada uma pede a sua permissão, na hora em que você a liga.

### Google Agenda

1. Siga [04 §1.2](plan/04-integracoes.md) para criar o projeto, ativar a Google Calendar API e
   criar um cliente **Desktop app**. Publique como **In production**, sem pedir verificação;
   em Testing o acesso vence a cada sete dias.
2. Em **Ajustes › Google Agenda**, cole o Client ID e o Client Secret e escolha **Salvar dados do Google**.
   Os dois ficam no cofre do Windows, neste PC. Não precisam entrar no `.env`.
3. Escolha **Conectar o Google Agenda** e leia a permissão. O app pede só leitura dos eventos e
   da lista de agendas. No aviso de app não verificado do Google, abra “Avançado” e siga para o app.
4. Ao voltar, escolha as agendas que entram no dia, salve e use **Buscar eventos agora**.
   A principal e as agendas marcadas no Google começam selecionadas. Se a permissão de listar
   agendas for negada, só a principal fica disponível; entre no Google de novo para mudar isso.
5. Confira em **Tempo › Agenda** os horários, eventos de dia inteiro e recorrências. O Hoje, a
   Semana, o "Cabe / não cabe" das Metas e as ferramentas de agenda do Claude usam o que foi guardado. A
   atualização ocorre a cada dez minutos enquanto o app está aberto.

O app não cria, altera nem apaga eventos nas suas agendas, e não lê e-mails. Eventos recusados ficam
riscados na Agenda e fora do plano do Hoje. Eventos de dia inteiro não ocupam tempo; “fora do
escritório” de dia inteiro deixa o dia sem capacidade. Os horários aparecem no fuso de São Paulo. Para o Claude,
cada evento sai só com início, fim, se é de dia inteiro, se ocupa tempo e o título mascarado; local,
participantes, descrição e links não saem.

Sem conexão, os eventos anteriores continuam com a data da última sincronização e a cobertura fica
incompleta. Se o Google pedir para entrar de novo, use o botão em Ajustes. **Desconectar o Google**
revoga o acesso e apaga os eventos guardados neste PC; nada é apagado no Google. Se a revogação falhar,
a tela pede uma nova tentativa e conserva a conexão até conseguir concluí-la.

### Google Tasks

Em **Ajustes › Google Agenda**, no bloco **Google Tasks**, você traz as tarefas abertas do Google Tasks para o app. Nada muda no
Google.

1. Conecte o Google Agenda antes (acima).
2. Escolha **Ligar importação do Google Tasks**, leia o aviso e siga com **Continuar no Google**. O app pede
   permissão só para ler as suas listas e tarefas.
3. Use **Importar agora**. A tela diz quantas tarefas entraram, quantas já estavam e a data da última importação.

Como funciona:

- A importação é manual e traz as tarefas abertas de todas as listas.
- Tarefa com prazo entra com esse dia como dia planejado, então aparece no Hoje e na Semana nesse dia. Tarefa sem
  prazo entra sem dia e sem estimativa.
- Importar de novo não duplica nada e não desfaz o que você mudou aqui (título, prazo, estado).
- Na lista de tarefas, a tarefa vem marcada com "Origem: Google Tasks".
- Se algum título passar de 500 caracteres, nenhuma tarefa é importada e a tela pede para encurtar no Google.
- **Desligar importação** e desconectar o Google mantêm as tarefas já importadas.

### Blocos de tempo

Em **Ajustes › Google Agenda**, no bloco **Blocos de tempo**, você deixa o TomorrowPath criar e editar blocos de tempo para as suas
metas numa agenda própria do Google, chamada TomorrowPath. Nenhuma outra agenda muda.

- **Ligar blocos de tempo** (ou "Criar blocos de tempo na agenda TomorrowPath") pede uma permissão a mais: criar
  e editar eventos só nessa agenda. O app cria a agenda no primeiro bloco.
- O título do bloco vem da meta. Repetir o mesmo pedido não cria outro bloco.
- **Desligar blocos de tempo** tira a permissão de escrita. Como o Google revoga a permissão inteira, o app pede para entrar de
  novo, só com leitura. Os eventos que já estão no Google ficam lá.
- Ao conectar outra conta Google, os blocos locais da conta antiga são descartados; os eventos no Google ficam.
- Por enquanto a tela de Ajustes liga e desliga a função; ainda não há botão para criar o bloco dentro de uma meta.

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

**Quanto dá para gastar.** Com uma conta corrente em reais, o Hoje mostra "R$ X por dia até o dia N" e, embaixo,
"Livre de verdade". O livre é o saldo das contas correntes menos o que falta pagar das faturas que vencem até o
fim do mês e menos as parcelas e os gastos de cartão do mês que ainda não estão em fatura. Se o livre é zero ou
negativo, a linha "por dia" não aparece.

**Volta.** Se você ficou pelo menos um dia inteiro sem abrir o app e há tarefas de dias anteriores, o Hoje
mostra a lista delas e deixa escolher: começar só com hoje, trazer para hoje ou deixar de lado. Dá para
desfazer a escolha.

**Encerrar o dia.** Depois do fim da janela, o próximo passo vira "Encerrar o dia". A tela mostra o que ficou
aberto e você decide, tarefa por tarefa: amanhã, outro dia ou deixar de lado. Uma linha de diário é opcional.
Antes disso, "Como foi o dia" tem três botões: Leve, Normal e Pesado. Um toque grava, e tocar de novo na
opção marcada apaga. É uma categoria, sem nota nem média, e nada cobra você. Você pode mudar depois de
encerrar. Tudo é aplicado de uma vez. Se alguma tarefa mudou enquanto você decidia, nada é aplicado pela metade. Um
dia encerrado pode ser reaberto. As tarefas que você não mexeu depois voltam ao que eram, e a tela lista as
que ficaram como estavam.

**Lembretes.** Em Ajustes › Lembretes você pode ligar três avisos do Windows: encerrar o dia, revisar a semana
(domingo) e fechar o mês (só nos dias 1, 2 e 3, se o mês anterior tiver lançamentos). Todos vêm desligados, cada um
tem a sua hora e sai no máximo uma vez por dia, só pelo app desktop. O aviso não sai se o dia já foi encerrado, a
semana já foi revisada ou o mês já foi fechado. Com cinco encerramentos ou mais, a tela sugere a hora em que você
costuma encerrar, e só grava se você tocar em **Salvar lembretes**. O clique no aviso abre a tela certa.

## Diário

O Diário fica na barra lateral (tecla `5`) e funciona só com a fatura importada. **Escrever sobre hoje** acrescenta a
linha e o humor do dia.

- **Semanas.** Cada dia é uma pedra: quanto maior, maior o gasto. Pedra dupla é dia encerrado, contorno tracejado é dia
  sem compra e contorno cheio é dia com compras para revisar. Sem pedra, a importação não cobre o dia. A semana traz o
  total, uma frase, quantos lançamentos faltam revisar, a sua linha e a meta concluída.
- **Folha do dia.** Escolha uma pedra para ver compras, sono, hábitos, tarefas, humor e a linha. As setas passam de dia
  e Esc volta à semana. **Ir para uma data** abre um dia específico.
- **Achados.** Até três, e o escolhido pinta as pedras dos dias que o sustentam: semana fora do costume, dia da semana mais
  caro, cinco dias que levaram boa parte do mês, lugar que se repete, compras abaixo de R$ 30 e categoria que subiu.
  Cada um pede um mínimo de histórico; sem ele, não aparece. **Como calculamos** explica a conta.
- **O que entra.** Só gasto revisado, no dia da compra. A parcelada conta uma vez, pelo total; quando a fatura não traz
  o total, ele é estimado pelas parcelas já vistas, e a folha avisa. Se faltar uma fatura no
  meio, os dias dela ficam sem pedra e fora das comparações. Quando uma conta ou um cartão de uso regular entra,
  as comparações recomeçam na primeira importação dele.

Os meses anteriores ficam recolhidos em **Ver as semanas**, a partir do início da importação. As páginas do celular (`/m`) não têm o Diário.

## Tarefas e captura rápida

Só o título é obrigatório. Dia planejado ("Para quando"), estimativa ("Quanto tempo"), vencimento e área da vida
podem ser preenchidos na hora ou depois. A tarefa nasce aberta e pode ficar feita ou **deixada de lado**. Deixar
de lado tira a tarefa do plano sem apagar o histórico. O título aceita até 500 caracteres em todas as entradas.

Em **Tarefas**, se você reabrir por engano uma tarefa concluída, use **Desfazer** no aviso ou
`Ctrl+Z`. A conclusão volta ao dia original, mesmo se já tiver começado outra semana.

**Onde anotar:**

- **No PC, de qualquer tela:** botão **Anotar** ou a tecla `N` (a tecla vale se "Atalho de uma tecla" estiver
  ligado em Ajustes › Aparência e reserva). Esc, clicar fora ou "Fechar sem guardar" descartam o rascunho.
- **Cabe no dia?** Com a tarefa para hoje e um tempo informado, a captura diz antes de guardar "Cabe: sobram 2 h."
  ou "Passa 30 min.".
  **Como calculamos** abre a conta: horas sem compromisso, margem e o que já está em tarefas. Para outro dia,
  ela mostra só o que já está planejado nele.
- **Dia na frase.** Escreva "dentista terça 15h" e toque em **Planejar para ter 27**, logo abaixo do campo; outro
  toque desfaz. Nada entra sozinho, e o título fica como você escreveu. Valem hoje, amanhã, dias da semana, "dia 30",
  "5 de novembro", "daqui a 3 dias" e parecidos. Datas só com números precisam de um sinal: "dia 30/10", "até 30/10".
  No teclado, Tab leva à sugestão, e Enter no campo guarda sem ela.
- **Prazo.** Em "pagar a luz até sexta", o botão é **Prazo sex 30**: ele grava o prazo e planeja a tarefa para a
  própria sexta. Para fazer antes, toque em outro dia: o prazo continua. Se o dia ficar depois do prazo, a captura avisa.
- **Dois sentidos.** "Reunião segunda", escrita numa segunda, mostra os dois dias. Se você mudar o trecho do dia
  depois de aplicar, a escolha cai e aparece a sugestão nova. Um dia tocado em "Para quando" continua valendo.
  Se o dia aplicado já tiver passado quando você guardar, a tarefa vai para hoje, e o botão mostra isso antes.
- **Repetição.** "Todo dia 5" guarda uma tarefa só, e a captura diz isso.
- **Tempo na frase.** Em "ler 30 min", toque em **Usar "30 min" como tempo** para preencher a estimativa.
- **Sugestão.** Se você já fez tarefas parecidas, a captura oferece o tempo e a área e diz de onde veio
  ("Como nas últimas 4: 30 min, Casa"). Nada muda até você tocar em **Usar**; **De onde veio** explica a regra.
  Lista colada não recebe sugestão.
- **Colando uma lista:** cole várias linhas no campo Tarefa. A captura vira uma lista com um campo por linha,
  contagem ("12 tarefas") e **Tirar** em cada uma. Marcadores no começo (`-`, `*`, `•`, `[ ]`, `1.`, `1)`)
  saem; `-5 graus` e `1.5 kg` ficam como estão. Cada linha mostra o seu dia, que você pode trocar, e o botão com o dia sugerido.
  No fim da lista, **Usar os dias sugeridos** aplica todos de uma vez; a linha com dois dias possíveis fica para você escolher.
  "Para quando" vale para as linhas sem dia; "Área da vida" e "Quanto tempo" valem para todas. O botão vira **Guardar N tarefas** e mostra "Guardando 3 de 12 tarefas…". Se alguma falhar, o envio para, diz quantas entraram e deixa na lista só as que faltam. Enviar de novo não duplica. Vale também no celular.
- **No celular:** a tela `/m` (veja "Celular e fila offline").
- **No app desktop:** **Ctrl+Alt+T** abre uma janelinha de captura de qualquer lugar do Windows, mesmo com o app
  na bandeja. Enter guarda uma vez só, mostra "Tarefa guardada." e fecha. Esc descarta. Se você clicar fora, a
  janela só se esconde e o texto volta ao reabrir. Se a confirmação não chegar, enviar o mesmo texto de novo não duplica. A
  tarefa vai para hoje, no fuso de São Paulo.
- **Do Google Tasks e do Claude:** pelas importações e propostas (veja as seções delas).

Anotar de qualquer jeito atualiza o Hoje, o Encerramento, a Semana e o "Cabe / não cabe" na hora. Se a
gravação falhar, o texto continua na tela para você tentar de novo, sem perder o que escreveu. A lista completa
fica em Tempo › Tarefas.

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
- Cada troca de fase grava o rascunho. **Salvar texto** guarda a resposta sem mudar de fase. Se tentar sair
  pelo menu ou abrir outra semana com texto por salvar, você pode continuar escrevendo ou descartar a edição.
- Na fase **Limpar**, **Desfazer** devolve cada tarefa à data anterior depois de passar o lote para a semana
  seguinte. Também funciona quando você move uma tarefa ou a deixa de lado. Se uma tarefa mudou em outra
  tela, confira o estado atual em Tarefas.
- Os gastos da semana não incluem transferências. As saídas sem categoria ou sem revisão ficam à parte.
- Ao concluir, a tela guarda uma foto dos números daquela semana. Ela não muda depois.
- Semana futura não pode ser revisada. A semana vai de segunda a domingo.

## Celular e fila offline

O celular usa o app pelo Tailscale Serve, em páginas próprias que começam em `/m`. As telas e a fila foram
testadas no PC; falta instalar o Tailscale e conferir no seu celular (passo P-T, em
[dev/celular.md](dev/celular.md)). Quando estiver pronto, abra o endereço no Chrome do Android e use "Adicionar à
tela inicial".

O que o celular faz:

- **Hoje.** A próxima ação, a agenda, as tarefas e os hábitos do dia, com o céu.
- **Anotar tarefa.** Só o título é obrigatório; data e estimativa são opcionais. Dá para colar uma lista.
  O dia da frase também aparece como sugestão aqui. Já o prazo não vai para o PC: em "pagar a luz até sexta", o botão
  só planeja a tarefa para sexta, e "até sexta" continua no título.
- **Marcar hábito.** Escolha feito ou mínimo. Para corrigir a marca de hoje neste mesmo celular,
  toque na outra opção ou em **Desfazer marcação**. Isso também funciona durante o envio e depois
  que a marca chega ao PC. Marcas anteriores à atualização e marcas de outro aparelho podem ser editadas no PC.
- **Enviar para o PC.** O celular aceita extrato OFX, fatura Inter em PDF, extrato DriveWealth em PDF,
  planilha da B3 e CSV da OKX. Confira a prévia e confirme a importação no PC. CSV e XLSX de banco
  que exigem mapeamento entram pelo PC em Mês › Importação.
- **Escrever para as salas.** Opcional. Uma pauta para o Content Room ou um retorno para o Social Room.

O que **não** fica no celular: dinheiro, lançamentos, ajustes e qualquer confirmação de importação.

**Sem o PC ligado.** O celular mostra o último Hoje guardado, com a hora da leitura, e avisa "Sem conexão com o
PC." Tarefa e marca de hábito ficam numa fila no celular: "A tarefa fica guardada neste celular e vai para o PC
quando a conexão voltar." A fila é enviada sozinha quando o PC volta, e também por **Atualizar e enviar
pendentes**. Cada item tem um número próprio, então repetir o envio não duplica nada.

**Quando o PC e o celular discordam, o PC vence.** Tarefa do celular só entra como nova. A marca de hábito do
celular preenche um dia vazio ou corrige a sua própria marca. Se você corrigiu ou apagou no PC, a correção fica e a tela diz "As marcações do
PC foram mantidas." Um item que o PC recusa (hábito arquivado, data que ainda não chegou) aparece em "Não foi enviado",
com o motivo, e você o remove do celular.

O celular guarda a fila, o último Hoje e o recibo que permite corrigir sua marca do dia.

### Escrever para as salas

1. No PC, abra o Content Room ou o Social Room. Em **Cópia de segurança → Conectar salas → Celular**, confira
   o destino e copie o código. No TomorrowPath, escolha **Salas → Autorizar o celular no Content ou no Social**,
   indique o mesmo destino, cole o código e clique em **Autorizar celular**.
2. No celular, toque em **Escrever nas salas**, ao lado de **Anotar**, e escolha **Pauta** ou **Retorno**.
3. Na primeira vez, o app pergunta se pode guardar neste celular. Quem abrir o app neste aparelho consegue ler
   o que ficar guardado. Em celular emprestado ou dividido, escolha **Agora não**.
4. Escreva e toque em **Guardar**. O texto fica só no celular. Ele vai para o PC quando você tocar em
   **Enviar**. Somente as tarefas e os hábitos seguem automaticamente quando a conexão volta.
5. Quando o cartão confirmar a chegada ao PC, procure pelo título em **Peças** no Content Room. Para o
   retorno, selecione **Trabalho** ou **Pessoal** no Social Room e procure pela pessoa em **Hoje** ou
   **Próximos**. A sala recebe um rascunho. A mensagem para a pessoa depende de você.

Depois do aceite, você também escreve e guarda sem conexão. A autorização acaba quando o TomorrowPath ou a sala
fecha no PC. Para enviar o texto guardado, autorize de novo.

- **Sem confirmação.** O PC pode ter recebido ou não. **Enviar de novo** não cria outra ficha.
- **Texto diferente.** O texto mudou no PC depois do último envio. Compare os dois e escolha qual fica.
- **Não aceita correção.** A ficha pode ter sido apagada, encerrada ou mudada no PC. Seu texto continua no
  celular e pode ser guardado como novo.
- **Da ligação anterior.** A sala foi restaurada ou trocada no PC. O texto antigo só passa para a ligação nova quando
  você toca em **Guardar como nova**. Um envio sem confirmação não passa, porque pode ter chegado: confira no PC,
  copie o que quiser aproveitar e comece outro.
- **Outra conta.** Se o PC recusar a conta ou passar a ser de outra pessoa, os textos somem da tela, mas continuam no
  navegador, e voltam quando a conta voltar. Para apagar de vez, limpe os dados do site nas configurações do
  navegador. Isso apaga também, de qualquer conta, os textos das salas, as tarefas e marcas de hábito ainda não
  enviadas e o último Hoje. Depois, o app só abre de novo com o PC ligado.
- Do retorno já recebido, o celular só corrige o rascunho. Pessoa, combinado e data mudam no PC.
- **Excluir deste celular** apaga a cópia do celular, não a ficha do PC. Cada sala guarda um texto por vez.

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

## Sono pela pulseira (Gadgetbridge)

Com uma Xiaomi Smart Band 8, 9 ou 10, o Gadgetbridge (app livre de Android) pode preencher a hora de deitar e a
de acordar sozinho. O celular exporta o banco do Gadgetbridge, o Syncthing leva a pasta ao PC e o TomorrowPath
lê uma cópia, só para leitura. **Isto ainda não foi montado na sua conta.** Os passos são seus:

1. Instale o Gadgetbridge e o Syncthing-Fork (F-Droid) no celular, e o Syncthing no PC.
2. Tire a chave da pulseira no Mi Fitness, desinstale o Mi Fitness e pareie a pulseira no Gadgetbridge. Não
   desfaça o pareamento no Mi Fitness antes de tirar a chave: ela deixa de valer.
3. No Gadgetbridge, ligue a busca de dados ao desbloquear o celular e a exportação automática do **banco**
   para uma pasta (por exemplo `Gadgetbridge-export`).
4. No Syncthing, compartilhe essa pasta só no sentido celular para PC, para uma pasta fora do repositório e fora
   de qualquer nuvem.
5. Em Ajustes › Pulseira, informe o caminho completo dessa pasta no PC (o arquivo se chama `Gadgetbridge`, sem
   extensão) e, se houver mais de um aparelho, escolha qual usar.

Depois disso, o app lê ao abrir e a cada hora. Cada noite com 3 h ou mais vira um registro de sono na data em
que você acordou; sessões menores são cochilos e ficam fora. O registro à mão vence o da pulseira. "Ler agora"
força a leitura e "Desfazer a última leitura" apaga só as noites daquele lote. Se a pasta sumir ou o arquivo
mudar de formato, o app mantém as noites que já tem e diz "sem atualização desde" a data, sem apagar nada. As
unidades do arquivo (minutos e milissegundos) vêm da documentação do Gadgetbridge e ainda não foram conferidas
com um arquivo real.

Em Ajustes › Pulseira, "Passos e frequência cardíaca de repouso" vem desligado. Ligado, o app guarda um número
por dia (dias anteriores a hoje), mostra a média na Semana e um bloco no Ano, sem meta, cor ou alerta. Desligar
apaga esses números; ligar de novo lê o arquivo outra vez. Zero vira "sem medida".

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
  falta de dado, a tela diz qual. Sem janelas configuradas, ela pede os horários. Os eventos do Google Agenda
  entram na conta, descontados do tempo livre antes da margem, como no Hoje. Se o Google estiver desligado ou sem atualizar, a tela diz que a conta pode estar incompleta.
- **Ritmo.** Se a meta tem ritmo (3 livros por mês) ou prazo, a tela diz se você está no ritmo. Meta sem
  prazo e sem ritmo não mostra "atrás" nem "adiantada".
- Em **Mais ações**, **Tirar o prazo** remove a data. Use **Desfazer** no aviso para recuperar o prazo anterior.
- **Pausar ou desistir.** As duas coisas são normais e ficam no histórico. A pausa suspende o ritmo, e as
  duas aparecem sem vermelho.
- **Etapas.** Dividem a meta em partes. Concluir uma etapa não soma progresso se ele vem de outra fonte.
- **De onde vem o progresso.** Cada meta tem uma fonte só: você mesmo, uma lista, uma sala ou uma carteira.
  O progresso é sempre o último valor lido, nunca a soma de leituras.

### Áreas da vida

Em Metas, o link **Ajustar as áreas da vida** (também no estado vazio de Metas) abre a lista das áreas. Lá você:

- **Cria** uma área, só com o nome.
- **Renomeia** no lugar (Esc ou Cancelar desfazem).
- **Arquiva** e **reativa**. As arquivadas ficam recolhidas em "Arquivadas (n)".
- Vê quantas metas ativas e pausadas cada área tem.

O app avisa quando já existe uma área ativa com o mesmo nome (sem diferença de maiúscula ou acento), mas não
impede. Uma área arquivada não aparece para novas metas e tarefas; a meta ou a tarefa que já estava nela
continua, marcada como "(arquivada)".

### Listas

Uma lista finita (filmes, séries, cursos) tem itens que passam por "quero", "em andamento", "concluído" e
"desisti". O percentual é concluídos sobre o total. Quem desistiu continua no total e aparece à parte. Se
você tirar um item, o app avisa que o total muda e pede confirmação.

**Importar de um arquivo.** Em uma lista de filmes ou séries, "Importar de um arquivo" lê o CSV exportado do
Letterboxd, do IMDb ou do Trakt (até 5.000 linhas). Linha com data de visto ou nota entra como concluída; as
outras entram como "quero" ou como você escolher. Importar de novo não duplica nem desfaz o que você mudou.
Itens do mesmo filme vindos de sites diferentes não se juntam. O layout do Trakt é suposição nossa (ele não
tem exportação oficial) e ainda precisa ser conferido com um arquivo real. Lista de cursos não aceita importação.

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

Você pode usar o TomorrowPath sozinho. Cada sala também abre sozinha e guarda os próprios dados. O [guia interativo](guia-rooms.html) permite experimentar exemplos sem instalar as salas.

### Colocar um atalho no Hoje

1. No computador, abra **Salas → Outras salas → Personalizar atalhos**. Escolha quais atalhos mostrar entre Watch, Social, Content e Finance.
2. Marque, por exemplo, **Fixar Watch Room em Hoje**. Use **Subir** e **Descer** para ordenar. Ocultar uma sala também a desafixa. As escolhas ficam neste navegador.
3. Em **Hoje → Salas fixadas**, abra a sala. Se estiver fechada, inicie-a pelo menu Iniciar ou pela bandeja e use **Verificar outras salas** em **Salas**. Uma sala fechada pode já estar instalada.
4. Se fixou Watch, Social ou Content, use **Consultar resumo com código** para ir direto ao formulário da sala. Esse atalho deixa o código em branco e não inicia a sala. Para obter os dados, abra a sala de origem e siga as instruções abaixo.

O atalho do Finance abre o aplicativo de demonstração. Continue usando **Dinheiro** no TomorrowPath para os seus lançamentos. Abrir o Finance não transfere contas nem saldos.

### Consultar um resumo do Watch, Social ou Content

Na sala, abra **Conectar salas**, escolha o escopo e o ano, libere o resumo e copie o código. Volte a **Salas → Conectar resumo de outra sala**, cole o código e selecione **Consultar resumo**. Você verá os totais permitidos. **Sem informação** significa que a sala não forneceu a medida.

Confira a data de **Resumo anterior** se a sala parar de responder. Mesmo depois de reabri-la, consulte de novo para atualizar os números. **Esquecer resumo**, sair de Salas ou recarregar a página limpa a tela. Para interromper o compartilhamento, desative-o na sala de origem ou encerre o serviço da sala.

### Acompanhar livros e jogos

O Reading Room e o Gaming Room mostram o que você está lendo ou jogando e os números do ano. Os itens em andamento também aparecem no Hoje.

- No aplicativo Windows, escolha **Abrir o Reading Room** ou **Abrir o Gaming Room** para iniciar a sala em sua própria janela. Você também pode abri-la diretamente pelo menu Iniciar. No navegador, o link abre a versão web e precisa que o serviço da sala esteja em execução.
- Consultar o resumo usa o endereço local da sala. Você pode olhar o painel com a sala fechada.
- Sala fechada mostra o último resumo com a data: "Última consulta ontem às 22:10". Quando a sala não mede
  um dado, ele aparece como "sem dado", nunca como zero.
- O app consulta uma sala no máximo a cada 5 minutos. Você pode pedir de novo, mas ele espera 60 segundos entre
  tentativas.
- No Reading Room você escolhe qual leitor entra no resumo. Isso não muda o leitor ativo da sala.
- Livros e jogos continuam nas salas. O preço que você pagou por um jogo não vira lançamento no dinheiro.
- Horas de leitura do Reading Room não são medidas e vêm como "sem dado". As horas de jogo são medidas.
- Cada sala precisa estar na versão que publica o resumo para o app lê-lo. Versão que o app não conhece
  aparece como "sala com versão incompatível".

## Ano

O Ano (tecla `4`) é um almanaque com quatro visões na URL: **Meses**, **Dias**, **Dinheiro** e **Prateleira**.
Ele usa só o que o app já tem, sem pedir dado novo.
Livros e jogos aparecem como totais do ano, e viagem e agenda ainda não entram.

- **Meses.** Com o que foi o ano e quanto disso se repete. No alto, o terreno mostra o que saiu em cada mês, e a
  linha tracejada, o que entrou; a bandeira traz quantas compras parceladas foram quitadas. Abaixo, as oito maiores
  categorias, com uma marca por mês: mais grossa, gastou mais. "Todo mês", "8 de 11 meses" e "parcelas em 8 de 11 meses" aparecem a
  partir de 3 meses com gastos. Abra uma linha para ver os valores, os lugares em que mais gastou e os lançamentos.
  "A identificar" é o que ainda não tem categoria. "Como calculamos" lista as categorias de todo mês e explica as contas.
- **Mês a mês**, na mesma aba, diz quanto sobrou ou faltou em cada mês e leva ao Mês. Mês fechado vem da foto do
  fechamento e não muda; mês aberto é calculado na hora; mês sem lançamento fica "sem dado", nunca zero. Se o mês
  tem entrada e nenhuma despesa, o bloco avisa que faltam os gastos (no mês em andamento, "Nenhum gasto ainda"), e ele não entra na sobra do ano.
- **Dias.** Uma célula por dia, em camadas: Gastos, Feito, Hábitos e Tudo. Há também a tabela
  equivalente. O Ano ainda não lê os eventos do Google; a camada Agenda fica fora até haver esses dados.
- **Dinheiro.** Categorias do ano, saídas por mês, o guardado de 2026 e o que mudou desde o ano anterior,
  contado com o mesmo número de meses.
- **Prateleira.** O que tem data: itens de lista concluídos, última parcela, meta concluída, hábito pausado,
  e o resumo das duas salas (que só trazem totais, sem livros ou jogos por data).

Outros blocos aparecem aqui quando a fonte está ligada: "Como foram os dias" (humor, só se houver registro no
ano), a média de passos e de frequência de repouso (pulseira, se ligada) e as músicas mais ouvidas (Last.fm).

## Last.fm

Em Ajustes › Last.fm você informa o seu usuário público e cola a chave da API (guardada no cofre do Windows).
O app busca uma vez por dia os artistas e as faixas mais ouvidos do ano, e relê o ano anterior uma vez depois
da virada. Aparece no Ano como "Artistas mais ouvidos" e "Faixas mais ouvidas". Sem rede ou com a chave
recusada, o último resumo continua na tela, com a data. Para trocar a chave, desconecte primeiro; desconectar
apaga o resumo guardado.

## Sugestão de categoria por um modelo local

Opcional e desligada. Se você roda o Ollama neste PC, defina `TOMORROW_PATH_LOCAL_LLM_URL` (só endereço local) e
`TOMORROW_PATH_LOCAL_LLM_MODEL` como variáveis de ambiente do Windows e reinicie o app. O app não lê essas duas
chaves de um `.env`. Ajustes › Sugestão de categoria mostra se está ligada. Então um
lançamento sem categoria e sem regra ganha "Sugerir categoria": só o texto do lançamento e os nomes das
categorias vão ao modelo, nunca valor, conta ou data. A resposta aparece como "Sugestão do modelo local: X.
Nada foi salvo." e "Usar X" só preenche o campo; salvar continua no botão da revisão. Um modelo "cloud" é
recusado. Quando duas categorias elegíveis têm o mesmo nome, o modelo não consegue distinguir os IDs.
Essas categorias continuam disponíveis para seleção manual. A resposta “não sei” deixa o campo como estava.

## Backup local e saldo de abertura

Em **Ajustes › Backup**, **Fazer backup agora** cria uma cópia consistente do banco. A seção mostra a data,
o tamanho e a pasta da última cópia. Os arquivos ficam neste PC, sem envio para nuvem; para proteger contra
falha do disco, guarde uma cópia também em outro lugar.

Em **Dinheiro › Contas**, mudar a data de abertura pede uma prévia dos lançamentos do intervalo e do saldo
de abertura sugerido para preservar o saldo atual. Confira antes de confirmar. Se os lançamentos mudarem
enquanto a folha estiver aberta, use **Calcular nova prévia** e confira de novo. Você pode informar um saldo
diferente de propósito; nesse caso, o saldo atual também pode mudar.

## OpenAI para sugerir o formato de uma planilha

Esta função começa desligada. Antes de ligá-la, avalie o modelo com os seis
layouts sintéticos em `tests/fixtures/ai_eval/`. Em **Ajustes › IA (OpenAI)**, guarde a chave no cofre,
confira o modelo e mantenha a função desligada. Rode na raiz do projeto, usando o mesmo modelo da tela:

```powershell
uv run python -m scripts.ai_eval_mapping --model gpt-6-luna
```

O comando faz uma chamada real à OpenAI por layout e pode consumir créditos.
Envia só as amostras sintéticas mascaradas. O comando acima busca a chave no cofre.
Para avaliar com o arquivo local de desenvolvimento, rode
`uv run python -m scripts.ai_eval_mapping --env-file .env`. Essa opção lê
`OPENAI_API_KEY` e `OPENAI_MODEL` apenas para a avaliação. Se informado,
`--model` tem precedência. O app continua usando o modelo escolhido em Ajustes.
A API não usa esses dados para treino por padrão e pode
reter registros de abuso por até 30 dias, com exceções legais ou de segurança.

O resultado mostra os acertos por campo. **Só ligue a função depois de PASSOU:
100% em data, valor e sinal.** Data inclui coluna, formato e linha do cabeçalho;
valor inclui as colunas de valor, débito e crédito e o separador decimal. Qualquer
erro nesses campos reprova. A leitura local também precisa reproduzir todas as linhas,
datas, descrições e centavos esperados; erros de aba, delimitador ou filtro reprovam.
Confira também os demais campos impressos. Guarde o
modelo, a data e a saída da avaliação; repita ao trocar o modelo, o prompt ou o
mascaramento. Os resultados valem para as amostras avaliadas. O comando não liga a função nem altera seus dados, e não
é executado pelos testes ou pelo gate.

Depois da avaliação aprovada, ligue a função em Ajustes. No mapeamento de uma planilha sem perfil,
**Pedir sugestão à IA** abre a prévia exata do pedido. Confira destino, retenção, modelo, quantidade de
linhas e custo estimado antes de **Enviar à OpenAI**. Os cabeçalhos viram identificadores com pistas
de formato. Em qualquer coluna, uma célula inteira reconhecida como data ou valor monetário pode aparecer
literalmente na amostra. O restante vira marcador de tipo. A amostra também contém estatísticas das colunas.
O arquivo original continua neste PC.

A resposta preenche um rascunho de mapeamento. Confira as colunas e a conversão local e marque a
conferência antes de salvar o perfil e ver a prévia. A IA não grava lançamentos nem salva perfis sozinha.
Mudar a amostra ou o modelo exige outra prévia e outra confirmação. O mapeamento manual continua disponível,
e o envio por IA só é oferecido no PC.

**Ajustes › IA (OpenAI) › O que saiu deste PC** lista destino, resultado, tokens, custo estimado e hash do pedido.
O banco local também guarda o texto mascarado enviado. Ao iniciar o app ou consultar esse histórico,
o TomorrowPath apaga o texto dos pedidos com 90 dias ou mais. A lista em Ajustes exibe apenas os metadados.
Se a resposta se perder, confira esse registro antes de pedir novamente.
Você pode desligar a função ou apagar a chave. **Trazer do .env** só aparece quando há uma chave antiga
disponível e o cofre está vazio; depois de trazê-la, apague a linha do arquivo local.

## Claude (ferramentas de leitura)

O app oferece ao Claude um servidor MCP, desligado por padrão, com consultas e propostas. Quando o Claude usa uma
ferramenta, a resposta dela vai para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que
o uso das conversas para treino está desligado.

1. Em Ajustes › Claude (MCP), ligue "Deixar o Claude ler o TomorrowPath".
2. Copie o comando de "Configurar no Claude Code" e rode no PowerShell. Ele registra o servidor para o seu
   usuário, com o caminho desta instalação.
3. No Claude, pergunte, por exemplo, "quanto gastei com restaurante em outubro?".

São 13 ferramentas de leitura (agenda do dia, tarefas, gastos por categoria, lançamentos, fatura, parcelas,
fluxo do mês, metas, hábitos, salas, ficha da semana, ficha do mês e agenda da semana). Nenhuma escreve. Ficam
de fora o sono, os passos, o humor, o Pluggy, o Last.fm, o diário, as chaves, os números de conta e os
arquivos importados. A descrição dos lançamentos sai mascarada. O app guarda um registro mensal de cada
chamada (qual ferramenta, período, tamanho e duração, sem o conteúdo) e apaga os de mais de 12 meses.

## Propostas do Claude

Durante a conversa, o Claude pode propor uma tarefa, etapas de uma meta ou uma categoria para lançamentos.
As propostas ficam numa caixa de entrada do app. Nada vira tarefa, etapa ou categoria aplicada sem um toque seu.

Para ligar, siga os passos de Ajustes › Claude (MCP) da seção anterior. Não há outro botão para propostas.
Depois, peça ao Claude o que você quer preparar. As três ferramentas são `propor_tarefa`,
`propor_partes_da_meta` e `propor_categoria`. Elas só funcionam durante a conversa, nunca na revisão agendada.

O bloco **Proposta do Claude** aparece onde você vai usar a proposta:

- **Tempo › Tarefas.** Mostra o título, o dia, a duração e a área da tarefa.
- **Metas, no detalhe da meta.** Mostra as etapas propostas, com alvo e data quando houver.
- **Lançamentos, no mês da proposta.** Mostra a categoria, a descrição e a quantidade de lançamentos que ela abrange.

Confira o resumo e toque em **Aplicar proposta**. A tarefa é criada, as etapas são acrescentadas sem apagar
as existentes, ou a categoria é aplicada aos lançamentos indicados. Aplicar uma categoria não cria regra
automática nem conclui a revisão dos lançamentos.

**Descartar** tira a proposta da caixa de entrada sem mudar seus dados. Enquanto o aviso estiver na tela,
**Desfazer** traz a proposta de volta.

Se os dados usados na proposta mudaram, o app impede a aplicação. Isso vale, por exemplo, se a meta mudou,
se os lançamentos já receberam categoria ou se o mês foi fechado. A tela pede que você descarte a proposta
e peça outra ao Claude. Se aparecer **Atualizar propostas**, toque para reler a lista antes de continuar.
Nada é aplicado pela metade, e a mesma proposta não é aplicada duas vezes.

## Revisão agendada pelo Claude

Domingo às 08:00 para a semana e dia 1 às 08:00 para o mês, o Agendador do Windows pode rodar o Claude Code
com a sua assinatura para preparar um **rascunho** da revisão. O Claude só vê o servidor MCP do TomorrowPath e
não muda seus dados: ele devolve um arquivo que o app confere. Se o PC estava desligado, a revisão é preparada uns
10 minutos depois de você ligar. **Isto ainda não foi ligado na sua conta.** Os passos são seus:

1. Em Ajustes › Revisão agendada, ligue "Preparar as revisões da semana e do mês".
2. Rode no PowerShell o comando de "Entrar na conta do Claude". Ele usa uma pasta de configuração só da
   automação e abre o login da sua assinatura.
3. Rode o comando de "Criar a tarefa no Agendador". Ele cria a tarefa `\TomorrowPath\Revisoes` com dois
   gatilhos (todo dia às 08:00 e no logon, com 3 minutos de espera), sem senha guardada. O app nunca cria a
   tarefa sozinho.
4. Use "Testar agora" para conferir.

O que aparece depois: na Semana (fase Rever) e em Mês › Fechamento, um rascunho com os números conferidos
contra o app. Número que não bate, ou dígito fora dos marcadores, invalida o rascunho. **Usar como ponto de
partida** é uma escolha sua. Na Semana, o texto vai para o campo da revisão e é salvo pelo fluxo da revisão.
No Fechamento, o toque já guarda o texto. Você pode editar em "Seu ponto de partida" e tocar em **Salvar texto**.
**Descartar** retira o rascunho. Sugestões com ação apenas abrem Tarefas ou Hábitos.

Com a revisão agendada ligada, o app também prepara um rascunho para a fatura mais recente de cada cartão.
Ela precisa ter chegado por uma importação confirmada ou ter sido cadastrada à mão. Ao ligar, as faturas
que já estão no app também podem entrar. Não é preciso esperar o domingo ou a virada do mês.
O rascunho aparece em **Mês › Fechamento**, separado do rascunho do mês e identificado pela fatura.
Você pode ler e tocar em **Descartar**. A fatura não tem "Usar como ponto de partida".
O rascunho não altera lançamentos, não concilia a fatura e não aplica propostas.

Se houver revisão pendente, a tela mostra **Preparar agora**. No Fechamento, o botão junto da revisão do mês
também prepara as faturas pendentes. Importar uma fatura não chama o Claude na mesma hora: o preparo acontece
na próxima execução agendada ou quando você pede pelo botão.
Falha (sem internet, limite de uso, login vencido) conta uma tentativa; depois de três, só pelo botão. O app
não usa chave de API: se existir `ANTHROPIC_API_KEY` no ambiente, a execução é bloqueada. Detalhes técnicos em
[dev/automacao.md](dev/automacao.md).

## Se algo parecer errado

- O app diz o que aconteceu e quando foi a última atualização. Nada de "erro" sem explicação.
- Os números do Hoje vêm da janela, das tarefas e das estimativas. Se estiverem estranhos, confira
  Ajustes › Horários.
- Para sair do app com os dados, use Ajustes › Exportar. A exportação não leva chaves nem senhas.
