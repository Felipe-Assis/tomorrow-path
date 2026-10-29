# Revisão de código — X-5

**Parecer: NÃO APROVADO.** Critical: 0. Important: 2. Minor: 0.

Revisão de `git diff a1353d8..HEAD`, HEAD `66d01d0f348bb6549bbd75738e7cd4fbaf50fff7`, sem atribuir alterações de merges de main ao WP. Há um único commit não merge no intervalo: `66d01d0 Cria rascunho por fatura importada`.

## Important

### I1 — O prompt de fatura não chega ao processo do Claude

**Local:** `app/services/reviews/inbox.py:490` (helper novo sem chamada), integração que falta em `app/services/reviews/inbox.py:528`.

Quando uma fatura entra na lista de pendências, `run_reviews` usa `launch_claude`. Esse launcher continua selecionando `revisao-mensal.md` para qualquer tipo diferente de semana; não chama `review_prompt`. O prompt mensal manda devolver `periodo` no formato AAAA-MM, enquanto a validação de fatura exige o id. Além dessa instrução incompatível, o pedido só contém o id: não informa o mês necessário para chamar `ficha_do_mes`, nem o vencimento. A ferramenta não recebe o id como filtro para descobrir o período. Assim, o caminho de produção não dispõe do contexto implementado pelo WP e pode produzir erro de ferramenta/schema ou um rascunho do período errado, consumindo as tentativas automáticas.

**Evidência:** executei `launch_claude(ReviewPeriod('fatura', '1'), ...)` com `Popen` simulado e banco sintético temporário. O último argumento contém `formato AAAA-MM`; não contém o mês `2026-08` nem o vencimento `2026-09-01` da fatura. Nenhum Claude real foi iniciado. O teste novo chama o helper diretamente e os testes de geração substituem o runner; por isso os 52 testes passam sem detectar a integração ausente.

**Correção sugerida:** montar o prompt do launcher com `review_prompt(period, database)`. Acrescentar teste de `launch_claude` com processo simulado e tipo fatura, conferindo o prompt efetivamente enviado em argv, o mês, o vencimento e a instrução de retornar o id. Fonte: Task 26; linha X-5; `07` §3.4.2.

### I2 — O gatilho exclui os fluxos atuais de OFX e cadastro manual

**Local:** `app/services/reviews/inbox.py:377` e `:380`.

A consulta exige um lote confirmado com `competence_month` não nulo e igual ao mês da fatura. Porém `read_ofx` (`app/services/imports/readers.py:45`) não preenche esse campo no `ParsedDocument`, e `write_preview` o grava como NULL. O commit associa os lançamentos às faturas pelo mês de cada lançamento, sem preencher o mês do lote. O cadastro manual por `create_invoice` tampouco cria `import_batch`. Portanto, uma fatura existente com lançamentos importados por OFX e uma fatura cadastrada manualmente nunca chegam às pendências desse WP, embora Task 26 cite expressamente OFX e manual.

**Evidência:** em banco temporário inicializado com `init_db`, criei uma fatura por `create_invoice`, importei `tests/fixtures/ofx/cartao-sgml.ofx` usando `create_preview`, `parse_batch` e `commit_batch`, e consultei `imported_invoices`. Resultado:

```text
Manual invoice candidates: []
OFX state: committed batch month: None linked invoice transactions: 4
OFX invoice candidates: []
```

Os testes novos inserem diretamente `import_batch.competence_month` no helper `seed_invoice`; não exercitam nenhum desses produtores atuais e por isso não comprovam o aceite “qualquer leitor”.

**Correção sugerida:** identificar a chegada da fatura pelos vínculos e pelo fluxo de cadastro/importação que realmente existem, preservando a exclusão de importações desfeitas. Cobrir OFX com o leitor e commit reais, e cadastro manual pelo serviço público, antes de validar idempotência e tentativas. Caso seja necessário ampliar o conjunto de arquivos para integrar o gatilho, pedir a autorização prevista no brief. Fonte: Task 26 e `07` §3.4.2 (“fatura importada e ainda sem revisão”).

## Verificação e limites

- `.venv/Scripts/python.exe -B -m pytest tests/reviews -q -p no:cacheprovider`: **52 passed in 71.24s**. IDs existentes curtos; sem rede externa ou Claude real.
- Duas reproduções adicionais em Python via stdin, com banco sintético e `TemporaryDirectory`, removidos ao sair; a segunda passou pelos serviços reais de cadastro e importação e confirmou os dois achados acima.
- `git diff --check a1353d8..HEAD`: sem achados. `git status --porcelain`: vazio antes e depois da revisão/testes. Não alterei worktree, índice ou branches. Não usei Docker.
- Não rodei o gate completo. O gate verde e o RED histórico constam do relatório do autor; esta revisão não os reproduz nem os considera prova de cobertura dos dois cenários ausentes.
- Os seis arquivos alterados coincidem com a lista do relatório. `inbox.py` é a extensão de V-6 necessária ao WP; a autorização específica é declarada no relatório do autor. Demais arquivos pertencem ao escopo do brief ou aos testes próprios.
- Não identifiquei segredo, dado real, novo log com conteúdo financeiro ou chamada de rede real no diff. Não abri `.env`, Extratos ou banco real, e não listei variáveis de ambiente.

## Integração já apontada pelo autor

O relatório registra a falta de consumidor HTTP/UI para `fatura`; confirmei que `app/routers/reviews.py` aceita apenas `semana` e `mes`. Isso exige acompanhamento do coordenador para disponibilizar o rascunho ao dono. Não contei como um terceiro defeito deste diff: a linha X-5 delimita este WP a pendência e automação, e o próprio relatório informa que a tela ficou para outro WP. Os dois important acima impedem inclusive a geração correta dentro desse escopo.

## Fontes confrontadas

Brief X-5; Task 26, Global Constraints e Review Focus do plano de orquestração; linha X-5 e mapa §1.1 de `05-plano-de-implementacao.md`; `07-mcp-e-automacao.md` (especialmente §3.2, §3.3, §3.4.2, §5–§8); referências da área MCP/revisão em `01-product-brief.md`, `04-integracoes.md`, `09-ia-e-privacidade.md` e decisões de `06-decisoes-pendentes.md`; global-constraints; relatório X-5; contrato, seção “Se você for revisor”. Nenhum dos cinco focos globais acrescenta teste específico obrigatório à Task 26; os defeitos encontrados são integrações próprias do aceite X-5.
