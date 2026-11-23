# 04 — Integrações por API: especificação técnica

Worker A3, 2026-10-24. Produto: **TomorrowPath** (decisão do dono recebida nesta data; onde
documentos anteriores dizem "Mirante", leia TomorrowPath). Base: `01-product-brief.md` (fases e
IDs F-xx), `02-integracao-com-as-salas.md`, `docs/research/01-financas.md` §3.3,
`02-rotina-e-agenda.md` §4–5, `04-reuso-dos-apps-irmaos.md` §5 e `docs/brand/02-voz-e-tom.md`.
Arquivos bancários (OFX, CSV, PDF) ficam com o R4 e não aparecem aqui.

## Resumo

- **Google Calendar (F-20):** OAuth de app desktop com loopback temporário e PKCE em porta efêmera
  (o produto continua em `127.0.0.1:8792`), app publicado como **In production** sem verificação (em Testing o login vence
  a cada 7 dias). Proponho **dois escopos só de leitura**: `calendar.events.readonly` e
  `calendar.calendarlist.readonly`, porque o primeiro sozinho não lista as agendas. Sincronização
  incremental com `syncToken`; `410` reconstrói a geração daquela agenda antes de publicá-la.
- **Meu Pluggy (F-40):** funciona, mas as fontes oficiais se contradizem sobre limite de conexões e
  trial. A API de transações v1 sai do ar depois de 2026-12-31: a F-40 já nasce no
  `GET /v2/transactions` (cursor). IDs instáveis são tratados como o Actual faz: ID externo
  primeiro, depois valor igual e data em ±7 dias. Nada some sem revisão.
- **Contrato das salas (F-35):** JSON Schema v1 completo, **validado localmente** (2 exemplos
  válidos, 12 casos inválidos rejeitados). Timeout total de 2 s, corpo até 64 KiB, sem redirects,
  cache com "última consulta em…".
- **Tailscale Serve (F-41):** `tailscale serve --bg 8794`, nome de máquina neutro antes de ligar o
  HTTPS, app continua em `127.0.0.1`, identidade conferida por `Tailscale-User-Login`, fila offline.
- **MCP (F-44):** SDK oficial `mcp` 2.x (`MCPServer`), stdio, banco aberto só para leitura, 13
  ferramentas de consulta (as 10 daqui mais as 3 fichas do `07`), nenhuma de escrita, desligado por padrão.
  Entregue na V-4 (§5, "Estado").

Legenda: **(V)** verificado na fonte citada, com acesso em 2026-10-24; **(I)** inferido por mim.
As fontes estão na seção 8 com código (G1, P1, T1, M1…).

---

## 0. Regras comuns às cinco integrações

### 0.1 Cliente HTTP

| Regra | Valor | Por quê |
|---|---|---|
| Biblioteca | `httpx` (síncrono ou assíncrono, o mesmo do resto do backend) | permite `httpx.MockTransport` nos testes (V, [X1]) |
| Clientes oficiais do Google | **não usar** `google-api-python-client` nem `google-auth-oauthlib` | usam outra pilha HTTP (sem `MockTransport`), e o exemplo oficial grava o token em `token.json` em texto puro (V, [G6]); a superfície que usamos é pequena (I) |
| `follow_redirects` | `False` em tudo | redirect inesperado é erro, não caminho (I) |
| `trust_env` | `False` no cliente das salas | variável `HTTP_PROXY` do Windows não pode desviar chamada de loopback (I) |
| Timeouts | Google e Pluggy: 10 s; salas: 2 s total | (I) |
| Retentativa | backoff exponencial truncado: `min(2^n + jitter_ms, 32 s)`, no máximo 5 tentativas, só em 429, 403 de cota, 5xx e erro de rede | fórmula do Google (V, [G7]) |
| Log | nunca registrar token, `client_secret`, `apiKey`, corpo de resposta de banco nem descrição de lançamento; só código HTTP, rota e duração | princípio do brief e A2 (I) |

### 0.2 Onde ficam segredos

Biblioteca `keyring`, backend "Windows Credential Locker" (V, [X2]). Serviço único
`tomorrowpath`; uma entrada por segredo.

| Segredo | Onde | Chave no keyring | Observação |
|---|---|---|---|
| Refresh token do Google | keyring | `google.refresh_token` | o único segredo de longa duração do Google |
| Access token do Google | **só memória** | — | vale cerca de 1 h; refeito ao iniciar (I) |
| `client_id` do Google | settings (`.env` local, fora do Git) | — | não é segredo |
| `client_secret` do Google | keyring | `google.client_secret` | o Google diz que app desktop "cannot keep secrets confidential" (V, [G1]); guardar no keyring custa nada |
| `clientId` da Pluggy | settings | — | |
| `clientSecret` da Pluggy | keyring | `pluggy.client_secret` | dá acesso a todos os dados bancários conectados |
| `apiKey` da Pluggy | **só memória** | — | vale 2 h (V, [P2]) |
| IDs dos itens da Pluggy | SQLite | — | não dão acesso sozinhos (I) |
| Chave, segredo e passphrase da OKX | keyring | `okx.api_key`, `okx.secret_key`, `okx.passphrase` | só leitura; o app recusa `perm` diferente de `read_only` (V-7) |
| Chave do Tiingo | keyring | `tiingo.api_key` | cotação dos EUA (V-9). O Alpha Vantage reserva usa a sua chave do mesmo jeito |
| Chave do Last.fm | keyring | `lastfm.api_key` | o usuário do Last.fm é público e fica no SQLite (X-9) |
| Login do Tailscale permitido | settings | — | `TOMORROW_PATH_TAILSCALE_OWNER=felipe@…` |
| Chave da OpenAI | keyring | `openai.api_key` | só para a sugestão de formato de planilha (ADR-13), desligada por padrão |

Limite honesto: qualquer processo rodando com o mesmo usuário do Windows consegue ler o keyring.
O README do `keyring` diz sobre o backend do Windows: "No analysis has been performed" (V, [X2]).
O keyring protege contra o arquivo vazar (backup, Git, sincronização de pasta), não contra malware
local (I).

### 0.3 Estado de cada integração e texto para a pessoa

Cada integração guarda uma linha `integration_state(name, status, last_success_at, last_error_code,
detail)`. `status` ∈ `desligada`, `ok`, `atrasada`, `precisa_entrar`, `erro`. A tela mostra sempre
a última sincronização com data e hora, nunca só "erro" (voz e tom: "honesta", "concreta").

### 0.4 Testes sem rede (padrão para todas)

- Cada cliente recebe o `httpx.Client` por injeção; nos testes, `httpx.Client(transport=httpx.MockTransport(handler))` (V, [X1]).
- O `handler` é um roteador pequeno: `(método, caminho, parâmetros) → fixture`. As fixtures ficam
  em `tests/fixtures/<integração>/<cenário>.json`, anonimizadas à mão, com um README curto dizendo
  de onde veio cada uma.
- O relógio é congelado (dependência `clock` injetada), porque quase toda regra aqui depende de
  "agora" (I).
- Um teste por cenário de falha listado em cada seção. O CI nunca chama a rede; um script manual
  (`scripts/smoke_<integração>.ps1`) roda contra a conta real e é opcional.

---

## 1. Google Calendar — F-20 (MVP, fase 2) e F-42 (V1)

### 1.1 Objetivo

- **F-20:** ler eventos de todas as agendas escolhidas para montar o Hoje (reuniões, tempo livre,
  capacidade) e a Semana. Só leitura.
- **F-42 (V1):** escrever blocos de tempo de metas numa agenda secundária chamada "TomorrowPath",
  criada pelo app. Nunca escrever em outra agenda.

### Estado em 29/10/2026

**Implementado com API simulada (WP 2.1), ainda sem conexão real.** O dono autorizou antecipar o
pacote sem o projeto Google. O orquestrador confirmou os dois escopos da §1.3, listener loopback
temporário em porta efêmera, `singleEvents=false`, expansão local com `python-dateutil` e polling
a cada dez minutos. A conta real ainda precisa confirmar consentimento, escopos concedidos,
callback e equivalência de horários e recorrências na primeira leitura.

Client ID e Client Secret são digitados em Ajustes › Google e guardados no cofre `tomorrowpath`
(`google.client_id` e `google.client_secret`); o refresh token usa `google.refresh_token`.
A configuração pelo `.env` não é usada neste fluxo, substituindo a proposta da tabela 0.2.

### 1.2 Configuração no Google Cloud (uma vez, feita pelo dono)

| # | Onde | O que fazer | Fonte |
|---|---|---|---|
| 1 | console.cloud.google.com | Criar projeto `tomorrowpath-pessoal` | — |
| 2 | APIs e serviços | Ativar "Google Calendar API" | (V, [G6]) |
| 3 | Google Auth Platform › Branding | Nome do app "TomorrowPath"; e-mail de suporte e de contato = o do dono | menu (V, [G6]) |
| 4 | Google Auth Platform › Audience | Tipo **External**. Conta @gmail.com não tem organização, então não pode usar Internal | (V, R2 §4.2 citando Cloud Help 13464323) |
| 5 | Google Auth Platform › Data Access | Adicionar `calendar.events.readonly` e `calendar.calendarlist.readonly` | (V, [G4]) |
| 6 | Google Auth Platform › Audience | **Publish app** → status **In production**. Não pedir verificação | "Status changes to In production after you select the 'Publish app' button" (V, [G5]) |
| 7 | Google Auth Platform › Clients › Create Client | Tipo **Desktop app**, nome "TomorrowPath local". Baixar o JSON | (V, [G6]) |
| 8 | TomorrowPath › Ajustes › Google | Colar Client ID e Client Secret; ambos vão para o cofre do Windows. O arquivo baixado não é importado nem apagado pelo app | WP 2.1 |

**Por que In production e não Testing:** em Testing, "Test user authorizations expire seven days
from the time of consent", e o refresh token vence junto (V, [G5]). Isso viraria um login por
semana.

**O que acontece em In production sem verificação** (V, [G5]):
- a pessoa vê o aviso "Unverified apps" ao consentir (escopos sensíveis);
- o projeto fica limitado a **100 usuários novos na vida inteira do projeto**, sem como zerar.
  Para um usuário, irrelevante; mas não reaproveite este projeto para outra coisa.

**Risco:** há relato de "Application blocked" em app publicado sem verificação (R2 §4.2, fonte
comunitária). Teste com a conta real logo na fase 0, antes de depender disso (I).

### 1.3 Escopos

| Fase | Escopo | O que permite (texto do Google) | Por que |
|---|---|---|---|
| MVP | `https://www.googleapis.com/auth/calendar.events.readonly` | "View events on all your calendars." | ler eventos (V, [G4]) |
| MVP | `https://www.googleapis.com/auth/calendar.calendarlist.readonly` | "See the list of Google calendars you're subscribed to." | **necessário para listar as agendas**: `calendarList.list` exige `calendar.readonly`, `calendar`, `calendar.calendarlist` ou `calendar.calendarlist.readonly`; `calendar.events.readonly` não está na lista (V, [G8]) |
| V1 (F-42) | `https://www.googleapis.com/auth/calendar.app.created` | "Make secondary Google calendars, and see, create, change, and delete events on them." | escrever só na agenda que o próprio app criou (V, [G4]) |

**Decisão de 29/10/2026:** o orquestrador adotou os dois escopos acima e a escolha por lista enquanto a T-4 aguarda resposta. O brief original citava só `calendar.events.readonly`. Sem
`calendarlist.readonly`, o app só enxerga a agenda `primary` ou depende de a pessoa colar o ID de
cada agenda. Foram implementados os dois escopos: continuam só leitura e o segundo só mostra nomes de
agendas. Alternativa se o dono preferir um escopo só: MVP lê apenas `primary`.

Escopos descartados: `calendar.readonly` (vê também configurações e baixa agendas inteiras),
`calendar.events` (escreve em todas), `calendar.freebusy` (não precisamos: calculamos livre/ocupado
dos próprios eventos).

**Consentimento parcial:** a pessoa pode desmarcar um escopo na tela do Google. A resposta do
token traz `scope` com o que foi concedido; o app deve conferir e desligar o que depende do escopo
negado (V, [G3]).

### 1.4 Fluxo de autenticação (loopback + PKCE)

