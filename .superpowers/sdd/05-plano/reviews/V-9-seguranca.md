# V-9 — Revisão de segurança

Resultado: **não aprovado**. Critical: **0**. Important: **1**. Minor: **0**.

Revisado em 28/10/2026, HEAD `7c448649ce372c22105e7a85cda76fec7ae46b73`, diff `81b1dec..HEAD`. Revisão somente de leitura da worktree, do índice e das branches; este relatório é o único arquivo produzido.

## Important

### I-1 — A proteção de logs não cobre o httpcore e permite registrar as chaves

**Local:** `core/integrations/alpha_vantage.py:24` (filtro instalado apenas em `httpx`), `core/integrations/tiingo.py:54` (chave diretamente no cabeçalho) e `app/routers/quotes.py:26` (entrada aceita espaços finais e controles).

**Cenário reproduzido:** a pessoa cola a chave Tiingo com um espaço no fim e a salva. O endpoint aceita a entrada (200); ao atualizar cotações com logging DEBUG, o serializador HTTP rejeita o cabeçalho e o logger `httpcore.http11` registra `send_request_headers.failed` com a representação completa de `Authorization`, incluindo a chave. O tratamento que converte a exceção em `QuoteError` ocorre depois desse log. Também reproduzi a exposição com uma quebra de linha na entrada da API.

**Segundo cenário da mesma lacuna:** uma resposta 302 da Alpha Vantage com `Location` contendo a URL da consulta e seu `apikey` registra a chave em `httpcore.http11`, evento `receive_response_headers.complete`. A implementação corretamente não segue o redirect, mas o registro dos cabeçalhos acontece antes da recusa. Esse cenário foi simulado, não observado contra o provedor real.

**Impacto:** uma chave que deveria existir só no cofre e na memória passa a integrar logs de diagnóstico. Viola GC §3–§4, integrações §0.1 e Review Focus 2. A classificação important considera que a exposição depende de DEBUG; não encontrei evidência de vazamento no caminho normal em INFO nem de uso de chave real.

**Evidência:** execução inteiramente em memória, usando `httpx.HTTPTransport` com `httpcore.ConnectionPool(network_backend=MockBackend(...))`. Assim são exercitados o serializador HTTP e os logs reais do httpcore, sem abrir sockets ou usar o cofre. O filtro da Alpha Vantage estava carregado nos três casos. A saída abaixo substitui o marcador sintético:

```text
tiingo-trailing-space input_accepted= True secret_in_log= True
send_request_headers.failed exception=LocalProtocolError(LocalProtocolError("Illegal header value b'Token [SYNTHETIC-REDACTED] '"))
tiingo-newline input_accepted= True secret_in_log= True
alpha-redirect input_accepted= True secret_in_log= True
receive_response_headers.complete return_value=(b'HTTP/1.1', 302, b'Found', [(b'Location', b'https://www.alphavantage.co/query?apikey=[SYNTHETIC-REDACTED]'), (b'Content-Length', b'0')])
```

**Correção sugerida:** rejeitar ou normalizar whitespace da chave antes de salvá-la e antes de criar o cabeçalho Tiingo; impedir que logs internos de transporte emitam cabeçalhos, URLs com segredo ou exceções que contenham a chave, inclusive nos loggers filhos de `httpcore`. Validar a solução com os dois cenários acima em DEBUG. O teste precisa percorrer a camada de protocolo com transporte inteiramente simulado: `httpx.MockTransport` sozinho desvia dessa camada e não captura essa regressão. Os testes atuais `tests/test_quotes.py:226` e `tests/test_quotes.py:244` explicam por que o caso não apareceu no gate.

## Verificações realizadas

- Lidos o brief V-9, Task 6, Global Constraints e Review Focus do plano de orquestração, linha V-9 e mapa §1.1, relatório do implementador e seção de revisores do contrato. Conferidas as fontes citadas: R12 §2, §3.3, §8.3, §8.5; ADR-11 itens 6 e 8; integrações §0.1–§0.4; GC §4; dados-do-dia nas seções de Investimentos e integrações; F-62, decisão 31 e R15 §10.4.
- Arquivos do diff compatíveis com o escopo e com as autorizações registradas no relatório. Nenhuma dependência nova. Nenhuma chave real ou dado privado identificado no diff examinado; fixtures declaradas sintéticas.
- Segredos persistidos exclusivamente via `Secrets`/keyring; SQLite guarda configuração sem chave e tentativas por dia. Exportação completa não consulta o cofre; os testes exercitam os dois segredos no CSV descompactado. Remoção de chave preserva cotações.
- APIs devolvem apenas indicadores de configuração. Falhas de cofre e validação têm mensagens fixas. `SecretStr` protege a representação do modelo, mas não corrige I-1 quando a chave vira cabeçalho HTTP.
- Destinos fixos HTTPS; métodos externos somente GET; símbolos limitados por regex; redirects recusados; clientes de produção com `trust_env=False`; nenhuma operação de negociação ou escrita remota.
- Rotas novas passam pelo middleware local existente; GET não grava chave nem solicita atualização externa. Testes adicionais com banco temporário e cofre em memória: sem cabeçalho → 403; Origin externo → 403; Host externo → 400; corpo inválido → 422 sem eco; chave com espaço final → 200 sem eco. Este último confirma a entrada do cenário I-1.
- Interface usa o cliente local comum, campo password e limpa o campo após sucesso. Não adiciona persistência da chave em storage do navegador. MCP não está implementado neste HEAD, portanto a condição do teste MCP da Review Focus 2 não se aplica.

## Testes e limites

Comando executado pelo Python já instalado na worktree, sem sincronizar dependências, sem cache de pytest e com temporários fora da worktree:

```powershell
@'
import tempfile
from pathlib import Path
import pytest
with tempfile.TemporaryDirectory(prefix='tomorrowpath-v9-sec-') as tmp:
    code = pytest.main(['tests/test_quotes.py', '-q', '-p', 'no:cacheprovider', '--basetemp=' + str(Path(tmp) / 'pytest')])
raise SystemExit(code)
'@ | .venv/Scripts/python.exe -B -
```

Resultado: **21 passed in 23.65s**. Os IDs parametrizados são curtos. As sondagens adicionais de borda e de logs foram executadas por stdin com `python -B`, sem criar arquivos de teste. Temporários removidos ao final por `TemporaryDirectory`.

`git diff --check 81b1dec..HEAD`: sem apontamentos. `git status --short`: vazio antes e depois da revisão. Gate completo não executado, conforme solicitado. Não houve Docker, rede real, leitura de `.env`, Extratos, banco real, cofre real ou listagem de variáveis de ambiente. A skill específica `security-review` não foi encontrada nos diretórios de skills consultados; a revisão seguiu o foco de segurança e o contrato explícitos da tarefa. TodoWrite não está disponível nesta sessão: leitura das fontes, revisão, testes e relatório concluídos.

Falta corrigir I-1 e executar sua regressão antes da aprovação de segurança.
