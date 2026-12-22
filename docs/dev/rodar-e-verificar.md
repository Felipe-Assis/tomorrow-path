# Rodar, testar e verificar

Guia de quem mexe no código. Os comandos abaixo são os que existem hoje no repositório. O
plano do gate, com o motivo de cada etapa, está em [08](../plan/08-gate-e-verificacao.md).

## O que instalar

Python 3.12, uv, Node 22 e npm. No PowerShell, a partir da raiz do repositório:

```powershell
$env:VIRTUAL_ENV=$null
uv sync --frozen
Push-Location frontend
npm ci
npx playwright install chromium
Pop-Location
```

Zere `VIRTUAL_ENV` porque outro projeto pode ter deixado essa variável no ambiente, e o uv avisa a
cada comando. O `check.ps1` e o `run_dev.ps1` já fazem isso sozinhos.

## Portas

| Porta | Quem usa |
|---|---|
| 8792 | o app (API e tela). Só em `127.0.0.1` |
| 8794 | entrada do celular pelo Tailscale Serve, aberta pelo mesmo `run.py`, também só em `127.0.0.1`. Mude com `TOMORROW_PATH_MOBILE_PORT` ([celular.md](celular.md)) |
| 5175 | Vite, só no modo de desenvolvimento. Tem `strictPort`: se estiver ocupada, o Vite para |
| 18793 | e2e, por padrão. Mude com `TOMORROW_PATH_E2E_PORT` |

Reserve 8788 para Reading, 8790 para Gaming, 8791 para Watch, 8793 para Content, 8795 para Social e 8796 para Finance. Preserve também a porta 5173 do outro projeto.
Quando duas worktrees rodam o e2e ao mesmo tempo, cada uma usa a sua porta em
`TOMORROW_PATH_E2E_PORT`.

## Rodar o app

Uso normal: o FastAPI entrega a tela que está em `frontend/dist`.

A bandeja do Electron em desenvolvimento lista Watch, Social, Content e Finance quando o repositório vizinho tem `.venv/Scripts/python.exe` e `frontend/dist/index.html`. Prepare cada checkout conforme seu README e reinicie a bandeja. Cada sala usa seu próprio perfil. Fechar uma sala encerra o servidor iniciado pela bandeja. Uma instância aberta pelo inicializador próprio continua em execução.

```powershell
Push-Location frontend
npm run build
Pop-Location
uv run python run.py
```

Abra `http://127.0.0.1:8792`. A API responde em `/api/health`.

Desenvolvimento: `scripts/run_dev.ps1` sobe o backend em 8792 (com a entrada do celular em 8794) e o Vite em
5175, os dois com recarga automática. O Vite repassa `/api` para o 8792. Ctrl+C encerra só os processos que o
script iniciou. Se uma das três portas estiver ocupada, o script para com erro e não encerra o processo
que a ocupa. Ele também exige `.venv` e `frontend/node_modules`, e diz o comando que falta
(`uv sync` ou `npm ci`).

## Portátil Windows

Use `python desktop/build_family.py` para gerar a partir dos commits em
[`rooms.lock.json`](../../desktop/rooms.lock.json). O instalador oferece o hub e as salas fixadas nesse
arquivo. A versão portátil fica em `win-unpacked`. As salas abrem pela bandeja ou com
`TomorrowPath.exe --product=<id>`. O [guia de distribuição](../../desktop/README.md) explica a seleção de aplicativos.

Para ensaiar uma sala ainda ausente do arquivo, use `--portable-room <id>=<sha-completo>`.
Essa opção só acrescenta a sala ao portátil. O build recusa uma sala já fixada. A lista de produtos do
instalador fica em `products` e os adicionais do portátil em `portableRooms` no `release.json`.

A casca Electron sai do commit em `HEAD`, não do working tree: faça o commit de `desktop/` antes
de gerar. Com `--portable-room`, o build para no início se o launcher do `HEAD` ainda não abre
salas no portátil. O `release.json` guarda, por sala, o commit, o tamanho e um SHA-256 dos caminhos
e do conteúdo dos arquivos; `desktop/tests/inspect-installer.py` recalcula esse valor e confere
`app/run.py`, `python/python.exe` e `app/frontend/dist/index.html`. A primeira leitura de um payload
recém-gravado pode levar minutos com o antivírus ativo; as seguintes levam segundos.

O portátil com salas usa o perfil `%APPDATA%\tomorrowpath-desktop-portable` e a instalação usa
`%APPDATA%\tomorrowpath-desktop`. Assim os dois ficam abertos ao mesmo tempo, cada um com a própria
instância. Os dados dos produtos continuam em `%LOCALAPPDATA%\<Produto>`, iguais nas duas cascas.

