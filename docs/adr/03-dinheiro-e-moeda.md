# ADR-03 — Centavos inteiros, câmbio e IOF explícitos

O valor em BRL do documento é a referência financeira.
Guardar origem cambial e IOF permite explicar o lançamento sem recalculá-lo por uma taxa atual.

**Registro:** 24/10/2026. **Status:** representação proposta para a diretriz do brief. **Requisitos:** F-10, F-14, F-18.

## Contexto

O apêndice traz US$19,99 convertidos em R$109,15 e uma linha de IOF de R$4,37. Totais, limites, parcelas e exportação precisam preservar os centavos do documento.

## Decisão

BRL em inteiro de centavos; débito negativo e crédito positivo, também no cartão. Valor estrangeiro em unidades menores com escala e código da moeda. Cotação como texto decimal calculado com Decimal; API preserva esse formato. Não usar float para dinheiro.

Guardar o BRL informado, sem substituí-lo pelo produto de uma cotação arredondada. Cotação obtida por divisão é marcada como efetiva/inferida. IOF separado é outra transação vinculada à compra; IOF já incluso no BRL é metadado, não outra despesa. Valor desconhecido é nulo. Nenhuma alíquota de IOF é fixada no parser.

## Quando a conta usa outra moeda

A moeda da conta determina a unidade dos lançamentos e da fatura. Uma compra de US$ 12 cobrada por R$ 72 em um cartão em reais entra por R$ 72 no orçamento. Se o cartão é em dólar e a cobrança é de US$ 12, a fatura continua em dólar. Só valores cobrados em reais entram nos totais em reais. Os itens das outras contas continuam na fila de revisão e nas verificações de fechamento.

Um mês pode ter movimento e nenhum lançamento em reais. A tela distingue esse caso de uma consulta incompleta. Os retratos dos meses já fechados permanecem como foram registrados.

Para corrigir a moeda de uma conta sem histórico, descarte as prévias abertas antes da alteração. Quando já há histórico financeiro, crie outra conta. Mudar apenas a unidade do saldo e dos lançamentos antigos mudaria o sentido dos valores.

## Consequências

Conversão e arredondamento são explícitos. Campo original é preservado para revisão. Soma de compras e IOF não duplica imposto; testes cobrem os dois formatos. A aplicação precisa limitar valores ao intervalo inteiro exato suportado pelo cliente JavaScript e manter quantidades/cotações decimais como strings.

## Alternativas descartadas

Float para valores monetários deixa arredondamento implícito. Guardar só BRL perde a explicação da compra internacional. Recalcular toda importação por cotação/alíquota atual altera o documento histórico.

## Referências

- [Brief: F-14 e apêndice](../plan/01-product-brief.md).
- [R1 §3.2 e §5](../research/01-financas.md), recomendação de modelo lida em 24/10/2026; este ADR não afirma alíquota tributária vigente.
- [Arquitetura §4.1 e §5.6](../plan/03-arquitetura.md).

[Índice](README.md)
