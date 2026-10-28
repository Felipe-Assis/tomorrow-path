# Revisão de código X-3 — Passos e frequência cardíaca de repouso

Veredito: **não aprovado**. Critical: **0**. Important: **4**. Minor: **1**.

Revisão de `git diff b3da01a..HEAD`, HEAD `4f357519d946311a7a7e047de67ada41221e2098`, branch `wp/X-3-passos-fc`, em 28/10/2026. Nenhum arquivo de implementação foi alterado. As referências de linha do módulo Gadgetbridge usam a leitura de texto com normalização de CR; o Git apresenta esse arquivo inteiro em uma linha, como explicado em M1.

## Important

### I1 — O dia descartado como “hoje” não volta a ser considerado sem mudança no arquivo

**Local:** `app/services/time/daily_metrics.py:44`; interação com `app/services/time/sleep_import.py:163`.

**Cenário:** importar a fixture às 12h UTC de 26/10 e repetir às 12h UTC de 27/10 sem mudar o SQLite exportado. A primeira leitura descarta 26/10 por ser o dia corrente e grava tamanho/mtime como processados. A segunda sai pelo cache antes de chamar `store`, embora 26/10 já seja passado. Os dois valores desse dia continuam ausentes e as médias ficam incompletas enquanto a fonte não produzir outro arquivo; clicar em “Ler agora” também usa esse caminho.

**Evidência:** reprodução direta com `init_db`, `build`, `configure` e duas chamadas de `import_now`: `NEXT_DAY_26_ROWS 0`, embora a fixture contenha 3.000 passos e 57 bpm em 26/10. O teste existente só verifica a exclusão no próprio dia.

**Correção sugerida:** considerar a passagem da data local na decisão de reaproveitar o arquivo para reavaliar dias anteriormente ignorados. Acrescentar regressão que avance o relógio sem mudar tamanho/mtime e confirme a inclusão no dia seguinte, sem duplicar as noites.

**Fonte:** aceite X-3 de um número por dia e R11 §6.4; o cache herdado precisa acomodar a nova exclusão por data.

### I2 — Tabela existente com colunas incompatíveis é tratada como leitura bem-sucedida

**Local:** `core/integrations/gadgetbridge.py:116`.

**Cenário:** com a opção ligada e números já importados, uma versão nova da fonte renomeia `HR_RESTING`. A checagem retorna lista vazia, como se não houvesse medidas, e `import_now` grava estado `ok`, apaga o erro e avança a última leitura bem-sucedida. Semana/Ano continuam usando os valores antigos sem que Ajustes indique a quebra do leitor.

**Evidência:** após renomear a coluna apenas no banco sintético temporário: `INCOMPATIBLE_COLUMNS ok None 2026-10-27T12:00:00+00:00`, com nove linhas antigas preservadas. O teste existente cobre somente ausência completa da tabela.

**Correção sugerida:** separar “tabela opcional ausente” de “tabela presente incompatível”; neste segundo caso lançar `GadgetbridgeUnreadable` e preservar o último sucesso. Testar colunas incompatíveis pela importação, verificando erro seguro em Ajustes e manutenção dos números anteriores.

**Fonte:** R11 §6.4, regra de parar e avisar quando a tabela mudar; contrato do worker, leitor desconhecido recusado com código próprio; Review Focus 5.

### I3 — Falta o vínculo ao lote previsto no modelo de dados

**Local:** `app/migrations/pending/daily_metrics.sql:5`; gravação em `app/services/time/sleep_import.py:265`.

**Cenário:** ler um arquivo com noites e métricas e desfazer a leitura. Só as noites são revertidas; os números permanecem em Semana/Ano e na exportação completa. A tabela não contém `import_batch_id`, portanto não consegue atribuir nem reverter as alterações de cada leitura; leituras só com métricas também não ganham lote próprio.

**Evidência:** reprodução com a fixture, troca para aparelho 2 e `undo_batch` do último lote: `AFTER_UNDO_METRICS 11`. O relatório do implementador admite a omissão do campo e a ausência de desfazer, mas não aponta ADR ou decisão em `06` autorizando o desvio.

**Correção sugerida:** implementar o vínculo ao lote e a reversão dos valores inseridos/substituídos, incluindo a leitura sem noites novas, com regressão de desfazer. Se o produto optar por excluir métricas do desfazer, registrar e aprovar antes do merge a alteração do requisito em ADR ou `06`; uma decisão isolada no relatório não substitui esse registro.

**Fonte:** R11 §6.4, tabela “Mudanças no modelo de dados”, que exige `daily_metric.import_batch_id`; plano 05, princípio 11, exige decisão registrada para desvio da fonte obrigatória.

### I4 — Uma correção para “sem medida” conserva o número antigo

**Local:** `app/services/time/daily_metrics.py:47`; filtragem em `core/integrations/gadgetbridge.py:130`.

**Cenário:** a primeira exportação tem 8.000 passos e 60 bpm em 20/10; a exportação corrigida passa a ter 8.100 passos e FC zero, que o próprio leitor define como ausência de medida. A releitura atualiza os passos, mas ignora `None` para FC e conserva 60 bpm. Assim a média e sua contagem incluem uma medida que a fonte já retirou. Quando ambos os valores viram zero, a linha nem chega ao armazenamento e ambos os números antigos permanecem.

