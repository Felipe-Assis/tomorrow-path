**Resultado: não aprovado** — HEAD `1dddf597239aab1dcaa4d7b4229668710e29f178` — **2 altos, 1 médio, 0 baixos**.

Quarta revisão de segurança do WP A-1, em 02/11/2026, somente leitura do código. Li o roteiro `_revisao-rodada-1102.md`, o spec A-1, as regras comuns e globais, o documento de decisões da rodada, o ADR-13, as três revisões anteriores e a seção “Correção da terceira revisão” de `reports/A-1.md`. Conferi o diff `main...HEAD` e a correção `04832ee..1dddf59`. A suíte direcionada passou com **571 testes**, mas os percursos independentes abaixo ainda demonstram dois vazamentos e perda de valores legítimos.

Todos os exemplos são sintéticos. Não abri `.env`, cofre, banco ou arquivos reais do dono, não listei variáveis de ambiente e não chamei a OpenAI. A igualdade entre prévia, transporte e registro foi conferida com o cliente real e `httpx.MockTransport`; isso comprova o conteúdo que sairia, sem medir o comportamento de um modelo real.

## Achados

### R4-1 — Alto: contexto Pix em outra célula ou no cabeçalho deixa a chave e o favorecido inteiros

**Locais:** `core/ai/masking.py:281`, `:177`, `:233`; `core/ai/import_mapping.py:65`.

`mask_cells` chama `batch.text` separadamente para cada célula. O lote compartilha pseudônimos, mas não compartilha o rótulo nem o prefixo da operação. Os cabeçalhos também são mascarados isoladamente, sem informar o contexto das colunas. Assim, a exceção que preserva um número com sinal prevalece mesmo quando outra célula identifica expressamente uma chave Pix.

Estes três CSVs sintéticos passaram pela inspeção real `core.imports.tabular.inspect`, que preservou os cabeçalhos e a linha. Em seguida, prévia e confirmação responderam 200, e o conteúdo abaixo ficou igual na prévia, em `messages[0].content` do MockTransport e em `ai_request.payload_mascarado`:

| Cabeçalhos | Linha enviada e registrada |
|---|---|
| `Data;Chave Pix;Valor` | `02/11/2026;+5521988887777;-12,34` |
| `Data;Campo;Conteudo;Valor` | `02/11/2026;Chave Pix;+5521988887777;-12,34` |
| `Data;Tipo;Favorecido;Valor` | `02/11/2026;PIX;AMELIA CORREA;-12,34` |

**Plausibilidade e impacto:** separar tipo da operação e favorecido em colunas é uma representação normal de planilha de lançamentos; uma coluna explicitamente chamada `Chave Pix` elimina a ambiguidade do telefone com sinal. Não há homóglifo, controle invisível, OCR nem corte arbitrário de dígitos nesses exemplos. O vazamento é do telefone/chave inteiro e do nome inteiro, contrariando ADR-13 item 4/G9. A prévia e o hash não corrigem essa classificação e o registro mantém o mesmo conteúdo por até 90 dias.

**Correção sugerida:** aplicar o contexto explícito de cabeçalho e de operação da linha às células correspondentes antes de permitir números com sinal ou nomes. Cobrir os três layouts no percurso completo. Preservar o controle em que `+5521988887777` está na coluna `Valor`: mascarar todo número longo com sinal contrariaria a exceção financeira do spec. Não concatenar indiscriminadamente todas as células, pois isso pode consumir datas e valores de outras colunas.

### R4-2 — Alto: endereço sem esquema, com query e sem barra, ainda transmite o token

**Locais:** `core/ai/masking.py:85`, `:87`, `:117`, `:152`.

O detector reconhece `://`, `www.` ou domínio seguido por `/`. Um endereço que omite o esquema e começa a query diretamente depois do domínio é recusado antes da busca de domínio. Se o token é alfabético, o caminho genérico de palavras e pontuação o recompõe inteiro.

