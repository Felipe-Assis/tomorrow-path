# Revisão X-1 — Movimentação e Negociação B3

Veredito: **não aprovado**. Critical: **0**. Important: **2**. Minor: **0**.

HEAD revisado: `99e75e24260444582350e242b7dba1197f92953c`. Diff: `f5ca9f7..HEAD`. Revisão somente leitura da worktree e índice; único arquivo produzido é este relatório externo.

## Important

### I1 — Direitos negociados entram como ativos comuns

**Local:** `core/imports/b3_movimentacao.py:116-118` (`listed_asset`), consumido também por `core/imports/b3_negociacao.py:53`.

O descarte de subscrições depende exclusivamente do nome do evento de Movimentação. Uma compra em Negociação com código `ABCD1`, ou sua linha de `Transferência - Liquidação` em Movimentação, passa pela expressão regular e recebe kind `outro`. Assim o serviço pode criar o direito como ativo comum e registrar guardado, sem a pendência exigida pela decisão documentada no relatório do autor. O contrato `core/imports/investment_rows.py` também exclui explicitamente direitos.

**Reprodução executada:** chamar os dois leitores com seus cabeçalhos exatos e uma linha sintética de 01/10/2026, quantidade 1, preço/valor 10, código ABCD1; em Negociação, Compra/Mercado à Vista; em Movimentação, Credito/Transferência - Liquidação. Ambos retornaram `('ABCD1', 'outro', 'compra', 1000)`, warnings `()` e skipped_rows `()`.

**Correção sugerida:** reconhecer direitos/recibos ou manter códigos não classificáveis pendentes, sem inferir o ativo-base; aplicar a regra nos dois leitores, independentemente do nome do evento. Acrescentar regressões para negociação e liquidação de direitos, verificando aviso por linha e ausência de movimento/ativo importado.

### I2 — Confirmação mensal autoriza substituição anual sem informar o alcance

**Local introduzido:** `app/services/imports/b3.py:288` e `app/routers/investment_imports.py:120-121`. Integração afetada: `frontend/src/views/Dinheiro/Importar/index.tsx:180-182` e `:203-205`.

A rota existente agora aceita o anual e o serviço substitui todo o lote de cada ano lido; Movimentação ainda remove proventos do consolidado do ano. Porém a tela continua exibindo apenas o mês selecionado, exige a confirmação “O relatório é de [mês]” e informa “Reimportar o mesmo mês troca as posições daquele mês”. Os novos `years` e `skipped_rows` não são consumidos pelo frontend. Os avisos de ativos pendentes e futuros caem todos numa única mensagem genérica, sem indicar as linhas excluídas nem como resolver o cadastro.

**Cenário:** enviar Negociação de 2026 mantendo setembro selecionado. O usuário confirma setembro, mas o commit substitui os movimentos de 2026 inteiro. Com Movimentação e CDB/Tesouro sem cadastro, também confirma um resultado parcial sem conseguir identificar pela tela quais linhas ficaram pendentes. A fixture anual existente já reproduz o retorno de anos e quatro linhas não resolvidas; a ausência de consumo desses campos foi confirmada no código do frontend.

**Correção sugerida:** adaptar a tela existente ao documento anual: mostrar os anos reais, explicar a substituição anual e a precedência, confirmar esse alcance e exibir as linhas ignoradas com motivos úteis. Preservar o comportamento mensal para consolidado. Testar o fluxo anual pela UI, incluindo anos diferentes do mês selecionado e linhas pendentes. Não é necessária uma tela nova.

## Evidência e limites

- Lidos brief X-1, Task 10 e Review Focus, linha X-1 e mapa §1.1 do plano, R15 §2.2/2.3/4/6.2/9, trecho Depois do product brief, restrições globais, contrato de revisão e relatório do autor.
- Testes executados: `.venv/Scripts/python.exe -B -m pytest tests/test_b3_annual.py tests/test_b3_annual_api.py -q --tb=short -p no:cacheprovider` → **33 passed in 57.23s**. Sem gate completo.
- Reprodução adicional dos direitos executada via stdin, com dados sintéticos, sem criar arquivos. Uma primeira tentativa esbarrou no encoding do pipe PowerShell; a repetição com escapes Unicode produziu o resultado descrito em I1.
- Pontos atendidos: contador de ocorrências idênticas, normalização do fracionário e da Inter, precedência nas duas ordens, isolamento conta/ano, rollback e nova conferência dentro da transação. Os testes cobrem esses caminhos.
- Review Focus 3: a base não contém o fechamento 1.9a; Task 10 não exige teste adicional específico. Não tratei a ausência desse teste como defeito deste WP.
- Arquivos auxiliares fora dos leitores estão explicados no relatório, incluindo autorização para modelo da prévia e fixture tipada do e2e. Não encontrei segredo, dado real novo, logging de conteúdo financeiro nem rede real nos testes do diff.
- Gate completo verde consta do relatório do autor, incluindo log; não o executei novamente. Nenhum Docker utilizado. `git status --short` permaneceu vazio depois dos testes.
- TodoWrite indisponível nesta sessão. Revisão concluída e achados registrados neste documento.