**Evidência:** reconstrução da fixture temporária com esses valores e releitura: `CORRECTED_DAY [('fc_repouso', 60), ('passos', 8100)]`. A mesma gravação apenas por upsert também deixa valores do aparelho anterior ao trocar a seleção; a reprodução com a fixture mantém cinco dias do aparelho 1 e acrescenta o dia do aparelho 2.

**Correção sugerida:** reconciliar os valores dos dias efetivamente presentes no resumo selecionado, removendo a medida daquele dia/tipo quando a fonte a informa como ausente; representar também dias com os dois campos ausentes para permitir essa reconciliação. Definir e testar a limpeza/recomposição ao trocar o aparelho, evitando misturar medidas da seleção anterior. Não apagar indiscriminadamente datas fora da janela exportada.

**Fonte:** X-3, um número por dia; sem número fictício; comportamento declarado pelo próprio leitor e pelo relatório (“só do aparelho escolhido”).

## Minor

### M1 — Arquivo Python foi gravado somente com CR

**Local:** `core/integrations/gadgetbridge.py:1`.

O arquivo tem 132 bytes CR e nenhum LF. O Python lê e `ruff format --check` passa, mas o Git interpreta todo o módulo como uma linha: o diff substitui o arquivo inteiro e `git diff --check b3da01a..HEAD` acusa trailing whitespace. Isso dificulta revisão, blame e resolução de conflitos no módulo compartilhado com V-10. Normalizar para o padrão de finais de linha do repositório, preservando o código, e confirmar o diff normal e `git diff --check` sem esse aviso.

## Fontes e verificações

Lidos o brief X-3, Task 22 e Global Constraints/Review Focus do plano de orquestração, linha X-3 e mapa §1.1 do plano 05, R11 (especialmente §§1.3, 3.1–3.3, 6.1, 6.2.2, 6.4–6.5), referências pertinentes do brief de produto, arquitetura, decisões e MCP, restrições globais, contrato do revisor e relatório de implementação. Conferidos o ponto de extensão do Ano, UI alterada, migração, exportação e testes do diff.

Comando executado no Python já instalado na worktree, sem instalar dependências e com bytecode desativado:

```text
.venv/Scripts/python.exe -B -m pytest tests/test_gadgetbridge_core.py tests/test_daily_metrics.py tests/test_sleep_import.py tests/mcp -q -p no:cacheprovider -o addopts= --basetemp C:/Users/Felipe/AppData/Local/Temp/tp-x3-review-tests
86 passed in 84.79s (0:01:24)
```

As reproduções descritas acima foram executadas diretamente nos serviços, com bancos criados por `init_db` e `tests.gadgetbridge_db.build`, em diretórios temporários descartáveis. Nenhum arquivo real do dono foi acessado. Nenhum teste usou rede externa. Não foi executado o gate completo, conforme o despacho.

O log existente `tmp/check-x3.log` confirma o backend verde e a falha isolada de `shell.spec.ts`; `tmp/e2e-d.log` termina com `348 passed (4.8m)` e `tmp/e2e-c.log` com `337 passed (4.2m), 11 skipped`. Isso sustenta a exceção de e2e relatada no contrato, mas não cobre os casos novos acima. A evidência RED do relatório é declaratória; não foi reexecutada nesta revisão.

O snapshot MCP permanece sem alteração, e a rodada selecionada inclui os testes MCP e a exclusão de passos/FC das fichas. A tabela entra na exportação completa local conforme previsto. Não identifiquei segredo, dado real, log de valores ou arquivo fora do escopo autorizado no diff. O registro provisório da migração em `app/db.py` está coberto pela exceção dos auxiliares autorizados.

A consulta complementar ao [gerador público do Gadgetbridge](https://raw.githubusercontent.com/Freeyourgadget/Gadgetbridge/master/GBDaoGenerator/src/nodomain/freeyourgadget/gadgetbridge/daogen/GBDaoGenerator.java) e ao [parser diário público](https://raw.githubusercontent.com/Freeyourgadget/Gadgetbridge/master/app/src/main/java/nodomain/freeyourgadget/gadgetbridge/service/devices/xiaomi/activity/impl/DailySummaryParser.java) confirma no branch consultado os campos steps/hrResting e o timestamp gravado a partir de Date.getTime. A tag 0.95.1 citada pela fixture não pôde ser obtida por essas consultas; isso não prova incompatibilidade, e permanece a limitação de validação indicada no relatório. Essa consulta foi fora dos testes e não usou dados do dono.

A crítica visual dos blocos por Opus continua sendo uma revisão separada da Task 22. Não alterei worktree, índice, HEAD ou branches; somente este parecer foi escrito fora da worktree. Não foi usado Docker.

Limpeza: os diretórios das reproduções foram removidos automaticamente por `TemporaryDirectory`. A pasta exclusiva do pytest `C:/Users/Felipe/AppData/Local/Temp/tp-x3-review-tests` permanece: a política de execução rejeitou `Remove-Item -LiteralPath ... -Recurse -Force`, mesmo após conferência do caminho absoluto. O coordenador deve removê-la; contém apenas os bancos sintéticos desta revisão. Os arquivos temporários preexistentes da worktree foram preservados.
