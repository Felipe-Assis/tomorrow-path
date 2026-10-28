# Revisão de código V-5 — não aprovado

Revisado em 28/10/2026 no HEAD `0a46c0d9f5c8b42364fb0a7abda5a45ab09aec31`, diff `b26c192..HEAD`. Critical: **0**. Important: **1**. Minor: **0**.

## Important

### I1 — Alertas de um mês fechado mudam sem reabertura

**Local:** `app/services/rituals/month.py:217`.

`get_month` recupera os totais do snapshot quando o estado é `fechado`, mas calcula `alerts` consultando as transações atuais. Uma importação posterior pode acrescentar ou retirar alertas sem mudar estado ou revisão, embora os lançamentos correspondentes não apareçam nos totais congelados nem nas pendências. Isso quebra a preservação do mês fechado exigida pela Review Focus 3 e o comportamento já exercitado em `tests/rituals/test_month.py:416`, que compara a resposta inteira antes e depois da importação. O caso existente usa investimentos e não cobre a entrada de despesas que produzam alertas.

**Reprodução confirmada:** SQLite somente em memória, com todas as migrações do projeto; conta sintética; `review_month` e `close_month` para outubro sem despesas; inserção posterior de duas despesas sintéticas pendentes, de mesmo nome e valor, em 05/10 e 07/10; nova chamada de `get_month`, sem reabrir. Resultado:

```text
before: fechado revision: 2 alerts: 0 outflow: 0
after: fechado revision: 2 alerts: 1 outflow: 0 pending: 0
snapshot_equal: True
```

O JSON persistido continua imutável, mas a resposta apresentada ao dono muda. O relatório do autor registra deliberadamente o cálculo ao vivo; não apresenta decisão que autorize essa exceção à regra de fechamento.

**Correção sugerida:** preservar os alertas junto dos dados do fechamento e ler essa versão enquanto o mês estiver fechado, com tratamento compatível para snapshots antigos; recalcular após reabertura. Como isso pode exigir ampliar os arquivos autorizados, combinar a alteração de escopo com o coordenador. Acrescentar regressão pela API: fechar, importar despesas que gerem alerta, comparar a resposta inteira e o snapshot, reabrir com motivo e verificar o novo alerta.

## Verificações e limites

- Li o brief V-5, Task 19, Global Constraints e Review Focus do plano de orquestração, a linha V-5 e o mapa de fontes do plano 05, as fontes diretas `01` F-45, `R01` §4.2, `03` §5.6 e voz §6.2, as restrições globais, o contrato do revisor e o relatório do autor. Conferi também o slot de frontend e os testes existentes de imutabilidade.
- Os quatro arquivos do diff estão autorizados: módulo de alertas, integração no serviço do mês e dois arquivos de testes. Nenhuma mudança de UI, contrato OpenAPI, migração ou dependência.
- Não encontrei segredo, dado real, log novo com valores ou descrições, nem rede real nos testes do diff. Valores e descrições exibidos nos alertas são a saída funcional solicitada.
- Execução específica: `.venv/Scripts/python.exe -B -m pytest tests/test_money_alerts.py tests/rituals/test_month_alerts.py -q -p no:cacheprovider` → **17 passed in 23.30s**. IDs parametrizados curtos.
- Reprodução adicional de I1 executada diretamente em memória, sem arquivo de banco e sem rede.
- `git diff --check b26c192..HEAD` passou; worktree e índice continuaram limpos. Nenhum arquivo da worktree foi editado.
- Não rodei o gate completo. Conferi os finais dos logs citados pelo autor: desktop **293 passed**; celular **286 passed, 7 skipped**. A repetição isolada é admitida pelo contrato para falha de e2e fora do WP; não a classifiquei como achado.
- A revisão de tela prevista na Task 19 continua sendo uma avaliação separada; este parecer cobre código.

## Parecer

**Não aprovado** até corrigir I1. Nenhum critical e nenhum minor identificado.
