**Resultado: não aprovado** — HEAD `1b5eaf220f15ebbbb9e7ef986e43823009a69395` — 2 altos, 0 médios, 0 baixos.

# I-1 — revisão do leitor tabular

Revisão somente leitura contra o spec I-1, as restrições da rodada e `docs/contracts/import-mapping-v1.schema.json`. Nenhum código, índice, branch ou HEAD foi alterado. O único artefato escrito no checkout principal é este relatório.

## Achados

### 1. Alto — separador de milhar na parte fracionária vira dinheiro válido

**Local:** `core/imports/tabular.py:428` e `core/imports/tabular.py:431`.

A validação do agrupamento examina apenas a parte anterior ao separador decimal. Depois, `text.replace(thousands, "")` remove o separador de milhar da string inteira, inclusive da parte fracionária. Isso aceita números malformados sem pedir correção e permite confirmar um valor que o arquivo não expressa de forma válida.

Reprodução com CSV sintético `Data;Descricao;Valor`, linha `01/10/2026;Sintetico;<valor>`, mapeamento padrão de `tests.test_tabular.mapping()` com `columns.description=["Descricao"]`:

| Decimal configurado | Célula | Resultado observado |
|---|---|---|
| vírgula | `1.234,5.6` | 123456 centavos |
| ponto | `1,234.5,6` | 123456 centavos |
| vírgula | `1.234,00.000` | 123400 centavos |

Esperado: `TabularError("linhas_invalidas", [2])`, sem documento parcial. O spec exige que linha inválida derrube todo o arquivo e que layout desconhecido nunca seja lido errado.

**Correção sugerida:** validar a gramática completa antes de remover agrupadores: sinal opcional, parte inteira simples ou agrupada corretamente, separador decimal opcional único e fração sem agrupadores. Preservar a recusa de fração não exata de centavo. Acrescentar regressões dos dois decimais e um arquivo misto com linhas boas antes/depois da inválida, incluindo o bloqueio do commit no pipeline.

### 2. Alto — warning do openpyxl expõe conteúdo de célula em stderr

**Local:** `core/imports/tabular.py:363` e `core/imports/tabular.py:375`.

A sanitização de exceções não cobre os warnings emitidos durante a leitura lazy de XLSX. Uma célula numérica formatada como data com serial fora do intervalo gera um `UserWarning` que inclui seu valor literal. Por padrão o Python imprime esse warning em stderr, que pode integrar a saída/log do servidor. O teste atual de privacidade cobre erro de CSV e `caplog`, não esse canal.

Reprodução inteiramente em memória:

```python
import io
import warnings
from openpyxl import Workbook
from core.imports.tabular import inspect

book = Workbook()
sheet = book.active
sheet.append(["Data", "Descricao", "Valor"])
sheet.append([999999999, "Sintetico", -38])
sheet["A2"].number_format = "yyyy-mm-dd"
output = io.BytesIO()
book.save(output)
book.close()
with warnings.catch_warnings(record=True) as emitted:
    warnings.simplefilter("always")
    inspect(output.getvalue())
    assert any("999999999" in str(item.message) for item in emitted)
```

Resultado observado: `Cell A2 is marked as a date but the serial value 999999999 is outside the limits for dates. The cell will be treated as an error.` O número é sintético. O vazamento ocorre já na inspeção, antes de validar a linha ou retornar um código seguro.

**Correção sugerida:** conter os warnings da biblioteca no carregamento e em toda a iteração lazy, sem reemitir texto de célula; converter a condição em erro seguro quando necessário. Acrescentar teste de inspeção e leitura que capture warnings/stderr além de logs, exercitando XLSX com valor inválido formatado como data. Evitar uma mudança global que silencie warnings de outras partes do servidor.

## Evidências e cobertura

Comando executado no worktree, reaproveitando o ambiente existente, sem instalação de dependências:

```powershell
$env:VIRTUAL_ENV=$null
$env:TEMP='X:/dev-tmp/tomorrow-path/I-1-rev'
$env:TMP=$env:TEMP
$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/I-1-rev/pytest'
$env:PYTHONDONTWRITEBYTECODE='1'
.venv/Scripts/python.exe -B -m pytest tests/test_tabular.py tests/test_import_profiles.py tests/test_imports_service.py tests/test_money_links_api.py -q -p no:cacheprovider
```

Resultado: **112 passed in 117.69s**. Inclui as sete fixtures, igualdade do schema embarcado com o contrato, rejeição 422, perfil obrigatório, revisão/409 e nova prévia com sinal invertido, categorias e precedência sobre regra, commit/undo, migração/FK, limites de zip/linhas/colunas e privacidade de erros CSV.

Foram executadas ainda **14 verificações sintéticas adicionais aprovadas**, por Python via stdin, sem criar arquivos de teste no worktree:

- Detecção/leitura com `;`, vírgula, tab e `|`.
- `03/04/2026` respeita os formatos explícitos dd/mm e mm/dd.
- Cabeçalhos com espaços nas pontas funcionam; coluna `Valor` repetida retorna `coluna_ausente`.
- XLSX com célula de data real e calendário 1904 mantém `2026-10-01`; célula numérica 1234.56 mantém 123456 centavos com ambos os decimais configurados. Os testes do WP também cobrem serial numérico 1900/1904.
- Débito e crédito sem sinal produzem -3800/+3800; débito negativo é recusado.
- Uma linha `(38,00)` entre duas linhas válidas derruba o documento com `linhas_invalidas`, linha 3.

Sondagem monetária adicional: `1.234` com decimal vírgula dá 123400; com decimal ponto é recusado por fração de centavo; `-0,00` dá zero; `(38,00)` é recusado com linha 2; `R$ 1.234,56` dá 123456. A recusa de parênteses é segura: o contrato não exige esse formato e não houve leitura com sinal errado. As três entradas malformadas aceitas constam do achado 1.

Não há spec e2e novo neste WP backend. A única alteração em `frontend/e2e/mes.spec.ts` é a inicialização de `uncategorized_count` no mock, autorizada expressamente no relatório do autor. Não repeti o gate completo nem os e2e existentes, conforme o roteiro de revisão limitado aos testes novos/do WP.

## Escopo e conclusão

Conferidos `git diff main...HEAD`, arquivos centrais do leitor e pipeline, schema, migração, modelos/rotas e testes. As mudanças em dependências e no mock e2e têm autorização registrada no relatório do autor. Nenhuma mudança indevida de contrato encontrada. `git status --porcelain` permaneceu vazio no worktree após os testes.

A revisão está concluída; a implementação precisa corrigir os dois achados altos e ser revisada novamente. TodoWrite não está disponível neste harness; as etapas de leitura, testes adversariais e consolidação foram concluídas nesta ordem. Não houve uso de Docker, rede externa, dados reais, `.env` ou cofre real.

**Limpeza pendente:** a revisão automática de aprovação rejeitou o comando de remoção de `X:/dev-tmp/tomorrow-path/I-1-rev` com `blocked by policy`, apesar da conferência do caminho absoluto. Nenhum mecanismo alternativo foi usado. Os bancos sintéticos encerrados dessa revisão permanecem nesse caminho para limpeza pelo coordenador; não são evidência necessária após este relatório. Os recursos preexistentes do autor foram preservados.
