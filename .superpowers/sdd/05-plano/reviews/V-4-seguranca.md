# V-4 — revisão de segurança

**Parecer: não aprovado.** Critical: **0**; important: **2**; minor: **0**.

Revisão concluída em 28/10/2026 no HEAD `5c436a7943736df814ab550cfb2864123bbc6a64`, diff `81b1dec..HEAD`, desconsiderando merges de main. Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-4-mcp`.

## Important

### I1 — A ficha semanal expõe identificadores presentes no nome do cartão

- **Local introduzido:** `core/reviews/sheets.py:40`, dentro da projeção de `week_sheet` iniciada na linha 22.
- **Caminho:** a projeção inclui `upcoming` inteiro. `app/services/rituals/week.py:178` monta seu `name` com `account['name']`, sem mascarar. A resposta de `ficha_da_semana` envia esse texto em `structuredContent`.
- **Cenário confirmado:** conta sintética de cartão chamada `Cartao sintetico 9876`, fechamento dia 24 e vencimento dia 1; MCP ligado; chamada `ficha_da_semana({"inicio":"2026-10-19"})`. A resposta é bem-sucedida e contém `upcoming[0].name = "Fatura do Cartao sintetico 9876"`, com vencimento `2026-11-01`. Não depende de SQL livre nem de acesso ao cofre: basta a conta ter sido nomeada com um identificador, como os últimos dígitos usados para distinguir cartões.
- **Impacto:** um número que a fronteira deve remover é enviado ao Claude. Contraria `04` §5.5 (número de conta/cartão) e `R09` §3.3 (sequências de quatro ou mais dígitos). O relatório do implementador afirma ausência de contas e identificadores, mas essa projeção conserva o nome da conta.
- **Correção sugerida:** projetar os vencimentos explicitamente na ficha MCP e usar um rótulo genérico para faturas, sem copiar `account.name`. Aplicar a política de remoção de identificadores aos textos livres que precisarem permanecer. Acrescentar regressão pela chamada MCP com conta sintética contendo quatro dígitos e número completo fictício, verificando a resposta serializada inteira e preservando datas/totais.

### I2 — Quebra de linha faz o mascaramento de pessoa falhar

- **Local:** `mcp_server/privacy.py:10`; a normalização de espaços ocorre somente em `mcp_server/privacy.py:14`.
- **Caminho:** a expressão dos prefixos `PAG*`, `PIX ` e `TED ` usa `.*$` sem corresponder a quebras de linha. Se houver uma quebra dentro do nome, a substituição não encontra o trecho. O `split()` final remove a quebra depois disso, devolvendo o nome íntegro.
- **Cenário confirmado ponta a ponta:** lançamento sintético com `description_original = "PIX PESSOA\nSINTETICA"`; chamada `lancamentos({"mes":"2026-10"})`. Resultado bem-sucedido: `descricao = "PIX PESSOA SINTETICA"`. Os mesmos casos com `PAG*PESSOA\nSINTETICA` e `TED PESSOA\nSINTETICA` também conservam o nome. A entrada equivalente de uma linha resulta corretamente em `PIX [PESSOA]`.
- **Impacto:** descrições importadas com quebra de linha enviam nomes de pessoas sem mascaramento, contrariando `R09` §3.3, passo 4, e G9. O contrato de importação não proíbe a quebra interna (`core/imports/normalized.py:47` só recusa descrição vazia).
- **Correção sugerida:** normalizar espaços e quebras de linha antes das expressões de mascaramento, ou fazer a expressão consumir o restante da descrição incluindo quebras. Cobrir LF/CRLF nos três prefixos com IDs curtos e uma regressão de `tools/call`; conferir que o nome sintético não aparece em nenhum campo da resposta.

## Evidência independente

A suíte existente passou: **21 passed in 21.20s**, saída 0. Foi reutilizado o Python da `.venv`, sem instalar dependências, com `PYTHONDONTWRITEBYTECODE=1`, `-B`, cache do pytest desligado e banco/arquivos em `TemporaryDirectory` fora da worktree. Invocação equivalente executada via stdin:

```python
import tempfile
import pytest
with tempfile.TemporaryDirectory(prefix='tp-v4-security-') as directory:
    code = pytest.main([
        'tests/mcp', '-q', '--tb=short', '-p', 'no:cacheprovider',
        '--basetemp=' + directory + '/tests',
    ])
