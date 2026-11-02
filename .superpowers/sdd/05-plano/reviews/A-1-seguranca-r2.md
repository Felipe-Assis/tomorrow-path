**Resultado: não aprovado** — HEAD `c0093cc39547f41fce8197e8170ce17750bf998b` — **2 altos, 3 médios, 0 baixos**.

Segunda revisão de segurança, em 02/11/2026, somente leitura do código da worktree A-1. Comparei a primeira revisão, a seção “Correção da revisão” do relatório e o diff `c0093cc^..c0093cc` (13 arquivos), além de conferir o escopo de `main...HEAD`. A suíte direcionada passou com **220 testes**, mas novos casos sintéticos demonstraram identificadores enviados sem máscara e datas/valores removidos. A igualdade entre prévia, transporte e registro funciona; os três recebem a mesma máscara insuficiente.

## Situação dos achados anteriores

| Achado | Resultado da segunda revisão |
|---|---|
| A1 — nomes após colchetes, documento e data | **Resolvido nos casos anteriores e nos novos casos de nomes.** Testei acentos, minúsculas, hífen, apóstrofo reto/curvo e nomes divididos por documento/data. Nenhum fragmento de nome sobreviveu nesses cenários. |
| A2 — e-mail/documento confundido com valor | Os quatro exemplos originais estão corrigidos e cobertos pela suíte. **A classe de problema permanece**, agora demonstrada com chave Pix numérica em R2-2. Há ainda máscara parcial de e-mail com outros separadores em R2-1. |
| A3 — telefone local e C/C | Os três exemplos originais estão corrigidos. **Cobertura ainda insuficiente:** telefone local separado por espaço continua inteiro; contas com dígito X/espaço deixam sufixos. Ver R2-1. |
| A4 / G16 — avaliação antes de ligar | Kit, script e instrução ao dono foram entregues. O coordenador autorizou a adaptação por layout durante esta revisão, em ADR-13 item 10, commit `f251b3a` no principal. A falta de uma execução real agora é pendência explícita do dono, não um novo bloqueio desta entrega. **O kit ainda tem dois problemas concretos**, R2-4 e R2-5. |
| A5 — UUID reprocessado como pessoa | **Resolvido.** UUID resulta exatamente em `[PIX]`; a regressão verifica saída e contagem, sem pessoa fictícia. |

## Achados

### R2-1 — Alto: identificadores fragmentados ainda saem inteiros ou parcialmente mascarados

**Locais:** `core/ai/masking.py:12`, `:18`, `:20`, `:29`, `:30`, `:34`, `:37` e `:56`.

O fallback de número longo aceita pontuação, mas não espaço; CPF sem rótulo só aceita o formato canônico ou 11 dígitos contíguos; telefone local sem DDD só aceita hífen/ponto. Além disso, o reconhecimento de um telefone no meio de um cartão interrompe o reconhecimento do identificador maior. Estar em uma única célula não resolve essas lacunas.

Resultados observados em **célula e cabeçalho**, sempre com HTTP 200 e texto idêntico em prévia, `messages[0].content` do MockTransport e `ai_request.payload_mascarado`:

| Entrada sintética | Saída enviada/gravada |
|---|---|
| `111 222 333 44` | `111 222 333 44` |
| `111.222 333-44` | `[NUMERO] 333-44` |
| `111 222.333 44` | `111 [NUMERO] 44` |
| `111.22 2333.44` | `111.22 2333.44` |
| `11 222.33 30001 44` | `11 222.33 30001 44` |
| `9876 5432.1098 7654` | `9876 [TELEFONE] 7654` |
| `Tel: 98888 7777` | `Tel: 98888 7777` |
| `Tel: 9888 7777` | `Tel: 9888 7777` |
| `referência 123 456` | `referência 123 456` |
| `joao/conta@example.test` | `joao/[EMAIL]` |
| `o'neill@example.test` | `o'[EMAIL]` |
| `Conta: 12345-X` | `[CONTA]-X` |
| `C/C: 12345 6` | `[CONTA] 6` |

Os dois decimais consecutivos, isoladamente, também poderiam ser dois valores legítimos: não recomendo mascarar qualquer par de valores. Os exemplos inequívocos de CPF agrupado e telefone rotulado bastam para o alto; os casos ambíguos mostram por que o contexto do identificador precisa ser considerado. Sufixos de conta e prefixos de e-mail são vazamento parcial, não recuperação do identificador inteiro.

**Correção sugerida:** reconhecer a extensão inteira dos identificadores, inclusive grupos separados por espaços e pontuação mista, antes de fragmentá-los em tokens menores. Usar contexto explícito quando houver ambiguidade; não promover automaticamente cada fragmento decimal a valor. Ampliar o telefone local e os sufixos de conta, e tratar o e-mail inteiro. Adicionar testes de ausência de **cada fragmento**, nos três pontos do percurso, além de controles que preservem dois valores legítimos. Viola o mascaramento do ADR-13 item 4 e G9.

