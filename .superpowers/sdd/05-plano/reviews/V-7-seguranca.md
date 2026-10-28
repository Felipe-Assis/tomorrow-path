# V-7 — revisão de segurança

**Parecer: não aprovado.** Critical: **0**. Important: **1**. Minor: **1**.

Revisão em 28/10/2026 do diff `81b1dec..6a38f81a63becbd639d1d07039203e2ec89523da`, worktree `V-7-okx-api`. O intervalo contém um commit não merge, `6a38f81`. Foco: segredo, cofre, log, rede, borda e operação somente leitura.

## Important

### I-1 — credenciais antigas podem ser aplicadas à conexão e conta novas

**Local principal:** `app/jobs/okx_sync.py:38` (cliente aberto antes de `sync`). Relacionados: `app/jobs/okx_sync.py:24`, `app/services/investments/okx_sync.py:389` e `app/services/investments/okx_sync.py:408`.

O job lê os três segredos e cria o cliente antes de capturar `account_id`/`revision` da conexão. Se o usuário desconectar e reconectar nesse intervalo, `sync` captura a revisão nova, mas consulta a OKX com a chave antiga. A comparação de revisão no final passa, porque compara duas leituras da geração nova. O resultado antigo é então persistido na conta recém-selecionada e marcado como `ok`.

**Cenário reproduzido:** conectar a conta local 1; iniciar o job; pausar a factory logo depois de `open_client()` carregar as credenciais; executar DELETE de credenciais e PUT com credenciais diferentes para a conta local 2; liberar a factory e aguardar o job. Foram usados os endpoints reais do app, duas contas sintéticas, cofre em memória, `httpx.MockTransport` com `tests/fixtures/okx/sync.json` e dois `threading.Event`. Nenhuma chamada externa ocorreu.

Resultado observado, sem valores de segredo:

```json
{"reconnected_account": 2, "revision": 3, "used_previous_credentials": true, "positions_written_to_new_account": 3, "status": "ok"}
```

**Impacto:** quebra da associação entre autorização, credencial e destino; posições e histórico da conexão anterior passam a compor a conta nova. É uma falha de integridade de dados financeiros, sem necessidade de atacante externo. A afirmação do relatório de que a desconexão impede aplicar resultado de geração anterior não cobre esta janela.

**Correção sugerida:** vincular a leitura das credenciais a um snapshot de `account_id`/`revision`, coordenado com a mesma exclusão usada por conectar/desconectar; usar essa geração capturada antes da leitura do cofre ao validar o início e a aplicação do resultado. Não manter transação de escrita durante HTTP. Preservar o contrato público de `sync(conn, client)` com a solução interna apropriada.

**Regressão exigida:** um teste com barreiras na factory reproduzindo a ordem acima deve demonstrar que a conta 2 não recebe nenhuma posição nem movimento da chave anterior e não ganha `last_success_at` por esse job. Cobrir também reconexão na mesma conta com outra chave, pois a revisão, e não apenas o ID da conta, define a geração.

## Minor

### M-1 — falha de remoção do cofre desaparece após recarregar Ajustes

**Locais:** `app/routers/okx.py:108`, `app/routers/okx.py:119`, `app/services/investments/okx_sync.py:54` e `frontend/src/views/Ajustes/Okx/index.tsx:88`.

Se `delete_password` falhar, o endpoint confirma `enabled=0` no banco e devolve 503. Após recarregar a página, GET retorna `enabled=false` e `error_code=null`, e a tela esconde o botão Desconectar. Assim, o aviso sobre a limpeza pendente desaparece e o usuário perde o caminho normal para tentar removê-la novamente, embora as entradas continuem no cofre.

Reprodução com `keyring.delete_password` simulado para falhar:

```json
{"delete_status": 503, "enabled": false, "error_code": null, "vault_entries_remaining": 3}
```

