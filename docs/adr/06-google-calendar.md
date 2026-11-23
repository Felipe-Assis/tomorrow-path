# ADR-06 — Google Calendar somente leitura com cursor por agenda

Google continua dono dos eventos; o TomorrowPath mantém apenas um cache para os rituais.
OAuth desktop e sincronização incremental não concedem autorização para escrever na agenda.

**Registro:** 24/10/2026. **Status:** diretriz do brief; estratégia de cache implementada com API simulada (WP 2.1; veja "Situação em 29/10/2026" e "Estado em 23/11/2026"). Falta conferir na conta real do dono. **Requisito:** F-20.

## Contexto

Reuniões já vivem no Google. Hoje precisa funcionar com a última agenda conhecida e informar desatualização, sem depender de chamada externa em cada leitura.

## Decisão

Pedir somente `calendar.events.readonly`, OAuth desktop com PKCE S256, `state` único e callback loopback temporário. Credenciais OAuth no cofre Windows. Começar por `primary` e IDs adicionais explícitos; listar agendas exige considerar outro escopo, que não será pedido implicitamente.

Polling proposto a cada 10 minutos com app aberto. Um `syncToken` por agenda; manter parâmetros consistentes e aplicar cancelamentos. Completar paginação antes de publicar novo cursor. Em 410, reconstruir cache dessa agenda, mantendo a geração anterior apenas como desatualizada até a troca completa. Séries e exceções ficam no cache (`singleEvents=false`); expansão local limitada ao intervalo da tela.

Esses requisitos de OAuth, escopo e cursor são **verificados** nas fontes oficiais abaixo, acesso em 24/10/2026; cadência, gerações e expansão local são decisões propostas do TomorrowPath.

## Consequências

Sem agenda conectada, tarefas continuam locais. Offline mostra data do último sucesso. Fuso, recorrência, exceções e cancelamentos precisam de testes próprios. Escrever blocos só na agenda própria “TomorrowPath” pertence à F-42/V1 e requer novo consentimento específico.

## Situação em 29/10/2026

A 2.1 foi implementada e validada com API simulada, antecipada por pedido do dono. O coordenador
confirmou o listener efêmero, `singleEvents=false`, expansão local com `python-dateutil` e polling
de dez minutos. Alterou a escolha inicial de escopo: são pedidos `calendar.events.readonly` e
`calendar.calendarlist.readonly`, para a pessoa escolher agendas numa lista. O motivo do escopo
adicional é o mesmo registrado na decisão original: leitura de eventos não permite listar agendas.
Os dois dados do cliente e o refresh token ficam no cofre `tomorrowpath`; o access token só em memória.

**Ainda falta confirmação na conta real.** O dono precisa criar o projeto, conectar e conferir os
escopos concedidos, o callback efêmero e os eventos/recorrências. Este ADR permanece proposto até
essa conferência; testes simulados não comprovam o consentimento do Google na conta do dono.

## Estado em 23/11/2026

Nada mudou na leitura da agenda desde 29/10, e a conta real continua por conectar. Duas funções opcionais
pedem escopos próprios, cada uma com consentimento separado e só quando o dono liga:

- **Blocos de tempo (V-2):** `calendar.app.created`, para escrever só na agenda que o próprio app cria. É a
  F-42 que este ADR deixava para a V1.
- **Google Tasks (X-6):** `tasks.readonly`, para importar as tarefas abertas a pedido.

Desde a G-2, a agenda guardada também entra no "Cabe" das metas e no MCP, sem título do evento (decisão 68 de
`docs/plan/06-decisoes-pendentes.md`).

## Alternativas descartadas

Gmail está fora do escopo. Ler/escrever todas as agendas pede acesso maior que o necessário. Polling completo em todo ciclo ignora o cursor disponível. Webhook não foi escolhido para um app loopback sem endpoint público.

## Referências

- [Google — OAuth desktop](https://developers.google.com/identity/protocols/oauth2/native-app), acesso 24/10/2026.
- [Google — escopos](https://developers.google.com/workspace/calendar/api/auth), acesso 24/10/2026.
- [Google — sync](https://developers.google.com/workspace/calendar/api/guides/sync) e [Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), acesso 24/10/2026.
- [Arquitetura §2 e §4.2](../plan/03-arquitetura.md).

[Índice](README.md)