### R2-2 — Alto: o contexto de chave Pix não prevalece sobre um token VALOR

**Locais:** `core/ai/masking.py:22`, `:26`, `:30`, `:40`, `:44` e `:87`.

CPF/CNPJ explicitamente rotulados têm precedência, mas `Chave Pix:` só vira um prefixo. O trecho seguinte recebe a exceção de valor por ter sinal ou ponto decimal; a passagem de pessoa preserva esse token visível. Assim, o identificador sai inteiro apesar do contexto explícito de chave:

| Entrada sintética | Saída enviada/gravada |
|---|---|
| `Chave Pix: +21988887777` | `Chave Pix: +21988887777` |
| `Chave Pix: +11122233344` | `Chave Pix: +11122233344` |
| `Chave Pix: 111222333.44` | `Chave Pix: 111222333.44` |

Os três casos foram confirmados em célula e cabeçalho, prévia → envio 200 → MockTransport → banco. O primeiro exercita o telefone nacional com DDD e sinal; o segundo e terceiro exercitam identificador numérico com sinal/ponto fora do formato canônico. O contraste `Chave Pix CPF: +11122233344` é mascarado corretamente, mostrando a dependência do rótulo CPF extra.

**Correção sugerida:** identificar a chave após o contexto explícito `chave Pix` antes de conceder exceção de valor, sem esconder o valor financeiro da transação. Exigir testes separados para `+12345678901` como valor isolado, que o spec manda preservar, e o mesmo formato após rótulo de identificador. A correção não deve ser simplesmente mascarar todo número longo com sinal. Viola ADR-13 item 4 e G9.

### R2-3 — Médio: os padrões rotulados de CPF/CNPJ consomem a data e o valor seguintes

**Locais:** `core/ai/masking.py:13`, `:14`; adicionalmente `:9` e `:22` para data antes de ponto final.

Os padrões usam `\d+(?:[. -]\d+)*` / `\d+(?:[./ -]\d+)*` sem limitar a quantidade de dígitos do documento. Por começarem no rótulo, capturam também os grupos numéricos seguintes antes de o token DATA/VALOR ter chance de reconhecê-los.

| Entrada sintética | Saída enviada/gravada |
|---|---|
| `CPF: 111.222.333-44 03/10/2026 -14,56` | `[CPF]/[NUMERO] -14,56` |
| `CNPJ: 11.222.333/0001-44 03/10/2026 -14,56` | `[CNPJ] -14,56` |
| `CPF: 11122233344 14,56` | `[CPF],56` |
| `Data: 03/10/2026.` | `Data: [NUMERO]` |

Confirmado nos três pontos, tanto em célula quanto em cabeçalho. O último caso é outro limite da preservação: o ponto final impede DATA e o fallback remove a data completa. Não houve gravação financeira errada neste teste; houve alteração da amostra que o modelo usa para inferir o formato, contrariando o aceite “data e valor intactos”.

**Correção sugerida:** limitar o token rotulado ao documento completo, inclusive na presença de separadores, e preservar os tokens adjacentes. Distinguir pontuação de frase de pontuação interna de identificador. Testar datas e valores **na mesma célula e logo após o documento**; os controles atuais com `R$` ou em outra coluna não expõem esse consumo.

### R2-4 — Médio: a avaliação G16 aprova mapeamentos incapazes de ler as fixtures

**Locais:** `scripts/ai_eval_mapping.py:22`, `:61` e `:132`; `tests/test_ai_eval_mapping.py:42`.

`evaluate_mapping` mede vários campos, mas `evaluation_passed` ignora todos fora dos grupos `data`, `valor` e `sinal`. Campos que determinam quais linhas/colunas serão lidas ficam fora da decisão de aprovação. Alterei apenas cópias em memória dos quatro mapeamentos esperados, sem executar o runner remoto:

| Alteração do mapeamento | Contrato válido | Resultado do aprovador |
|---|---|---|
| `file.delimiter='|'` em todos os CSV, que usam `;` | Sim | `True` / PASSOU |
| `file.sheet='INEXISTENTE'` no XLSX | Sim | `True` / PASSOU |
| `ignore_rows_containing=['02','03','04']` em todos os layouts | Sim | `True` / PASSOU |

O último filtro coincide com as datas de todas as três linhas de cada fixture. Os campos errados aparecem como zero no relatório, mas o resultado final autoriza PASSOU. Coluna de valor correta não basta se o delimitador impede encontrá-la ou se o filtro elimina as linhas. A instrução “confira também os demais campos” não torna suficiente esse critério automático de avaliação.

