# Captura móvel de Content e Social · v1

SR-53 e CR-310 usam a PWA do TomorrowPath para enviar texto às salas locais. O usuário autoriza cada vínculo no PC e inicia o envio na PWA. A captura é opcional e o compartilhamento do resumo v2 tem autorização própria.

## Destino e autorização

Um `Destination` tem `room`, `scope`, `installation_id` e `owner_id`. Content usa `content` e `default`. Social usa `social` e `personal` ou `work`. A sala confirma que o escopo existe.

`installation_id` é um UUID v4 canônico em minúsculas. A sala o mantém em reinícios normais e gera outro em cada restauração bem-sucedida. `owner_id` é um pseudônimo de 64 dígitos hexadecimais em minúsculas derivado do dono configurado no hub por SHA-256 com domínio próprio. Quando nenhum dono está configurado, o PC usa um pseudônimo de outro domínio e a entrada do Serve continua fechada.

O vínculo é único por sala e fica em memória no hub e na sala. A sala invalida sua autorização quando o servidor reinicia, a base é restaurada, o usuário revoga ou uma autorização é renovada. O hub descarta seus vínculos quando o processo encerra. A PWA usa o destino completo como chave de armazenamento local. Um vínculo novo exige confirmação explícita para reconciliar capturas de uma instalação anterior.

## Rotas do hub

As rotas aceitam POST com JSON de mesma origem, usam `X-TomorrowPath: 1` e respondem com `Cache-Control: no-store`. O limite do JSON é de 64 KiB, inclusive em requisições sem tamanho declarado.

| Rota | Entrada | Resposta 200 |
| --- | --- | --- |
| `/api/room-capture/pair` | `{room, scope, code}` | `Destination` |
| `/api/room-capture/status` | `{}` | `{items: [{room, scope, version, state}]}` |
| `/api/room-capture/forget` | `{room, expected_version}` | `{room}` |
| `/api/mobile/room-capture` | `{kind:"destinations"}` | `{owner_id, items: Destination[], offline?: Room[]}` |
| `/api/mobile/room-capture` | `Operation` | `Result` |

Pareamento, consulta de vínculos e esquecimento exigem a entrada local do PC. O usuário obtém o código de autorização na sala. O código tem 64 caracteres hexadecimais em minúsculas, vale cinco minutos e só a sala pode consumi-lo, uma vez. O hub responde 409 quando já existe um vínculo ativo naquela sala. O usuário pode esquecer esse vínculo no hub ou revogá-lo na sala antes de parear de novo. A opção de revogar na sala encerra a autorização do lado da sala.

`status` devolve apenas os vínculos do hub. Cada item inclui estado `linked` quando a sala confirma o vínculo ou `offline` quando a sala está indisponível, mesmo se nenhuma sala responder. Uma revogação ou sessão divergente confirmada na sala remove o vínculo do estado do hub. A `version` é um UUID v4 canônico em minúsculas, gerado de novo a cada pareamento. Só o `status` local expõe essa versão.

Depois de parear ou retirar um vínculo, consulte `status` de novo. Para esquecer uma sala, passe em `expected_version` a versão que o PC conferiu. O hub compara a versão e remove a credencial em memória sob o mesmo bloqueio, inclusive com a sala offline. Se o vínculo já saiu ou mudou, inclusive após novo pareamento com o mesmo escopo, a resposta é 409. Consulte o estado atual antes de pedir outra ação.

A rota móvel usa a mesma proteção de `/api/mobile/sync` na entrada do Serve. Ela exige o Host autorizado, a identidade exata do dono e a origem HTTPS conferida pelo middleware. Uma consulta autenticada ao hub disponível sempre responde 200 com o `owner_id` atual do hub. `items` contém somente destinos confirmados na hora, todos com o mesmo `owner_id`. O campo opcional `offline` contém apenas os nomes das salas vinculadas que estão indisponíveis, inclusive quando as duas estão fora e `items` está vazio. Sem vínculos ativos ou falhas transitórias, a resposta inclui `owner_id` e `items:[]`. A PWA confere o dono mesmo com a lista vazia e suspende o envio à sala enquanto o destino não for confirmado. Uma recusa 403 na entrada do Serve não devolve o identificador do dono. Salvar em sala indisponível continua respondendo 503.

## Envio e recibo

Uma `Operation` tem os campos de `Destination` mais `kind:"save"`, `draft_id`, `request_id`, `base_revision` e `fields`. Os dois IDs são UUID v4 canônicos em minúsculas. `base_revision` é `null` para criar ou um inteiro entre 1 e 9007199254740991 para corrigir.

No envio, o hub compara primeiro o `owner_id` da operação com o dono atual. Se diferir, responde 403 `not_owner` antes de consultar o vínculo e sem contatar a sala, mesmo que a conta atual já tenha pareado. Para o dono atual, a falta de vínculo responde 403 `capture_forbidden`. Se houver vínculo, uma instalação ou um escopo diferente do vinculado recebe `unavailable`, sem enviar texto.

| Sala | Campos obrigatórios |
| --- | --- |
| Content | `title` não vazio de até 240 caracteres e `public_text` de até 4000 |
| Social | `person` não vazio de até 160 caracteres, `commitment` não vazio de até 500, `due_date` no formato `YYYY-MM-DD` e `draft` de até 4000 |

