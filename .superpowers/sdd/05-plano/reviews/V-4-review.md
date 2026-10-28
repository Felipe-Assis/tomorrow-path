# Revisão de código V-4

Resultado: **não aprovado**. Critical: **0**; important: **2**; minor: **1**.

HEAD revisado: `5c436a7943736df814ab550cfb2864123bbc6a64`.
Diff: `81b1dec..HEAD`, sem atribuir merges de main ao WP.

## Important

### I1 — A ficha semanal usa domingo como hoje e omite compromissos ainda futuros

**Arquivo:** `core/reviews/sheets.py:22`.

`build_sheet` recebe `start + 6 dias` como a data de referência, inclusive quando a consulta acontece no meio da semana. Esse argumento controla também os próximos vencimentos, o mês dos limites, o ritmo das metas e a força dos hábitos; não serve apenas para delimitar a semana.

**Cenário reproduzido:** consulta em 28/10/2026 para a semana iniciada em 26/10, com cartão sintético fechando dia 29 e vencendo dia 1. A ficha da tela, calculada com `build_sheet(conn, start, date(2026,10,28), None)`, retorna fechamento em 29/10 e vencimento em 01/11. A ficha MCP retorna somente o vencimento em 01/11. Nesta semana, que cruza a virada do mês, também passa a consultar os limites de novembro antes de outubro terminar.

Isso contraria a igualdade com a tela exigida em 04 §5.3 e o uso sob demanda de 07 §2. A decisão registrada pelo autor de representar o período completo não resolve a perda dos compromissos futuros nem torna domingo a data correta para as consultas sob demanda.

**Correção sugerida:** separar fim do período da data de referência dos cálculos; usar a referência local da consulta para a semana em andamento e preservar o contrato público exigido pela Task 4. Acrescentar regressão com consulta na quarta-feira, fechamento na quinta-feira e semana atravessando dois meses. Conferir também hábitos e ritmo de metas nessa referência.

### I2 — Gastos pendentes viram zero sem indicação na projeção por categoria

**Arquivo:** `core/reviews/sheets.py:112` e `core/reviews/sheets.py:116`.

A condição inclui uma categoria quando existe `saidas_pendentes_cents`, mas o objeto devolvido descarta esse valor e publica somente `saidas_cents` sob o nome genérico `total_cents`. O problema afeta `gastos_por_categoria` e as categorias de `ficha_do_mes`.

**Cenário reproduzido:** um lançamento sintético de despesa de -10000 centavos, em outubro, com categoria e `review_state='pendente'`. O serviço compartilhado calcula `saidas_pendentes_cents=10000`; a resposta de categoria é `{'categoria': 'Categoria sintetica', 'total_cents': 0, 'limite_cents': None, 'excedido_cents': None}`. Como existe lançamento no mês, o servidor também não acrescenta motivo de ausência. O consumidor recebe um gasto zero sem conseguir distinguir ausência de gasto de valor ainda não revisado.

**Correção sugerida:** manter a distinção entre revisado e pendente na projeção, com campo explícito de centavos pendentes e descrição inequívoca do total confirmado; não somar pendências ao confirmado. Acrescentar regressões com apenas pendentes e com valores mistos, conferindo ambas as ferramentas e a formatação monetária.

## Minor

### M1 — Snapshot protege o envelope, mas não os campos internos das fichas

**Arquivo:** `mcp_server/schemas.py:67` (também linhas 76–80); `tests/mcp/test_server.py:72`.

Os itens de hábitos, metas, próximos vencimentos e categorias são `dict[str, Any]`. O snapshot de `tools/list` não muda quando um campo interno desses objetos muda. Além disso, o teste de exclusão de campos privados usa banco sem conteúdo privado e sem preencher essas listas. Uma extensão de um objeto interno retornado por `build_sheet` pode atravessar a seleção de primeiro nível em `core/reviews/sheets.py:24` sem alteração do snapshot.

**Sugestão:** tipar os objetos internos efetivamente publicados e testar fichas preenchidas com sentinelas sintéticas para os dados proibidos. Trata-se de cobertura preventiva da Review Focus 4; não foi demonstrado vazamento atual por esse cenário.

## Verificação e evidências

- Lidos brief V-4, Task 4 e Review Focus, linha V-4 e mapa §1.1, fontes 04 §5.1–5.8, 07 R5/§1/§2/§5.1/§5.2/§5.4/§6, R09 §2.3/§3.3/§3.5/§5.2, F-44/Fora do escopo, decisões relacionadas e restrições globais; confrontados com o relatório do implementador e a seção de revisão do contrato.
- Suíte independente: `.venv/Scripts/python.exe -B` executando `pytest.main(['tests/mcp', '-q', '-p', 'no:cacheprovider', '--basetemp=<temporário externo>/tests'])`: **21 passed in 23.78s**. `PYTHONDONTWRITEBYTECODE=1`, sem cache pytest na worktree.
- Reproduções adicionais por script Python enviado via stdin, com `init_db` e banco sintético em `TemporaryDirectory`, sem modificar fontes. Saídas observadas de I1: tela `[('fatura_fecha','2026-10-29'), ('fatura_vence','2026-11-01')]`; MCP `[('fatura_vence','2026-11-01')]`. Saídas de I2 registradas acima. Uma primeira tentativa usou estado de fixture inválido (`a_revisar`), foi recusada pelo CHECK; a reprodução válida usou `pendente`.
- Conferido o final de `.superpowers/sdd/05-plano/logs/V-4/check.log`: corresponde ao resumo do implementador, inclusive HEAD base e árvore suja antes do commit. Esse log não substitui a verificação independente em HEAD limpo. O gate completo não foi reexecutado nesta revisão, conforme instruído.
- Conexão `mode=ro`/`query_only`, opt-in padrão desligado, 13 ferramentas, prompts, auditoria sem conteúdo, falha fechada quando o registro não pode ser escrito, isolamento e roundtrip stdio estão cobertos pela suíte que passou.
- O caso de navegação da seção MCP está presente em `frontend/e2e/ajustes.spec.ts`; frontend e e2e não foram reexecutados nesta revisão de código. A avaliação visual e a revisão especializada de segurança são separadas.
- Não identifiquei arquivos fora do escopo, consideradas as autorizações auxiliares e as autorizações registradas no relatório. Não identifiquei segredo real ou dado real nas alterações lidas; não foi rodada nova varredura global. Testes usam dados sintéticos, cofre em memória e bloqueio de rede.
- Worktree limpa antes e depois dos testes; índice, HEAD e branches intactos. Nenhum Docker, banco real, `.env`, Extratos ou registro real MCP foi aberto. Temporários externos dos testes e reproduções foram removidos pelos context managers; recursos preexistentes foram preservados.

## Andamento

TodoWrite indisponível no catálogo desta sessão. Etapas concluídas: leitura dos requisitos; inspeção do diff; testes e reprodução; relatório. Não houve correção de código nesta revisão. Faltam as correções de I1 e I2 com regressões e a verificação independente prevista pelo coordenador.