```mermaid
sequenceDiagram
    participant UI as Navegador (UI)
    participant API as TomorrowPath 127.0.0.1:8792
    participant G as accounts.google.com
    UI->>API: POST /api/time/calendar/connect (cabeçalho de mutação)
    API->>API: gera state (32 bytes) e code_verifier (64 bytes aleatórios); guarda 5 min
    API-->>UI: { authorization_url }
    UI->>G: abre authorization_url no navegador
    G-->>UI: consentimento (aviso de app não verificado)
    G->>API: GET http://127.0.0.1:porta-efêmera/oauth/callback?code=…&state=…
    API->>G: POST oauth2.googleapis.com/token (code + code_verifier)
    G-->>API: access_token, refresh_token, expires_in, scope
    API->>API: confere scope; refresh_token → keyring; access_token → memória
    API-->>UI: 303 para http://127.0.0.1:8792/ajustes#google
```

Detalhes:

1. **Redirect URI:** `http://127.0.0.1:<porta-efêmera>/oauth/callback`. O listener abre só
   durante o login e fecha após sucesso, novo login, desconexão ou cinco minutos.
   Confere Host exato, caminho e `state` de uso único; não registra a query em log.
   A porta fixa 8792 era a proposta inicial; o WP 2.1 segue o listener efêmero da arquitetura
   e do ADR-06, conforme decisão do orquestrador de 29/10/2026.
2. **URL de autorização:** `https://accounts.google.com/o/oauth2/v2/auth` com `client_id`,
   `redirect_uri`, `response_type=code`, `scope` (separado por espaço), `code_challenge`,
   `code_challenge_method=S256`, `state` e `login_hint` opcional (V, [G1]). O verifier tem de 43 a
   128 caracteres; o challenge é Base64URL sem padding do SHA-256 (V, [G1]). Se o método for
   omitido, o padrão é `plain` — sempre mandar `S256` (V, [G1]).
3. **`access_type=offline` não é necessário:** para apps instalados o refresh token sempre vem
   (V, [G1]). Ao reconectar, usar `prompt=consent` para garantir um refresh token novo (I).
4. **Troca do código:** `POST https://oauth2.googleapis.com/token`,
   `application/x-www-form-urlencoded`, com `client_id`, `client_secret` (opcional para desktop),
   `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri` (V, [G1]).
5. **Callback:** recusa `state` desconhecido, vencido ou já usado (`400`, página simples "Este link
   de login expirou. Volte ao TomorrowPath e tente de novo."). O callback é `GET` e não leva o
   cabeçalho de mutação; a proteção é o `state` de uso único (I).
6. **Renovação:** `POST https://oauth2.googleapis.com/token` com `grant_type=refresh_token` (V, [G1]),
   feita quando faltar menos de 5 min para `expires_in` ou ao receber `401`.
7. **Desconectar:** `POST https://oauth2.googleapis.com/revoke` com o token; revogar o access token
   revoga também o refresh (V, [G1]). Depois, apagar a entrada do keyring e o cache de eventos.

**Exemplo de resposta do token (resumida):**

```json
{
  "access_token": "ya29.a0…",
  "expires_in": 3599,
  "refresh_token": "1//0g…",
  "scope": "https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "token_type": "Bearer"
}
```

**F-42 (V1):** um novo fluxo pedindo os três escopos. Se a pessoa negar `calendar.app.created`, a
F-42 fica desligada e o resto continua.

### 1.5 Endpoints

**a) Listar agendas** — `GET https://www.googleapis.com/calendar/v3/users/me/calendarList`
(aceita `syncToken`; `showDeleted` e `showHidden` não podem ser `false` junto com ele) (V, [G8]).

```json
{
  "kind": "calendar#calendarList",
  "nextSyncToken": "CPj…",
  "items": [
    { "id": "alex@example.com", "summary": "Alex", "primary": true,
      "accessRole": "owner", "timeZone": "America/Sao_Paulo", "selected": true },
    { "id": "pt.brazilian#holiday@group.v.calendar.google.com", "summary": "Feriados no Brasil",
      "accessRole": "reader", "timeZone": "America/Sao_Paulo", "selected": true },
    { "id": "c_7f3…@group.calendar.google.com", "summary": "Trabalho (compartilhada)",
      "accessRole": "freeBusyReader" }
  ]
}
```

Campos usados (V, [G9]): `id`, `summary`/`summaryOverride`, `primary`, `selected`, `hidden`,
`deleted`, `timeZone`, `accessRole` (`freeBusyReader`, `reader`, `writerWithoutPrivateAccess`,
`writer`, `owner`). Regra do app: começar com `primary` e as agendas `selected` marcadas; a pessoa
escolhe em Ajustes. Agenda com `deleted: true` some da escolha e tem o cache apagado.

**b) Eventos** — `GET https://www.googleapis.com/calendar/v3/calendars/{calendarId}/events`
(V, [G2]).

Sincronização completa (primeira vez ou depois de `410`):

```
GET …/calendars/primary/events?singleEvents=false&showDeleted=true&maxResults=1000
Authorization: Bearer ya29.…
```

Incremental:

```
GET …/calendars/primary/events?singleEvents=false&showDeleted=true&maxResults=1000&syncToken=CPj…
```

Resposta resumida:

```json
{
  "kind": "calendar#events",
  "summary": "Alex",
  "timeZone": "America/Sao_Paulo",
  "accessRole": "owner",
  "nextSyncToken": "CKD…",
  "items": [
    { "id": "4kq…", "status": "confirmed", "summary": "Reunião com cliente",
      "start": { "dateTime": "2026-10-26T14:00:00-03:00" },
      "end":   { "dateTime": "2026-10-26T15:00:00-03:00" },
      "transparency": "opaque", "eventType": "default",
      "attendees": [ { "email": "felipe@gmail.com", "self": true, "responseStatus": "accepted" } ],
      "updated": "2026-10-20T13:02:11.000Z", "htmlLink": "https://www.google.com/calendar/event?eid=…" },
    { "id": "9a1…_20261026T123000Z", "status": "confirmed", "summary": "Daily",
      "recurringEventId": "9a1…", "originalStartTime": { "dateTime": "2026-10-26T09:30:00-03:00" },
      "start": { "dateTime": "2026-10-26T09:30:00-03:00", "timeZone": "America/Sao_Paulo" },
      "end":   { "dateTime": "2026-10-26T09:45:00-03:00", "timeZone": "America/Sao_Paulo" } },
    { "id": "b77…", "status": "confirmed", "summary": "Feriado",
      "start": { "date": "2026-11-02" }, "end": { "date": "2026-11-03" }, "transparency": "transparent" },
    { "id": "c90…", "status": "cancelled" }
  ]
}
```

Parâmetros e restrições (V, [G2]):

| Parâmetro | Uso | Regra oficial |
|---|---|---|
| `singleEvents=false` | guarda séries e exceções; expande localmente só o intervalo pedido | estratégia da arquitetura, adotada na 2.1 |
| `timeMin` / `timeMax` | não são enviados; o cache conserva as séries | não podem ser combinados com `syncToken` |
| `syncToken` | incremental | não combina com `iCalUID`, `orderBy`, `q`, `timeMin`, `timeMax`, `updatedMin`, `privateExtendedProperty`, `sharedExtendedProperty`; `showDeleted` não pode ser `false` |
| `maxResults` | 1000 | padrão 250, máximo 2500 |
| `pageToken` | páginas | o `nextSyncToken` vem **só na última página** (V, [G3b]) |
| `eventTypes` | não usar | sem ele, todos os tipos vêm |

A sincronização completa e a incremental usam os mesmos parâmetros fixos. A proposta anterior
usava `singleEvents=true` e levantava o risco de expansão futura ilimitada; o WP 2.1 resolveu isso
conservando séries e exceções (`false`) e expandindo apenas o intervalo solicitado, com até um ano
por consulta e limite de ocorrências por série. A primeira conta real ainda precisa ser conferida.

### 1.6 Regras de interpretação

| Caso | Como o Google representa | O que o TomorrowPath faz |
|---|---|---|
| Evento apagado | `status: "cancelled"`; "Deleted events are only guaranteed to have the `id` field populated" (V, [G10]) | apaga do cache local |
| Instância cancelada de uma série | `status: "cancelled"` com `recurringEventId` e `originalStartTime` (V, [G10]) | apaga só aquela instância |
| Recorrência | série com `recurrence`; exceções com `recurringEventId` e `originalStartTime` | `python-dateutil` expande no intervalo da tela; exceção movida substitui o horário original, cancelada suprime só aquela ocorrência |
| Dia inteiro | `start.date` / `end.date`; `end` é exclusivo (V, [G10]) | guarda como data local, nunca converte para UTC; mostra numa faixa no topo do Hoje; **não consome capacidade**, exceto `eventType: "outOfOffice"`, que zera a capacidade do dia (I) |
| Fuso | `dateTime` RFC 3339 com offset; `timeZone` IANA, obrigatório em recorrentes (V, [G10]) | guarda o instante em UTC + o fuso original; exibe no fuso do PC (`America/Sao_Paulo`). Brasil sem horário de verão desde 2019 (I), mas não presumir: usar `zoneinfo` |
| Recusado | `attendees[]` com `self: true` e `responseStatus: "declined"` (V, [G10]) | some do plano do dia; aparece riscado em "ver todos" |
| Talvez | `responseStatus: "tentative"` | conta como ocupado, com o rótulo "talvez" |
| Sem resposta | `responseStatus: "needsAction"` | conta como ocupado, com o rótulo "sem resposta" (I: melhor errar para menos tempo livre) |
| Livre | `transparency: "transparent"`: "does not block time on the calendar" (V, [G10]) | aparece, mas não ocupa capacidade |
| Tipos especiais | `eventType` ∈ `default`, `birthday`, `focusTime`, `outOfOffice`, `workingLocation`, `fromGmail` (V, [G10]) | `birthday` e `workingLocation` não ocupam; `focusTime` ocupa e aparece como bloco próprio |
| Agenda só livre/ocupado | `accessRole: "freeBusyReader"` (V, [G9]) | eventos sem título viram "Ocupado" (I: o formato exato do evento nesse caso deve ser conferido na conta real) |

**Ocupado** = `status ≠ cancelled` e `transparency ≠ transparent` e não recusado e não é dia
inteiro e `eventType ∉ {birthday, workingLocation}`. A capacidade do dia (fórmula na A2) usa só
esses intervalos, com sobreposições unidas.

### 1.7 Sincronização

| Quando | O quê |
|---|---|
| Ao conectar | `calendarList` completo, depois carga completa de cada agenda escolhida |
| Ao abrir o Hoje | incremental de todas as agendas se a última tiver mais de 5 min |
| Em segundo plano | incremental a cada 10 min enquanto o app estiver rodando |
| Botão "Buscar eventos agora" | incremental imediato |
| Webhook (push) | **não usar**: exige HTTPS público com certificado válido (R2 §4.1, V) |

Uma agenda por vez, em série. Grava os itens e o `nextSyncToken` **na mesma transação** SQLite,
só depois da última página; se cair no meio, o token antigo continua valendo e a próxima rodada
recomeça (I).

**`410 Gone`:** invalida o cursor apenas daquela agenda e reconstrói em uma geração nova.
A geração anterior continua visível como atrasada. Eventos e cursor novos só são publicados
juntos depois da última página; falha conserva a leitura anterior, nunca apresenta metade como atual.

### 1.8 Limites e cotas

| Limite | Valor | Fonte |
|---|---|---|
| Requisições por minuto por projeto | 10.000 | (V, [G7]) |
| Por minuto por usuário por projeto | 600 | (V, [G7]) |
| Por dia por projeto | 1.000.000 | (V, [G7]) |
| Erro ao estourar | `403 usageLimits` ou `429 usageLimits` | (V, [G7]) |
| Refresh tokens vivos por conta e por client ID | 100; o mais antigo é invalidado sem aviso | (V, [G3]) |
| Refresh token sem uso | vence em 6 meses | (V, [G3]) |
| Usuários do app não verificado | 100 novos, na vida do projeto | (V, [G5]) |

Uso estimado: 3 agendas × 4 chamadas/h × 24 h ≈ 300 chamadas/dia (I). Folga enorme.

