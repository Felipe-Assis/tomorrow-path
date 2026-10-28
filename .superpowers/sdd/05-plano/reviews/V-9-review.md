# Revisão de código V-9

**Parecer: não aprovado.** Critical: 0. Important: 2. Minor: 0.

HEAD revisado: `7c448649ce372c22105e7a85cda76fec7ae46b73`.
Diff: `git diff 81b1dec..HEAD`, sem atribuir merges de main ao WP.

## Important

### I1 — Contas arquivadas continuam na evolução

- Local: `app/services/investments/prices.py:283`.
- Cenário: uma conta de investimento tem duas ações a US$ 100 em 01/10 e US$ 103 em 23/10, com PTAX 5 e 4,95 respectivamente; a conta é arquivada em 24/10. Consultando 25/10, o resumo existente exclui a conta, mas a nova evolução continua retornando +1,97%. Quando existe outra conta ativa, o bloco exibido junto dela mistura também as posições da conta arquivada e pode alterar o percentual e os totais.
- Causa: `valued_positions` não filtra contas; o filtro novo verifica somente o ativo. O serviço `valuation.summary` aplica explicitamente a elegibilidade da conta na data consultada.
- Correção sugerida: aplicar à evolução o mesmo filtro de contas elegíveis do resumo, respeitando a data de arquivamento em São Paulo e a abertura. Acrescentar regressão com uma conta ativa e outra arquivada, com desempenhos diferentes, conferindo totais e percentuais.
- Evidência reproduzida em SQLite `:memory:` com as migrações do checkout: antes de arquivar, `brl_pct=1.9700`; depois, `summary_accounts=0`, mas `brl_pct=1.9700`.

### I2 — Saldo em USD impede a evolução de toda a carteira americana

- Local: `app/services/investments/prices.py:296` (retorno nas linhas 298–299; seleção inclui moeda nas linhas 279–283).
- Cenário: as ações possuem preços nas duas pontas e a PTAX também; adicionar uma posição `kind=moeda`, `market=eua`, `symbol=CASH`, `quote_currency=USD`, com quantidade e valor nativo 10, faz `brl_pct` passar de `1.9700` para `None`. A tela passa a dizer que a evolução está sem dado, inclusive para as ações que têm histórico completo.
- Causa: o cálculo exige uma linha `price` para cada posição, inclusive o próprio saldo em dólar. O job deliberadamente não busca preço para moeda; o valor nominal em USD já é conhecido. Esse saldo é um caso previsto em R12 §8.4 e já reconhecido pelo teste `test_cash_in_usd_also_updates_ptax`.
- Correção sugerida: tratar saldo denominado em USD pelo seu valor nominal nas duas pontas, mantendo as quantidades atuais conforme a decisão autorizada; não exigir uma cotação externa USD/USD. Cobrir carteira mista e carteira só com saldo, preservando o efeito da PTAX e sem inventar preço para posições realmente desconhecidas.
- Evidência reproduzida em memória: carteira com duas ações, `brl_pct=1.9700`; mesma carteira acrescida de US$ 10 em caixa, `brl_pct=None`. Com quantidades constantes, os valores nativos esperados são US$ 210 e US$ 216.

## Verificação e limites

- Lidos brief, Task 6 e Review Focus/Global Constraints, linha V-9 e mapa de fontes, relatório do implementador e contrato de revisão. Confrontados R12 (cotações, decomposição e conversão), ADR-11, regras comuns de `04`, F-62, decisão 31, dados de D6, regra de símbolos de R15 e restrições globais.
- Testes executados: `uv run --no-sync pytest tests/test_quotes.py -q -p no:cacheprovider --tb=short`, com `VIRTUAL_ENV` limpo e bytecode desativado. Resultado: **21 passed in 44.24s**. IDs parametrizados curtos já presentes.
- Duas reproduções adicionais via Python em stdin e SQLite em memória, sem rede, sem cofre e sem arquivo de teste novo. Ambas confirmaram os achados acima.
- Review Focus 1: e2e novo abre Cotações pelo sumário; casos anteriores permanecem. Review Focus 2: testes de segredos fictícios em cofre simulado verificam exportação e logs; MCP ausente na base, conforme relatório. Review Focus 5: há testes com `ConnectError`, último valor/data e saúde da API.
- Não identifiquei segredo real, dado do dono ou chamada de rede real nos testes do diff. As extensões de escopo constam das autorizações registradas no relatório (router, Alpha Vantage, modelos, valuation e nomes das fontes), além dos auxiliares autorizados globalmente.
- O relatório traz RED/GREEN e resumo do gate completo; não executei o gate completo nem e2e nesta revisão. Aprovação visual e revisão especializada de segurança permanecem separadas.
- Worktree e índice permaneceram sem alterações rastreadas; HEAD preservado. Único artefato escrito deliberadamente: este parecer externo à worktree. Nenhum Docker utilizado; nenhum acesso a `.env`, Extratos ou banco real.
- TodoWrite não foi disponibilizado pelo ambiente; o acompanhamento foi feito por etapas na sessão.

Antes do merge, corrigir I1 e I2 com testes de regressão. Não há achados critical nem minor nesta revisão.
