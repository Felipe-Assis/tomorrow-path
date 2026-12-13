# Extrato da conta do Inter (CSV)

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
| Pagamento efetuado de fatura do cartão Inter | transferência, pagamento de fatura |
| Aplicação, Resgate | transferência, investimento |
| Débito/Crédito B3, Tesouro (`Debito Online Td`, `Crédito Tesouro Direto`), Renda Fixa, Vencimento, Conta Global de Investimento | transferência, investimento |
| Crédito Evento B3, Credito B3 Btb | receita (rendimento) |
| Debito B3 Btb, Juros, Imposto, IOF | despesa; taxa ou IOF |
| Crédito liberado `Pix No Crédito` | transferência: a despesa já está na fatura do cartão |
| Cashback, Estorno | entrada que reduz gasto, sem virar salário ou renda |
| Pix para ou de outras pessoas, débito automático, boletos, compras | despesa ou receita; regras do usuário |
| Histórico desconhecido | pelo sinal, pendente |

O nome do titular não está no CSV. A pessoa o confirma uma vez na importação; sem nome, nenhum Pix é
tratado como conta própria. Comparação exata, sem acento e caixa, e nunca por parte do nome: há parentes
com o mesmo sobrenome.

Rendimentos e operações da B3 podem existir também no módulo de investimentos. Verificar se alguma tela
soma os dois; se somar, a conta não pode contar de novo.

## Limites
- Só lançamento revisado entra nos totais. Transferência só é confirmada com a conta da outra ponta;
  reaproveitar o fluxo de Transferências. Com centenas de linhas, confirmar em lote por grupo
  (mesmo motivo e mesma conta de destino), nunca uma a uma.
- Reimportar um período sobreposto não duplica. Linhas idênticas no mesmo dia: conta a quantidade.
- Sem migration: outro trabalho em curso é dono do schema. Se for indispensável, parar e avisar.
- O PDF do extrato fica fora; ele traz o banco de origem do Pix, útil numa próxima entrega.