### 1.9 Falhas e reação

| Situação | Detecção | Reação | Texto na tela |
|---|---|---|---|
| Access token vencido | `401 authError` (V, [G7b]) | renova uma vez e repete | nada |
| Refresh recusado | `invalid_grant` no `/token` (V, [G3]) | `status=precisa_entrar`; mantém o cache | "O Google pediu para entrar de novo. A agenda mostra os eventos até a última sincronização, hoje às 09:12." [Entrar no Google] (texto da voz e tom) |
| Escopo negado | `scope` da resposta sem o escopo | liga só o que foi concedido | "O Google não deu acesso à lista de agendas. O TomorrowPath vai ler só a agenda principal." [Conectar de novo] |
| Token de sync inválido | `410` | carga completa daquela agenda | nada |
| Cota ou limite | `403 rateLimitExceeded`/`userRateLimitExceeded`, `429` (V, [G7b]) | backoff (0.1) | nada; se passar de 1 h: "Agenda atrasada: última sincronização às 09:12. O TomorrowPath tenta de novo sozinho." |
| Agenda sumiu ou acesso removido | `404 notFound` | marca a agenda como indisponível, mantém cache com aviso | "A agenda 'Trabalho' não está mais acessível. Os eventos mostrados são de 20/10." [Tirar da lista] |
| Google fora | `500 backendError`, erro de rede | backoff | "Sem conexão com o Google. Mostrando eventos até 09:12." |
| `400` | parâmetro inválido | **não repetir** ("permanent error", V, [G7b]); registra para correção | "Não deu para buscar a agenda. Isso é um defeito do TomorrowPath; os eventos de antes continuam aqui." |

### 1.10 Texto de permissão (atualiza o da voz e tom)

> **Conectar o Google Agenda**
>
> O TomorrowPath vai pedir ao Google permissão só para **ler os eventos** e **ver a lista das
> suas agendas**, para mostrar reuniões e o tempo livre na tela Hoje.
>
> - Não cria, não muda e não apaga eventos.
> - Não lê e-mails.
> - A chave de acesso fica no cofre do Windows, neste PC.
>
> O Google vai mostrar o aviso de app não verificado. É esperado: este app é de uso pessoal. Para
> continuar, abra "Avançado" e escolha seguir para o app.
>
> [Continuar no Google] [Deixar para depois]

Na F-42 entra a linha: "Cria e edita eventos **só** na agenda 'TomorrowPath', que o próprio app
cria."

### 1.11 Testes sem rede

Fixtures em `tests/fixtures/google/`:

| Cenário | O que verifica |
|---|---|
| `calendarlist_full.json` | escolhe `primary` + `selected`; ignora `deleted` |
| `events_full_p1.json` + `events_full_p2.json` | `nextPageToken` → segunda página; `nextSyncToken` só na última; grava token e itens juntos |
| `events_incremental_cancelled.json` | evento apagado (só `id`) e instância cancelada (com `recurringEventId`) |
| `events_410.json` | apaga cache só daquela agenda e refaz a carga |
| `token_401_then_refresh` | renova e repete uma vez; segunda falha não entra em laço |
| `token_invalid_grant.json` | `status=precisa_entrar`, cache intacto |
| `events_allday_outofoffice.json` | dia inteiro não ocupa; `outOfOffice` zera a capacidade |
| `events_declined_tentative.json` | recusado fora do plano; talvez e sem resposta ocupam |
| `events_tz_newyork.json` | evento criado em `America/New_York` aparece na hora certa de Brasília |
| `oauth_state_mismatch` | callback recusa `state` errado ou reutilizado |
| `oauth_scope_partial.json` | resposta sem `calendarlist.readonly` desliga a lista |
| `quota_429.json` | backoff com relógio falso; desiste após 5 tentativas |

Cálculo de capacidade testado à parte, com eventos sobrepostos.

---

## 2. Meu Pluggy — F-40 (V1)

### Estado em 28/10/2026

**Entregue (WP V-1), desligado por padrão.** Cliente em `core/integrations/pluggy.py` (destino fixo
`https://api.pluggy.ai`, sem redirect, timeout de 10 s, até 5 tentativas), só `POST /auth` e leitura de item,
contas, faturas e `GET /v2/transactions` com cursor (cursor ausente, repetido ou de outro host é recusado). O
`clientSecret` mora no keyring (`pluggy.client_secret`); o `apiKey` fica na memória e se renova após 110 minutos.
A busca monta um lote de importação na mesma prévia dos arquivos: nada é aplicado antes da confirmação. Roda ao
abrir o app quando a última passou de 12 h e pelo botão; a primeira janela é de até 12 meses, e depois 90 dias.
Até 5 conexões ativas. A regra de identidade de §2.6 vale como descrita (ID atual, depois valor igual com data em
±7 dias). O que desapareceu do banco vira marca para revisão, com "Manter lançamento" ou "Apagar lançamento".
Só em reais: outra moeda é recusada com `pluggy_currency`. Fica por conferir, na primeira busca real, o sinal do
cartão: o código inverte o de `CREDIT`, por hipótese (decisão 50 de `06`). A Resolução Conjunta nº 21/2026 foi
lida (§2.8) e não se presumiu dispensa; a F-40 continua desligável sem perda.

### 2.1 O que é

O Meu Pluggy é um app gratuito da Pluggy (instituição participante do Open Finance) onde a pessoa
conecta os próprios bancos e gerencia consentimentos (V, [P1][P4]). Um desenvolvedor pessoa física
não acessa o Open Finance direto (R1 §3.3, V). O caminho é: dados no Meu Pluggy → aplicação no
Dashboard da Pluggy → API `api.pluggy.ai` com `clientId`/`clientSecret`. O "conector MeuPluggy" é
"um proxy gratuito" que lê o que a pessoa já conectou (V, [P3]).

**Objetivo no TomorrowPath:** trazer lançamentos de conta e cartão sem baixar arquivo, como fonte
**opcional**. O arquivo (OFX/CSV/PDF, R4) continua sendo o caminho principal e a reserva.

### 2.2 As fontes oficiais se contradizem

| Tema | Página de preços [P3] | Guia de API do Meu Pluggy [P4] | README do repositório [P1] | Docs do Actual [P6] |
|---|---|---|---|---|
| Limite | "5 conexões ativas por titular" | nenhum limite citado | nenhum | — |
| Trial | 15 dias; depois "as conexões bancárias pausam até você escolher um plano" | "O período de trial não vence para este uso" | 15 dias; dá para puxar dados depois | depois do trial "the connector list configuration will not be editable" |
| Atualização | — | conexão original atualizada a cada 24 h; itens na sua aplicação têm `nextAutoSyncAt: null` | diária | "may vary by financial institution" |
| Recursos | sem SLA, sem Pix, sem categorização automática, sem KYC | API REST; cita MCP e CLI sem instruções | — | — |

Todas (V) na data de acesso. **Minha leitura (I):** a página de preços fala do produto comercial e
o guia do Meu Pluggy é a regra específica para titular; mas o relato do Actual mostra que algo
trava depois do trial. **Recomendação:** fazer toda a configuração numa sentada só, durante os
primeiros dias: conectar todos os bancos (até 5) no Meu Pluggy e vincular cada um na aplicação
antes do dia 15. Planejar como se o limite de 5 valesse.

### 2.3 Passo a passo para o titular

| # | Onde | O que fazer | Fonte |
|---|---|---|---|
| 1 | meu.pluggy.ai | Criar conta e conectar cada banco (consentimento no app do banco). Cada conexão vira um Item | (V, [P1][P4]) |
| 2 | dashboard.pluggy.ai | Criar conta de desenvolvedor e uma aplicação; abrir a aplicação de demonstração | (V, [P1][P4]) |
| 3 | Dashboard › aplicação | Incluir o conector MeuPluggy na lista de conectores | (V, [P1]) |
| 4 | Dashboard › "Ir para Demo" | Vincular o Meu Pluggy por OAuth, **uma vez por banco** (não por conta) | (V, [P1][P6]) |
| 5 | Dashboard › Demo › menu ⋮ | "Copiar Item ID" de cada banco | (V, [P6]) |
| 6 | Dashboard › aplicação | Copiar `clientId` e `clientSecret` | (V, [P4][P6]) |
| 7 | TomorrowPath › Ajustes › Dinheiro › Meu Pluggy | Colar as credenciais e os Item IDs; ligar cada conta Pluggy a uma conta do TomorrowPath | (I) |

**Por que colar Item IDs à mão:** `GET /v2/items` devolve `403` para contas Meu Pluggy; listar
itens é recurso opt-in de empresa. A própria página recomenda guardar o id de cada item (V, [P4]).

### 2.4 Autenticação

```
POST https://api.pluggy.ai/auth
Content-Type: application/json

{ "clientId": "6f1c…", "clientSecret": "••••" }
```

```json
{ "apiKey": "eyJhbGciOi…" }
```

- Campos `clientId`, `clientSecret` → `apiKey` (V, [P2]).
- A `apiKey` "expires after 2 hours" (V, [P2b]). Guardar só em memória, renovar com 1 h 50 de vida
  ou ao receber `401`/`403`.
- Todas as outras chamadas levam o cabeçalho `X-API-KEY: <apiKey>` (V, [P4][P7]).
- Não precisamos do `connect_token` (widget de conexão): a conexão é feita no Meu Pluggy (I).

### 2.5 Endpoints usados

| Endpoint | Para quê | Campos usados |
|---|---|---|
| `GET /items/{id}` | saúde da conexão | `status`, `executionStatus`, `lastUpdatedAt`, `error.code/message`, `consentExpiresAt`, `nextAutoSyncAt` (V, [P8]). O enum completo de `status` não aparece na página; o exemplo mostra `UPDATED` e `SUCCESS` (V) |
| `GET /accounts?itemId={id}` | contas do banco | `id`, `type` (`BANK`/`CREDIT`), `name`, `balance`, `currencyCode`, `owner`, `updatedAt` (V: guia [P4] e código do Actual [P9]); `subtype`, `number`, `creditData` (I: conferir na referência) |
| `GET /v2/transactions?accountId=…` | lançamentos, paginação por cursor | ver abaixo |
| `GET /bills?accountId=…` | faturas do cartão | `id`, `dueDate`, `billClosingDate`, `totalAmount`, `totalAmountCurrencyCode`, `minimumPaymentAmount`, `allowsInstallments`, `financeCharges[]`, `payments[]` (V, [P10]) |

**Transações: usar a v2 desde o primeiro dia.** O `GET /transactions` (página/número) está
"deprecated" e "slated for removal after 2026-12-31"; a substituta é `GET /v2/transactions` com
cursor (V, [P7]). Contas criadas a partir de junho de 2026 já usam o cursor por padrão (V, [P11]).

Paginação v2: a resposta tem `results` e `next`; `next` é uma URL cujo parâmetro `after` é o
cursor da próxima página; repetir até `next` ser `null` (V, [P12], README do SDK oficial). O nome
exato do filtro de data na query (`from` ou `dateFrom`) **não foi confirmado** na referência da v2
(a página deu 404 nesta data): o SDK usa a opção `dateFrom` (V, [P12]); a v1 usava `from`/`to`
(V, [P7]). Conferir antes de implementar.

```
GET https://api.pluggy.ai/v2/transactions?accountId=1b2c…&from=2026-07-26
X-API-KEY: eyJhbGciOi…
```

```json
{
  "results": [
    {
      "id": "9e0f…", "accountId": "1b2c…", "date": "2026-10-18T03:00:00.000Z",
      "description": "Amazon Marketplace", "descriptionRaw": "AMAZON MARKETPLACE",
      "amount": 157.9, "amountInAccountCurrency": null, "currencyCode": "BRL",
      "type": "DEBIT", "status": "POSTED", "category": "Shopping",
      "creditCardMetadata": { "installmentNumber": 2, "totalInstallments": 3,
        "totalAmount": 473.7, "purchaseDate": "2026-09-18T03:00:00.000Z", "billId": "5d6e…" },
      "merchant": { "name": "Amazon", "businessName": "AMAZON SERVICOS DE VAREJO DO BRASIL LTDA" },
      "createdAt": "2026-10-19T06:12:40.000Z", "updatedAt": "2026-10-19T06:12:40.000Z"
    }
  ],
  "next": "https://api.pluggy.ai/v2/transactions?accountId=1b2c…&after=eyJpZCI6…"
}
```

