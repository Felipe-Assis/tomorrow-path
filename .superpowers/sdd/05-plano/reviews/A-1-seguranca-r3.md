**Resultado: não aprovado** — HEAD `04832eeb706936ad4ac4ac6f04ef784683a60ff0` — **3 altos, 1 médio, 0 baixos**.

Terceira revisão de segurança, em 02/11/2026, somente leitura da worktree A-1. Li o spec, as restrições comuns, o ADR-13 (inclusive o item 10 adaptado), as duas revisões anteriores, a seção de correção do relatório e o diff `main...HEAD`, com atenção ao commit `04832ee`. A suíte direcionada passou com **374 testes**, mas os casos novos abaixo ainda permitem envio e registro de identificadores e tokens sem máscara. O kit G16 corrigido passou pela conferência independente do leitor local e do critério de aprovação.

Todos os dados, nomes, endereços e credenciais desta revisão são sintéticos. Não abri `.env`, cofre, banco ou arquivos reais do dono; não listei variáveis de ambiente nem fiz chamada à OpenAI. Somente este relatório é uma entrega persistente.

## Achados

### R3-1 — Alto: separadores Unicode soltos dividem o identificador em valores permitidos

**Locais:** `core/ai/masking.py:72`, `:98` e `:150`.

A união de trechos numéricos aceita apenas espaços e pontuação ASCII `.,-/`. Um hífen Unicode ou um zero-width entre espaços interrompe a união. Os grupos curtos dos dois lados passam individualmente como MONEY, permitindo recuperar o identificador completo. Com rótulo CPF, apenas o primeiro grupo é removido.

Nas entradas abaixo, `\uNNNN` representa o caractere Unicode real usado pelo teste, não seis caracteres literais. Os resultados são iguais em **célula e cabeçalho**, com HTTP 200, na prévia, em `messages[0].content` do MockTransport e em `ai_request.payload_mascarado`:

| Entrada sintética | Saída enviada e registrada |
|---|---|
| `111 \u2011 222 \u2011 333 \u2011 44` | Inteira, sem máscara |
| `111 \u2013 222 \u2013 333 \u2013 44` | Inteira, sem máscara |
| `111 \u2212 222 \u2212 333 \u2212 44` | Inteira, sem máscara |
| `111 \u200b 222 \u200b 333 \u200b 44` | Inteira, sem máscara |
| `CPF: 111 \u2013 222 \u2013 333 \u2013 44` | `CPF: [NUMERO] \u2013 222 \u2013 333 \u2013 44` |

U+2011 é hífen não separável; U+2013, meia-risca; U+2212, sinal de menos; U+200B, espaço de largura zero. O contraste é relevante: os mesmos dígitos separados somente por espaço fino U+2009 ou NBSP U+00A0 são removidos; hífen/zero-width colado aos dígitos também resulta em `[NUMERO]`. A falha depende da quebra do trecho por pontuação isolada, não da ausência de reconhecimento de dígitos Unicode.

**Impacto:** viola ADR-13 item 4 e G9. A prévia/hash confirma um texto que ainda contém o identificador; o registro conserva esse mesmo texto por até 90 dias.

**Correção sugerida:** reconhecer os equivalentes Unicode de separadores e caracteres invisíveis antes de decidir que os grupos são valores independentes. Usar uma representação normalizada para reconhecimento, preservando os literais financeiros autorizados na saída. Acrescentar regressões com cada fragmento proibido, em cabeçalho/célula e nas três fronteiras, mantendo os controles de valores separados com sinal/moeda.

### R3-2 — Alto: prefixos e rótulos em Unicode decomposto deixam nome e agência visíveis

**Locais:** `core/ai/masking.py:106`, `:107`, `:109` e `:136`.

O reconhecimento usa `casefold()`, sem normalização Unicode. A expressão de palavras separa o acento combinante da letra. Assim, `transferência` e `agência` em NFC são reconhecidas, mas o mesmo texto visual em NFD vira várias WORD/PUNCT. O prefixo de pessoa deixa de existir; o rótulo de agência deixa de proteger um número curto. Um zero-width dentro de `pix` produz o mesmo tipo de escape do nome.

| Entrada sintética, com escapes indicando caracteres reais | Saída enviada e registrada |
|---|---|
| `transfere\u0302ncia amélia çorrea` | Inteira, incluindo o nome |
| `age\u0302ncia: 4321` | Inteira, incluindo a agência |
| `pi\u200bx amélia çorrea` | Inteira, incluindo o nome |

