# Extrato da conta do Inter e do Banco do Brasil (CSV)

Objetivo: importar o extrato da conta corrente sem mapear colunas e sem contar dinheiro duas vezes.
A leitura e a classificação são determinísticas. O que as regras não reconhecem fica pendente, e a
sugestão de categoria por IA que já existe atende esse resto.

## Arquivo
UTF-8, separador `;`. Cabeçalho livre com `Extrato Conta Corrente`, `Conta ;`, `Período ;` e `Saldo ;`,
linha em branco e depois `Data Lançamento;Histórico;Descrição;Valor;Saldo`. Datas `DD/MM/AAAA`, valores
`-1.234,56`, do mais novo para o mais antigo. Histórico pode vir com espaço no fim.

O leitor reconhece o layout pelo cabeçalho, sem pedir mapeamento. Confere o encadeamento: o saldo de
cada linha menos o valor dela é o saldo da linha seguinte (mais antiga), e o primeiro saldo é o do
cabeçalho. Se não fechar, recusa o arquivo e diz a linha. Linhas iguais no mesmo dia são legítimas e
ficam todas. A descrição gravada junta histórico e descrição (`Pix enviado: Loja Exemplo`).

## Classificação

| Histórico | Vira |
|---|---|
| Pix enviado ou recebido com o nome do titular | transferência entre contas próprias |
| Pagamento de fatura de cartão, Inter ou outro banco | transferência se a fatura detalhada está no app; senão, despesa única "Fatura sem detalhe" |
| `Pagamento efetuado: Pagamento Fatura - NOME` | pagamento de fatura, como acima |
| Pix enviado devolvido, Pix recebido devolvido | mesma regra de devolução do Banco do Brasil |
| Aplicação, Resgate | transferência, investimento |
| Débito/Crédito B3, Débito Evento B3, Tesouro (`Debito Online Td`, `Crédito Tesouro Direto`), Renda Fixa, Vencimento, `Debito/Credito Conta Global De Inv…` (o banco corta o histórico) | transferência, investimento |
| Crédito Evento B3, Credito B3 Btb | receita (rendimento) |
| Debito B3 Btb, Juros, Imposto, IOF, `Debito Iof Conta Global…` | despesa; taxa ou IOF |
| Crédito liberado `Pix No Crédito` | transferência: a despesa já está na fatura do cartão |
| Cashback, Estorno | entrada que reduz gasto, sem virar salário ou renda |
| Pix para ou de outras pessoas, débito automático, boletos, compras | despesa ou receita; regras do usuário |
| Histórico desconhecido | pelo sinal, pendente; a prévia o mostra primeiro, em "Para conferir", fora dos gastos |

O nome do titular não está no CSV. A pessoa o confirma uma vez na importação; sem nome, nenhum Pix é
tratado como conta própria. Comparação exata, sem acento e caixa, e nunca por parte do nome: há parentes
com o mesmo sobrenome.

O Pix enviado no mesmo dia e com o mesmo valor do crédito liberado também é transferência: ele foi pago
com o crédito do cartão, e a compra já está na fatura.

## Escolha por contraparte
A pessoa diz, na prévia, que uma contraparte é transferência, gasto/entrada ou pagamento de fatura. O
nome do titular e as escolhas ficam no perfil de importação "Extrato da conta Inter" e valem para os
próximos arquivos. É assim que previdência por débito automático vira transferência para investimento:
nenhum nome de seguradora ou banco fica no código.

## Pagamento de fatura
- Fatura detalhada é um mês de cartão com compras no app e saldo a pagar. Fatura só com o total não conta.
- Sem ela, o pagamento é uma despesa única. Com ela, é transferência.
- Um pagamento pode quitar faturas do mês da competência até o fim do mês seguinte ao vencimento. Isso
  cobre pagamento antecipado, parcial e em duas vezes.
- O app só indica a fatura sozinho quando o valor é igual ao que falta pagar, o par é único dos dois
  lados e as compras explicam o total da fatura (compras + saldo anterior + ajustes = total informado). O
  resto aparece com os candidatos para a pessoa escolher, e a tela diz quanto falta em compras.
- A prévia é refeita na confirmação: a fatura pode ter entrado, saído ou sido quitada nesse meio-tempo.
- Pagamento sem vínculo fica como transferência só enquanto tiver par certo e exclusivo com uma fatura completa. Desfazer
  a importação dela, quitá-la por outra conta ou mudar o total devolve o pagamento a gasto único.