**Correção sugerida:** manter um estado seguro de limpeza pendente, sem segredo, e uma ação para repetir a remoção mesmo com a sincronização desligada; testar o fluxo após nova leitura da página. Classificado como minor porque o cofre continua protegendo os segredos, a sincronização fica desligada e não foi demonstrada exposição externa.

## Controles conferidos

- Allowlist literal de endpoints e host HTTPS fixo; somente `GET`; `follow_redirects=False`; cliente de produção com `trust_env=False`; timeouts e tentativas limitadas. Query incluída na assinatura HMAC.
- `account/config` antes dos dados privados e aceitação estrita de `perm == read_only`; ajuste de relógio somente após 50102. Chamadas públicas não recebem os cabeçalhos privados.
- Os três campos usam `SecretStr`, limites de tamanho e contrato `writeOnly`; respostas e exportação não incluem credenciais. Mensagens remotas e exceções do cofre não são devolvidas nem registradas com seu conteúdo.
- Cofre pelo serviço `tomorrowpath`, sem reserva em arquivo. A escrita parcial tem limpeza e a concorrência entre dois PUTs é serializada. Esses controles não resolvem I-1, que ocorre na leitura pelo job.
- Mutação passa pelo middleware existente de Host/CSRF. Verificação adicional confirmou 403 nas três mutações com Origin externo, mesmo com o cabeçalho do app; entrada inválida devolveu 422 sem ecoar o valor sintético.
- UI com campos mascarados, envio pelo cliente HTTP comum, limpeza após submissão e ausência de persistência explícita de credenciais em armazenamento do navegador ou cache de mutations.
- Não identifiquei segredo real nem dado pessoal novo no diff. Fixtures são declaradas sintéticas. Arquivos alterados estão no escopo ou nas autorizações auxiliares; a emenda do CSV está expressamente autorizada no relatório.

## Evidência e limites

Suíte executada com o Python da `.venv` existente, `-B`, cache do pytest desabilitado e `--basetemp` em diretório temporário externo à worktree:

```text
python -B -m pytest tests/test_okx_client.py tests/test_okx_api.py tests/test_okx_sync.py tests/test_okx_imports.py -q --tb=short -p no:cacheprovider -o addopts= --basetemp=<temporário externo exclusivo>/pytest
50 passed in 68.85s (0:01:08)
```

Os dois cenários adicionais foram executados por scripts em stdin, com `TemporaryDirectory`, cofre em memória e HTTP simulado; os diretórios foram limpos ao sair. Não acrescentei testes à worktree. `git diff --check 81b1dec..HEAD` passou, e `git status --porcelain=v1` permaneceu vazio. Não executei gate completo, e2e, Docker, rede externa, leitura de `.env`, Extratos, banco real ou cofre real; não listei variáveis de ambiente. Nenhuma alteração de índice, HEAD ou branch.

Fontes lidas: brief V-7; Task 5, Global Constraints e Review Focus do plano de orquestração; linha V-7 e mapa de investimentos do plano 05; R14 §§1, 2, 3.3 e 5; R12 §§1.1, 2 e 8.4; ADR-11; integrações 04 §§0.1–0.4; GC §§3–6; DD Iteração 4; F-60; relatório de implementação V-7 e seção “Se você for revisor” do contrato.

Review Focus 2: exportação, respostas e logs cobertos pela suíte direcionada. A parte de `tools/call` do MCP e o snapshot do mês fechado (Review Focus 3) estão adiados explicitamente pelo coordenador no relatório do autor, pois seus módulos não existem nesta base; permanecem para a integração. Review Focus 5 passou na suíte direcionada. O gate completo citado pelo autor é evidência dele, não uma execução desta revisão.

A ferramenta TodoWrite não estava disponível nesta sessão. Etapas concluídas: leitura das fontes, revisão estática, testes direcionados, reprodução dos achados e parecer. Único arquivo escrito de forma durável: este relatório, fora da worktree revisada.