Confirmado nos mesmos **seis percursos HTTP** de cabeçalho/célula, com igualdade entre prévia, transporte e banco. O primeiro caso é uma representação Unicode válida da mesma palavra portuguesa, não uma grafia diferente. A investigação mostrou os tokens `WORD('transfere'), PUNCT(U+0302), WORD('ncia')`; aplicar apenas `unicodedata.normalize('NFC', entrada)` antes de chamar a função já muda a saída para `transferência [PESSOA]`. O mesmo controle transforma `age\u0302ncia: 4321` em `agência: [NUMERO]`. Não alterei a implementação.

Os controles `pix amélia çorrea`, `pag* amélia çorrea` e `transferência amélia çorrea` em NFC foram mascarados corretamente, inclusive com prefixos minúsculos.

**Impacto:** nomes e agência saem do PC sem a máscara exigida pelo ADR-13 item 4/G9.

**Correção sugerida:** normalizar a forma Unicode para comparar prefixos/rótulos e definir como caracteres de formatação invisíveis participam dessa comparação. Não remover acentos indiscriminadamente do conteúdo financeiro. Testar pares NFC/NFD equivalentes e prefixos com zero-width, além dos controles existentes de palavras que apenas contêm `pix`.

### R3-3 — Alto: URL com token alfabético atravessa a lista de permissão inteira

**Locais:** `core/ai/masking.py:80`, `:100` e `:106`; propagação em `core/ai/import_mapping.py:65`.

Um token sem dígitos nem `@` cai na decomposição genérica de palavras/pontuação. A função remonta todas essas partes, preservando URLs com credenciais em query ou caminho. A presença de pelo menos um dígito muda o tratamento para NUMERO, portanto o comportamento de segurança depende do alfabeto do token.

| Entrada sintética | Saída enviada e registrada |
|---|---|
| `https://banco.example.test/extrato?token=segredoSinteticoAlfa` | URL inteira, com o token |
| `https://banco.example.test/recibo/segredoSinteticoAlfa` | URL inteira, com o trecho de acesso |
| `https://banco.example.test/extrato?token=abc123def` | `[NUMERO]` |

Os três casos foram exercitados em cabeçalho e célula. Os dois primeiros deram HTTP 200 e preservaram a URL/token integralmente na prévia, no corpo enviado pelo MockTransport e no banco. O último é o controle positivo. Não houve navegação nem acesso a esses endereços; `.test` e os tokens são sintéticos.

**Impacto:** uma descrição ou cabeçalho que contenha um link autenticado de recibo/extrato transmite a credencial de acesso e a conserva no registro local. Não é vazamento da chave OpenAI configurada no cofre, que passou nas verificações abaixo; é outro segredo presente na amostra.

**Correção sugerida:** tratar a URL completa como um trecho sensível antes de permitir palavras/pontuação, sem depender de dígitos no token. Mascarar também credenciais no caminho, não apenas o parâmetro chamado `token`, e cobrir os três pontos do percurso com URLs sintéticas alfabéticas e alfanuméricas.

### R3-4 — Médio: pontuação de frase ainda elimina datas e valores legítimos

**Locais:** `core/ai/masking.py:94`, `:98` e `:100`.

O caso especial de data só retira ponto final antes de testar o calendário; vírgula e ponto e vírgula tornam a data inteira NUMERO. Valores não têm nem esse tratamento para ponto final. A perda ocorre antes de montar a amostra enviada:

| Entrada sintética | Saída enviada e registrada |
|---|---|
| `Data: 02/11/2026,` | `Data: [NUMERO]` |
| `Data: 02/11/2026;` | `Data: [NUMERO]` |
| `Valor: R$ -12,34.` | `Valor: [NUMERO]` |
| `Valor: R$ -12,34;` | `Valor: [NUMERO]` |

Confirmado em **oito percursos**, em cabeçalho/célula e nas três fronteiras. `Data: 02/11/2026.` continua preservado, assim como datas e valores sem pontuação de frase. Não observei gravação financeira errada; o defeito é retirar da amostra uma data/valor que o aceite manda conservar, prejudicando a inferência de formato em descrições textuais.

**Correção sugerida:** distinguir pontuação externa de frase da pontuação interna do token financeiro antes da classificação, preservando a data/valor e sua pontuação. Manter os controles que impedem promover identificadores ou decimais malformados a valores permitidos.

## Conferência das correções anteriores e demais requisitos

