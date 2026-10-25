# ADR-04 — Fatura, parcela e pagamento como transferência

Compras e parcelas lançadas geram despesa; pagar a fatura não gera outra.
Previsões futuras e totais do documento não se somam aos lançamentos realizados.

**Registro:** 24/10/2026. **Status:** diretriz do brief; conciliação proposta. **Requisitos:** F-14, F-15, F-17, F-18.

## Contexto

O mesmo pagamento aparece no extrato e no cartão. Uma compra parcelada também pode aparecer como previsão e linha da fatura. Sem identidades distintas, o fluxo do mês conta o mesmo valor duas vezes.

## Decisão

Separar `invoice`, `installment_purchase`, `installment`, `transaction` e `transfer`. Uma parcela tem identidade compra+número e pode ter no máximo um lançamento ativo. Previsão é compromisso, não transação. Total informado da fatura é usado para conciliar, não para criar despesa.

Pagamento de fatura é transferência corrente→cartão; Pix próprio também é transferência. Confirmar o vínculo; permitir uma ponta identificada enquanto o outro extrato não chega, sem criar contrapartida fictícia. Excluir ambas as pontas dos totais de receita/despesa. Taxa de transferência permanece despesa separada.

Estorno positivo reduz despesa e pode se ligar à compra original. Cartão usa competência da fatura; conta/carteira usam mês de lançamento. O relatório deve explicar essa convenção. Fechamento mensal produz evento imutável; correção exige reabrir.

## Consequências

Saldos por conta incluem transferências observadas; fluxo consolidado de consumo não. Pagamento parcial e fatura fechada são estados diferentes. Reconciliar parcelas exige revisão de identidade e valor estimado. Obrigatório testar a fatura do apêndice: R$4.312,80 pagos não alteram os R$9.870,35 de saídas já reconhecidas.

## Alternativas descartadas

Categorizar pagamento como despesa duplica o gasto. Ignorar o cartão perde detalhes. Dupla entrada contábil completa está fora do brief; bastam vínculos explícitos entre as transações observadas.

## Referências

- [Brief](../plan/01-product-brief.md), [R1 §3.2, §4.3 e §5](../research/01-financas.md), lidos em 24/10/2026.
- [Arquitetura §4.1 e §5.5–6](../plan/03-arquitetura.md).

[Índice](README.md)
