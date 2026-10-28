# Revisão de código — X-8

**Veredito: não aprovado.** Critical: 0; important: 2; minor: 2.

Revisado em 28/10/2026, HEAD `786f4ef`, diff `e1ef881..HEAD` (um commit próprio, sem merges). Worktree, índice, HEAD e branches preservados; apenas este relatório foi escrito fora da worktree.

## Important

### I1 — A deduplicação do Trakt mistura tipos e elimina itens válidos

**Arquivo:** `core/imports/lists/film_csv.py:120` (também linhas 81 e 88).

A chave dos registros é somente o número `trakt_id`, antes do filtro pelo domínio da lista. IDs precisam conservar o tipo de mídia: a documentação da própria API permite restringir a busca por tipo quando um ID não é globalmente único ([Trakt API, ID Lookup e Website Media Links](https://trakt.docs.apiary.io/reference/movies)).

Cenário sintético reproduzido:

```csv
type,title,year,trakt_id
movie,Movie Example,2000,1
show,Series Example,2010,1
```

`parse_film_list` devolve apenas o filme, `ignored=0`. Ao importar esse conteúdo em uma lista de séries, o serviço devolve `created=0, existing=0, ignored=1`, e a lista permanece vazia: a série desapareceu antes do filtro. Além da perda silenciosa, o OR de `watched` pode transferir o sinal de visto de uma obra para outra.

**Correção sugerida:** deduplicar por `(domain, external_key)` ou incorporar o tipo na chave do Trakt, mantendo a identidade consistente no serviço e na persistência. Adicionar regressão com filme e série de mesmo ID nas duas ordens, nas duas listas e com sinais de visto distintos; reimportar deve continuar idempotente.

### I2 — Erro ao ler o cabeçalho escapa como HTTP 500

**Arquivo:** `core/imports/lists/film_csv.py:105`.

A leitura de `reader.fieldnames` executa o parser fora do bloco que converte `csv.Error` em `ListReadError`. Um arquivo com um campo de cabeçalho de 131073 bytes, seguido de quebra de linha, está abaixo do limite padrão do upload, mas ultrapassa o limite de campo do módulo `csv`.

Reprodução: `parse_film_list(b'x' * 131073 + b'\n')` levanta `_csv.Error: field larger than field limit (131072)`. No endpoint, com TestClient e banco temporário, o mesmo upload retorna **500**, `code=internal_error`, e gera log de falha inesperada; deveria retornar erro de formato 400 com código seguro. Não houve vazamento de conteúdo no erro observado.

**Correção sugerida:** incluir a leitura do cabeçalho no mesmo tratamento de `csv.Error`; acrescentar regressões no leitor e na API que confirmem 400, código próprio e nenhuma gravação.

## Minor

### M1 — CSV com aspas não fechadas é importado

**Arquivo:** `core/imports/lists/film_csv.py:104`.

O `DictReader` usa o modo permissivo padrão. O conteúdo `Const,Title,Title Type,Year\ntt1,Example,movie,"2000\n` foi aceito pelo leitor e pela API: 200, um item criado. Um arquivo truncado pode absorver linhas em um único campo sem aviso. Sugestão: usar parsing estrito e recusar erros estruturais com `list_csv_invalid`, com regressão para aspas não fechadas.

### M2 — Fixture do Trakt não comprova o cabeçalho anunciado

**Arquivo:** `tests/fixtures/listas/trakt/README.md:5`.

O README diz que o cabeçalho é público, mas declara ter escolhido as colunas e não cita exportador, versão ou fonte que as confirme. O relatório do autor também reconhece que o layout foi assumido. Os testes comprovam o formato inventado pela implementação, mas não demonstram compatibilidade com uma exportação identificada, como exige a Task 12. Sugestão: citar o exportador/formato público efetivamente suportado, data e fonte do cabeçalho; derivar uma fixture sintética dessa fonte. Não abrir arquivo real do dono. Esta revisão não afirma qual é o cabeçalho atual correto do Trakt.

## Evidências e escopo

- Lidos: brief X-8, Task 12, Global Constraints e Review Focus do topo, linha X-8 do plano §3 e mapa §1.1, R03 §7, arquitetura §4.3 e contratos de listas/metas, relatório do autor e seção de revisão do codex-contract; consultados também os padrões existentes do frontend e o kit de componentes.
- Os cinco focos globais não atribuem teste adicional específico à X-8. A atualização das metas ligadas à lista está coberta no teste do WP.
- Comando direcionado: `.venv/Scripts/python.exe -B -m pytest tests/test_list_csv.py tests/test_list_import_api.py -q -p no:cacheprovider -o addopts= --basetemp=C:/Users/Felipe/AppData/Local/Temp/tp-x8-review-pytest --tb=short`.
- Resultado: **29 passed in 25.49s**. IDs parametrizados curtos; fixtures automáticas de cofre em memória e bloqueio de rede carregadas. Sem gate completo, sem testes de navegador nesta revisão.
- As reproduções adicionais rodaram por stdin, sem criar arquivos de código, com conteúdo sintético e bancos temporários. Os bancos foram removidos pelo contexto temporário; a pasta exclusiva do pytest também foi removida, com ausência confirmada antes da entrega.
- `git diff --check e1ef881..HEAD`: sem erros. `git status --short`: vazio antes e após as reproduções.
- Não identifiquei segredo, dado real ou rede externa nos testes adicionados; o caminho de importação não faz busca de metadados nem registra títulos. Os campos novos entram na exportação existente por `SELECT *`.
- Os arquivos alterados têm relação direta com a funcionalidade. `views/Salas/` diverge do caminho `views/Metas/` do brief, mas é onde a tela existente está; o autor registrou esse desvio. As mudanças em `core/goals/model.py` e `app/routers/lists.py` estendem o modelo e a rota existentes; o coordenador deve ratificar o escopo formal do brief.
- O relatório do autor registra falha do gate completo no e2e celular e sucesso posterior de dois arquivos isolados. Isso não equivale a um gate completo verde; a verificação final continua pendente. A revisão de tela prevista na Task 12 também é separada desta revisão de código.

Para aprovação de código, corrigir I1 e I2 com regressões. M1 e M2 podem seguir como pendências de baixa prioridade, sem tomar os testes sintéticos como confirmação do layout real do Trakt.
