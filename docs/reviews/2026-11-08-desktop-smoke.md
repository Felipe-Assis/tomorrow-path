# Smoke desktop — 2026-11-08

Resultado: smoke integrado aprovado e captura global aprovada com banco sintético. A visibilidade do toast do Windows não foi comprovada; há apenas evidência de disparo com a janela escondida.

## Escopo e versão

Executado em Windows, branch `main`, com `desktop/node_modules/electron/dist/electron.exe` 45.2.0 e Python da `.venv` existente. O Electron carregou `desktop/main.js` do checkout e iniciou `run.py`; o pacote antigo não foi executado. Nenhuma dependência foi instalada, nenhum Docker foi utilizado e nenhuma configuração global do Windows foi alterada.

HEAD inicial: `1b0957fb078e87159fb6138b5def22a15e814ab9`. HEAD na conferência final: `ca15d939e53b206aa50b7d522c9a7613acb5015c`. Outras frentes alteravam a main durante o teste; `git diff --name-only <inicial> HEAD -- desktop run.py app core` ficou vazio. Esses componentes também não tinham diferenças locais no encerramento. Este aceite cobre o runtime desktop/backend, não as novas telas em desenvolvimento.

A interface foi uma cópia própria de `X:/dev-tmp/tomorrow-path/rodada-1108/ui/dist`, indicada pelo coordenador, em `desktop/frontend-dist` sob a pasta temporária deste teste. Índice e todos os caminhos locais src/href foram conferidos antes do lançamento. Assets presentes: `app-Bb9YA0V5.js`, `model-BgWLGzrv.js` e `app-B5vUhEl6.css`; SHA-256 do índice: `90E7B0F0DB2A8FABF684BF5894BC067209448C10B170FFCF778ADCD24FE474CC`.

## Isolamento aplicado antes do backend

Raiz exclusiva: `X:/dev-tmp/tomorrow-path/rodada-1108/desktop`. Um bootstrap descartável carregou o main original, com userData/temp/crashDumps no X:. O ambiente dos filhos foi reconstruído com variáveis básicas de Windows; configurações e chaves herdadas não foram repassadas. LOCALAPPDATA, APPDATA, USERPROFILE, HOME, TEMP e TMP apontaram para perfil sintético.

`TOMORROW_PATH_APP_DB_PATH` apontou para `smoke/synthetic.db` ou `gui/synthetic.db`; `TOMORROW_PATH_FRONTEND_DIST_PATH` apontou para a cópia isolada. Um `sitecustomize.py` carregado por PYTHONPATH instalou `tests.memory_keyring.MemoryKeyring` antes dos imports do aplicativo, redirecionou o ROOT do resolver de IA para uma pasta sem `.git` (resultado `get_env_path() = None`) e confirmou esses valores antes de prosseguir. Falha no hook encerraria Python com código 91.

O audit hook Python bloqueou socket connect/bind/sendto para destinos fora do loopback, DNS externo, sqlite fora da raiz sintética, abertura de `.env`/bancos fora dela e escrita fora dela. O bootstrap Electron bloqueou destinos externos em net.Socket, DNS Node e requisições da sessão Chromium; desativou proxy e atividades de rede de fundo e configurou host-resolver-rules para impedir resolução externa. Trata-se de proteção do processo de teste, sem firewall global ou captura de pacotes.

Preflight executado antes de iniciar servidor:

```json
{"external_socket":"blocked","external_dns":"blocked","outside_db":"blocked","outside_env":"blocked"}
```

Hook do backend do smoke, PID 61372, confirmou `MemoryKeyring`, env de IA `null` e DB em `X:\dev-tmp\tomorrow-path\rodada-1108\desktop\smoke\synthetic.db`. O backend da captura, PID 21164, confirmou o mesmo isolamento com `gui\synthetic.db`. Nenhum `.env`, cofre, banco ou arquivo pessoal real foi aberto pelo teste.

## Evidência por cenário