Nomes de campos (V, [P7]): `id`, `accountId`, `date`, `description`, `descriptionRaw`,
`currencyCode`, `amount`, `amountInAccountCurrency`, `balance`, `category`, `status`, `type`,
`operationType`, `paymentData`, `merchant`, `providerCode`, `providerId`, `createdAt`,
`updatedAt` e `creditCardMetadata` (`installmentNumber`, `totalInstallments`, `totalAmount`,
`purchaseDate`, `billId`, `payeeMCC`, `cardNumber`, `billPostDate`…). **Valores do exemplo são
fictícios.**

Mapeamento para o modelo (A2):

| Pluggy | TomorrowPath | Regra |
|---|---|---|
| `amount` (número com casas) | centavos inteiros | `Decimal(str(amount))` × 100, arredondado; nunca `float` (I) |
| sinal em conta `CREDIT` | saída positiva no cartão | o Actual inverte o sinal das contas `CREDIT` (V, [P9]); confirmar com fixture real (I) |
| `amountInAccountCurrency` + `currencyCode` | valor original e moeda (F-14) | compra internacional: moeda e valor original guardados; IOF vem como lançamento próprio (I) |
| `creditCardMetadata.installmentNumber/totalInstallments` | parcela "2 de 3" (F-14) | o Actual recalcula a data da parcela a partir de `purchaseDate` + (n − 1) meses (V, [P9]) |
| `creditCardMetadata.billId` + `/bills` | fatura (F-14) | liga lançamento à fatura |
| `status: "PENDING"` | **não grava** | o Actual separa `PENDING` de lançado (V, [P9]); pendente muda e some (I) |
| `category` | sugestão, não decisão | regra do TomorrowPath (F-16) vence (I) |
| `descriptionRaw` | descrição original | entra na chave de conteúdo |
| `cardNumber`, `paymentData.documentNumber` | **descartar** | não precisamos de número de cartão nem CPF de terceiros (I) |

### 2.6 Sincronização e IDs instáveis

- **Frequência:** a origem atualiza a cada 24 h (V, [P4]). O app busca **uma vez por dia**, ao
  abrir, se a última busca tiver mais de 12 h, e pelo botão "Atualizar pelo Meu Pluggy". Nada de
  segundo plano a cada hora (I).
- **Janela:** a cada rodada, relê os **últimos 90 dias** de cada conta. Na primeira, até 12 meses
  (o Open Finance garante pelo menos 12 meses de histórico; R1 §3.3, V).
- **Problema:** a Pluggy pode apagar uma transação e recriá-la com outro `id` quando o banco muda a
  descrição (R1 §3.3, V [S2]).

**Como o Actual Budget resolve** (V, lido em `actualbudget/actual@0d896ab`, arquivos
`packages/sync-server/src/app-pluggyai/*.js` e `packages/loot-core/src/server/accounts/sync.ts`):

1. O `id` da Pluggy vira `imported_id` do lançamento.
2. Primeiro procura lançamento com o mesmo `imported_id` na mesma conta.
3. Sem achar, monta candidatos na mesma conta com **o mesmo valor** e **data entre 7 dias antes e
   7 dias depois**.
4. Para contas sincronizadas por provedor, desliga o `strictIdChecking`, então um candidato que já
   tem **outro** `imported_id` pode casar. O comentário no código: "account sync sources can give
   two different transaction IDs even though it's the same transaction".
5. Entre os candidatos, prefere o mesmo favorecido; depois, a data mais próxima.
6. Casou: atualiza o existente em vez de criar outro. O Actual não apaga o lançamento local quando
   o `id` antigo some da Pluggy (I: não encontrei remoção nesse caminho).
7. A janela padrão de busca começa no mínimo 90 dias atrás.

**Regra do TomorrowPath (mesma lógica, com revisão):**

| Passo | Regra |
|---|---|
| 1 | `external_id` = `id` da Pluggy; casa por (`conta`, `external_id`) |
| 2 | sem casar: candidatos na mesma conta, mesmo valor em centavos, data ±7 dias, sem outro `external_id` **visto nesta mesma rodada** |
| 3 | desempate: descrição normalizada igual > data mais próxima |
| 4 | casou: troca o `external_id`, guarda o antigo em `external_id_history`, **mantém categoria e edições da pessoa** |
| 5 | não casou: lançamento novo, que passa pela mesma chave de conteúdo do OFX (A2) para não duplicar com arquivo importado |
| 6 | `external_id` que estava na janela relida e não voltou, sem substituto: marca "sumiu da origem"; **nunca apaga sozinho** |
| 7 | mês fechado (F-17): nada muda nele; diferenças vão para "para revisar" no mês aberto |

Na tela do fechamento: "2 lançamentos do Itaú sumiram do Meu Pluggy. Podem ter sido trocados pelo
banco." [Ver os 2] → para cada um: [Manter] [Apagar].

**Uma fonte por conta e por mês (I):** se a conta corrente veio por OFX em outubro, o Meu Pluggy
não grava outubro nessa conta; só sugere o que faltar. Evita casar arquivo com API duas vezes.

### 2.7 Limites

| Limite | Valor | Fonte |
|---|---|---|
| Conexões ativas | 5 por titular (preços) / não citado (guia) | (V, [P3][P4]) |
| Validade da `apiKey` | 2 h | (V, [P2b]) |
| Validade do `connect_token` | 30 min (não usamos) | (V, [P2b]) |
| Página da v1 | `pageSize` padrão 500; `ids` até 500 | (V, [P7]) |
| Histórico | ≥ 12 meses (regra do Open Finance) | R1 §3.3 (V) |
| Atualização da origem | 24 h | (V, [P4]) |
| Fim da v1 de transações | depois de 2026-12-31 | (V, [P7]) |
| Limite de requisições | não encontrei número publicado | — |

### 2.8 Regra do Banco Central

A proposta de março de 2026 virou a **Resolução Conjunta nº 21, publicada em 22/10/2026** pelo CMN
e pelo BC: cada empresa parceira que recebe dados por meio de uma instituição participante exige
autorização específica do cliente; a instituição participante precisa de um diretor responsável;
a lista de parceiros vai ao BC até 1º/12/2026 (V em notícia [P13][P14]; **não li o texto oficial**).

Impacto (I): o caso do TomorrowPath é o titular lendo os próprios dados com credenciais próprias,
sem parceiro comercial. Parece fora do alvo, mas a Pluggy pode mudar o conector MeuPluggy para se
adequar (novo consentimento, fim do conector gratuito). **Antes de começar a F-40:** ler o texto
oficial e os termos atuais do Meu Pluggy. O desenho mantém a F-40 desligável sem perda: o arquivo
continua funcionando.

### 2.9 MCP e CLI da Pluggy

- A página do Meu Pluggy cita "Model Context Protocol para integrar com assistentes de IA" e uma
  "Interface de linha de comando", **sem URL, comando ou instrução** (V, [P4b]). Não encontrei
  documentação deles.
- O MCP oficial que existe é `https://mcp.pluggy.ai/mcp` (HTTP remoto): documentação da API sem
  login e, com login no Dashboard, ferramentas do portal de desenvolvedor (times, aplicações,
  conectores, itens, webhooks, uso). Não lê transações. Instalação no Claude Code:
  `claude mcp add --transport http pluggy-docs https://mcp.pluggy.ai/mcp` (V, [P5]).
- Há servidores MCP comunitários para Pluggy (V, busca), não oficiais. **Não usar com credenciais
  reais** (I).
- **Uso recomendado:** o MCP de docs da Pluggy na hora de implementar a F-40 (consultar a referência
  da v2). Perguntas sobre os próprios gastos vão pelo MCP do TomorrowPath (seção 5), que lê o
  banco local e não fala com a Pluggy.

### 2.10 Falhas e reação

| Situação | Detecção | Texto na tela |
|---|---|---|
| Credenciais inválidas ou trial travado | `401`/`403` no `/auth` | "A Pluggy recusou as credenciais. Confira o Client ID e o Client Secret no Dashboard." [Abrir ajustes] |
| `apiKey` venceu no meio da paginação | `401`/`403` numa chamada | renova uma vez e continua do mesmo cursor; nada na tela |
| Banco com erro no Meu Pluggy | `/items/{id}` com `error` ou `status` diferente de `UPDATED` | "O Meu Pluggy não atualizou o Itaú desde 20/10. Abra o Meu Pluggy para reconectar o banco. Os lançamentos até 20/10 continuam aqui." [Abrir o Meu Pluggy] |
| Dado parado | `lastUpdatedAt` com mais de 48 h | "Itaú: última atualização no Meu Pluggy em 20/10." |
| Consentimento perto do fim | `consentExpiresAt` em menos de 15 dias | "O consentimento do Nubank vence em 12/11. Renove pelo Meu Pluggy." |
| Item removido | `404` em `/items/{id}` | "O Itaú não está mais ligado ao TomorrowPath. Para voltar, copie o novo Item ID no Dashboard." |
| Rede ou 5xx | exceção/5xx | backoff; "Sem conexão com a Pluggy. Última atualização: hoje às 08:10." |
| Resultado da rodada | — | "Meu Pluggy: 12 lançamentos novos, 3 atualizados, 1 para revisar." [Revisar] |

### 2.11 Testes sem rede

| Fixture | O que verifica |
|---|---|
| `auth_ok.json`, `auth_401.json` | troca de credenciais; mensagem de credencial |
| `tx_v2_p1.json` + `tx_v2_p2.json` (`next: null`) | segue o cursor `after` até o fim |
| `tx_apikey_expired_midway` | renova a chave e continua do mesmo cursor |
| `tx_id_swap.json` | mesmo lançamento com novo `id` e descrição mudada → atualiza, não duplica, mantém categoria |
| `tx_disappeared.json` | id some sem substituto → "sumiu da origem", nada apagado |
| `tx_pending_then_posted.json` | pendente ignorado; lançado grava uma vez |
| `tx_credit_installments.json` | parcela 2 de 3 ligada à fatura certa; sinal no cartão |
| `tx_foreign_currency.json` | valor original em USD guardado |
| `tx_amount_float.json` | `0.1 + 0.2` vira 30 centavos exatos |
| `bills.json` | faturas com `billClosingDate` e `dueDate` |
| `item_login_error.json`, `item_consent_expiring.json` | textos de falha |
| `items_list_403.json` | o app nunca depende de listar itens |
| fechamento | mês fechado não muda; diferença vai para revisar |

A Pluggy tem sandbox (o Actual detecta a conta de teste pelo titular "John Doe", V [P9]): usar uma
vez para gerar fixtures reais e anonimizar.

---

## 3. Contrato de resumo das salas — F-35 (MVP, fim)

### 3.1 Endpoint

```
GET http://127.0.0.1:8790/api/hub/summary?year=2026                 (Gaming Room)
GET http://127.0.0.1:8788/api/hub/summary?year=2026&reader_id=1     (Reading Room)
Accept: application/json
```

| Regra | Valor |
|---|---|
| Método | `GET` puro: não inicia sincronização, não grava nada, não troca o leitor ativo |
| `year` | opcional; padrão = ano corrente no fuso do PC; aceita 2000–2100, senão `400 {code: "invalid_year"}` |
| `reader_id` | só no Reading Room; padrão = leitor principal (`PRIMARY_READER_ID = 1`, V em `RR/app/services/readers.py:5`); id inexistente → `404 {code: "reader_not_found"}` |
| Cabeçalhos da resposta | `Content-Type: application/json`, `Cache-Control: no-store` |
| Tamanho | ≤ 64 KiB (o exemplo real tem ~1 KiB) |
| Erros | contrato de erro das salas `{code, message}` |
| Fora do contrato | notas pessoais, caminhos de disco, credenciais, catálogo inteiro, capas, preços pagos |

### 3.2 JSON Schema v1

