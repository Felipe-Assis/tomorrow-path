# O que se repete

Pedido do dono em 12/12/2026: entender com o que gasta, começando pelos gastos recorrentes.
Parte da ideia M-08 (catálogo de assinaturas), ampliada para hábitos e cobranças irregulares.

## Parte A: a parcela herda a categoria

Na fatura em PDF, a parcela que se junta a uma compra já vista nasce com a categoria da parcela
ativa mais recente dessa compra, com a mesma origem (`regra` ou `manual`). A herança vence a
regra de categoria: quem corrigiu a primeira parcela não corrige de novo todo mês. A prévia mostra
a categoria herdada. Sem categoria na parcela anterior, valem as regras. Categoria arquivada não é
herdada. OFX, CSV e Pluggy não mudam.

## Parte B: a tela

Rota `/dinheiro/recorrentes`, nome "O que se repete", dentro de Dinheiro. Só leitura, sem migration.
`GET /api/money/recurring-spend`.

### Cálculo (`core/money/`, função pura)

- Entram despesas e estornos revisados, em reais, não anulados. Ficam fora parcelas, transferências
  e IOF, ligado a uma compra ou com a descrição começando por IOF. A tela diz quantos lançamentos ainda faltam revisar.
- O mês é o da **data da compra** (`posted_on`), porque uma fatura pode cobrir quase dois meses.
- Janela: até 12 meses completos. O mês da compra mais recente e o mês atual não contam, por
  estarem incompletos; o primeiro mês com dados também não. Mês sem gasto no meio conta como zero.
- Estabelecimento: descrição sem prefixo de intermediador (`DL *`, `MP *`, `EBN *`, `IFD*`...) e
  agrupada pela primeira palavra distintiva dentro da mesma categoria. Palavras genéricas
  (super, supermercado, drogaria, padaria, loja...) não agrupam sozinhas. Quando a descrição começa
  por PIX, a chave é o nome inteiro, para não juntar pessoas com o mesmo primeiro nome.
- Três grupos, e um gasto aparece em um só:
  1. **Valor fixo:** em 3 meses ou mais, uma cobrança por mês, e as 3 últimas variam até 15% e caem
     em meses seguidos. A série inteira pode pular um mês só (troca de ciclo). Fora disso, é hábito.
  2. **Hábito:** o estabelecimento aparece em 3 meses ou mais, com valor ou frequência variável.
  3. **Espalhado:** o que sobrou de uma categoria presente em pelo menos metade dos meses da janela
     (ex.: várias cobranças de software). A linha é a categoria.
- **Concentração:** se um único mês passa de metade do total, não é repetição. O hábito concentrado
  volta para a sobra da categoria; o espalhado concentrado some e não entra na manchete.
- O valor por mês do fixo é a última cobrança, e a variação a compara com a anterior de valor
  diferente, com o mês da mudança ("subiu R$ 10,00 em jul/26"). Serviço novo não "subiu". Nos outros
  grupos, o valor por mês é a média, e a variação é a diferença descrita a seguir.
- Cada linha traz média mensal (total da janela dividido pelos meses da janela), total da janela,
  valores por mês e a diferença entre a média dos 3 últimos meses e a dos 3 anteriores. Com menos
  de 6 meses completos, a diferença é nula e a tela não a mostra.
- Gasto fixo que não aparece nos 2 últimos meses completos vem marcado como parado, sem somar no
  "por mês" do topo.

### Tela

- Segue a direção journal (menos texto, ícones e botões, sem cara de painel) e os tokens do projeto.
- Topo: quanto se repete por mês. Depois os três grupos, do maior para o menor, com média mensal,
  total, um traço pequeno por mês e "subiu" ou "caiu" em texto, nunca só pela cor. No valor fixo, a
  linha mostra a última cobrança; a média e o total ficam no detalhe.
- Cada grupo mostra as 5 maiores e "Ver mais N", com a soma das ocultas. Abre por teclado e mantém o
  foco. A soma do grupo e a manchete contam todas.
- Abrir uma linha mostra os meses e leva aos lançamentos, se o filtro existente permitir.
- Estados: carregando, erro com nova tentativa, vazio e poucos meses de dados.
- Funciona em 390 px, por teclado, e nos temas claro e escuro.

### Fora

Cancelar assinatura, alertas, criar conta fixa automaticamente, gráfico por cartão.
Testes e capturas só com dados fictícios.