| Cenário | Observação | Resultado |
| --- | --- | --- |
| Partida pelo Electron dev | JSON registrou `backend: started`, não reutilização | Aprovado |
| Fechar janela sem encerrar backend | `hiddenOnClose: true` e `healthyAfterClose: true` | Aprovado |
| Host estrangeiro na entrada móvel | Host `evil.example`, socket em 127.0.0.1:8794, recebeu 403 | Aprovado |
| Sair e liberar listeners | Smoke registrou `portsFreedOnQuit: true`; bind real final nas duas portas também passou | Aprovado |
| Ctrl+Alt+T com outro app em foco | Calculadora preexistente trazida à frente pelo controle nativo suportado; chord abriu janela `Nova tarefa` | Aprovado |
| Salvar pela captura | SetValue lido de volta; Enter mostrou `Tarefa guardada.`; consulta SQLite somente leitura encontrou `[[1,"Smoke desktop 1108 captura unica sintetica"]]` | Aprovado: exatamente uma linha com esse título |
| Aviso com janela escondida | Fatura sintética criada via API; notifier chamou show às `2026-11-08T05:54:05.603Z`, com janela principal `visible: false` | Disparo observado; toast visível não verificado |

JSON exato produzido pelo `--smoke` existente:

```json
{"backend":"started","title":"TomorrowPath","hiddenOnClose":true,"healthyAfterClose":true,"mobileForeignHost":403,"portsFreedOnQuit":true}
```

O controle nativo foi `orca computer`, conforme skill computer-use. A Calculadora era preexistente e foi preservada. O envio da tecla é classificado pela ferramenta como `synthetic_input/unverified`; a abertura da janela e a linha única persistida foram as verificações independentes do efeito. Não houve chamada direta ao handler do atalho nem ao IPC para criar essa tarefa.

## Limites e ocorrências

A chamada real de Notification.show não prova que o Windows exibiu um banner. O ShellExperienceHost PID 27896 não apareceu como superfície controlável; list-windows/get-app-state retornaram `app_not_found`. Não foram abertas notificações pessoais nem alteradas permissões, Não Perturbe, registro ou configurações do Windows. Assim, o aceite visual da notificação e seu clique permanecem pendentes.

Alt+F4 foi recusado pelo provedor (`Unsupported key: F4`). O botão fechar foi então usado por coordenada obtida de screenshot novo. A inspeção posterior retornou `app_not_found` porque a janela ficou escondida; a instrumentação confirmou `visible: false` e o processo continuava ativo. Esse erro de observação não foi tratado como prova de encerramento.

Uma segunda casca Electron (PID 62944, perfil `gui-notify`) reutilizou o backend sintético próprio que ainda estava ativo, por comportamento permitido em desenvolvimento. Não serve como segunda partida independente. O filtro `Get-NetTCPConnection -State Listen` revelou-se inadequado neste ambiente (State desserializado como null); a liberação final foi comprovada por bind de socket real. Nenhum processo alheio foi encerrado. Houve um segundo show às `05:54:16.844Z` com janela visível, que não conta para o cenário de app escondido.

## Encerramento

PIDs próprios principais: Electron smoke 16984, Python smoke 61372, Electron captura 47780, Python captura 21164, segunda casca 62944. Todos foram confirmados ausentes ao final. O primeiro GUI tinha limite automático de quatro minutos; a segunda casca recebeu pedido de app.quit por marcador descartável. O smoke saiu com código 0.

Conferência real de portas, após encerramento dos processos:

```json
{"8792":"bind succeeded","8794":"bind succeeded"}
```

- [x] Confirmar isolamento antes de iniciar o backend.
- [x] Executar smoke JSON do Electron atual.
- [x] Verificar captura por atalho e tentar observar aviso com janela escondida.
- [x] Encerrar recursos próprios e registrar evidências e limites.
- [ ] Bloqueado por política: remover descartáveis do X:. Entrega do relatório concluída.

TodoWrite não estava disponível nesta sessão; andamento mantido nesta lista. Produto permaneceu sem alterações por este worker, sem commit, merge ou worktree novo conforme escopo do despacho.

Limpeza de disco bloqueada: a revisão automática recusou a execução de Remove-Item, inclusive após validação do caminho absoluto, com `blocked by policy`. Não houve tentativa por outra ferramenta ou método. Nenhuma remoção desse comando chegou a executar. Restam dados exclusivamente sintéticos, scripts, cópia de dist e logs em `X:\dev-tmp\tomorrow-path\rodada-1108\desktop`; responsável pela retomada da limpeza: coordenador deste despacho. A origem `ui/dist` foi preservada por pertencer à frente UI.

Também restam estas capturas próprias em `X:\dev-tmp\_sys\orca-computer-use\`:

- `aca2f09e-4a80-401d-9a9f-d5d083f50d9e-screenshot.png`
- `6ad748b3-dc90-4f6c-a8de-53ff8cff326e-screenshot.png`
- `87955657-c794-4f0b-bbc0-cd2193443905-screenshot.png`

Não há recursos Docker criados ou reutilizados por este teste. Aplicativos preexistentes foram preservados.