Confira os arquivos da versão sem executar o instalador. O inspetor lê o `rooms.lock.json` do commit da
versão, que precisa estar no repositório local.

```powershell
python desktop/tests/inspect-installer.py "<release>" --temp-root X:/dev-tmp/tomorrow-path/inspecao
```

Para abrir o portátil, prepare um Windows descartável e offline, com X: próprio e sem acesso aos
recursos da máquina anfitriã. A opção `--isolated-host` apenas confirma que esse ambiente já existe.
O teste padrão abre TomorrowPath, Reading e Gaming. Para testar as seis salas e a coexistência de
perfis sem instalar nada, execute da raiz nesse ambiente.

```powershell
python desktop/tests/family-smoke.py "<release>/win-unpacked/TomorrowPath.exe" --isolated-host `
  --temp-root X:/dev-tmp/tomorrow-path/abertura --products hub reading gaming watch social content finance --side-by-side watch
```

Veja as [medições de abertura e memória e a prova de instalação](../../desktop/README.md#teste-de-fumaça).

## Configuração

As configurações do app usam o prefixo `TOMORROW_PATH_` nas variáveis de ambiente.
Em Ajustes › IA (OpenAI), o botão **Trazer do .env** importa `OPENAI_API_KEY` para o cofre do Windows.
O arquivo é lido quando o usuário aciona esse botão.

Para avaliar o mapeamento de colunas nas amostras sintéticas do repositório, rode
`uv run python -m scripts.ai_eval_mapping --env-file .env`. Essa avaliação manual faz
chamadas à OpenAI. O script usa `OPENAI_MODEL` do arquivo quando presente e permite
escolher outro modelo com `--model`. A configuração da interface continua independente.

Para avaliar sugestões de categoria, rode `uv run python -m scripts.ai_eval_categories --env-file .env`.
O experimento envia à OpenAI 18 descrições inventadas, uma por chamada, e conta os acertos de categoria
e as abstenções nos casos ambíguos. O código de saída é 1 se uma chamada falhar ou a resposta divergir
do gabarito. O experimento não lê extratos nem habilita classificação remota no aplicativo.

| Variável | Para que serve | Padrão |
|---|---|---|
| `TOMORROW_PATH_APP_DB_PATH` | caminho do banco (local e absoluto) | `%LOCALAPPDATA%/TomorrowPath/app.db` |
| `TOMORROW_PATH_FRONTEND_DIST_PATH` | pasta da tela compilada (local e absoluta) | `frontend/dist` |
| `TOMORROW_PATH_MOBILE_PORT` | porta da entrada do celular; precisa ser diferente da do app | 8794 |
| `TOMORROW_PATH_ALLOWED_HOSTS` | lista JSON com os nomes `.ts.net` aceitos na entrada do celular ([celular.md](celular.md)) | vazia (celular desligado) |
| `TOMORROW_PATH_TAILSCALE_OWNER` | login do dono no Tailscale | vazio |
| `TOMORROW_PATH_IMPORT_MAX_BYTES` | tamanho máximo de um arquivo importado | 20 MB |
| `TOMORROW_PATH_WEATHER_CONTACT` | contato enviado ao MET Norway, a reserva do clima | vazio (sem reserva) |
| `TOMORROW_PATH_PLUGGY_CLIENT_ID` | Client ID do Meu Pluggy, usado quando o de Ajustes está vazio | vazio |
| `TOMORROW_PATH_LOCAL_LLM_URL` | endereço do Ollama; só aceita endereço deste PC | vazio (desligado) |
| `TOMORROW_PATH_LOCAL_LLM_MODEL` | modelo do Ollama | vazio |
| `TOMORROW_PATH_E2E_PORT` | porta do servidor do e2e | 18793 |
| `TOMORROW_PATH_E2E_TEMP_ROOT` | pasta onde o e2e cria o banco e os dados da rodada | `tmp/` da worktree |
| `TOMORROW_PATH_E2E_WORKERS` | workers do Playwright | 2 |
| `TOMORROW_PATH_SCAN_BASE` | ramo base da varredura de segredos nos commits | `main` |

As dez primeiras são lidas por `app/settings.py`, só do ambiente do processo: o app não carrega `.env`.

Segredos moram no cofre do Windows (`keyring`, serviço `tomorrowpath`). Os testes usam um cofre em
memória, nunca o real.

## Rodar o gate

Um comando só, a partir da raiz:

```powershell
$testRoot = 'X:/dev-tmp/tomorrow-path/gate-local'
New-Item -ItemType Directory -Force $testRoot | Out-Null
$env:TEMP=$testRoot
$env:TMP=$testRoot
$env:PYTEST_ADDOPTS="--basetemp=$testRoot/pytest -o cache_dir=$testRoot/pytest-cache"
$env:PLAYWRIGHT_OUTPUT_DIR="$testRoot/playwright"
$env:TOMORROW_PATH_E2E_TEMP_ROOT=$testRoot
$env:TOMORROW_PATH_E2E_PORT='18793'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1
```

O X: precisa estar disponível. Troque `gate-local` por um identificador do trabalho e não reutilize uma
pasta que outra sessão esteja usando. Essas variáveis também se aplicam aos testes executados à mão.
Logs e capturas ficam no X:; apague a pasta do trabalho ao terminar, depois de registrar os resultados.

O script roda as 12 etapas abaixo, na ordem, e **para na primeira etapa que falhar**, com o código de
saída dela. No fim imprime o bloco de resumo (HEAD, branch, árvore limpa, uma linha por etapa).
É esse bloco que vai para o relatório, sem edição.

| # | Etapa | Comando | Pasta |
|---|---|---|---|
| 1 | varredura de segredos | `uv run python scripts/scan_secrets.py` | raiz |
| 2 | privacidade das fixtures | `uv run pytest -m privacidade -q` | raiz |
| 3 | ruff check | `uv run ruff check` | raiz |
| 4 | ruff format --check | `uv run ruff format --check` | raiz |
| 5 | mypy | `uv run mypy app core scripts` | raiz |
| 6 | pytest | `uv run pytest -m "not privacidade" -q` | raiz |
| 7 | contrato da API | `uv run python ../scripts/gen_openapi.py --check` e depois `npm run check:api` | `frontend/` |
| 8 | oxlint | `npm run lint` | `frontend/` |
| 9 | build | `npm run build` | `frontend/` |
| 10 | vitest | `npm test` | `frontend/` |
| 11 | e2e desktop | `npx --no-install playwright test --project=desktop` | `frontend/` |
| 12 | e2e celular | `npx --no-install playwright test --project=celular` | `frontend/` |

### Parâmetros

| Parâmetro | Etapas | Quando usar |
|---|---|---|
| (nenhum) | 1 a 12 | rodada final do WP e verificação |
| `-SemE2E` | 1 a 10 | só durante o trabalho. Nunca na rodada final nem na verificação |
| `-SoDocs` | 1 e 2 | WP que só mexe em documentação |

O script também define `VITEST_MAX_WORKERS=2` quando ela não vem definida, porque a máquina é
compartilhada, e limpa `NO_COLOR`.

O Playwright usa dois workers por padrão. Para reduzir a carga em uma máquina compartilhada, defina
`$env:TOMORROW_PATH_E2E_WORKERS='1'` antes de executar o gate. A quantidade de cenários é a mesma.

### O que mais vale saber

- O e2e usa o `dist` que a etapa 9 acabou de gerar. Para rodar só o e2e à mão, faça `npm run build`
  antes, senão ele testa um build antigo.
- Nenhum teste faz rede real. Uma fixture do pytest reprova qualquer conexão fora do loopback, e a
  fixture comum do e2e reprova qualquer requisição que não seja para `127.0.0.1:<porta>`.
- A etapa 1 olha os arquivos do repositório e os commits de `main..HEAD`. Ela nunca abre o `.env`.
- Mudou a API? Regenere o contrato: `uv run python scripts/gen_openapi.py` e, em `frontend/`,
  `npm run gen:api`. Os dois arquivos gerados (`frontend/openapi.json` e `frontend/src/api/types.ts`)
  não se editam à mão.

## Onde ficam os arquivos que o gate produz

| O quê | Onde | Vai para o git? |
|---|---|---|
| Resumo do gate | só no terminal. Para guardar o log inteiro, use `Tee-Object` ([08](../plan/08-gate-e-verificacao.md) §7) | não |
| Log do verificador | `.superpowers/sdd/05-plano/logs/wp-<id>/check-1.log` | não |
| Relatório do WP | `.superpowers/sdd/05-plano/reports/<id>.md` | não |
| Relatório do verificador | `.superpowers/sdd/05-plano/reviews/wp-<id>-verify.md` | não |
| Trace e captura do e2e (só em falha) | `$PLAYWRIGHT_OUTPUT_DIR`, no X:. Só dados sintéticos | não |
| Banco e dados do e2e | `$TOMORROW_PATH_E2E_TEMP_ROOT/e2e-<uuid>/`, no X:, apagado no fim da rodada | não |
| Pasta temporária do pytest | `--basetemp` em `$PYTEST_ADDOPTS`, no X: | não |

As pastas `logs/`, `reports/` e `reviews/` têm um `.gitignore` próprio: o conteúdo fica só neste
computador. `tmp/` e `test-results/` estão no `.gitignore` da raiz. Se a política do sistema
bloquear a remoção de uma pasta temporária, deixe a pasta e informe o caminho no relatório.