- Cartão arquivado continua valendo como fatura detalhada, porque as compras dele seguem nos gastos.
- Dois pagamentos não quitam a mesma fatura além do que falta: o excesso é recusado.
- Fatura importada depois do pagamento: Transferências mostra o par e confirma em lote. Até lá, a
  importação, Transferências e o Fechamento avisam da possível contagem dupla.
- Desfazer a importação da fatura devolve o pagamento a gasto único.

Rendimentos e operações da B3 podem existir também no módulo de investimentos. Verificar se alguma tela
soma os dois; se somar, a conta não pode contar de novo.

## Banco do Brasil
Um arquivo por mês, em cp1252, com vírgula e todos os campos entre aspas:
`"Data","Lançamento","Detalhes","N° documento","Valor","Tipo Lançamento"`. Do mais antigo para o mais
novo. `Saldo Anterior`, `Saldo do dia` e `S A L D O` conferem o arquivo e não são lançamentos: saldo
anterior mais movimentos tem de dar o saldo final. Se não der, o app recusa e usa os saldos do dia para
dizer entre quais linhas. "Detalhes" perde data, hora e CNPJ; a descrição fica `Pix - Enviado: Nome`.

| Lançamento | Vira |
|---|---|
| Pix enviado, agendado ou recebido com o nome do titular | transferência entre contas próprias |
| BB Rende Fácil | transferência, aplicação automática; um grupo só, confirmado de uma vez |
| Pix rejeitado, envio devolvido, recebimento devolvido | anula o Pix de mesmo valor até 3 dias antes; os dois lados saem do mês já resolvidos |
| Devolução sem par certo | fica para revisar; a que entra diminui o gasto, nunca vira renda |
| Recebimentos Diversos, Ordem Bancária | entrada |
| Pagamento de fatura ou cartão | mesma regra do Inter |
| Tarifa, juros, imposto, IOF | despesa; taxa ou IOF |
| Outro Pix, pagamento, boleto, débito automático, compra | despesa ou receita |
| Lançamento desconhecido | pelo sinal, pendente |

O banco corta o nome em 25 caracteres. O nome do titular é comparado pelo começo só quando o campo
chegou a esse tamanho; abaixo disso, tem de ser igual. Dois nomes com os mesmos 25 caracteres iniciais
não se distinguem. O nome já confirmado no extrato do outro banco é reaproveitado.

### Devoluções de Pix
- Com nome nos dois lados, a devolução só anula Pix da mesma contraparte. No "Pix - Rejeitado", o banco
  escreve o motivo no lugar do nome, e ele pode vir antes do envio.
- Envios do mesmo dia, valor, contraparte e grupo são equivalentes: as devoluções anulam essa quantidade.
  Se forem mais devoluções do que envios, ou se os envios possíveis diferirem, fica para revisar.
- O original e a devolução precisam estar no mesmo arquivo. Se o original já estava no app, inclusive
  digitado à mão, ele também é anulado. Desfazer o arquivo
  que trouxe a devolução o restaura. Um lado já anulado por um arquivo não anula outro Pix nos seguintes.
- O par nunca fica pela metade: se outro arquivo mais novo também traz um dos lados, o app recusa o
  desfazer e diz qual importação desfazer antes. Do mais novo para o mais antigo, sempre dá.
- Original já ligado a outra coisa, ou em mês fechado, não muda.

## Pix entre os dois bancos
Saída em um extrato e entrada no outro, com o mesmo valor e até 3 dias, é uma transferência só. O par
exige que os dois lados sejam Pix com o nome do titular; nome em branco fica como sugestão avulsa.
Transferências confirma de uma vez os pares únicos. Valor com mais de um par possível fica para revisão.

Se a pessoa confirmou o grupo antes de importar o outro extrato, a transferência tem uma ponta só. O
lançamento que chega completa essa transferência quando o par é único; desfazer a importação a devolve a
uma ponta. Sem par único, o lançamento espera, e o app não deixa confirmar uma segunda transferência.

## Limites
- Só lançamento revisado entra nos totais. Transferência só é confirmada com a conta da outra ponta;
  reaproveitar o fluxo de Transferências. Com centenas de linhas, confirmar em lote por grupo
  (mesmo motivo e mesma conta de destino), nunca uma a uma.
- Reimportar um período sobreposto não duplica. Linhas idênticas no mesmo dia: conta a quantidade.
- Sem migration: outro trabalho em curso é dono do schema. Se for indispensável, parar e avisar.
- O PDF do extrato fica fora; ele traz o banco de origem do Pix, útil numa próxima entrega.