**Correção sugerida:** incluir na reprovação os campos que afetam leitura, seleção de linhas, datas, valores e sinais. Uma comparação integral das fixtures é a opção simples; se equivalências forem aceitas, verificar que o mapeamento produz as linhas e os centavos esperados pelo leitor local. Adicionar regressões para delimitador, aba e filtro destrutivo. Não fazer inferência real no gate.

### R2-5 — Médio: o kit G16 não cobre posição do cabeçalho nem data nativa do Excel

**Locais:** `tests/fixtures/ai_eval/expected.json:12` (e os outros três `header_row`), `tests/fixtures/ai_eval/README.md:9`, `scripts/ai_eval_mapping.py:67` e `:89`.

Os quatro layouts têm `header_row=0`; todos começam diretamente pelo cabeçalho. O XLSX contém datas como `str`, não `date`/`datetime`: a inspeção por `openpyxl` retornou `['str', 'str', 'int']` para cada linha de dados. Portanto, a cobertura anunciada de XLSX não exercita conversão de data nativa, e nenhum caso verifica metadados antes do cabeçalho. Sinal invertido e débito/crédito **estão** cobertos corretamente.

O coordenador pediu expressamente, na resposta à consulta G16 desta revisão, a conferência desses cenários. `load_sample` ainda usa a resposta esperada para escolher o cabeçalho e remove as linhas anteriores, sem transmitir sua posição na amostra. Só acrescentar uma fixture com `header_row>0` não prova que a sugestão recebe informação suficiente para acertar essa posição.

**Correção sugerida:** acrescentar layout com metadados sintéticos antes do cabeçalho e XLSX com células de data nativas. Definir e testar como a posição do cabeçalho chega ao fluxo avaliado, mantendo os metadados sensíveis fora do envio. Exercitar o carregamento dessas fixtures offline, além das funções de pontuação. A execução real continua a cargo do dono, depois de corrigir o kit e a máscara.

## Evidências e limites

### Suíte entregue pelo autor

Reutilizei `.venv`, sem instalar dependências, sem Docker e sem abrir chave/cofre/banco/arquivo real. Comando na worktree:

```powershell
$env:TEMP='X:/dev-tmp/tomorrow-path/A-1-rev2'
$env:TMP=$env:TEMP
$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/A-1-rev2/pytest -p no:cacheprovider'
$env:PYTHONDONTWRITEBYTECODE='1'
.venv/Scripts/python.exe -m pytest tests/test_ai_eval_mapping.py tests/test_ai_masking.py tests/test_ai_api.py tests/test_ai_client.py tests/test_ai_mapping.py tests/test_money_exports.py -q
```

**220 passed in 126.30s (0:02:06), exit code 0.** Inclui as regressões originais A1–A5, os percursos HTTP do autor, cofre simulado, guardas de rede/Host/prévia, retenção e exportação. O gate completo não foi repetido. Não há tela ou spec e2e novo no diff A-1; não houve navegador/servidor e2e adicional.

### Percurso adicional independente

Executei `X:/dev-tmp/tomorrow-path/A-1-rev2/probe.py` com o Python da worktree e `PYTHONDONTWRITEBYTECODE=1` / `PYTHONIOENCODING=utf-8`. O script usou os routers reais, `LocalOnlyMiddleware(port=8814)`, FastAPI TestClient em `http://127.0.0.1:8814`, SQLite `:memory:` com a migração `ai_requests.sql`, `MemoryKeyring`, `get_env_path=lambda:None`, relógio fixo e `OpenAIClient(transport=httpx.MockTransport(...))`. Nenhum servidor na porta 8814 foi aberto; o loopback foi permitido apenas para a infraestrutura interna do event loop. Conexões/DNS externos foram bloqueados.

Foram **62 casos em duas posições = 124 percursos**. Em cada um: prévia 200 sem transporte, envio confirmado com o hash 200, exatamente uma chamada ao mock e igualdade integral `payload_text == messages[0].content == payload_mascarado`. Extraí o JSON entre `<<<DADOS` e `DADOS>>>` e conferi a célula/cabeçalho exatos, evitando falsos resultados pela presença dos números de controle ou do schema no restante do prompt. O banco continha exatamente 124 registros ao final.

O diagnóstico contou 36 percursos com fragmentos numéricos/textuais esperados ainda presentes e oito com controles de data/valor perdidos. **Esses contadores não são contagens de vulnerabilidades**: incluem casos deliberadamente ambíguos de agência curta e sufixos parciais; a classificação está nos cinco achados acima. O teste confirmou a propagação, não o comportamento de um LLM real.

Resultados positivos adicionais:

