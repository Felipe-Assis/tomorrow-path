# Revisão de código — V-3

**Parecer: não aprovado.** Critical: **0**. Important: **4**. Minor: **2**.

Base `b26c192`; HEAD `e73459d95f863819e58515b8c3b7094bfb3ce40c`. Revisão do diff `b26c192..HEAD`, sem atribuir merges do main ao WP. A worktree estava limpa antes e depois da revisão; não alterei código, índice, HEAD ou branches.

## Important

### I1 — Arquivar conta cria retirada fictícia no guardado do ano

**Local:** `app/services/rituals/year.py:185` e `:189`.

O cálculo subtrai dois `valuation.summary` que podem conter conjuntos diferentes de contas. Esse serviço exclui contas arquivadas na data consultada. Cenário reproduzido: conta A aberta em 2025, depósito sintético de 100000 centavos em 2025, conta B ainda ativa sem movimentos; nenhuma movimentação em 2026. `_saved(con, 2026, date(2026,10,24))` retorna 0. Ao apenas arquivar A em setembro de 2026, passa a retornar -100000. O Ano informa que R$ 1.000 saíram dos investimentos, embora não exista retirada. Se A for a única conta, o ano passa a mostrar ausência de dado.

**Correção sugerida:** calcular a contribuição no período usando a mesma população de contas nos dois extremos, ou os movimentos do período com as regras existentes de `guardado_cents`, preservando a distinção de valor desconhecido. Acrescentar regressão com conta arquivada no ano e outra ainda ativa, e com a única conta arquivada. Fonte: DD, “Palavras” e “Investimentos”: guardado é dinheiro posto, sem rendimento, com o período explícito.

### I2 — Última parcela prevista aparece como encerrada

**Local:** `app/services/rituals/year.py:293`–`:306`; consumidor em `frontend/src/views/Ano/Prateleira.tsx:86`.

A seleção aceita qualquer estado diferente de `cancelada` e não exige lançamento realizado/revisado. Reproduzi em SQLite em memória uma compra com última parcela de outubro de 2026, estado `prevista`, sem nenhuma transação vinculada. Em 01/10, `_events` já devolve `ultima_parcela` de 50000 centavos. `shelfCounts` conta esse evento como “Parcelas encerradas”, e a capa/subtítulo também o tratam como acontecimento. Uma previsão cujo mês chegou não comprova que a compra acabou.

**Correção sugerida:** exigir realização da última parcela, reutilizando a distinção realizado/previsão de `app/services/money/installments.py`, e respeitar o corte temporal. Adicionar regressão para previsão no mês corrente e em mês passado sem transação, além do caso realizado. Fontes: Prateleira aprovada (“O que aconteceu”, última parcela, total pago) e decisão 47, que permite acontecimentos datados existentes.

### I3 — Os destaques de Dinheiro contrariam os números e categorias aprovados

**Local:** `frontend/src/views/Ano/Dinheiro.tsx:29` e `:73`; expectativa incorreta fixada em `frontend/tests/ano.test.ts:61` e `frontend/e2e/ano.spec.ts:125`.

Com os próprios números do DD, pegar simplesmente as quatro maiores categorias destaca Educação (R$ 8.900), coloca Impostos dentro de Outras e mostra “Outras 7 R$ 37.000”. O DD, linhas 175–177, e o draft `ano-dinheiro.html` exigem Moradia, Mercado, Casa e manutenção e **Impostos**, com “Outras 7” de **R$ 42.263,90**. O subtítulo aprovado também explicita IPVA e IPTU, R$ 3.636, informação omitida pela implementação. Não encontrei decisão em `06` autorizando essa troca; a decisão 47 trata de dados ausentes, e os impostos já existem nas categorias da fixture.

**Correção sugerida:** aplicar a seleção aprovada aos chips e ao gráfico, preservando o agrupamento consistente, e recuperar o destaque dos impostos. Ajustar os testes para o DD, em vez de consolidar o desvio. Não é necessário inventar valor ou nova fonte.

### I4 — Cache antigo das salas aparece como informação atual

**Local:** `frontend/src/views/Ano/model.ts:42`–`:44` e `frontend/src/views/Ano/Prateleira.tsx:67`–`:75`.