| Entrada sintética | Saída nas três fronteiras |
|---|---|
| `banco.example.test?token=segredoSinteticoAlfa` | O endereço inteiro, inclusive o token |
| `https://banco.example.test?token=segredoSinteticoAlfa` | `[URL]` |

Ambos os casos foram testados em **célula e cabeçalho**, com prévia e envio 200. O endereço sem esquema atravessou inteiro a prévia, o corpo HTTP simulado e o banco. O segundo caso é o controle que isola a ausência de esquema/barra como causa. Não houve acesso ao endereço `.test`.

**Plausibilidade e impacto:** um link de recibo ou extrato escrito como domínio mais query é um formato reconhecível de endereço, assim como o domínio mais caminho sem esquema já tratado pela correção. Se uma descrição contém essa forma abreviada, o token de acesso sai inteiro; não depende de caracteres artificiais. Não verifiquei a frequência desse formato em bancos reais, nem consultei arquivos do dono. O risco é condicionado à presença desse link na amostra, não um vazamento da chave OpenAI do cofre.

**Correção sugerida:** reconhecer também a fronteira `?` depois de um domínio plausível, mascarando o trecho inteiro antes da permissão de palavras. Acrescentar o par sem/com esquema em cabeçalho e célula. Manter os controles que distinguem CNPJ e valores de domínios.

### R4-3 — Médio: documento colado ao rótulo e pontuação entre valores ainda removem valores legítimos

**Locais:** `core/ai/masking.py:146`, `:192`, `:209`, `:212`, `:216`.

Há dois limites da união de trechos numéricos. Sem espaço depois de `CPF:`/`CNPJ:`, o token inteiro é classificado como NUMERO e o rótulo não chega ao limite de comprimento do documento. O agrupamento então consome o valor seguinte. Já uma vírgula de frase entre dois valores explicitamente monetários faz `only_spaces=False` e os dois viram um identificador.

| Entrada sintética | Saída enviada e registrada |
|---|---|
| `CPF:11122233344 14,56` | `[NUMERO]` |
| `CNPJ:11.222.333/0001-44 R$ 12,34.` | `[NUMERO].` |
| `Compra (CPF:11122233344) -12,34` | `Compra [NUMERO]` |
| `R$ -12,34, R$ 56,78.` | `[NUMERO].` |

Os quatro exemplos passaram por célula e cabeçalho, sempre com igualdade entre prévia, MockTransport e banco. Datas e valores em outras colunas ficaram intactos. Controles que passaram: `CPF: 11122233344 14,56` conserva `14,56`; `R$ -12,34 R$ 56,78.` conserva os dois valores. A diferença é o espaço depois do rótulo ou a vírgula entre os valores, não um decimal inválido.

**Impacto:** perda de informação da amostra que o aceite manda preservar, prejudicando a inferência do formato. São grafias normais em descrições e observações de planilha. Não observei número financeiro errado gravado nem vazamento do documento nesses casos.

**Correção sugerida:** reconhecer o rótulo anexado ao documento antes de unir tokens; encerrar o identificador completo sem incorporar o valor seguinte. Distinguir pontuação externa entre valores marcados de separadores internos de identificadores. Acrescentar regressões com e sem espaço depois de `:` e com dois valores marcados separados por vírgula, mantendo os casos de CPF/CNPJ fragmentados protegidos.

## Conferência de R3-1 a R3-4

