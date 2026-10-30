# Revisão de segurança — WP V-2, rodada 3

**Parecer: APROVADO. Critical: 0. Important: 0. Minor: 0.**

- Conclusão: 29/10/2026, 23:54, America/Sao_Paulo; 30/10/2026, 02:54 UTC.
- Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-2-blocos-agenda`.
- Branch: `wp/V-2-blocos-agenda`.
- HEAD: `4bb04b62d3607f5082c46227528e12235542a902`.
- Base: `96c33a5e404f36edbf199b439ab5103175ce9eb8`.
- Diff examinado: `git diff 96c33a5..HEAD`.

O Important de `V-2-review-r2.md` está corrigido nos cenários conferidos. A identidade candidata é consultada por um objeto Google próprio, sem refresh token da conta anterior; falhas recusam a troca antes de alterar banco, cofre ou token publicado. Não encontrei novo critical, important ou minor nesta correção.

## Identidade e troca de conta

Referências: `app/jobs/google_calendar.py:141`, `:143`, `:147`, `:169`, `:174`, `:176`, `:191`, `:200`, `:213`, `:229` e `:252`; `core/integrations/google_calendar.py:162`, `:167` e `:211`.

O callback usa o cliente configurado para obter transporte, credenciais do aplicativo e dependências injetadas. Cria outro `GoogleCalendar` com `refresh_token=""`, troca o código nesse objeto e usa seu access token para identificar a conta. O refresh antigo permanece somente no objeto configurado, de onde é capturado para a compensação posterior; não participa da consulta de identidade. O cliente de sincronização mantém seu comportamento anterior.

Se a consulta recebe 401, `_refresh()` recusa a operação por falta de refresh token nesse objeto, sem emitir pedido de renovação. Isso vale também numa página posterior, depois de uma primeira página que já continha uma conta candidata válida. Access token candidato perto do vencimento também é recusado sem recorrer à conta anterior.

A identidade é exigida ao ligar blocos ou quando já existe identidade de blocos a preservar. Ausência do escopo de lista, lista sem uma principal válida, principal apagada, ID inválido ou principal ambígua não passam pela nova guarda. Erros HTTP, timeout, JSON inválido e paginação inválida também encerram o callback antes das gravações. O fluxo exclusivamente de leitura continua coberto pelos testes herdados.

As nove regressões novas do autor passaram: 401, 403, 503, timeout, JSON inválido, identidade ausente, identidade ambígua, mesma conta e outra conta. Nas recusas, os testes conferem ausência de renovação, consultas somente com o access token candidato, nenhuma gravação no cofre, dump integral do banco idêntico e manutenção do access token e da validade anteriores.

Nas sondas independentes, acrescentei cache de evento e bloco da conta A. As recusas conservaram conta, agenda, marca, cache e bloco; após reinício, o cache continuou associado a A e a escrita com as credenciais anteriores permaneceu funcional. A reutilização do callback recusado também falhou.

Ao aceitar B, o callback elimina a conexão anterior e suas dependências por cascata antes de concluir a publicação: não restaram cache nem blocos de A, o destino anterior deixou de estar vinculado e a nova marca foi diferente. Após outro reinício, a renovação usou somente o refresh de B. A preservação da mesma conta, inclusive marca e blocos após reinício e ciclo desligar/leitura/ligar, passou nas regressões existentes.

Também forcei falha do cofre antes e depois da gravação e falha do commit posterior à gravação, tanto para a mesma conta quanto para outra. Nos seis casos, a compensação restaurou o refresh anterior, o dump integral do banco e a sessão anterior; o conjunto continuou funcional após reinício. A mudança para `previous = configured.refresh_token` preserva esse protocolo.

## Protocolo aprovado na rodada 2

Comparei o conteúdo anterior e atual: o arquivo `app/jobs/google_calendar.py` é idêntico fora da função interna `exchange()`. Os sete arquivos de apoio abaixo têm os mesmos blobs Git na base e no HEAD:

```text
core/integrations/google_calendar.py
app/services/time/blocks.py
app/routers/time_blocks.py
app/routers/time_calendar.py
app/oauth.py
app/migrations/pending/time_blocks.sql
app/services/time/calendar.py
```

- **Destino de escrita:** permanecem a marca independente, a confirmação de ID e marca antes de cada mutação e sua repetição após 401 ou conflito 409. Referências: `core/integrations/google_calendar.py:242`, `:307` e `:323`; `app/services/time/blocks.py:65`. Passaram os testes de destino adulterado, marca removida e renovação com nova verificação.
- **Desconexão e revogação:** permanecem a remoção durável do vínculo antes da revogação, o marcador independente, o bloqueio da sessão e a recuperação após reinício. Só 200 confirma revogação; falta de credencial e outros códigos continuam sendo falha. Referências: `app/routers/time_calendar.py:148`, `app/jobs/google_calendar.py:81` e `core/integrations/google_calendar.py:335`. Passaram os testes de falha de revogação, bloqueio após reinício e falha do cofre antes/depois de apagar a credencial.
- **Consentimento concorrente:** permanecem captura e revalidação da revisão e fechamento do listener fora do lock do runtime. Referências: `app/routers/time_blocks.py:29`, `:39` e `app/jobs/google_calendar.py:97`, `:104`. As regressões que intercalam ligar com desligar/desconectar passaram.
- **Criação incerta:** permanecem a marca durável, a reconciliação antes de repetir a criação e a recusa de um segundo POST quando o resultado ainda não está visível. Os testes de resposta perdida, falha ao persistir e reinício passaram.

Não identifiquei mudança nas proteções de Host, cabeçalho de mutação, callback de uso único, destinos fixos ou recusa de redirects. Não há nova dependência, novo log de payload ou segredo/dado real no diff. Os testes existentes de ausência de segredos no banco, exportação, respostas, logs e MCP passaram.

## Evidência executada

**Execução final: 146 casos aprovados, código 0 — 120 existentes e 26 sondas independentes.**

Usei o Python já instalado na worktree, sem instalar ou sincronizar dependências. O executor entrou por stdin com `python.exe -B -`; um plugin acrescentou as sondas ao módulo de testes somente em memória, durante a coleta. Nenhum teste existente ou assert foi modificado. Argumentos da execução final:

```python
pytest.main([
    "tests/test_time_blocks.py",
    "tests/test_google_blocks_client.py",
    "tests/test_google_api.py",
    "tests/test_google_client.py",
    "tests/test_google_oauth.py",
    "tests/test_google_calendar.py",
    "-q", "-s", "--tb=short", "-p", "no:cacheprovider",
    "-o", "addopts=",
    "--basetemp=<TemporaryDirectory exclusivo em %TEMP%>/t",
], plugins=[ReviewPlugin()])
```

Distribuição das sondas: dez cenários em runtime atual e após reinício (20 casos), mais três falhas de compensação para mesma/outra conta (6 casos). Os dez cenários foram 401 na segunda página, redirect, alias `primary`, principal apagada, ID de tipo incorreto, ausência do escopo de lista, vencimento do candidato antes da consulta, segunda página inválida, cursor repetido e troca bem-sucedida para B.

Saída final, sem edição:

```text
146 passed in 201.77s (0:03:21)
R3 temporary directory cleaned
R3 checkout tmp exists: False
```

Exemplos de saída das sondas, somente com dados sintéticos:

```text
R3 candidate mode=late401 restart=True: accepted=False account_consistent=True
R3 candidate mode=nolist restart=True: accepted=False account_consistent=True
R3 candidate mode=expired restart=True: accepted=False account_consistent=True
R3 candidate mode=success restart=True: accepted=True account_consistent=True
R3 compensation mode=after account=different: old_bundle_restored=True restart_consistent=True
R3 compensation mode=commit account=different: old_bundle_restored=True restart_consistent=True
```

Registro das tentativas do executor: a primeira parou antes da coleta por importar módulos antes da inicialização do pytest (`PytestAssertRewriteWarning` de `anyio`). A primeira execução com sondas teve `24 failed, 122 passed, 10 errors in 213.38s (0:03:33)`: as falhas eram do executor do revisor, que usava `id` em vez de `external_id` na resposta e deixava um runtime simulado instalado no encerramento. Corrigi somente o executor em memória, sem tocar o app nem relaxar a suíte. A repetição das sondas terminou com `26 passed, 120 deselected in 62.58s (0:01:02)`, código 0; depois repeti o conjunto completo, com o resultado final de 146 aprovados acima.

`git diff --check 96c33a5..HEAD` terminou sem achados. A lista de arquivos alterados na correção é:

```text
app/jobs/google_calendar.py
tests/test_time_blocks.py
```

Ambos pertencem ao escopo explícito desta correção e às ampliações registradas no relatório do autor. Li o spec V-2, a linha V-2 e a Task 29, as restrições globais, a seção de revisores do contrato, o relatório do autor e os dois pareceres indicados no despacho. Esta revisão não repete o gate completo ou o e2e e não valida a API Google real, que continua fora do trabalho autorizado.

## Isolamento e entrega

Todas as reproduções usaram `httpx.MockTransport`, MemoryKeyring e SQLite sintético. Os callbacks adicionais foram concluídos diretamente em memória; os testes existentes do listener se limitam ao loopback. Não consultei nem listei variáveis de ambiente; apenas limpei `VIRTUAL_ENV` por atribuição, como autorizado. Não abri `.env`, Extratos, banco real ou cofre real. Não usei Docker, commit, merge ou push.

Bytecode e cache do pytest ficaram desativados. A criação de `tmp/` pelo conftest foi suprimida somente para esse caminho exato; os demais comportamentos das fixtures foram preservados. Todos os basetemps ficaram em `C:/Users/Felipe/AppData/Local/Temp/`, sem cópias do checkout ou junções. Os quatro diretórios exclusivos `tp-v2-r3-6pv6n36g`, `tp-v2-r3-e5agmeqb`, `tp-v2-r3-wjdxi4m6` e `tp-v2-r3-5z2v4yws` foram removidos e a conferência final confirmou sua ausência. `tmp/` permaneceu ausente na worktree.

A conferência final confirmou índice e árvore limpos, branch e HEAD inalterados. A única entrega persistente desta revisão é este relatório. Usei as skills de orquestração, depuração do executor e verificação antes da conclusão; TodoWrite não está disponível nesta sessão, e as etapas foram acompanhadas em memória.

**Devolutiva ao coordenador: aprovado; critical: nenhum; important: nenhum; minor: 0.** Não resta correção de segurança solicitada nesta rodada; a integração pertence ao coordenador.
