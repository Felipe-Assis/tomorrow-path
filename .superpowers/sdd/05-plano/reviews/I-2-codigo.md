**Resultado: não aprovado** — HEAD `2b187cbec943befccff977729144bd9900f0a113`; 1 alto, 3 médios, 0 baixos.

Revisão de código da fase 1; itens 3 e 4 (IA) excluídos conforme despacho. Worktree somente para leitura. Nenhuma implementação, branch, índice ou HEAD foi alterado.

## Achados

### 1. Alto — a amostra de edição e o perfil salvo podem usar codificações diferentes

**Local:** `frontend/src/views/Mes/Importacao/Mapeamento/index.tsx:28` (inicialização em `:48`, envio em `:116`).

`keepColumns()` mantém `mapping.file.encoding`, `delimiter` e `kind` do perfil antigo, enquanto a tabela e a conversão usam a inspeção do arquivo atual. Não há campos na tela para conferir ou corrigir esses três parâmetros. A revisão no PATCH protege contra edição concorrente, mas não resolve essa divergência.

**Cenário concreto:** um perfil CSV salvo em CP1252, com cabeçalhos ASCII `Data;Descricao;Valor`, é reconhecido por um arquivo UTF-8 com os mesmos cabeçalhos. Ao escolher “Editar o perfil”, a amostra mostra `Farmácia sintetica` corretamente. Salvar mantém `encoding: cp1252`; o leitor aceita a linha, mas a descrição vira `FarmÃ¡cia sintetica`. Reproduzido diretamente com o mesmo conteúdo sintético: inspeção `utf-8`, descrição `Farm\xe1cia sintetica`; leitura pelo perfil `Farm\xc3\xa1cia sintetica`. Outra manifestação: trocar o separador CSV ou usar XLSX com cabeçalhos iguais deixa a amostra correta, mas o perfil editado continua com separador/tipo incompatível.

**Correção sugerida:** assegurar que a inspeção exibida e o perfil enviado usem os mesmos parâmetros de arquivo. Na edição, atualizar os parâmetros detectados ou reinspecionar explicitamente com os parâmetros efetivos do perfil; não mostrar uma amostra lida por configuração diferente. Cobrir CP1252 → UTF-8 e mudança de separador/tipo em teste de edição, conferindo também a descrição final.

### 2. Médio — a conversão local de XLSX perde informações necessárias para reproduzir o leitor

**Locais:** `frontend/src/views/Mes/Importacao/Mapeamento/model.ts:94` e `:76`; `core/imports/tabular.py:472`.

A inspeção fornece células como texto, sem distinguir texto de número e sem informar o calendário do arquivo. O frontend tenta inferir o tipo pelo conteúdo e assume o calendário de 1900.

**Cenários reproduzidos:** com decimal vírgula, uma célula XLSX **textual** `109.15` é mostrada como 10.915 centavos por `parseCents()`, mas `money('109.15', ',')` no servidor lança `ValueError`; salvar resulta em `linhas_invalidas`, embora a amostra mostre valor válido. Em XLSX com calendário 1904, a célula numérica de data `44836`, mapeada como `serial_excel`, aparece como `2022-10-02` no frontend e é lida como `2026-10-03` no servidor. O segundo caso foi reproduzido criando um Workbook sintético com `MAC_EPOCH` e lendo-o por `read_tabular()`.

**Correção sugerida:** fornecer os tipos e o calendário necessários na inspeção ou converter a amostra pelo próprio leitor no servidor, sem persistir o arquivo. Acrescentar testes comparando amostra e leitura real para células textuais/numéricas com conteúdo semelhante e calendário 1904. A prévia posterior do servidor funciona, mas não torna correta a promessa “como as primeiras linhas vão entrar” no mapeamento.

### 3. Médio — perfis com aba ou cabeçalho escolhido à mão não são reconhecidos no próximo arquivo

**Local:** `app/routers/imports.py:88`, com a inspeção inicial de `frontend/src/views/Mes/Importacao/index.tsx`.

A busca usa somente o fingerprint do cabeçalho detectado na primeira aba. As posições e abas dos perfis salvos não são consideradas. O relatório do autor registra a limitação para cabeçalho manual, mas o aceite exige reconhecer o mesmo arquivo depois de salvar e não exclui esse caso.

**Cenário concreto:** XLSX com primeira aba “Resumo” e lançamentos na segunda. O usuário escolhe a segunda aba, mapeia e salva. Ao selecionar o mesmo arquivo novamente, a inspeção volta à primeira aba, não encontra o fingerprint salvo e abre o mapeamento novamente. O mesmo acontece com cabeçalho manual diferente do detectado automaticamente. O e2e de reconhecimento cobre apenas a posição detectada automaticamente.