| Achado anterior | Resultado independente |
|---|---|
| R3-1 — separadores Unicode | **Corrigido nos casos reportados.** Hífen não separável, meia-risca, sinal de menos e zero-width, inclusive cercados de espaços, não deixaram os grupos do CPF. As regressões e a propriedade entregue para Cf/Pd/Zs/Zl/Zp/U+2212/tab/quebra de linha passaram. Controles C0/C1 adicionais são discutidos abaixo. |
| R3-2 — NFD e prefixo com invisível | **Corrigido nos casos reportados.** `transfere\u0302ncia`, `age\u0302ncia` e `pi\u200bx` passaram, assim como marcas combinantes e formas fullwidth novas na correção. A estabilidade do pseudônimo NFC/NFD passou na suíte. R4-1 é perda de contexto entre células, não falha dessa normalização. |
| R3-3 — URL com token alfabético | **Corrigido nos exemplos anteriores**, inclusive query/caminho com esquema, `www.`, domínio com caminho, domínio com ponto final e sufixo de uma letra. **Cobertura ainda incompleta:** R4-2 demonstra domínio seguido diretamente por query. |
| R3-4 — pontuação no fim de data/valor | **Corrigido nos exemplos anteriores.** As 24 combinações de quatro textos e seis sinais finais foram conferidas em célula e cabeçalho. O valor adjacente ao documento também passou no exemplo anterior. R4-3 expõe outros limites de adjacência. |

Esses resultados foram obtidos com o código do HEAD revisado, não inferidos do relatório do autor. Os testes novos do commit acrescentam exigências às regressões anteriores; não identifiquei enfraquecimento dessas regressões.

## Casos adversariais novos: risco real e limites teóricos

Não contei cada escape abaixo como achado adicional. Os bloqueios são os três achados acima; esta seção explicita o que o mascaramento suporta e o que os testes artificiais conseguem contornar.

| Família | Resultado e classificação |
|---|---|
| O/zero e l/1 | `D0C AMELIA CORREA` e `P1X AMELIA CORREA` removem o prefixo numérico, mas deixam o nome. `OOO 222 333 44` deixa apenas `OOO`; `4O12 8888 OOOO llll` deixa `OOOO llll`. **Limite de OCR/obfuscação**, sem evidência de forma nativa em CSV/XLSX bancário; não bloqueia A-1 por si só. Seria relevante testar novamente quando I-3 introduzir texto extraído de PDF/OCR. |
| Cirílico no rótulo | `P\u0406X AMELIA CORREA` e `C\u043enta: 4321` ficam inteiros. U+0406 é a letra cirílica І; U+043E é o о cirílico. **Teórico neste escopo:** exigem mistura de alfabetos no prefixo português. Não atribuí severidade alta só pela semelhança visual. |
| Dígitos que NFKC não converte | **Passou.** Enumerei os 60 conjuntos de dígitos decimais Unicode cujo zero não vira `0` pelo NFKC da biblioteca Python usada. Um identificador de 11 dígitos em cada conjunto foi inteiramente `[NUMERO]`, em célula e cabeçalho, nas três fronteiras. Inclui arábico-índico, persa, devanágari, bengali, tailandês, birmanês e Adlam. Não depende de converter o dígito para ASCII. |
| Identificador numérico dividido em células | `CPF;11122;233344` e `Telefone;98888;7777` permitem reconstruir o número inteiro. **Não contei como bloqueio:** o corte 5+6 de CPF e o telefone em prefixo/sufixo separados não tiveram plausibilidade demonstrada em extrato nativo. Nos formatos mais plausíveis, CPF base 9 + DV 2, CNPJ base 8 + filial 4 + DV 2 e DDD + telefone, a parte longa foi mascarada; sobram DV/filial/DDD, sem o identificador completo. R4-1 usa contexto expressamente identificado de Pix e colunas normais, não esses cortes arbitrários. |
| Identificador no cabeçalho | **Passou para os padrões reconhecidos**, incluindo dígitos das outras escritas, separadores R3 e URLs com esquema. Os novos defeitos de classificação R4-2/R4-3 afetam igualmente os cabeçalhos; não há um caminho que pule o mascaramento de cabeçalhos. |
| Texto longo | **Passou.** Três textos de aproximadamente 1.800 caracteres com CPF, `PIX AMELIA CORREA` ou URL autenticada no meio foram mascarados em célula e cabeçalho. Não houve corte de análise antes do identificador. |
| C0, DEL e C1 entre grupos | Testei os **65 caracteres** de U+0000–U+001F e U+007F–U+009F, cercados por espaços. Dez, reconhecidos como whitespace pelo Python, permitiram mascarar o número; os outros **55** interromperam a união e deixaram `111 ... 222 ... 333 ... 44` inteiro. Exemplos: NUL U+0000, ESC U+001B, U+0081 e U+009F. Controles colados aos dígitos foram conferidos na função pura: **65/65 sem dígitos remanescentes**. |
| C0/C1 dentro de prefixo | `pi\u0000x AMELIA CORREA`, `pi\u0081x AMELIA CORREA` e o prefixo dividido por tab/NEL deixam o nome. **Limite teórico no A-1:** os escapes dependem de controles inseridos dentro do rótulo ou entre cada grupo. Não demonstrei que um exportador bancário nativo produz essas formas; aceitação pelo JSON da API, sozinha, não prova plausibilidade. Não os somei aos altos. Antes de reutilizar a máscara para extração de PDF, reavaliar o tratamento de controles. |