Validado com `jsonschema` 4.23.0 (Draft 2020-12, `check_schema` + `FormatChecker`) em 2026-10-24.
Resultado: os exemplos 3.3 e 3.4 passam; os 12 casos abaixo são rejeitados, como esperado:
`schema_version: 2`; leitura sem leitor; jogos com leitor; medida `unknown` com valor 0; medida
`measured` sem valor; `path` absoluto (`http://…`); `path` começando com `//`; fração 62 (acima de
1); minutos fracionados; `generated_at` com offset em vez de `Z`; campo extra; `now` com 9 itens.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:tomorrowpath:hub-summary:v1",
  "title": "Resumo de sala para o TomorrowPath, v1",
  "description": "Resposta de GET /api/hub/summary nas salas. Estrito para quem produz; o TomorrowPath ignora campos extras.",
  "type": "object",
  "additionalProperties": false,
  "required": ["schema_version", "room", "app_version", "generated_at", "timezone", "reader", "now", "now_total", "year"],
  "properties": {
    "schema_version": { "const": 1 },
    "room": { "enum": ["reading", "gaming"] },
    "app_version": { "type": "string", "minLength": 1, "maxLength": 40 },
    "generated_at": { "$ref": "#/$defs/utc_datetime" },
    "timezone": { "type": "string", "pattern": "^[A-Za-z_]+(/[A-Za-z0-9_+-]+)*$", "maxLength": 64 },
    "reader": {
      "oneOf": [
        { "type": "null" },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["id", "name"],
          "properties": {
            "id": { "type": "integer", "minimum": 1 },
            "name": { "type": "string", "minLength": 1, "maxLength": 80 }
          }
        }
      ]
    },
    "now": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/now_item" } },
    "now_total": { "type": "integer", "minimum": 0 },
    "year": {
      "type": "object",
      "additionalProperties": false,
      "required": ["year", "measures"],
      "properties": {
        "year": { "type": "integer", "minimum": 2000, "maximum": 2100 },
        "measures": { "type": "array", "maxItems": 16, "items": { "$ref": "#/$defs/measure" } }
      }
    }
  },
  "allOf": [
    {
      "if": { "properties": { "room": { "const": "reading" } } },
      "then": { "properties": { "reader": { "type": "object" } } },
      "else": { "properties": { "reader": { "type": "null" } } }
    }
  ],
  "$defs": {
    "utc_datetime": {
      "type": "string",
      "format": "date-time",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,6})?Z$"
    },
    "now_item": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "kind", "title", "path", "state", "last_activity_at", "measures"],
      "properties": {
        "id": { "type": "string", "pattern": "^[A-Za-z0-9_-]{1,64}$" },
        "kind": { "enum": ["book", "game"] },
        "title": { "type": "string", "minLength": 1, "maxLength": 300 },
        "path": { "type": "string", "pattern": "^/(?!/)[A-Za-z0-9/_.~%-]*$", "maxLength": 200 },
        "state": { "enum": ["in_progress", "session_open"] },
        "last_activity_at": { "oneOf": [{ "type": "null" }, { "$ref": "#/$defs/utc_datetime" }] },
        "platform": { "type": "string", "maxLength": 60 },
        "measures": { "type": "array", "maxItems": 6, "items": { "$ref": "#/$defs/measure" } }
      }
    },
    "measure": {
      "type": "object",
      "additionalProperties": false,
      "required": ["key", "value", "unit", "quality"],
      "properties": {
        "key": { "type": "string", "pattern": "^[a-z][a-z0-9_]{0,39}$" },
        "value": { "type": ["number", "null"], "minimum": 0 },
        "unit": { "enum": ["fraction", "minutes", "count", "pages"] },
        "quality": { "enum": ["measured", "estimated", "unknown"] },
        "source": { "type": "string", "pattern": "^[a-z][a-z0-9_]{0,29}$" },
        "note": { "type": "string", "maxLength": 200 }
      },
      "allOf": [
        {
          "if": { "properties": { "quality": { "const": "unknown" } } },
          "then": { "properties": { "value": { "type": "null" } } },
          "else": { "properties": { "value": { "type": "number" } } }
        },
        {
          "if": { "properties": { "unit": { "const": "fraction" } } },
          "then": { "properties": { "value": { "maximum": 1 } } }
        },
        {
          "if": { "properties": { "unit": { "enum": ["count", "minutes", "pages"] } } },
          "then": { "properties": { "value": { "type": ["integer", "null"] } } }
        }
      ]
    }
  }
}
```

Decisões do schema:

| Decisão | Por quê |
|---|---|
| Medidas como lista `{key, value, unit, quality, source}` em vez de campos fixos | cada sala declara só o que sabe; medida ausente = não suportada; `unknown` exige `null`, então **zero só aparece quando foi apurado** (regra do `02`) |
| `unit` explícita; minutos, páginas e contagens inteiros; fração entre 0 e 1 | evita "62" vs "0,62" e horas de leitura estimadas somadas com horas de jogo medidas |
| `path` relativo, sem esquema e sem `//` | o hub monta o link com o host da allowlist; a sala não consegue mandar o usuário para outro lugar |
| `reader` obrigatório no Reading Room e `null` no Gaming Room | o leitor ativo pode mudar na sala; o número precisa dizer de quem é |
| `generated_at` sempre em UTC com `Z`; `timezone` do recorte do ano | o hub compara com o próprio `fetched_at` |
| `now` com até 8 itens + `now_total` | o Reading Room já limita `reading_now` a 8 (V, A1 §5); `now_total` mostra "e mais 3" |
| Sem capas na v1 | servir imagem exige proxy de arquivo no hub, outra superfície; fica para v2 se fizer falta |
| `additionalProperties: false` para quem produz; o hub ignora extras | a sala pode testar o contrato com rigor; o hub não quebra se uma sala evoluir antes dele |

Chaves de medida da v1 (lista fechada; chave nova exige combinar dos dois lados):

| Sala | Onde | `key` | `unit` | `quality` |
|---|---|---|---|---|
| RR | item | `progress` | fraction | measured (fonte `kindle`, `calibre`, `manual`) ou unknown |
| GR | item | `playtime` | minutes | total das cópias (`game_copies`), medido quando há evidência; sem histórico suficiente, desconhecido |
| GR | item | `achievements` | fraction | measured (`steam` etc.) ou unknown |
| RR | ano | `books_finished` | count | measured |
| RR | ano | `books_finished_undated` | count | measured (concluídos sem data; não entram no ano) |
| RR | ano | `pages_read` | pages | estimated |
| RR | ano | `reading_minutes` | minutes | unknown (a sala não cronometra) |
| GR | ano | `play_minutes`, `sessions`, `games_played`, `games_finished`, `achievements_unlocked` | minutes/count | measured |

### 3.3 Exemplo: Reading Room (valores fictícios do apêndice do brief)

```json
{
  "schema_version": 1,
  "room": "reading",
  "app_version": "02dbf2c",
  "generated_at": "2026-10-24T11:58:03Z",
  "timezone": "America/Sao_Paulo",
  "reader": { "id": 1, "name": "Alex" },
  "now": [
    {
      "id": "812",
      "kind": "book",
      "title": "Grande Sertão: Veredas",
      "path": "/book/812",
      "state": "in_progress",
      "last_activity_at": "2026-10-23T23:41:00Z",
      "measures": [
        { "key": "progress", "value": 0.62, "unit": "fraction", "quality": "measured", "source": "kindle" }
      ]
    }
  ],
  "now_total": 1,
  "year": {
    "year": 2026,
    "measures": [
      { "key": "books_finished", "value": 19, "unit": "count", "quality": "measured", "source": "finished_at" },
      { "key": "books_finished_undated", "value": 2, "unit": "count", "quality": "measured", "note": "Concluídos sem data; não entram no ano." },
      { "key": "pages_read", "value": 6120, "unit": "pages", "quality": "estimated", "source": "page_count" },
      { "key": "reading_minutes", "value": null, "unit": "minutes", "quality": "unknown", "note": "A sala não cronometra leitura." }
    ]
  }
}
```

De onde vem cada campo no Reading Room (`stacks/librarian/webapp@02dbf2c`, somente leitura):

| Campo | Fonte hoje | Trabalho na sala |
|---|---|---|
| `now[]` | `GET /api/stats` → `reading_now` (status derivado "reading", até 8) (V, A1 §5) | reaproveitar `compute_stats` com `reader_id` explícito, sem trocar o ativo |
| `progress` + `source` | `Book.progress` (0–1) e `progress_source` (`manual`, `kindle`, `calibre`, `none`) (V, `app/models.py:29-30`) | `none` → `quality: unknown`, `value: null` |
| `last_activity_at` | `last_read_at` (texto vindo do Kindle, `app/services/library.py:105`) | converter para UTC; ausente → `null`, nunca "agora" |
| `path` | rota `/book/:id` do frontend (V) | — |
| `books_finished` | histórico de conclusões do leitor no ano | conta livros distintos; uma releitura do mesmo livro no mesmo ano conta uma vez |
| `books_finished_undated` | `finished_undated` (V, A1 §5) | é do acervo todo, não do ano: daí a `note` |
| `pages_read` | `totals.pages_read` é do acervo todo e estimado (V, A1 §5) | **cálculo novo**: páginas dos concluídos no ano; continua estimado |

### 3.4 Exemplo: Gaming Room

```json
{
  "schema_version": 1,
  "room": "gaming",
  "app_version": "07eab5c",
  "generated_at": "2026-10-24T11:58:04Z",
  "timezone": "America/Sao_Paulo",
  "reader": null,
  "now": [
    {
      "id": "42",
      "kind": "game",
      "title": "Hollow Knight: Silksong",
      "path": "/jogo/42",
      "state": "in_progress",
      "last_activity_at": "2026-10-23T22:10:00Z",
      "platform": "PC",
      "measures": [
        { "key": "playtime", "value": 1080, "unit": "minutes", "quality": "measured", "source": "game_copies" },
        { "key": "achievements", "value": 0.41, "unit": "fraction", "quality": "measured", "source": "steam" }
      ]
    }
  ],
  "now_total": 1,
  "year": {
    "year": 2026,
    "measures": [
      { "key": "play_minutes", "value": 14220, "unit": "minutes", "quality": "measured", "source": "sessions" },
      { "key": "sessions", "value": 131, "unit": "count", "quality": "measured" },
      { "key": "games_played", "value": 17, "unit": "count", "quality": "measured" },
      { "key": "games_finished", "value": 2, "unit": "count", "quality": "measured" },
      { "key": "achievements_unlocked", "value": 214, "unit": "count", "quality": "measured" }
    ]
  }
}
```

De onde vem cada campo no Gaming Room (`gaming-room@07eab5c`, somente leitura):

| Campo | Fonte hoje (V) | Regra |
|---|---|---|
| item com `state: session_open` | `GET /api/activity/now` → `NowPlaying` (`session_id`, `game_id`, `title`, `platform`, `started_at`) (`app/models/session.py:60`) | sessão aberta agora |
| itens `in_progress` | `GET /api/games?status=playing` (A1 §5) | status editorial; não é sessão |
| `playtime` | horas agregadas pelo serviço de stats (A1 §5) | não somar cópias com sessões |
| `achievements` | `GET /api/games/{id}/achievements` (A1 §5) | sem conquistas → medida omitida |
| `path` | rota `/jogo/:id` do frontend | — |
| medidas do ano | `GET /api/stats/year/{year}` → `YearInGames.minutes`, `sessions`, `games_played`, `finished`, `achievements_unlocked` (`app/models/stats.py:96-106`) | zero sem sessão continua `measured` só se o tracker cobria o ano (I: a sala decide) |

### 3.5 Regras do lado do hub

| Regra | Valor |
|---|---|
| Allowlist | exatamente `127.0.0.1:8788` e `127.0.0.1:8790`, caminho exato `/api/hub/summary`; nada vindo de configuração do navegador |
| Timeouts | conexão 0,5 s; leitura 1,5 s; total 2 s |
| Redirects | proibidos (`3xx` = sala com versão incompatível) |
| Proxy do sistema | ignorado (`trust_env=False`) |
| Tamanho | lê em streaming e aborta acima de 64 KiB |
| Tipo | `Content-Type` diferente de `application/json` → incompatível |
| Ordem da validação | 1) JSON; 2) `schema_version` ∈ {1}; 3) modelo Pydantic com `extra="ignore"` |
| Cookies e cabeçalhos | nenhum repassado; nenhum cabeçalho de mutação |
| Exibição | `title` é texto da pessoa: sempre escapado, nunca HTML |
| Cache | tabela `room_summary_cache(room, reader_id, year, schema_version, generated_at, fetched_at, payload)`; guarda só a última resposta **válida** |
| Frequência | consulta ao abrir o Hoje ou a área Salas se o cache tiver mais de 5 min; no máximo 1 consulta por sala a cada 60 s; [Tentar de novo] ignora o intervalo |
| Relógio | `generated_at` mais de 5 min à frente de `fetched_at` → mostra, mas registra no log (I) |
| Somas | horas de leitura (estimadas ou desconhecidas) nunca somadas com horas de jogo (medidas) sem rótulo |