| Ponto | Resultado nesta rodada |
|---|---|
| R2-1/R2-2, formatos anteriores e contexto Pix | Regressões anteriores passaram. A lista de permissão remove os formatos conhecidos; as novas lacunas são R3-1 a R3-3. |
| R2-3, CPF/CNPJ consumindo data/valor | Os casos anteriores estão corrigidos. `CPF: 11122233344 R$ 12,34` conserva o valor; o limite novo de pontuação está em R3-4. |
| R2-4, falso PASSOU G16 | Corrigido nos cenários revisados: aprovação exige `data`, `valor`, `sinal` e `leitura=True`; esta última compara todas as linhas, datas, descrições e centavos produzidos por `read_tabular`. |
| R2-5, metadados e Excel nativo | Corrigido: cinco layouts, CSV com `header_row=2` e XLSX com datas nativas; a amostra informa `native_date_columns=[0]`. A inspeção escolhe o cabeçalho sem consultar o esperado e não envia os metadados anteriores. |
| Cofre e import-env | Conforme nos caminhos testados: serviço `tomorrowpath`, entrada `openai.api_key`, keyring em memória; importação só da entrada OpenAI. Outra entrada com bytes UTF-8 inválidos foi ignorada e outra credencial sintética não foi ao cofre. Cofre preenchido responde `409 ia_chave_existe`; a suíte cobre ausência, modo empacotado e erros do cofre. |
| Chave em resposta/log/banco/exportação | Nenhuma chave configurada encontrada em respostas, captura DEBUG ou dump SQL do harness. A suíte passou também na busca em exportações CSV/XLSX e na sanitização de validação/exceções. Exportação e listagem excluem `payload_mascarado`. |
| Prévia, hash e confirmação única | Conforme: prévia não chama o transporte; send exige hash igual ao payload reconstruído e existente no cache local, vinculado ao modelo/revisão. A suíte cobre ausência, hash diferente, sem prévia, mudanças de amostra/ajustes, repetição, IA desligada e falta de chave, sem transporte. |
| Somente PC e CSRF | Conforme: os routers usam `pc_only`; middleware confere Host/porta e a entrada móvel. Tentativas adicionais por Host móvel, sufixo de Host, Origin externo e ausência de `X-TomorrowPath` foram recusadas antes do transporte. Não houve servidor real na porta 8814. |
| Cliente remoto | Destino fixo `https://api.openai.com/v1/chat/completions`, `trust_env=False`, `follow_redirects=False`, timeout 20 s, `store=False`. Testes de redirect, erros e contrato passaram; nenhuma chamada real. |
| Registro e retenção | Hash, texto exato, linhas, tokens, custo e resultado conferidos. Retenção no startup/listagem e exportação passaram na suíte. R3-1 a R3-3 fazem esse mecanismo correto conservar conteúdo que deveria ter sido removido. |

### G16 independente

Além dos testes entregues, apliquei cada mapeamento esperado aos cinco arquivos sintéticos usando `evaluate_fixture`, que chama o leitor real: **5/5 aprovados**. Fiz **35 mutações adicionais**, todas reprovadas pelo aprovador: delimitador errado nos quatro CSV; aba inexistente no XLSX; filtro destrutivo, cabeçalho deslocado, sinal errado e alteração do resultado esperado em linha, centavo ou data, nos cinco layouts.

O filtro destrutivo foi construído com as descrições das próprias fixtures, pois o leitor aplica `ignore_rows_containing` à descrição (`core/imports/tabular.py:573`). Uma primeira tentativa do harness usou fragmentos de data, que não removiam linhas; corrigi essa premissa e repeti a execução, com exit code 0. Um filtro sem efeito pode ser aceito pela leitura equivalente, o que não constitui falso PASSOU.

Conferi `metadados.csv`: cabeçalho 2, três linhas, sem os metadados de cliente na amostra; `planilha.xlsx`: coluna nativa `[0]`, primeira data da amostra `2026-11-02`. A suíte também verifica o tipo `datetime` no XLSX e a propagação desses campos por prévia/transporte/banco. O item 10 do ADR-13 mantém a **avaliação com chave real a cargo do dono antes de ligar**. Não a executei nem atribuo aos mocks evidência de qualidade de um modelo real; não há novo bloqueio G16 nesta entrega do kit.

## Evidências executadas

### Suíte direcionada

Reutilizei o `.venv` existente, sem instalar dependências ou rodar Docker. Comando na raiz da worktree:

```powershell
$env:TEMP='X:/dev-tmp/tomorrow-path/A-1-rev3'
$env:TMP=$env:TEMP
$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/A-1-rev3/pytest -p no:cacheprovider'
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONIOENCODING='utf-8'
.venv/Scripts/python.exe -m pytest tests/test_ai_api.py tests/test_ai_client.py tests/test_ai_mapping.py tests/test_ai_masking.py tests/test_ai_eval_mapping.py tests/test_money_exports.py -q
```

**374 passed in 147.13s (0:02:27), exit code 0.** Não repeti o gate completo, conforme o roteiro. O diff A-1 não acrescenta tela ou spec e2e; por isso não iniciei navegador/servidor e2e.

### Percurso independente

