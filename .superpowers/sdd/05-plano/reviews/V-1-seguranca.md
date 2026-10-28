# V-1 — Revisão de segurança

**Parecer: APROVADO no escopo de segurança, com 1 minor.**

- Critical: 0.
- Important: 0.
- Minor: 1.
- Data: 28/10/2026.
- HEAD revisado: `cad764e3bd25a0210172fa255b5d8733b58c91ce`.
- Diff: `git diff f5ca9f7..HEAD`; um commit de implementação, sem merges no intervalo.
- Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-1-pluggy`.

A aprovação cobre segredo, cofre, logs, rede e borda local. Não substitui a revisão funcional, a revisão de tela nem o gate de integração. Não houve alteração de fonte, índice, HEAD ou branch.

## Achados

### Minor 1 — O log INFO do HTTPX inclui identificador externo e cursor

**Local:** `core/integrations/pluggy.py:149` (chamada HTTP), `tests/test_pluggy_api.py:274` (teste de privacidade atual).

**Cenário:** ao habilitar INFO para o logger `httpx`, a sincronização registra a URL inteira, incluindo `accountId`, intervalo de datas e `after`. A chamada de item também contém o Item ID no caminho. Isso excede o contrato de logs de `04-integracoes.md` §0.1 e `03-arquitetura.md` §8, que limita registros a rota, códigos, duração, contagens e IDs internos de operação. O teste atual procura segredo, apiKey e titular, mas não detecta esses metadados externos.

**Reprodução:** executei o cliente real com `httpx.MockTransport`, duas páginas sintéticas e `logging.StreamHandler` em memória no logger `httpx` em INFO. Saída observada:

```text
HTTP Request: POST https://api.pluggy.ai/auth "HTTP/1.1 200 OK"
HTTP Request: GET https://api.pluggy.ai/v2/transactions?accountId=fake-bank&dateFrom=2026-07-01&dateTo=2026-10-28 "HTTP/1.1 200 OK"
HTTP Request: GET https://api.pluggy.ai/v2/transactions?accountId=fake-bank&after=fake-cursor "HTTP/1.1 200 OK"
```

**Impacto e gravidade:** exposição de metadados em logs quando INFO está habilitado; não encontrei clientSecret, apiKey, valor ou descrição nesse caminho. IDs não concedem acesso por si e o cenário depende da configuração do logger, por isso minor.

**Correção sugerida:** suprimir os registros de requisição do HTTPX ou sanitizar os registros do destino Pluggy antes de chegar ao handler, removendo query string e substituindo o Item ID por um marcador. Acrescentar regressão com INFO e marcadores sintéticos para Item ID, accountId e cursor, mantendo as verificações de credenciais. Não registrar corpo ou cabeçalhos para compensar a remoção.

## Verificações e evidências

1. **Cofre:** `credentials`, `client_credentials` e `disconnect` usam somente a entrada `tomorrowpath/pluggy.client_secret`; não há reserva em arquivo. O Client ID é configuração não secreta. A apiKey vive apenas no objeto do cliente. Erros de acesso ao cofre são traduzidos em mensagens fixas.
2. **Respostas e exportação:** modelos de saída não contêm segredo; validação global não devolve input. A exportação completa inclui as seis tabelas novas, sem conteúdo do cofre. Os testes conferem dump SQLite, exportação CSV e caplog com marcadores sintéticos. Campos brutos como owner, cardNumber e paymentData não são copiados para a persistência nova.
3. **Rede:** destino HTTPS fixo, `trust_env=False` nos dois pontos de criação do cliente, timeout de 10 s, redirects desabilitados e tentativas limitadas. Chamadas funcionais usam POST somente em `/auth`; demais consultas são GET, sem listagem de itens e sem investimentos. Paginação valida destino, caminho, conta e repetição.
4. **Borda:** rotas novas continuam sob LocalOnlyMiddleware e os handlers globais. Verifiquei diretamente rejeição de Host externo, Origin externo e mutação sem `X-TomorrowPath`. Entrada inválida no campo de segredo devolveu 422 sem refletir o valor.
5. **Desligamento:** teste existente prova preservação dos lançamentos e remoção só da credencial própria; outro prova que desligar durante a leitura impede persistir a prévia. Falhas sintéticas de leitura e exclusão no cofre devolvem 503 sem ecoar segredo; exclusão que falha não informa desligamento bem-sucedido.
6. **Frontend:** segredo fica no campo e na chamada direta, sem `useMutation` ou armazenamento explícito; campo limpo após sucesso. Textos externos são renderizados por React, sem HTML cru. O e2e do autor verifica limpeza do campo e ausência no localStorage/sessionStorage; nesta revisão ele foi lido, não reexecutado.
7. **Escopo:** os 30 arquivos alterados correspondem ao brief, auxiliares autorizados e autorizações registradas no relatório para batches.py/settings.py/lifespan. Não identifiquei segredo ou dado real no diff. Fixtures são explicitamente sintéticas. Testes usam cofre em memória e MockTransport, com bloqueio de rede externa nas fixtures globais.

Comando executado na worktree, usando o ambiente já instalado:

```text
.venv/Scripts/python.exe -B -m pytest tests/test_pluggy_client.py tests/test_pluggy_api.py -q --tb=short -p no:cacheprovider --basetemp=tmp/v1-sec-review-d218
37 passed in 58.81s
```

Verificações adicionais por scripts via stdin, sem arquivo de teste novo:

- Redirect 307 para host externo: recusado com `pluggy_response`; exatamente uma chamada ao host fixo, via MockTransport.
- CSRF/Origin/Host, entrada inválida, resposta de credenciais e falhas de leitura/exclusão do cofre: passaram em banco temporário, com MemoryKeyring e bloqueio de conexão externa.
- A primeira tentativa desse script bloqueou também o socketpair de loopback necessário ao asyncio no Windows e parou antes de executar os casos. Repeti com a mesma regra de loopback das fixtures do projeto; todos os casos passaram. Foi uma falha do instrumento da revisão, não do produto.
- `git diff --check f5ca9f7..HEAD`: sem saída.
- `git status --porcelain`: vazio antes e depois dos testes.

## Fontes e limites

Confrontei o brief V-1, Task 7 e Review Focus do plano de orquestração, linha V-1 e mapa §1.1 do plano 05, relatório do autor, seção de revisor do codex-contract e restrições globais. Fontes aplicadas: `04-integracoes.md` §0.1–0.4, §2.1–2.11, §5.5 e §6 itens 4–6; `03-arquitetura.md` §2, §8–9; `01-product-brief.md` F-40/Fora do escopo; ADR-05; voz e tom §6.4, Ajustes.

- RF2 via MCP e RF4 não são verificáveis nesta base: o MCP ainda não foi integrado. O relatório registra autorização do coordenador para completar esses testes na integração. A aprovação não os dá como executados; verificar segredo e exclusão dos novos metadados das fichas/tools depois do merge.
- RF3 com snapshot real de fechamento também está reservado à integração, conforme o relatório; existe teste local da guarda de competência com dependência simulada.
- O relatório do autor registra leitura da Resolução Conjunta nº 21/2026 e fontes oficiais. Não emito parecer jurídico nem afirmo ter revalidado termos comerciais nesta revisão.
- Não rodei gate completo, e2e, varredura global de segredos nem rede real. O gate completo do autor não está verde; o integrador mantém essa pendência, inclusive os testes existentes de Céu/Dinheiro descritos no relatório.
- Nenhum .env, Extratos, banco real ou pasta do Gadgetbridge foi aberto. Nenhuma variável de ambiente foi listada. Sem Docker e sem dependências novas.

## Limpeza

Reutilizei a `.venv` existente. A pasta exclusiva dos testes da revisão permanece em `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-1-pluggy/tmp/v1-sec-review-d218`, com bancos sintéticos e junções do pytest. A tentativa de removê-la, após conferir o caminho absoluto e prever desvincular as junções antes da remoção recursiva, foi rejeitada pela política automática com `blocked by policy`; não tentei contornar o bloqueio. Responsável pela limpeza pendente: coordenador/integrador. Os pequenos diretórios do script adicional foram removidos por TemporaryDirectory. Nenhum processo da revisão ficou em execução.