Na tabela, `\uNNNN` representa o caractere real criado pelo teste, não uma sequência literal de seis caracteres. Os caracteres foram serializados em JSON e novamente extraídos do bloco `DADOS` para comparação; não me baseei na aparência no terminal. Os homóglifos e controles foram testados em prévia, transporte e banco, além da classificação pura.

## Evidências

### Suíte direcionada entregue pelo WP

Reutilizei o `.venv` existente, sem instalar dependências ou rodar Docker. Na raiz da worktree:

```powershell
$env:TEMP='X:/dev-tmp/tomorrow-path/A-1-rev4'
$env:TMP=$env:TEMP
$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/A-1-rev4/pytest -p no:cacheprovider'
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONIOENCODING='utf-8'
$env:TOMORROW_PATH_E2E_PORT='8814'
.venv/Scripts/python.exe -m pytest tests/test_ai_api.py tests/test_ai_client.py tests/test_ai_mapping.py tests/test_ai_masking.py tests/test_ai_eval_mapping.py tests/test_money_exports.py -q --tb=short
```

**571 passed in 324.84s (0:05:24), exit code 0.** O gate completo não foi repetido, conforme o roteiro. A-1 não acrescenta tela ou spec e2e; não iniciei navegador nem servidor e2e. A porta 8814 foi usada como base do TestClient e do middleware, sem abrir listener.

### Percurso independente de ponta a ponta

Com o mesmo TEMP/TMP e bytecode desligado:

```powershell
.venv/Scripts/python.exe X:/dev-tmp/tomorrow-path/A-1-rev4/probe.py
```

O script temporário usou FastAPI com os dois routers reais, handlers reais de erro, `LocalOnlyMiddleware(port=8814)`, SQLite `:memory:` com `ai_requests.sql`, `MemoryKeyring`, caminho de `.env` injetado como `None`, relógio fixo e `OpenAIClient(transport=httpx.MockTransport(...))`. Bloqueou conexões/DNS externos, permitindo apenas loopback para a infraestrutura interna do event loop. Não iniciou o lifespan geral do app nem seus jobs.

Resultado final, **exit code 0**:

```text
271 casos de texto x 2 posições + 9 layouts de linha = 551 percursos HTTP
551 prévias 200 sem transporte; 551 envios 200
551 chamadas ao MockTransport; 551 registros ai_request
Em todos: payload_text == messages[0].content == payload_mascarado
Em todos: SHA-256 recalculado == hash da prévia == hash do registro
Em todos: data/valor das colunas de controle preservados
60 conjuntos de dígitos não convertidos por NFKC: todos mascarados
9 layouts CSV: inspeção real antes da prévia
G16 offline: 5 layouts aprovados; 5 mutações de header_row reprovadas
```

O exit code 0 do harness significa que as verificações de percurso e os controles passaram; os casos que demonstram falta de máscara foram registrados como observações, não como aprovação de segurança. Extraí a célula/cabeçalho exatos do JSON entre `<<<DADOS` e `DADOS>>>`, evitando falsos resultados pela presença de números no schema ou em outra coluna. Uma conferência posterior dos resultados exigiu a presença integral das chaves/nomes/URL dos altos e a ausência dos valores consumidos do médio.