raise SystemExit(code)
```

Depois da suíte, executei uma reprodução em memória de script, com banco SQLite sintético criado por `init_db`, chamadas pelo `mcp.Client`, opt-in explícito e bloqueio de sockets/DNS instalado após criar o loop do asyncio. A reprodução confirmou as duas saídas descritas acima; todos os bancos e logs descartáveis foram removidos pelo contexto `TemporaryDirectory`. Nenhum teste ou arquivo de código foi acrescentado à worktree.

Os 21 testes existentes não cobrem o nome do cartão em `upcoming` nem quebras de linha nas descrições. A passagem da suíte não invalida as duas reproduções.

## Controles conferidos

- Opt-in começa desligado na migração e é consultado em cada chamada; atualização passa pelo endpoint existente de Ajustes, com controle de revisão e middleware de borda.
- Conexão usa `mode=ro`, `query_only=ON` e `foreign_keys=ON`; teste de escrita recusada passou. Não há ferramenta de escrita, SQL livre ou leitura arbitrária de arquivos.
- Treze ferramentas, prompts previstos e snapshot de `tools/list` presentes; transporte de entrada usa stdio.
- Processo limpo sem `keyring` no grafo de imports e consultas com sockets bloqueados: teste passou. O import transitivo de `httpx` segue a autorização registrada no relatório do implementador; não foi tratado como achado novo.
- Registro de chamadas contém metadados permitidos, sem resultados ou filtros textuais; falha de gravação recusa a resposta. Testes de log, validação segura e falha de auditoria passaram.
- Retenção limita-se aos arquivos mensais MCP antigos no diretório previsto; código não percorre subdiretórios nem remove links simbólicos.
- Nenhum segredo ou dado real identificado no diff examinado. Não foram abertos `.env`, Extratos, banco real, cofre real, logs reais do MCP ou pasta do Gadgetbridge; nenhuma variável de ambiente foi listada.
- Arquivos alterados compatíveis com o brief e auxiliares autorizados. As mudanças em modelo/serviço de Ajustes e a limpeza em `app/main.py` constam como autorizações do coordenador no relatório do implementador.

## Fontes e limites

Lidos: brief `specs/V-4.md`; Global Constraints; contrato, inclusive “Se você for revisor”; Task 4, Global Constraints e Review Focus do plano de orquestração; linha V-4 e mapa MCP do plano 05; `04` §5.1–5.8; `07` R5, §§1, 2, 5.1, 5.2, 5.4 e 6; `R09` §§2.3, 3.3, 3.5 e guardrails; brief de produto F-44/Fora do escopo; decisões 10, 36, 37 e 39; relatório do implementador `reports/V-4.md`.

A skill chamada `security-review` não estava disponível no catálogo nem na busca local; foi aplicado o foco solicitado e o contrato de revisão do projeto. Skills de orquestração foram usadas para a comunicação supervisionada. TodoWrite não está disponível nesta sessão; etapas concluídas: leitura de fontes, inspeção de código, validação e redação deste parecer.

Não rodei o gate completo nem revisão visual; a evidência de gate do implementador continua sendo a do relatório dele. Não fiz pesquisa de CVEs/dependências externas. Docker não foi usado. `git status --porcelain=v1` permaneceu vazio após as verificações; índice, HEAD e branches não foram alterados.

Falta corrigir I1 e I2, acrescentar as regressões indicadas e executar as verificações de entrega exigidas pelo coordenador. Único arquivo produzido pelo revisor: este relatório, fora da worktree.