### 3.6 Estados e mensagens

| Estado | Quando | Texto (voz e tom) |
|---|---|---|
| Aberta | `200` válido | nenhum aviso; "última consulta às 11:58" no rodapé do bloco |
| Fechada, com cache | conexão recusada ou timeout | **Sala fechada** · "O Gaming Room não está rodando. Estes dados são da última consulta, ontem às 22:10." [Tentar de novo] [Abrir a sala] |
| Fechada, sem cache | idem, nunca houve leitura | **Sala fechada** · "O Reading Room não está rodando. Quando ele abrir, o que você está lendo aparece aqui." [Tentar de novo] |
| Versão incompatível | `404` no endpoint, `schema_version` desconhecido, schema inválido, `3xx`, tipo errado | **Sala com versão incompatível** · "O Gaming Room respondeu num formato que o TomorrowPath não conhece. Atualize os dois apps. Mostrando a última leitura, de 20/10." |
| Erro na sala | `5xx` | "O Reading Room respondeu com erro. Mostrando a última leitura, de hoje às 08:02." [Tentar de novo] |
| Resposta grande demais | > 64 KiB | tratado como versão incompatível; log com o tamanho |

Nunca mostrar "0 livros" ou "0 h" quando o estado não é "Aberta" e não há cache: mostra o estado.

"[Abrir a sala]" é um link para `http://127.0.0.1:8790/`; o TomorrowPath não inicia o processo da
sala (I: abrir processo é outra integração).

### 3.6a Estado real (28/10/2026)

- **Versão publicada: 1**, nas duas salas. O Gaming Room (S-1) e o Reading Room (S-2) respondem
  `GET /api/hub/summary` e foram integrados nos repositórios de cada uma, sem push. O esquema
  congelado e os exemplos estão em `docs/contracts/` (`hub-summary-v1.schema.json`, `examples/`),
  com 20 vetores em `tests/contracts/vectors/`. O arquivo do esquema neste repositório se chama
  `hub-summary-v1.schema.json`.
- **Rotas reais.** Gaming Room: `GET /api/hub/summary?year=`. Reading Room:
  `GET /api/hub/summary?year=&reader_id=` (padrão: leitor 1, mesmo que o ativo seja outro). Ano
  inválido dá `400 invalid_year` e leitor ausente dá `404 reader_not_found`, ambos com
  `Cache-Control: no-store`. As duas leem o SQLite em `mode=ro` com `query_only` e não escrevem.
- **Lado do hub.** `GET /api/rooms/{room}/summary` lê só o cache; `POST /api/rooms/{room}/refresh`
  consulta a sala (válido por 5 minutos, 60 s entre tentativas por sala, `force` ignora os dois);
  `PUT /api/rooms/reading/reader` guarda o leitor escolhido sem chamar a sala. O cache é por
  (sala, leitor, ano), e a última tentativa e o erro ficam separados do último resumo válido.
- **Horas de leitura.** O Reading Room manda `reading_minutes` como `unknown` com valor `null`, como
  o contrato congelado manda (decisão 43 em `06`). As páginas são `estimated`. As horas de jogo
  são `measured`, quando há registro de sessão, e `unknown` quando não há evidência de que a
  sala acompanhou o ano.
- **Medidas desconhecidas** ficam `null` e a tela diz "sem dado". Itens do Gaming Room têm no máximo oito
  e trazem o total antes do limite.
- **Ainda por conferir no uso real:** o resumo das duas salas rodando juntas com os bancos reais
  (o WP 3.8 pede isso) e a mensagem de cada estado (sala fechada, versão incompatível) com as salas
  reais.

### 3.7 Versão

- `schema_version` inteiro. O hub aceita `{1}`.
- Campo opcional novo **não** muda a versão: o hub ignora o que não conhece. A sala só passa a
  mandar depois que o schema publicado no TomorrowPath tiver o campo.
- Mudança que quebra (renomear, mudar unidade, tornar obrigatório) → `schema_version: 2`. Durante
  a transição, a sala pode aceitar `?schema_version=1` (I).
- O arquivo do schema vive em `tomorrow-path/docs/contracts/hub-summary-v1.schema.json` e é
  **copiado** para os testes de cada sala com comentário de origem e revisão, como no restante do
  reuso.

### 3.8 Testes sem rede

- **Na sala (teste de contrato):** chamar `GET /api/hub/summary` no `TestClient` com banco de teste
  e validar contra a cópia do schema. Casos: sala vazia (listas vazias, medidas `unknown` onde
  cabe), leitor sem livros, ano sem sessões, `reader_id` inexistente.
- **No hub:** `httpx.MockTransport` com fixtures `rr_ok.json`, `gr_ok.json`, `version_2.json`,
  `endpoint_404`, `redirect_302`, `html_200` (tipo errado), `big_65k`, `extra_field.json` (aceito,
  extra ignorado), `unknown_key.json` (medida desconhecida ignorada), e handlers que levantam
  `httpx.ConnectError` e `httpx.ReadTimeout`. Verificar: mensagem certa, cache preservado, nenhum
  zero inventado.

---

## 4. Tailscale Serve para a PWA — F-41 (V1)

### 4.1 Objetivo

Abrir o Hoje no celular (consulta, marcar hábito, capturar tarefa) com HTTPS válido, sem abrir
porta no roteador e sem tirar o app do loopback. Escolha justificada em R2 §5 (opção B).

### 4.2 Configuração no Windows (uma vez)

| # | Onde | O que fazer | Fonte |
|---|---|---|---|
| 1 | tailscale.com/download | Instalar o Tailscale no PC e no celular, entrar com a mesma conta | (I) |
| 2 | PC | **Antes do HTTPS**, dar um nome neutro à máquina: `tailscale set --hostname=casa-01`, ou no console › Machines › Edit machine name, desmarcando "Auto-generate from OS hostname" (sem isso, o nome volta a seguir o Windows) | (V, [T4]) |
| 3 | console › DNS | Ligar MagicDNS. Opcional: gerar um nome de tailnet aleatório (ex.: `yak-bebop.ts.net`) | (V, [T2]) |
| 4 | console › DNS › HTTPS Certificates | **Enable HTTPS**, confirmando que nomes de máquina e da tailnet vão para o registro público de certificados | (V, [T2]) |
| 5 | PowerShell | `tailscale serve --bg 8794` | comando (V, [T1][T3]); porta própria do app |
| 6 | PowerShell | `tailscale serve status` mostra `https://casa-01.<tailnet>.ts.net` → `http://127.0.0.1:8794` | (V, [T3]); destino do app |
| 7 | TomorrowPath › Ajustes | Informar o endereço `.ts.net` e o login do Tailscale do dono | (I) |
| 8 | celular | Abrir o endereço no navegador e "Adicionar à tela inicial" | (I) |

Desligar: `tailscale serve --https=443 off` ou `tailscale serve reset` (V, [T3]).

**Por que o nome importa:** todo certificado vai para o log público de Certificate Transparency; a
doc diz "Do not enable the HTTPS feature if any of your machine names contain sensitive
information" (V, [T2]). Evite `felipe-pc`, `tomorrowpath`, nome de empresa.

**Persistência:** com `--bg`, o Serve volta sozinho depois de reiniciar o PC ou de `tailscale
down/up` (V, [T3]).

**Certificado:** o Let's Encrypt vence em 90 dias. Certificados gerados em arquivo com
`tailscale cert` são renovados por você; os que o Tailscale gerencia sem arquivo são renovados
sozinhos (V, [T2]). Que o Serve está no segundo caso é inferência minha (I): conferir depois de
90 dias.

**Custo:** plano Personal gratuito, até 6 usuários, uso não comercial (V, [T5]). Funnel (público
na internet) **nunca**.

**Estado em 29/10/2026: base antecipada no WP 1.11.** O bloco do Serve, as configurações
`TOMORROW_PATH_ALLOWED_HOSTS` e `TOMORROW_PATH_TAILSCALE_OWNER`, o manifesto e o worker estão
implementados. A entrada do Serve tem porta própria, configurada por `TOMORROW_PATH_MOBILE_PORT`
(padrão 8794). O Tailscale não está instalado: a conferência real da §4.3 continua pendente.
O passo a passo está em `docs/dev/celular.md`.

**Estado em 23/11/2026:** as telas `/m` e a fila offline entraram na 2.6, e em 19/11 o celular ganhou corrigir e
desfazer a marca de hábito. Pelo registro das pendências, o Tailscale ainda não foi instalado, então nada disto foi conferido com o Serve real
(`docs/orquestracao/pendencias-do-dono.md`, passo 3). No primeiro
dia com o Serve ligado, registrar aqui o `Host` recebido, o que `tailscale serve status` mostrou e a
data da renovação do certificado.

### 4.3 O app continua preso ao loopback

- `run.py` abre dois sockets no mesmo servidor Uvicorn, ambos em `127.0.0.1`: 8792 para o PC e
  8794 para o Serve. O app tem um único ciclo de vida e access log desligado; `--reload` conserva
  ambas as entradas. O Serve faz proxy para `http://127.0.0.1:8794`; a doc diz
  que "only `http://127.0.0.1` is supported for proxies" e recomenda o backend ouvir só em
  localhost para ninguém contornar o Serve e forjar cabeçalhos de identidade (V, [T1][T3]).
- **Entrada remota:** a porta vem de `scope['server']`, fornecido pelo socket do servidor, e
  nunca de Host, identidade ou `X-Forwarded-*`. Todo pedido na porta do celular recebe a política
  remota. `TOMORROW_PATH_MOBILE_PORT` permite mudar 8794; o destino do Serve deve acompanhar.
  A porta deve ser diferente da local; 8793 fica reservada ao e2e padrão.
- **Allowlist de Host:** o Serve preserva o Host enviado pelo cliente. Só um nome `.ts.net`
  presente em `TOMORROW_PATH_ALLOWED_HOSTS` (lista JSON exata) é aceito na entrada remota.
  Host local nessa entrada recebe 403. Na entrada do PC, Host `.ts.net` também recebe 403,
  mesmo com login do dono: o Serve não deve apontar para 8792.
- **Conferir no primeiro dia:** registrar o Host recebido e o destino do Serve. Testar também
  SNI HTTPS do serviço com Host local preservado, outra identidade ou sem login, em GET e POST;
  todos devem ser recusados com 403.

### 4.4 Identidade injetada pelo Serve

O Serve acrescenta `Tailscale-User-Login`, `Tailscale-User-Name` e `Tailscale-User-Profile-Pic`, e
**remove** esses cabeçalhos se vierem do cliente; não preenche para tráfego de máquinas com tag nem
para Funnel (V, [T1]).

Middleware implementado na 1.11; caminhos conferidos com as rotas atuais em 29/10/2026:

| Pedido | Regra |
|---|---|
| Socket local 8792 e Host local permitido | como hoje; ignora qualquer `Tailscale-*`; Host `.ts.net` recebe `403 invalid_host` |
| Socket do celular 8794, qualquer Host | aplica sempre a política remota; Host precisa estar em `TOMORROW_PATH_ALLOWED_HOSTS`, senão `403 invalid_host`, inclusive Host local. Exige um único `Tailscale-User-Login` igual a `TOMORROW_PATH_TAILSCALE_OWNER` não vazio; senão `403 not_owner` |
| Ler o Hoje | `GET /api/rituals/today` |
| Capturar tarefa | `POST /api/time/tasks` |
| Marcar hábito existente | `PUT /api/time/habits/{id}/records/{day}` |
| Enviar arquivo para prévia | `POST /api/imports/preview`, `POST /api/investments/imports/b3/preview`, `POST /api/investments/imports/okx/preview`, `POST /api/investments/imports/drivewealth/preview` |
| Ler estado e linhas da prévia | `GET /api/imports/{id}`; as prévias de investimento vêm na resposta do upload |
| Sincronizar fila | `POST /api/mobile/sync`, implementado na 2.6, apenas captura e marca de hábito |
| Abrir interface e estáticos | `GET /m`, `GET /m/*`, `/manifest.webmanifest`, `/sw.js`, `/preferencias.js`; arquivos JS/CSS em `/assets/`, WOFF2 em `/fonts/`, PNG em `/icons/` e `/ilustracoes/`, sem subpastas ou travessia |
| Demais caminhos e métodos | `403 {code: "not_on_mobile"}`; inclusive confirmação de importação, lista de lotes, lançamentos, contas, jobs e Ajustes |
| Mutação vinda do celular | exige `X-TomorrowPath: 1` e Origin HTTPS do próprio Host, ou Referer da mesma origem; se os dois vierem, ambos precisam ser válidos. Cabeçalhos duplicados são recusados |

IDs são inteiros positivos; `day` usa `AAAA-MM-DD`. Não há liberação genérica de prefixos de API.
Na 2.6, o Hoje inclui os hábitos do dia e `upload_destinations` (só id, nome, tipo e moeda).
Os destinos alimentam o seletor de conta apenas online: não entram na projeção offline nem no
IndexedDB ou CacheStorage. O celular não precisa consultar uma rota nova para escolher a conta.
Todas as respostas da entrada do Serve usam `Cache-Control: no-store`, inclusive recusas. Na 2.6,
o worker guarda explicitamente o shell estático de `/m/hoje`, seus recursos locais e a projeção
do Hoje descrita na §4.5. Nenhuma resposta completa da API ou upload é guardado.
Confirmar a importação continua sendo tarefa do PC.

Limite honesto: um processo local pode acessar a entrada local ou chamar `127.0.0.1:8794` com
`Host` e `Tailscale-User-Login` falsos, porque o Serve só remove os cabeçalhos do que passa por ele. Isso não piora o modelo atual
(que já não protege contra processo local, A1 §5); a checagem serve para outras pessoas da tailnet,
se um dia houver (I).

### 4.5 Com o PC desligado

O Serve roda no próprio PC: desligado, suspenso ou sem Tailscale, o endereço não responde (I, por
construção).

- O service worker guarda o último Hoje (eventos, tarefas, hábitos) com o horário da leitura.
- Marcar hábito e capturar tarefa gravam numa fila no IndexedDB, cada item com um `client_id`
  (UUID) gerado no celular.
- Ao voltar, `POST /api/mobile/sync` manda a fila; o servidor ignora `client_id` já visto
  (idempotente). Hábito é por (hábito, dia), então duas marcações viram uma; tarefa é só acréscimo.
- Conflito (decisão do coordenador, 29/10/2026): a captura nunca altera uma tarefa existente.
  A primeira marca móvel preenche um dia vazio. Para mudar ou desfazer a sua própria marca, o
  mesmo navegador envia outro UUID e o `previous_client_id` da marca atual naquele hábito e dia.
  A correção ou exclusão feita no PC vence.
  A exclusão deixa um registro por hábito e dia para impedir que um envio atrasado ressuscite a
  marca. O servidor reconhece o UUID repetido sem gravar de novo; recibo e efeito são atômicos.
- O Hoje guardado é uma projeção explícita de eventos, tarefas e hábitos com data e hora da leitura.
  Faturas, destinos de upload, capacidade, sono e respostas de `/api/money` e `/api/imports`
  não são persistidos no navegador. Arquivo enviado e resposta de prévia ficam só na memória.
- Texto: "Sem conexão com o PC. Mostrando o Hoje das 07:40. O que você marcar aqui fica guardado e
  vai quando o PC voltar." · Depois: "3 marcações do celular entraram."
- Sem notificação push na V1 (I: exige assinatura e servidor sempre ligado).

### 4.6 Falhas

| Situação | Como aparece |
|---|---|
| PC desligado, sem internet ou Tailscale desconectado | PWA em modo offline (4.5) |
| Serve desligado | idem; no PC, Ajustes mostra "Acesso pelo celular: desligado" lendo `tailscale serve status --json` (V: o comando existe [T3]; I: usar no app é opcional) |
| `403 not_owner` | "Este endereço só abre para a conta do Tailscale do dono do TomorrowPath." |
| Nome da máquina mudou | URL antiga não responde; Ajustes mostra o novo endereço (I) |

### 4.7 Testes sem rede

- Middleware com `TestClient`: socket local e Host local sem cabeçalho (passa); socket local
  com Host `.ts.net` (403); socket remoto com Host local, inclusive outra identidade ou sem login
  e POST (403); socket remoto com configuração vazia (403); Host `.ts.net` sem
  `Tailscale-User-Login` (403); login errado (403); login certo em rota fora da lista (403); login
  certo em rota do celular (200).
- Fila: o mesmo `client_id` enviado duas vezes grava uma vez; marcação de hábito repetida no mesmo
  dia vira uma.
- e2e (Playwright): carregar o Hoje, ficar offline (`context.setOffline(true)`), marcar hábito,
  voltar online, conferir que entrou (I).
- Conferência manual no celular real, uma vez, com checklist.

---

## 5. Servidor MCP somente leitura — F-44 (V1)

### Estado em 28/10/2026

**Entregue (WP V-4).** Entrada `tomorrowpath-mcp` e `python -m mcp_server` (SDK `MCPServer` 2.3, stdio), com as 13
ferramentas de §5.4 e do `07` §5.1, todas com `readOnlyHint` e `openWorldHint: false`, e 3 prompts. A conexão
SQLite é `mode=ro` e `query_only`, sem migrar nem inicializar. Cada chamada confere `settings.mcp_enabled`
(desligado por padrão). Há um registro mensal de chamadas em arquivo local (ferramenta, período, contagem, tamanho,
duração, origem e hash, sem conteúdo; falha de escrita recusa a resposta; retenção de 12 meses). Descrição de
lançamento sai mascarada. Sono, passos, humor, Pluggy e Last.fm ficam de fora (§5.5), e um teste confere que as
fichas não trazem esses campos. O snapshot `tests/mcp/snapshots/tools_list.json` trava a lista de ferramentas:
mudar uma ferramenta exige mudar o snapshot de propósito. A agenda do Google ainda não existe, então a cobertura
da agenda vem como ausente. Em Ajustes › Claude (MCP) o comando de configuração aparece com a pasta real.

**Estado em 23/11/2026.** O servidor tem 16 ferramentas: as 13 de leitura e três de proposta (`propor_tarefa`,
`propor_partes_da_meta` e `propor_categoria`, do X-4), que não são `readOnlyHint`, pedem aprovação a cada chamada
e só funcionam na conversa com o dono presente. A proposta vira um arquivo na caixa de entrada; o banco continua
aberto só para leitura. A agenda do Google já existe (2.1), e a `agenda_da_semana` devolve os eventos guardados
sem título, só com início, fim, dia inteiro e se ocupa tempo (G-2, decisão 68 de `06`).

### 5.1 Objetivo

