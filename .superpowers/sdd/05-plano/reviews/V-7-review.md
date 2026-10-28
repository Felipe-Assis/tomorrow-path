# Revisão de código V-7 — OKX por API só leitura

**Veredito: não aprovado.** Critical: 0. Important: 4. Minor: 0.

Revisado em 28/10/2026: `81b1dec..6a38f81a63becbd639d1d07039203e2ec89523da`, sem alterações na worktree, índice ou branches. Esta é a revisão de código; não substitui a revisão de segurança nem a avaliação visual separadas.

## Important

### I1 — A foto da API soma novamente uma posição manual do mesmo dia

**Local:** `app/services/investments/okx_sync.py:411` (aplicação do lote); construção das partes em `:238`.

**Cenário:** há uma posição manual de BTC na conta OKX, em 28/10, com `venue=''`, quantidade 6 e valor 30000 centavos. Conectar a API nesse mesmo dia traz os mesmos seis BTC repartidos entre trading, funding e Earn. O lote só insere as três partes; a posição manual continua na mesma data e participa da soma de `current_positions`.

**Evidência reproduzida:** com a fixture `sync.json`, a sincronização retorna `status=ok`, sem avisos, mas a posição corrente fica com quantidade **12**, valor **60000**, quatro partes. O esperado era quantidade 6 e 30000 centavos. A conferência com `asset-valuation` não detecta o erro porque confere apenas as linhas recebidas, antes de combinar com o banco.

**Impacto:** patrimônio e metas ligadas à carteira podem dobrar justamente na transição do saldo à mão para a API. Contraria ADR-11 item 3 e o aceite de soma dos três locais sem dupla contagem.

**Correção sugerida:** definir a precedência da foto completa da API sobre a foto manual agregada da mesma conta/ativo/data, preservando as fotos históricas. Cobrir também partes manuais com `situation` diferente. Acrescentar regressão que consulte o resumo final da carteira, não somente as linhas recém-inseridas.

### I2 — Uma posição histórica sem símbolo impede toda sincronização

**Local:** `app/services/investments/okx_sync.py:175`–`:181`, consumido em `:203`.

**Cenário:** a conta OKX reutilizada tem uma posição manual antiga para um ativo permitido pelo cadastro com `symbol=NULL` (por exemplo, saldo agregado da corretora). A consulta de posições históricas inclui esse ativo sem filtrar origem ou símbolo, e o transforma em três entradas de `quantities` com chave `None`. Ao ordenar junto dos símbolos retornados pela OKX, ocorre `TypeError`, convertido em `okx_response`.

**Evidência reproduzida:** posição manual em 27/10, ativo `Saldo OKX`, mercado `okx`, moeda BRL, símbolo nulo; todas as respostas HTTP de 28/10 são a fixture válida. Resultado: `status=erro`, `error_code=okx_response`, `last_success_at=None`. Não é falha da resposta remota. A tentativa seguinte encontra o mesmo cadastro e falha novamente.

**Impacto:** uma conta existente válida não consegue adotar a API sem intervenção nos dados. O fluxo de conexão explicitamente reutiliza a conta ativa e não informa essa restrição.

**Correção sugerida:** restringir a busca de moedas ausentes às posições identificáveis da OKX e tratar separadamente a substituição do saldo agregado anterior. Não fabricar posições de moeda a partir de qualquer ativo histórico da conta. Testar a migração de saldo manual sem símbolo para uma foto completa da API.

### I3 — Cotação direta em BRL depende indevidamente de USDT-BRL

**Local:** `app/services/investments/okx_sync.py:221`–`:229`.

**Cenário:** há `BTC-BRL` com preço válido, mas não há `USDT-BRL` na lista pública de pares. O código obtém o preço direto e o descarta: tenta `BTC-USDT` e só preenche `value_cents` dentro de `if fx`.

**Evidência reproduzida:** a fixture mantém seis BTC, com instrumentos públicos contendo apenas `BTC-BRL` e ticker fictício `50`. Resultado: as três posições têm `value_cents=None`, apesar de existir informação suficiente para os valores 15000, 10000 e 5000 centavos. Retorna `okx_price_missing` e `okx_valuation_incomplete`.

**Impacto:** patrimônio conhecido vira “sem dado”. A cotação direta deveria funcionar independentemente do caminho de conversão por USDT, conforme R14 §2.5 e a linha V-7.

**Correção sugerida:** calcular o valor em reais diretamente quando houver par BRL; usar USDT × USDT-BRL apenas no caminho alternativo. A indisponibilidade da conversão para comparar com a avaliação em USDT pode gerar aviso próprio, sem apagar o valor BRL conhecido. Preservar a origem correta da cotação e testar esse cenário.