- `PIX josé da conceição`, `ted ana-maría d'ávila`, `DOC joão d’água`, `PAG*élise müller`, `transf. luís-antônio o'neill`, nomes após datas/documentos: sem fragmentos pessoais. A entrada foi UTF-8 real, sem substituição de acentos por `?`.
- `PIX José d'Ávila` e `TED josé d'ávila` compartilham `[PESSOA_1]`; uma terceira pessoa recebe `[PESSOA_2]`, com contagem `{'PESSOA': 3}`.
- CNPJ só com espaços ou pontos é removido (às vezes classificado como CARTAO/NUMERO); cartão só com pontos é inteiramente removido (dois TELEFONE). Não classifiquei marcador impreciso como vazamento.
- `Chave Pix: ana-maría+123.45@example.test`, `Pix: o'neill@example.test` e e-mail decimal são removidos. Telefone Pix canônico, com pontos e com grupos de espaços também é removido.
- `Conta: 12345678-9`, `12345-X` sem rótulo e agência `1234-5` são removidos. Telefone com DDD e separadores usuais é removido.
- `02/11`, `02/11/26`, `02/11/2026`, `2026-11-02`, `03/10/2026 -14,56`, `R$ 1.234,56`, `US$ -1,234.56`, `12,34 56,78`, `123456.78` e `+12345678901` isolados permanecem intactos.

Também testei agência `1234` sem rótulo e como célula sob cabeçalho `Agência`: ela permanece visível. Sem rótulo e sem dígito, quatro dígitos isolados são ambíguos e não correspondem à regra explícita de seis dígitos nem ao padrão `0000-0` do spec; não contei isso como bloqueio adicional. O caso com cabeçalho documenta que `mask_cells` não usa contexto de coluna, limitação a considerar antes de ampliar a promessa de cobertura de agência/conta.

### Reprodução mínima, sem I/O remoto

Na raiz da worktree, os casos principais podem ser reproduzidos assim:

```python
from core.ai.masking import mask_text

for text in (
    '111 222 333 44', 'Tel: 98888 7777',
    '9876 5432.1098 7654', 'Chave Pix: +21988887777',
    'CPF: 111.222.333-44 03/10/2026 -14,56',
    'CPF: 11122233344 14,56',
):
    print(repr(text), '=>', repr(mask_text(text)))
```

Reprodução do falso PASSOU da G16, só com cópias em memória:

```python
import json
from copy import deepcopy
from scripts.ai_eval_mapping import FIXTURES, evaluate_mapping, evaluation_passed
from core.ai.import_mapping import validate_mapping

cases = json.loads((FIXTURES / 'expected.json').read_text(encoding='utf-8'))
results = []
for case in cases:
    actual = deepcopy(case['mapping'])
    actual['ignore_rows_containing'] = ['02', '03', '04']
    assert validate_mapping(actual)
    scores = evaluate_mapping(actual, case['mapping'])
    assert scores['ignore_rows_containing'] is False
    results.append(scores)
assert evaluation_passed(results) is True  # deveria reprovar
```

Não invoquei `scripts.ai_eval_mapping.main()`, não usei chave real e não fiz consulta à API da OpenAI. Uma tentativa inicial do script adicional bloqueou também o socketpair local do asyncio e parou antes das requisições; corrigi o bloqueio do harness para permitir loopback, como o `tests/conftest.py` do projeto. A execução relatada acima terminou com exit code 0.

## Encerramento

A alteração por tokens resolve os exemplos exatos anteriores e a opacidade dos marcadores, mas não atende ainda ao mascaramento e à preservação de datas/valores. O kit G16 é uma entrega concreta, com adaptação autorizada, porém precisa reprovar erros que impedem a leitura e cobrir os layouts faltantes. Recomendo corrigir R2-1 a R2-5 e repetir a revisão antes da integração.

Nenhum arquivo de código, índice, branch ou HEAD foi alterado; não fiz commit, merge ou push, conforme o despacho de revisão. A única entrega persistente é este relatório no checkout principal. TodoWrite não está exposto nesta sessão. Ambientes preexistentes foram preservados; limpeza final dos temporários é registrada abaixo.

A conferência final mostrou `git status --porcelain` vazio e HEAD ainda em `c0093cc39547f41fce8197e8170ce17750bf998b`. Docker não foi utilizado. Os temporários próprios ficaram em `X:/dev-tmp/tomorrow-path/A-1-rev2`; `tests/conftest.py` também criou a pasta vazia `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/A-1-ia-openai/tmp`. Após conferir os caminhos absolutos e a ausência de links nas duas pastas, a revisão automática de aprovação bloqueou o comando `Remove-Item` com o motivo `blocked by policy`. Solicitei a limpeza desses dois caminhos ao coordenador por escalation `msg_129941b57f0a`. Na última conferência, ambos ainda existiam (`Test-Path=True`); a limpeza fica pendente do coordenador, conforme a regra para worker cuja remoção foi bloqueada. Não há motivo para reter esses temporários depois da limpeza.