Executei `.venv/Scripts/python.exe X:/dev-tmp/tomorrow-path/A-1-rev3/probe.py`, com o mesmo TEMP/TMP, bytecode desligado e saída UTF-8. O script temporário usou FastAPI TestClient em `http://127.0.0.1:8814`, os dois routers reais, `LocalOnlyMiddleware(port=8814)`, handlers reais de erro, SQLite `:memory:` com `ai_requests.sql`, `MemoryKeyring`, caminho `.env` sintético injetado e relógio fixo. O cliente real recebeu `httpx.MockTransport`; conexões/DNS externos foram bloqueados, permitindo somente o loopback necessário ao event loop.

Resultado final, exit code 0:

```text
39 casos x 2 posições = 78 percursos HTTP
78 envios 200, 78 chamadas ao MockTransport, 78 registros ai_request
Em todos: payload_text == messages[0].content == payload_mascarado
Em todos: hash da prévia == hash no registro
G16: 5 layouts aprovados e 35 mutações reprovadas
Guardas adicionais: 409 para hash ausente/diferente e IA desligada;
403 para Host móvel, Origin externo e falta de cabeçalho CSRF;
400 para sufixo malicioso de Host; nenhuma dessas tentativas chamou o mock
```

Extraí a célula/cabeçalho do JSON entre `<<<DADOS` e `DADOS>>>`, evitando confundir os números do schema ou de outras colunas com o identificador testado. Nos 78 percursos, as colunas de controle `02/11/2026` e `-12,34` ficaram intactas. A estabilidade dos pseudônimos e a opacidade dos marcadores também têm regressões verdes na suíte entregue.

Controles novos que passaram: dígitos fullwidth e arábicos-índicos removidos; espaço fino/NBSP entre grupos numéricos removidos; hífen Unicode e zero-width colados aos dígitos removidos; nomes após prefixos minúsculos/NFC mascarados; e-mail `cliente+tag@pessoas.sub.example.test` inteiramente `[EMAIL]`; números em notação científica inteiramente `[NUMERO]`; datas curtas/BR/ISO e valores BRL/USD preservados, inclusive NBSP/espaço fino entre moeda e número. Valores com espaço de milhar, como `R$ 1\u00a0234,56`, foram mascarados; não os classifiquei como defeito adicional porque o leitor tabular atual também não aceita esse formato. Não usei notação científica como prova de perda de valor aceito pelo leitor.

### Reprodução mínima dos achados

O trecho abaixo usa somente escapes ASCII no código-fonte para evitar conversão de acentos pelo pipeline do PowerShell; o Python cria os caracteres Unicode reais:

```python
from core.ai.masking import mask_text

for text in (
    '111 \u2011 222 \u2011 333 \u2011 44',
    'CPF: 111 \u2013 222 \u2013 333 \u2013 44',
    '111 \u200b 222 \u200b 333 \u200b 44',
    'transfere\u0302ncia am\u00e9lia \u00e7orrea',
    'age\u0302ncia: 4321',
    'pi\u200bx am\u00e9lia \u00e7orrea',
    'https://banco.example.test/extrato?token=segredoSinteticoAlfa',
    'Data: 02/11/2026,',
    'Valor: R$ -12,34.',
):
    print(ascii(text), '=>', ascii(mask_text(text)))
```

## Encerramento e limpeza

A worktree A-1 permaneceu com `git status --porcelain` vazio e HEAD revisado intacto. Não alterei código, índice, branch ou HEAD, nem fiz commit, merge ou push, conforme o despacho de revisão. Alterações simultâneas de outros workers no checkout principal foram preservadas. TodoWrite não está exposto nesta sessão; acompanhei as três etapas com estados sequenciais e checkpoints do Orca.

Recomendo corrigir R3-1 a R3-4 com regressões antes da integração. A execução real do kit G16 permanece com o dono, depois das correções e da aprovação de segurança.

Docker não foi usado, nenhuma dependência foi instalada e nenhum servidor foi iniciado; os ambientes preexistentes foram preservados. A conferência final não encontrou listener na porta 8814. Os temporários próprios ficaram em `X:/dev-tmp/tomorrow-path/A-1-rev3`; o `tests/conftest.py` também criou o `tmp` vazio da worktree.

Conferi os caminhos absolutos, a ausência de reparse point na raiz, os 31 links do pytest apontando somente para dentro da pasta desta tarefa e o `tmp` vazio. A revisão automática rejeitou o comando nativo `Remove-Item` com **`blocked by policy`**, antes da execução; não contornei a recusa. Solicitei ao coordenador a remoção de `X:/dev-tmp/tomorrow-path/A-1-rev3` e `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/A-1-ia-openai/tmp` por escalation `msg_a233e7d69837`.

O coordenador confirmou a remoção das duas pastas na mensagem `msg_d9405cf0002d`. Conferi em seguida com `Test-Path`: **False para ambas**. A recusa foi resolvida com apoio do coordenador e não restam temporários desta revisão.