A primeira execução do harness chegou ao fim dos percursos HTTP, mas falhou na conferência G16 porque meu script leu `expected.json` com o encoding padrão do Windows. Isso corrompeu os nomes acentuados das colunas no esperado. Corrigi somente o script temporário para `encoding='utf-8'` e repeti a execução inteira; os cinco layouts passaram. Não foi um defeito do WP.

### Demais guardas

- O harness recusou hash ausente/diferente com 409 e recusou Host móvel, Origin externo e falta do cabeçalho CSRF com 403; sufixo malicioso de Host resultou em 400. Nenhuma dessas tentativas chamou o transporte.
- Hash, contagem de linhas, tokens de entrada/saída e resultado `ok` foram conferidos em cada registro. A listagem não expôs `payload_mascarado`; chave sintética ausente da captura DEBUG e do dump SQL.
- A suíte passou nos cenários de IA desligada, falta de chave, prévia inexistente, mudança de amostra/ajustes, confirmação consumida, cofre em memória, importação seletiva de `.env` sintético, exportação sem texto, retenção de 90 dias e erros sanitizados.
- Cliente continua com HTTPS fixo em `api.openai.com/v1/chat/completions`, `trust_env=False`, `follow_redirects=False`, timeout de 20 segundos e `store=False`. Redirect, erros de rede/API e respostas fora do contrato passaram nos testes simulados. Nenhuma chamada real.
- O kit G16 continua exigindo leitura local equivalente; a execução remota com a chave real permanece com o dono antes de ligar, conforme ADR-13 item 10. Não há novo bloqueio do kit nesta revisão.

## Escopo e encerramento

O diff `main...HEAD` contém 33 arquivos. A correção `04832ee..HEAD` toca somente `core/ai/masking.py`, `tests/ai_adversarial_cases.py`, `tests/test_ai_api.py` e `tests/test_ai_masking.py`, todos permitidos. A inclusão do kit e do guia pertence às correções anteriores registradas no relatório. Não houve mudança em `mcp_server/`, contrato HTTP, cliente ou migração nesta última correção.

A worktree revisada permaneceu limpa e no HEAD `1dddf597239aab1dcaa4d7b4229668710e29f178`. Não alterei código, índice, branch ou HEAD, nem fiz commit, merge ou push, conforme o despacho específico de revisão. Somente este relatório é uma entrega persistente; arquivos simultâneos de outros workers no checkout principal foram preservados. TodoWrite não está exposto nesta sessão; acompanhei leitura, reprodução, verificação e relatório em etapas sequenciais e checkpoints do Orca.

Recomendo corrigir R4-1 a R4-3 com regressões antes da integração. Os escapes por homóglifos, cortes numéricos arbitrários e controles foram explicitados sem inflar a contagem de bloqueios.

Docker não foi usado; `.venv` e demais recursos preexistentes foram preservados. Nenhum servidor foi iniciado e a conferência final não encontrou listener na porta 8814.

Conferi os caminhos absolutos, as raízes sem reparse point, os 31 links temporários apontando apenas para dentro da pasta da tarefa e o `tmp` vazio criado pelo `tests/conftest.py`. A revisão automática de aprovação rejeitou o comando nativo `Remove-Item` antes da execução, com **`blocked by policy`**. Não contornei a recusa. Solicitei ao coordenador a limpeza de `X:/dev-tmp/tomorrow-path/A-1-rev4` e `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/A-1-ia-openai/tmp` por escalation `msg_dfdca1a20812`.

O coordenador confirmou a remoção das duas pastas na mensagem `msg_b702b947aac9`. A conferência independente com `Test-Path` retornou **False para ambas**. A recusa foi resolvida com apoio do coordenador e não restam temporários desta revisão.