### I4 — O aviso de lacuna no histórico desaparece sem importar o CSV

**Local:** `app/services/investments/okx_sync.py:330`–`:333` e `:419`–`:422`.

**Cenário:** o app volta após muitos meses parado. A primeira sincronização só recupera os fills disponíveis na janela da OKX e avisa para importar CSV. Ela também atualiza `last_success_at`. No dia seguinte, o cálculo do aviso usa essa nova data, zera `warnings_json` e apaga a indicação de que faltam negociações antigas, embora nenhum CSV tenha sido importado.

**Evidência reproduzida:** `last_success_at=2026-01-01`; execução em 28/10 retorna `['okx_csv_needed']`; execução em 29/10, com o mesmo histórico e sem importação, retorna `[]`.

**Impacto:** a atualização automática pode apagar o único aviso antes de o dono abrir Ajustes; o histórico permanece incompleto e passa a parecer regular. R14 §5.3 exige que a janela curta de negociações resulte no pedido de CSV para completar o histórico.

**Correção sugerida:** conservar a pendência e seu intervalo até que a cobertura do CSV resolva a lacuna. Distinguir sucesso da foto atual de completude do histórico. Acrescentar regressão com duas sincronizações consecutivas depois de um intervalo maior que a janela da API, verificando que apenas o CSV suficiente remove a pendência.

## Verificação realizada

- Li o brief V-7, Task 5, Global Constraints e Review Focus, a linha V-7 e o mapa de fontes, R14, os trechos exigidos de R12, ADR-11, integrações §0.1–§0.4, GC §4, F-60, dados do dia e o relatório do autor, incluindo o resumo do gate e suas pendências. Conferi a seção de revisores do contrato.
- `git diff --check 81b1dec..HEAD`: sem achados.
- Suíte específica: `.venv/Scripts/python.exe -B -m pytest -o addopts= --basetemp <diretório temporário exclusivo>/pt -p no:cacheprovider tests/test_okx_client.py tests/test_okx_sync.py tests/test_okx_api.py tests/test_okx_imports.py -q --tb=short` → **50 passed in 53.52s**. O caminho foi criado por `tempfile.TemporaryDirectory(prefix='tomorrowpath-v7-review-')` e removido ao final; não se usou o basetemp da worktree.
- Reproduções I1–I4 executadas por Python via stdin, com `-B`, SQLite `:memory:`, migrações do próprio WP, `tests/fixtures/okx/sync.json`, relógio `NOW` do teste e `httpx.MockTransport` por `make_client`/`transport`. Não foram gravados testes na worktree. I1 usa `current_positions(_snapshot(row) ...)` para conferir a soma efetiva. I2 acrescenta apenas a posição manual antiga. I3 altera somente instrumentos/ticker da fixture. I4 altera a data inicial e avança o relógio um dia.
- A suíte atual passa porque não contém esses cenários. O gate completo e o e2e não foram repetidos nesta revisão; a evidência integral do autor permanece no relatório V-7.
- Consultei também a [documentação pública v5 da OKX](https://www.okx.com/docs-v5/en/), seções de funding bills e histórico fiat, para conferir a semântica dos cursores. Nenhuma chamada à API de conta foi feita.

## Escopo, privacidade e pendências já registradas

Os 21 arquivos do diff correspondem ao escopo declarado e auxiliares autorizados. As duas linhas no importador CSV têm autorização expressa registrada no relatório. Não encontrei segredo real, leitura de arquivo do dono, log com payload financeiro ou rede externa nos testes examinados. O cliente restringe destinos, usa GET, descarta mensagens remotas e valida `read_only`; os testes verificam exportação, respostas e logs com segredos fictícios.

Review Focus 1 tem caso que abre OKX pelo sumário; Focus 2 verifica exportação/log/API; Focus 5 cobre rede indisponível e saúde. A parte MCP do Focus 2 e o Focus 3 de mês fechado estão explicitamente adiados pelo coordenador no relatório porque não existem nesta base; devem ser cumpridos na integração. A migração provisória 22 também exige renumeração no merge, conforme o plano.

Nenhum Docker foi usado ou criado. Nenhuma variável de ambiente foi listada, nenhum `.env`, Extratos ou banco real foi aberto. TodoWrite não está disponível nesta sessão; as etapas foram acompanhadas pela leitura, reprodução, testes e elaboração deste relatório. O único arquivo escrito foi este relatório autorizado fora da worktree.
