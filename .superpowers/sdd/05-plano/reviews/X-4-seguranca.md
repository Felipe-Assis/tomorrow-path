# X-4 — Revisão de segurança

Parecer: **APROVADO**, com 1 minor. Critical: 0. Important: 0.

HEAD revisado: `d8669d8c5454d72e2670c62b0b5b53969a49ea62`.
Base: `a1353d8176d285ef11cc1ccc5b9c3532b860b3ec`.
Diff: `git diff a1353d8..HEAD`; um commit de implementação, sem merges no intervalo.
Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/X-4-mcp-propostas`.

## Achados

### Critical

Nenhum.

### Important

Nenhum.

### Minor — M1: isolamento não exercita o sucesso de duas propostas

- **Arquivo:linha:** `tests/mcp/test_isolation.py:50` (preparação dos argumentos nas linhas 42–48).
- **Cenário:** `propor_partes_da_meta` recebe `{}` e `propor_categoria` recebe apenas o mês. Ambas falham na validação dos campos obrigatórios, antes de executar a consulta de contexto e a gravação. O teste passa sem exercitar esses caminhos com sockets bloqueados e sem cofre importado. Uma futura chamada de rede ou importação do cofre nesses caminhos não seria detectada por esse teste.
- **Correção sugerida:** preparar os alvos sintéticos e argumentos válidos das três propostas, reaproveitando `tests/mcp/proposal_args.py`, e exigir sucesso no subprocesso com sockets bloqueados; manter os casos inválidos em testes próprios.
- **Por que não bloqueia:** a inspeção dos caminhos atuais não encontrou rede nem cofre, os testes de propostas executam os três tipos com banco descartável e os quatro testes de sigilo exercitam todas as ferramentas com argumentos válidos. A lacuna é na proteção contra regressão do teste de isolamento.

## Verificações de segurança

- **Somente leitura no MCP:** `mcp_server/server.py:38` abre SQLite com `mode=ro` e ativa `query_only`. As três ferramentas passam pela mesma função de proposta (`:310`), que usa essa conexão e grava somente a caixa de entrada; a resposta contém apenas ID e status. O teste compara o dump do banco e confirma que INSERT na conexão MCP falha.
- **Consentimento e agendamento:** registro das três ferramentas com `anthropic/requiresUserInteraction=true`, `readOnlyHint=false` e `openWorldHint=false` (`mcp_server/server.py:343`). Além da anotação para o cliente, o servidor recusa origem diferente de `sob_demanda` e verifica `settings.mcp_enabled`. O caso agendado e o caso desligado não criam proposta.
- **Borda HTTP:** router registrado sob o middleware local existente (`app/main.py:103`, `:117`); mutações seguem a verificação de Host, cabeçalho e Origin/Referer. Confirmação sem cabeçalho retorna 403 no teste. GET lista e não aplica; respostas de listagem recebem `no-store`.
- **Confirmação e integridade:** `app/routers/review_proposals.py:47` confere ID e digest antes de aplicar. `app/services/reviews/inbox.py:308` revalida o contexto dentro de `BEGIN IMMEDIATE`; alteração do lote, revisão, categoria, meta ou mês fechado recusa a aplicação. Recibo e domínio são gravados na mesma transação, com teste de rollback e de repetição após falha de arquivamento.
- **Arquivos:** nome gerado pelo servidor e ID hexadecimal validado antes de leitura; `proposal_directory` recusa UNC, caminho relativo, symlink e junction; carregamento limitado a 1 MiB e JSON validado; escrita atômica e trava compartilhada. Os testes cobrem arquivo inválido, nome inválido e symlink.
- **Segredos, dados e logs:** nenhum segredo ou dado real identificado no diff. Nenhuma nova leitura de cofre ou chamada externa encontrada. O contexto financeiro completo é usado localmente para fingerprint; não é retornado ao MCP nem serializado na proposta. Erros são sanitizados e os logs continuam limitados a metadados. A exportação ganhou somente a tabela de recibos, com ID, digest e data.
- **Interface:** títulos e resumos são renderizados como texto React, sem HTML arbitrário; aplicação usa o cliente HTTP comum, envia digest e exige clique. Não foi acrescentada persistência de propostas em armazenamento do navegador.
- **Escopo:** os 25 arquivos do diff cabem no brief, nos auxiliares autorizados e nas autorizações registradas no relatório de implementação. Nenhuma dependência nova. O snapshot preserva o hash das 13 ferramentas anteriores e acrescenta exatamente três.

## Evidência executada nesta revisão

Ambiente Python existente reaproveitado, sem instalar dependências. Comando:

```powershell
.venv/Scripts/python.exe -B -m pytest tests/mcp/test_proposals.py tests/mcp/test_isolation.py tests/mcp/test_server.py tests/test_lastfm.py::test_secret_never_reaches_db_export_log_api_or_mcp tests/test_okx_api.py::test_okx_secrets_never_reach_mcp_tools tests/test_quotes.py::test_quote_keys_never_reach_mcp_tools tests/test_pluggy_regressions.py::test_pluggy_does_not_expand_mcp_contract_or_expose_vault_and_metadata -q --tb=short -p no:cacheprovider --basetemp=C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews/tmp-x4-seg
```

Resultado: **36 passed in 52.58s**, saída 0, sem skips.

Os testes usam bancos sintéticos, cofre em memória e bloqueio de rede externa. O teste específico de isolamento bloqueia também conexões de loopback durante as chamadas. Não foi executado o gate completo nem e2e nesta revisão. O resumo do gate preexistente em `.superpowers/sdd/05-plano/logs/X-4/check-3.log` foi conferido e corresponde ao relatório do autor; isso não substitui a verificação independente do coordenador.

## Fontes e limites

Lidos o brief X-4, Task 25 e Global Constraints/Review Focus do plano de orquestração, linha X-4 e mapa de fontes §1.1 do plano 05, relatório de implementação, contrato de revisão e restrições globais. Confrontados os requisitos de `07-mcp-e-automacao.md` (principalmente §5.3/5.4 e R5), `04-integracoes.md` §5, pesquisa 09 §2.3/3.3/3.5/5.2, F-44/F-46 e decisões relacionadas do plano 06.

A revisão julga o código local e seus testes; não executa Claude real nem verifica o comportamento do cliente remoto diante da anotação de interação. Nenhum arquivo do dono, banco real, Extratos, `.env` ou cofre real foi aberto, e nenhuma variável de ambiente foi listada. Worktree, índice e branch permaneceram inalterados; somente este relatório foi produzido fora da worktree. Não houve Docker.

## Limpeza

A revisão automática de aprovação bloqueou por política o comando de remoção recursiva da pasta de testes, embora o destino estivesse limitado ao diretório desta revisão. Ficou para limpeza pelo coordenador: `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews/tmp-x4-seg`. A pasta contém somente fixtures e bancos sintéticos desta execução. Nenhum recurso Docker foi criado.