**Correção sugerida:** verificar os candidatos usando a configuração de aba/cabeçalho de cada perfil, respeitando os limites existentes e exigindo correspondência real. Cobrir a reimportação de arquivo com segunda aba e cabeçalho manual.

### 4. Médio — a verificação nova de privacidade não exercita o service worker

**Local:** `frontend/e2e/importacao.spec.ts:150`; configuração herdada em `frontend/playwright.config.ts:15`.

O teste consulta CacheStorage, mas roda com `serviceWorkers: "block"`. Assim, a verificação continuaria verde se o service worker passasse a persistir respostas de inspeção/prévia. O teste existente de offline permite service workers, porém exercita o upload OFX móvel, sem o novo fluxo CSV/XLSX de inspeção e mapeamento.

**Correção sugerida:** executar o fluxo novo de privacidade com service workers permitidos, aguardar um worker ativo/controlando a página e inspecionar os armazenamentos após mapear, gerar prévia e confirmar. Conferir os marcadores sintéticos das linhas e as respostas financeiras. Na inspeção estática, `frontend/src/sw.ts` exclui `/api/imports` do cache e não encontrei persistência financeira nova em localStorage/IndexedDB; o achado é uma lacuna no teste exigido, não um vazamento observado.

## Evidências e cobertura

- Lidos spec I-2, instruções comuns, restrições globais, decisões da rodada, relatório principal `reports/I-2.md` e diff `git diff main...HEAD`. A autorização do backend está registrada no relatório. Alterações de código concentradas no escopo informado; contratos gerados e ajustes de textos dos e2e existentes compatíveis com a entrega.
- `uv run pytest tests/test_import_inspect_options.py -q`: **11 passed in 11.52s**. Exercita escolha de aba/cabeçalho, limites 0–200, posição após o fim, códigos seguros e ausência de inserção em perfil/lote/upload.
- `uv run pytest tests/test_tabular.py tests/test_import_profiles.py -q`: **69 passed in 34.75s**, incluindo os testes existentes de limites e supressão de warnings/logs com conteúdo de células.
- `npx vitest run tests/importacao.test.ts`: **12 passed**.
- `npx playwright test e2e/importacao.spec.ts`, porta **8820**, desktop e celular: **20 passed (1.1m)**. Inclui mapear/salvar/prévia/confirmar/desfazer/reconhecer, débito/crédito, sinal invertido, histórico, correspondência com categoria existente/nova, corte, mover abertura, ajustes de perfis e acessibilidade.
- Reproduções adicionais em memória: carregamento do módulo TS real via `vite.ssrLoadModule()` e leitor Python real `inspect()/read_tabular()/money()`. Apenas conteúdo sintético, sem arquivo real e sem serviços externos.
- Histórico: `cutoff_on` segue na query de `/preview`; o commit envia `historical`; correspondência usa `category_map` e PATCH com `expected_revision`, seguido de nova prévia. “Nova conta” usa a rota existente com saldo em centavos e data de abertura; reaproveita `centsInput()`, que calcula com BigInt e limita ao inteiro seguro. Não encontrei conversão de saldo via float nesse fluxo.
- Backend novo mantém a leitura limitada por bytes, linhas, colunas e expansão do ZIP. `sheet` é nome de aba em memória, sem caminho em disco. Erros do core são convertidos em mensagem genérica; validações HTTP usam o handler sanitizado. Não encontrei gravação ou inclusão nova de célula em erro/log nos caminhos alterados.

## Ambiente e limitações

Testes com `TEMP` e `TMP` em `X:/dev-tmp/tomorrow-path/I-2-rev`, `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/I-2-rev/pytest`, `PLAYWRIGHT_OUTPUT_DIR=X:/dev-tmp/tomorrow-path/I-2-rev/playwright` e `VITEST_MAX_WORKERS=2`. Nenhuma variável de ambiente foi listada. Sem Docker, instalações, gate completo ou chamadas externas. As imagens de tela foram produzidas pelos e2e com dados sintéticos; esta revisão se concentrou em código e contratos.

A política da ferramenta bloqueou a remoção recursiva dos temporários desta revisão. O coordenador precisa limpar `X:/dev-tmp/tomorrow-path/I-2-rev` (pytest, capturas Playwright e caches temporários de Node/Playwright); nada ali precisa ser preservado. O teardown do e2e removeu seu banco descartável; `git status --porcelain` no worktree revisado permaneceu vazio.