O backend entrega `CachedSummary` com estado, `stale`, `fetched_at` e `last_consultation`. O Ano lê os números do payload sem apresentar esses metadados; `ShelfStep` ainda descarta o `pill` de `roomCard`. Cenário: a sala fecha com cache de ontem contendo 19 livros e um livro em andamento. Um GET do Ano responde 200 e a tela afirma “19 livros lidos” e o andamento antigo, sem “Sala fechada” nem data da consulta. O aviso global em `index.tsx:122` só aparece se a própria requisição do Ano falhar, portanto não cobre esse caso normal de cache antigo com API local saudável.

**Correção sugerida:** manter os últimos números, mas mostrar estado e data da fonte nos blocos que os usam; aproveitar os metadados já retornados. Acrescentar teste com sala fechada e payload antigo, GET do Ano bem-sucedido. Fontes: `04-integracoes.md` §3.6 (última consulta e sala fechada com cache) e GC §8 (estado desatualizado).

## Minor

1. **O teste anunciado como desatualizado só cobre erro inicial.** `frontend/e2e/ano.spec.ts:173`–`:190`: todas as respostas são 503 e o teste encerra depois de conferir o erro sem dado; nunca carrega sucesso seguido de falha nem verifica o horário ou a preservação do conteúdo. Acrescentar essa segunda fase ou separar os casos. O relatório atribui ao e2e uma cobertura que esse caso não demonstra.
2. **Imagens fora do “pode tocar” literal, sem autorização demonstrada.** `frontend/src/views/Ano/Meses.tsx:103` usa os oito novos arquivos `frontend/public/ilustracoes/0{6..9}-ano-*-{390x260,768x320}.png` (binários, sem linha de texto). O próprio relatório §4 declara a exceção e justifica a necessidade, mas não registra aprovação específica como faz para a barra inferior. Regularizar a autorização antes do merge; as imagens são necessárias ao draft e não há indicação de que devam ser removidas.

## Evidência de execução

- `.venv/Scripts/python.exe -B -m pytest tests/rituals/test_year.py -q -p no:cacheprovider --tb=short`: **19 passed in 35.94s**. IDs parametrizados curtos.
- Em `frontend/`, `npx vitest run tests/ano.test.ts --maxWorkers=2`: **16 passed**, 582 ms.
- `git diff --check b26c192..HEAD`: sem saída, exit 0.
- Reproduções I1 e I2: Python pela entrada padrão, banco SQLite `:memory:` com as migrações do projeto; nenhuma alteração de arquivo ou banco real. Saída: `savings before archiving (no movements in 2026): 0`; `savings after archiving (same movements): -100000`; evento `ultima_parcela` em outubro, `amount_cents=50000`, apesar de existir somente previsão.
- Não rodei gate completo nem e2e, conforme o escopo. O gate verde e as capturas citados pelo autor são evidência do relatório de implementação, não uma verificação independente desta revisão. A crítica visual é responsabilidade da outra sessão prevista na Task 18.

## Contratos, fontes e limites

Li o brief, a Task 18 e o Review Focus do topo, a linha V-3 e o mapa §1.1, DD “Ano, dinheiro e investimentos”, narrativa §3.9, voz §6.3/6.4, F-43 e Rituais/Ano do brief de produto, decisões 9/16/18/47, os quatro drafts e as alternativas `visualizacoes/ano-*.html`, o relatório do autor, GC e o contrato do revisor. A decisão 47 cobre as limitações declaradas de livros/jogos individuais, viagens e Agenda; não as considerei defeitos. O adiamento de “Planejar 2027” e do apoio de limites está explicitamente informado no relatório e precisa permanecer no acompanhamento do coordenador.

O registro `register_year_block(key, provider)`, `YearView.blocks` e o mapa frontend existem. Meses fechados reutilizam o snapshot via `month_service.get_month`; há teste de lançamento posterior sem alterar o total fechado. Os itens 1–5 de Review Focus têm listas específicas de WPs que não incluem V-3; não exigi testes de integrações que este pacote não introduz.

Não identifiquei segredo ou dado real no diff inspecionado, emissão de valores/descrições em log novo ou rede real nos testes do WP. A rota é somente leitura e o teste compara o banco antes/depois; os testes passam com cache de salas sem rede. Os auxiliares de navegação, ícone, CSS e testes da casca são mudanças pequenas explicadas no relatório; a exceção literal das imagens está registrada acima. Não usei Docker, não abri `.env`, Extratos, banco real ou Gadgetbridge, nem listei variáveis de ambiente. A ferramenta TodoWrite não está disponível nesta sessão.

