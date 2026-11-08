# Revisão independente — IOF e hábitos futuros

**Data:** 08/11/2026. **Parecer:** aprovado, sem achados que exijam correção no diff revisado.

Revisão somente das alterações não preparadas para commit em `main`, sobre
`bdc45a1fa6595d4835b0e8c1707a3070b8bb437e`, nos quatro arquivos abaixo.
O código de apoio foi consultado para conferir transações, gatilhos e contratos.
Nenhum arquivo de produto ou teste foi alterado pelo revisor; nenhum commit foi feito.

## Atendimento aos requisitos

| Requisito | Evidência | Resultado |
|---|---|---|
| Trocar o destino do IOF limpa a compra anterior | `app/services/money/transactions.py:275–287` trata qualquer mudança explícita de destino, inclusive `null`, e limpa os dois campos de IOF da compra anterior. `test_iof_reassignment_clears_old_purchase_and_updates_revisions` confere os campos das duas compras, revisões e totais. | Atendido |
| Operação atômica | O PATCH abre `write_tx` em `app/routers/money_core.py:108`; `app/db.py:76` usa `BEGIN IMMEDIATE` e rollback para exceções. As recusas por destino com IOF incluso, destino ocupado e mês fechado da compra nova ocorrem depois da limpeza anterior e preservam integralmente os registros no teste parametrizado. | Atendido |
| Respeitar meses fechados | A guarda da linha de IOF permanece em `transactions.py:231`; a compra anterior é conferida em `:281` e a nova em `:292`. Os testes novos cobrem os meses das duas compras; a verificação adicional descrita abaixo cobre o mês da própria linha de IOF. | Atendido |
| Respeitar revisões | `require_revision` antecede as escritas; ambas as compras incrementam sua revisão e o IOF incrementa uma vez. O teste de sucesso tenta reutilizar as revisões antigas das compras e recebe `409 revision_conflict`; o teste de recusa confere a revisão antiga do IOF e preserva os registros. | Atendido |
| Hábito futuro não começa antes da data legal | `app/services/time/habits.py:235–237` devolve `start_date` quando ainda futura. As três combinações novas cobrem diário para semanal, semanal para diário e alteração do alvo semanal, conferindo segmento, âncora, revisão, ausência de registros e estado na data de início. | Atendido |
| Preservar segmentos e marcas anteriores | Para hábitos já iniciados, o fluxo anterior permanece. Os testes existentes conferem histórico diário, período flexível aberto com marcas e troca de semanal para diário, inclusive força e fechamento do período. | Atendido |

## Gatilhos e qualidade do código

Foi conferido `app/migrations/pending/money_links.sql`: o índice parcial
`transaction_iof_active` preserva a unicidade do vínculo ativo. A limpeza dos metadados
`iof_cents`/`iof_mode` não aciona o gatilho de itens da fatura; a atualização do vínculo
`iof_of_id` aciona esse gatilho e continua dentro da mesma transação.

As alterações usam as guardas e a transação existentes, sem nova dependência ou abstração.
O teste de recusa compara todas as colunas de todos os lançamentos e da fatura, evitando
que uma resposta de erro esconda limpeza parcial, revisão alterada ou timestamp persistido.
Não foi identificado defeito concreto adicional atribuível às alterações revisadas.

## Verificação independente executada

Ambiente reutilizado: `.venv/Scripts/python.exe`, sem instalação de dependências e sem Docker.
Os bancos e demais temporários ficaram exclusivamente em
`X:/dev-tmp/tomorrow-path/rodada-1108/backend-review/`.

```powershell
$env:PYTHONDONTWRITEBYTECODE='1'
.venv/Scripts/python.exe -m pytest tests/test_money_invoice_screen_api.py tests/test_habits_api.py -q --basetemp=X:/dev-tmp/tomorrow-path/rodada-1108/backend-review/pytest -p no:cacheprovider
```

**Resultado observado:** `42 passed in 64.06s (0:01:04)`, código de saída 0.
`git diff --check --` nos quatro arquivos também terminou com código 0, sem saída.

Foram executadas ainda seis verificações por script Python via entrada padrão, usando
`TestClient`, a aplicação real e um banco sintético separado; todas passaram:

1. IOF ligado à compra A; PATCH com `category_id=1` e destino igual ao próprio IOF:
   `422 link_self`, todos os campos de lançamentos e fatura idênticos ao estado anterior.
2. Mesmo cenário com destino inexistente: `422 link_unknown`, estado integral preservado.
3. Mesmo cenário com compra de outra conta: `422 link_account`, estado integral preservado.
4. Compra A em outubro, IOF em novembro e compra B em dezembro; fechar novembro e trocar
   de A para B: `409 month_closed`, estado integral preservado.
5. Hábito com início em 20/11 e relógio em 08/11; quatro edições sucessivas de frequência:
   um único segmento em 20/11, âncora inalterada, força zero e nenhum período aberto.
6. Avançar o relógio para 20/11 e editar novamente: um único segmento, sem duplicação;
   período semanal aberto de 20/11 a 26/11 com o alvo novo.

Nos três primeiros cenários, a mudança de categoria antecede a validação do destino e
aciona o gatilho da fatura. A comparação integral confirma rollback também dessas escritas,
além da limpeza da compra anterior. A remoção dos temporários foi bloqueada pela política
de execução (`blocked by policy`). O coordenador foi avisado para limpar exatamente
`X:\dev-tmp\tomorrow-path\rodada-1108\backend-review`, que contém apenas os bancos
sintéticos e saídas descartáveis desta revisão; não há teste em execução usando a pasta.

## Identificação do conteúdo revisado

Hashes SHA-256 ao concluir a verificação:

| Arquivo | SHA-256 |
|---|---|
| `app/services/money/transactions.py` | `CBB92F7E83F6EEAD97FA2EB183AACFEC1127100F0DF776873EFC6821558B2BA4` |
| `app/services/time/habits.py` | `71E82457D1DCF9F85D51029BA6100718FA415CDD64C3F9698F9E19CD7698BB92` |
| `tests/test_money_invoice_screen_api.py` | `4F0BC76C5340F14FA88CB5A8649D721D2A6963019307571703B2E8E1A4BD3D60` |
| `tests/test_habits_api.py` | `DBD3C1ABF86A3F817CA848CF2D9C50A116D3A7787AB572E26A9C95735C6E3072` |

O parecer cobre esse conteúdo e os requisitos desta tarefa. A suíte completa do projeto
e as alterações concorrentes de frontend não fizeram parte desta revisão. Staging,
commit e integração permanecem sob responsabilidade do coordenador.