A sala é responsável pelas validações do produto e pela escrita atômica. Content captura uma pauta e só permite corrigir o título e o texto público de uma pauta móvel editável. Social captura um retorno e só permite corrigir o rascunho se a pessoa, o compromisso e a data permanecerem iguais e o retorno continuar editável. A comparação usa `str.strip()` do Python nos dois valores de `person` e `commitment` e igualdade exata em `due_date`. O corpo da tentativa continua idêntico para o reenvio.

As três formas de `Result` têm `draft_id` e `request_id` iguais aos da operação.

- `saved` inclui a `revision` originalmente gravada para o pedido.
- `conflict` inclui a `revision` atual e somente os `fields` móveis do mesmo alvo editável.
- `unavailable` indica instalação ou escopo divergente para o mesmo dono, alvo removido ou ficha que deixou de ser editável. Também é usado quando algum campo fixo do Social diverge na comparação ou quando `public_text` ou `draft` do PC passa de 4000 caracteres. O recibo não inclui revisão nem campos nesse caso. O usuário resolve a edição no PC.

Em uma falha transitória ou resposta truncada, a PWA mantém o corpo e o `request_id` congelados. A sala retorna o recibo original de um pedido idêntico já gravado. Reusar a chave com corpo diferente recebe 409. Uma correção após conflito usa a revisão conferida e uma nova chave, após decisão explícita do usuário.

O erro do hub tem `{code, message}`. 403 indica dono divergente ou autorização ausente ou revogada. 409 indica sessão divergente, vínculo ainda ativo no pareamento, versão de retirada obsoleta ou conflito da chave. 413 indica limite de corpo. 422 indica dados inválidos. 503 indica indisponibilidade transitória ou resposta da sala incompatível. A PWA recebe somente os dados previstos na descoberta, no destino e no recibo.

## Protocolo do PC

A UI da própria sala usa `X-Room` e `X-Room-Generation` nas três chamadas locais.

| Rota da UI da sala | Entrada | Resposta 200 |
| --- | --- | --- |
| `POST /api/mobile-capture/status` | `{}` | `{state, scope, version}` |
| `POST /api/mobile-capture/grant` | `{scope, expected_version}` | `{scope, code, expires_in:300, version}` |
| `POST /api/mobile-capture/revoke` | `{scope, expected_version}` | `{state:"off", scope:null, version}` |

A `version` da sala é outro UUID v4 canônico em minúsculas e representa o estado `off`, `pending` ou `linked`, independentemente do escopo e do código. Ela muda em todo grant, claim, revoke, expiração, reset, restauração e reinício, mesmo no estado `off` ou no mesmo escopo. A UI lê a versão na sala e a inclui em `expected_version` nas ações. Uma versão obsoleta recebe 409 sem aplicar a ação. Grant exige confirmação explícita. A versão da sala não entra nas requisições de transporte `claim`, `check` e `save`.

O hub só acessa Content em `127.0.0.1:8793` e Social em `127.0.0.1:8795`. Com o mesmo cliente HTTP e sem seguir redirecionamentos ou usar proxy, consulta `GET /api/health` antes de cada chamada. O health confirma `room`, `status:"ok"` e um cabeçalho `X-Room-Generation` opaco. O hub aceita uma geração de até 128 caracteres ASCII visíveis, sem vírgula. Ele transmite a geração conferida e `X-Room` nas três chamadas à sala.

| Rota da sala chamada pelo hub | Entrada | Resposta 200 |
| --- | --- | --- |
| `POST /api/mobile-capture/claim` | `{room,scope,code,owner_id}` | `Destination` e `token` no mesmo objeto |
| `POST /api/mobile-capture/check` | `Destination` | O mesmo `Destination` |
| `POST /api/mobile-capture/save` | `Operation` | `Result` |

`check` e `save` exigem `X-Capture-Token` com o token opaco de 64 caracteres hexadecimais em minúsculas. O hub faz um único `check` para conferir o destino antes de cada envio. Ele verifica a geração novamente logo antes do `save`, para detectar uma troca de servidor ocorrida durante o `check`. A sala revalida a autorização dentro da gravação. Os recibos, a idempotência e a revisão ficam na sala. O hub mantém autorização somente em memória e não persiste o texto enviado.

O contrato da API de navegador é gerado em [openapi.json](../../frontend/openapi.json) e [types.ts](../../frontend/src/api/types.ts).

## Como testar os três aplicativos

Na pasta do TomorrowPath, com os três ambientes Python instalados, os três `frontend/dist` compilados e o
Chromium do Playwright disponível, execute `node scripts/test-room-capture.mjs`. O comando usa por padrão os
vizinhos `content-room` e `social-room`. Consulte `--help` para indicar outras pastas, interpretadores ou um
diretório temporário fora dos repositórios.

O ensaio cria três servidores locais em portas próprias, perfis e bases temporárias. Os serviços opcionais de
assistente e Telegram ficam fora da aplicação de teste. O percurso autoriza as duas salas no PC, recarrega um
rascunho offline em `/m`, volta à rede, confere envio manual, reenvio e correção e verifica onde encontrar a
pauta e o retorno depois de revogar o vínculo. A simulação cobre o navegador móvel em loopback. A instalação da
PWA em aparelho físico e a conexão pelo Tailscale precisam de verificação separada.