Perguntar ao Claude sobre os próprios dados ("quanto gastei com restaurante em outubro?", "como
está minha meta de leitura?") sem copiar planilha. **Desligado por padrão:** ao ligar, os dados
consultados vão para a Anthropic; isso é LLM remoto e o princípio do produto diz "LLM remoto não
por padrão" (I). Texto em Ajustes: "As respostas destas ferramentas são enviadas ao Claude quando
ele as usa. Ligue só se quiser isso."

### 5.2 SDK e transporte

| Item | Valor | Fonte |
|---|---|---|
| Pacote | `mcp` no PyPI, versão atual 2.3.0, `requires_python >= 3.10` | (V, [M3]) |
| Classe | `MCPServer` (a v2 renomeou `FastMCP`; `mcp.server.fastmcp` dá `ModuleNotFoundError`) | (V, [M4]) |
| Import | `from mcp.server import MCPServer` | (V, [M2]) |
| Linha v1 | ainda recebe correções críticas; quem depende de `mcp` deve fixar `<2` até migrar | (V, [M4]) |
| Fixar | `mcp>=2.3,<3` no `pyproject.toml` | (I) |
| Transporte | `mcp.run(transport="stdio")`; o Claude abre o processo | (V, [M2]) |
| Regra do stdio | "Never write to stdout": `print()` corrompe o JSON-RPC; usar `logging` (stderr) | (V, [M2]) |
| Inspetor | `uv run mcp dev <arquivo>` | (V, [M1]) |
| Protocolo | spec 2026-07-28 (a página de Tools mantém o campo `annotations`); `readOnlyHint` e `openWorldHint` estão definidos em `ToolAnnotations` no schema 2025-11-25 | (V, [M5][M6]) |

### 5.3 Arquitetura

```
Claude Desktop / Claude Code
        │ stdio (processo filho)
        ▼
tomorrowpath-mcp  (uv run, mesmo repositório)
        │ funções de consulta do core/ (as mesmas da API)
        ▼
SQLite em modo leitura: file:…/tomorrowpath.db?mode=ro  +  PRAGMA query_only=ON
```

- Processo separado do servidor web: funciona com o TomorrowPath fechado. O WAL permite leitores
  simultâneos (I).
- **Sem rede:** o processo não cria cliente HTTP, não chama Google, Pluggy nem salas. Dados das
  salas vêm do cache local (3.5).
- **Sem keyring:** o processo não importa `keyring` (teste garante).
- Reaproveita as consultas do `core/` (A2) em vez de SQL próprio, para os números baterem com a tela.

### 5.4 Ferramentas propostas

Todas com `readOnlyHint: true`, `openWorldHint: false`, `outputSchema` e resposta em
`structuredContent` + texto curto (V, [M5]). Valores em centavos **e** texto formatado ("R$ 812,40"),
datas ISO e no fuso local.

| Ferramenta | Entrada | Saída (resumo) |
|---|---|---|
| `agenda_do_dia` | `data?` (padrão hoje) | eventos (hora, título, livre/ocupado, recusado), horas ocupadas, livres, capacidade |
| `tarefas_abertas` | `ate?` | tarefas com data, meta ligada e estado |
| `gastos_por_categoria` | `mes` (`2026-10`) | por categoria: total, limite, quanto passou; pagamento de fatura nunca entra |
| `lancamentos` | `mes`, `categoria?`, `busca?`, `limite ≤ 50` | data, descrição, valor, categoria, parcela; sem conta, sem número de cartão |
| `fatura_atual` | `cartao?` | total, parcelas antigas × compras novas, fechamento, vencimento |
| `parcelas_futuras` | — | por mês até o fim, total comprometido |
| `fluxo_do_mes` | `mes` | entradas, saídas, sobra (transferências fora) |
| `metas_ativas` | `area?` | meta, progresso, ritmo (no ritmo / à frente / atrás, com a medida), custo em horas e reais |
| `habitos` | — | hábito, força, pausado ou não; sem "sequência" |
| `salas_agora` | — | o que está lendo e jogando, com "última consulta em…" e o estado da sala |
| `ficha_da_semana`, `ficha_do_mes`, `agenda_da_semana` | `inicio` / `mes` | fichas da revisão (`07` §5.1): só números do app, sem diário nem respostas da revisão |

Intervalo máximo de 13 meses por consulta; respostas pequenas porque o Claude Code avisa acima de
10.000 tokens de saída e corta em 25.000 por padrão (V, [M7]).

### 5.5 O que nunca expor

| Item | Por quê |
|---|---|
| Ferramenta de escrita (criar tarefa, marcar hábito, recategorizar) | F-44 é só leitura; escrita seria outra decisão |
| SQL livre (`executar_sql`) ou leitura de arquivo | atalho para tudo o que está abaixo |
| Tokens, `client_secret`, `apiKey`, conteúdo do keyring | segredo |
| Arquivos importados, PDFs, senhas de PDF | dado bruto e sensível |
| Número de conta, de cartão, CPF, `paymentData` | não são necessários para nenhuma pergunta |
| Diário e linha do encerramento | íntimo; só se o dono pedir uma ferramenta própria, depois |
| Caminhos de disco, configuração, logs | superfície sem uso |
| Chamadas à rede | o servidor não pode virar meio de exfiltração |

**Injeção de instrução:** títulos de eventos (convites de terceiros) e descrições de lançamentos
são texto de fora. O servidor devolve como dado, nunca como instrução, e não tem ferramenta que
aja. O risco que sobra está no Claude, se a mesma conversa tiver ferramentas que enviam dados
(e-mail, web). Recomendação (I): usar o TomorrowPath em conversas sem ferramentas de envio, e
deixar o Claude pedindo aprovação por ferramenta. A spec diz que deve haver "a human in the loop
with the ability to deny tool invocations" (V, [M5]).

### 5.6 Configurar no Claude

**Claude Desktop (Windows):** editar `%APPDATA%\Claude\claude_desktop_config.json` (V, [M2]):

```json
{
  "mcpServers": {
    "tomorrowpath": {
      "command": "uv",
      "args": [
        "--directory",
        "C:\\Users\\Felipe\\Documents\\GitHub\\tomorrow-path",
        "run",
        "tomorrowpath-mcp"
      ],
      "env": { "TOMORROW_PATH_APP_DB_PATH": "C:\\Users\\Felipe\\AppData\\Local\\TomorrowPath\\app.db" }
    }
  }
}
```

Pode ser preciso usar o caminho completo do `uv` (`where uv`) em `command` (V, [M2]). O caminho do
banco acima é o padrão do app (`%LOCALAPPDATA%\TomorrowPath\app.db`); a variável só é necessária se o banco estiver em outro lugar.

**Claude Code:**

```powershell
claude mcp add --transport stdio --scope user tomorrowpath -- uv --directory C:\Users\Felipe\Documents\GitHub\tomorrow-path run tomorrowpath-mcp
```

Sintaxe com `--` separando as opções do Claude do comando do servidor e escopos `local`, `project`,
`user` (V, [M7]). Usar `user`, nunca `project`: o `.mcp.json` de projeto vai para o Git (V, [M7]).

### 5.7 Falhas

Erros de ferramenta voltam com `isError: true` e texto que o modelo entende (V, [M5]):

| Situação | Texto |
|---|---|
| Banco não encontrado | "Banco do TomorrowPath não encontrado em TOMORROW_PATH_APP_DB_PATH. Confira o caminho nos ajustes do Claude." |
| Banco em migração ou bloqueado | "O TomorrowPath está atualizando o banco. Tente de novo em alguns segundos." |
| Versão do banco mais nova que o servidor | "O banco é de uma versão mais nova do TomorrowPath. Atualize o repositório." |
| Mês sem dados | resposta normal com lista vazia e `"motivo": "sem lançamentos importados em 2026-11"`, nunca zero silencioso |
| Parâmetro inválido | "Mês inválido: use AAAA-MM, por exemplo 2026-10." |

### 5.8 Testes sem rede

- Cada ferramenta chamada direto como função, com banco de teste a partir de fixtures.
- Teste de lista: snapshot de `tools/list` (nomes, `readOnlyHint`, schemas). Ferramenta nova
  quebra o teste e exige revisão.
- Teste de modo leitura: qualquer `INSERT` pela conexão do servidor falha.
- Teste de isolamento: o módulo não importa `httpx` nem `keyring`.
- Teste de ponta a ponta com o cliente do SDK abrindo o servidor por stdio (V: o SDK tem `Client`
  que inicia servidor local por stdio, [M1]).
- Conferência manual no Inspetor (`uv run mcp dev`).

### 5.9 Uso agendado e escrita de rascunho

Ver `07-mcp-e-automacao.md` (M1, 2026-10-25). Resumo: a revisão da semana pode rodar sozinha no PC
pelo Agendador do Windows com `claude -p` e a assinatura, só com este servidor ligado, e voltar como
rascunho num arquivo que o app confere e mostra (F-46, proposta). O 07 acrescenta a esta seção as
ferramentas `ficha_da_semana`, `ficha_do_mes` e `agenda_da_semana`, três prompts MCP e
`readOnlyHint: true`. O servidor continua só leitura no banco. As ferramentas de proposta entraram depois, no X-4
(veja "Estado em 23/11/2026" no começo desta seção).

---

## 6. Divergências do brief e perguntas para o dono

| # | Assunto | Proposta |
|---|---|---|
| 1 | Escopo do Google | acrescentar `calendar.calendarlist.readonly` (1.3). Sem ele, só a agenda principal. **Em aberto até a 2.1 rodar na conta real (P-G).** |
| 2 | Redirect na porta fixa 8792 | testar na fase 0; se falhar, listener efêmero |
| 3 | `singleEvents=true` sem `timeMax` | medir na conta real antes de fixar (1.5) |
| 4 | Meu Pluggy: limite e trial | configurar tudo nos primeiros 15 dias; planejar 5 conexões |
| 5 | Pluggy v1 sai em 2026-12-31 | F-40 só com `/v2/transactions`; confirmar o nome do filtro de data |
| 6 | Resolução Conjunta nº 21/2026 | ler o texto oficial antes da F-40 |
| 7 | Capas no contrato das salas | fora da v1 |
| 8 | Host via Serve | confirmar no primeiro dia. **Em aberto até o P-T e a 1.11.** |
| 9 | MCP | desligado por padrão; ligar é decisão explícita do dono |

Perguntas:
1. Quais agendas do Google entram no Hoje além da principal (trabalho compartilhada, feriados)?
2. Quantos bancos e cartões iriam para o Meu Pluggy? Se passar de 5, quais ficam no arquivo?
3. O celular é Android ou iPhone? (muda o teste da PWA e o "Adicionar à tela inicial")

---

## 7. Como validei

- JSON Schema: `jsonschema` 4.23.0 no Python 3.10 local, `Draft202012Validator.check_schema`,
  `FormatChecker`, 2 exemplos válidos e 12 inválidos. Arquivos de trabalho ficaram fora do
  repositório (pasta temporária da sessão).
- Código do Actual lido no commit `0d896abc1ff2872dfd95f3cbf379859a9c377f46` (raw.githubusercontent).
- Salas lidas sem alterar nada: `gaming-room@07eab5c`, `stacks/librarian/webapp@02dbf2c`.
- Nenhum projeto no Google Cloud, conta na Pluggy ou configuração no Tailscale foi criado.

---

## 8. Fontes

Todas acessadas em **2026-10-24**.

**Google**

| Código | Fonte | URL |
|---|---|---|
| G1 | OAuth 2.0 para apps desktop (loopback, PKCE, endpoints, revoke) | https://developers.google.com/identity/protocols/oauth2/native-app |
| G2 | Calendar API, `events.list` | https://developers.google.com/workspace/calendar/api/v3/reference/events/list |
| G3 | OAuth 2.0, visão geral (expiração do refresh token, consentimento parcial) | https://developers.google.com/identity/protocols/oauth2 |
| G3b | Calendar, sincronização incremental | https://developers.google.com/workspace/calendar/api/guides/sync |
| G4 | Calendar, escopos | https://developers.google.com/workspace/calendar/api/auth |
| G5 | Google Cloud Help, status de publicação e teto de usuários | https://support.google.com/cloud/answer/15549945 |
| G6 | Calendar, quickstart Python (menus do Google Auth Platform, `token.json`) | https://developers.google.com/workspace/calendar/api/quickstart/python |
| G7 | Calendar, cotas e backoff | https://developers.google.com/workspace/calendar/api/guides/quota |
| G7b | Calendar, erros | https://developers.google.com/workspace/calendar/api/guides/errors |
| G8 | Calendar, `calendarList.list` (escopos, `syncToken`) | https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list |
| G9 | Calendar, recurso `calendarList` | https://developers.google.com/workspace/calendar/api/v3/reference/calendarList |
| G10 | Calendar, recurso `events` | https://developers.google.com/workspace/calendar/api/v3/reference/events |

Também usadas via R2 §4.2: Cloud Help 13464323 (Internal só com organização) e o relato de
"Application blocked" na comunidade Looker.

**Pluggy, Actual e Banco Central**

| Código | Fonte | URL |
|---|---|---|
| P1 | GitHub `pluggyai/meu-pluggy` (README) | https://github.com/pluggyai/meu-pluggy |
| P2 | Pluggy API, `POST /auth` | https://docs.pluggy.ai/reference/auth-create |
| P2b | Pluggy, autenticação (validade da `apiKey` e do `connect_token`) | https://docs.pluggy.ai/docs/authentication |
| P3 | Pluggy, preços (conector MeuPluggy, trial) | https://www.pluggy.ai/precos |
| P4 | Meu Pluggy, guia de API | https://meu.pluggy.ai/api-guide |
| P4b | Meu Pluggy, página inicial | https://meu.pluggy.ai |
| P5 | Pluggy, MCP de documentação | https://docs.pluggy.ai/docs/mcp |
| P6 | Actual Budget, Pluggy.ai bank sync | https://actualbudget.org/docs/advanced/bank-sync/pluggyai |
| P7 | Pluggy API, `GET /transactions` (v1, depreciado) | https://docs.pluggy.ai/reference/transactions-list |
| P8 | Pluggy API, `GET /items/{id}` | https://docs.pluggy.ai/reference/items-retrieve |
| P9 | Código do Actual: `app-pluggyai.js`, `pluggyai-service.js`, `sync.ts` | https://github.com/actualbudget/actual/tree/0d896abc1ff2872dfd95f3cbf379859a9c377f46/packages |
| P10 | Pluggy API, `GET /bills` | https://docs.pluggy.ai/reference/bills-list |
| P11 | Pluggy, changelog 2026.06 (cursor por padrão) | https://v2.docs.pluggy.ai/en/changelog/2026.06 |
| P12 | README do SDK Node `pluggy-sdk` 0.90.0 (cursor `after`, `next`) | https://unpkg.com/pluggy-sdk@0.90.0/README.md |
| P13 | Poder360, "BC exige autorização específica para compartilhar dados financeiros" | https://www.poder360.com.br/poder-economia/bc-exige-autorizacao-especifica-para-compartilhar-dados-financeiros/ |
| P14 | Atlas Público, regras de parcerias do Open Finance (trecho de busca) | https://atlaspublico.com.br/bcb/noticias/bc-e-cmn-endurecem-regras-de-parcerias-do-open-finance-e-94301 |

A referência oficial de `GET /v2/transactions` (https://docs.pluggy.ai/reference/transactions-list-v2)
respondeu 404 nesta data.

**Tailscale**

| Código | Fonte | URL |
|---|---|---|
| T1 | Tailscale Serve (cabeçalhos de identidade, loopback) | https://tailscale.com/kb/1312/serve |
| T2 | Enabling HTTPS (MagicDNS, log de certificados, renovação) | https://tailscale.com/kb/1153/enabling-https |
| T3 | CLI `tailscale serve` (`--bg`, `status`, `reset`, `off`) | https://tailscale.com/kb/1242/tailscale-serve |
| T4 | Machine names (`tailscale set --hostname`) | https://tailscale.com/kb/1098/machine-names |
| T5 | Preços (plano Personal) | https://tailscale.com/pricing |

**MCP e Claude**

| Código | Fonte | URL |
|---|---|---|
| M1 | MCP Python SDK (README) | https://github.com/modelcontextprotocol/python-sdk |
| M2 | MCP, "Build an MCP server" (Python, stdio, config do Claude Desktop) | https://modelcontextprotocol.io/docs/develop/build-server |
| M3 | PyPI, pacote `mcp` (versão e Python mínimo) | https://pypi.org/pypi/mcp/json |
| M4 | MCP Python SDK, guia de migração v1 → v2 | https://github.com/modelcontextprotocol/python-sdk/blob/main/docs/migration.md |
| M5 | MCP spec, Tools (2026-07-28) | https://modelcontextprotocol.io/specification/latest/server/tools |
| M6 | MCP schema 2025-11-25 (`ToolAnnotations.readOnlyHint`) | https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2025-11-25/schema.ts |
| M7 | Claude Code, MCP (`claude mcp add`, escopos, limite de saída) | https://code.claude.com/docs/en/mcp |

**Bibliotecas**

| Código | Fonte | URL |
|---|---|---|
| X1 | HTTPX, transports (`MockTransport`) | https://www.python-httpx.org/advanced/transports/ |
| X2 | `keyring` (README) | https://github.com/jaraco/keyring |
