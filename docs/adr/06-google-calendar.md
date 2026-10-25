# ADR-06 — Google Calendar somente leitura com cursor por agenda

Google continua dono dos eventos; o TomorrowPath mantém apenas um cache para os rituais.
OAuth desktop e sincronização incremental não concedem autorização para escrever na agenda.

**Registro:** 24/10/2026. **Status:** diretriz do brief; estratégia de cache proposta. **Requisito:** F-20.

## Contexto

Reuniões já vivem no Google. Hoje precisa funcionar com a última agenda conhecida e informar desatualização, sem depender de chamada externa em cada leitura.

## Decisão

Pedir somente `calendar.events.readonly`, OAuth desktop com PKCE S256, `state` único e callback loopback temporário. Credenciais OAuth no cofre Windows. Começar por `primary` e IDs adicionais explícitos; listar agendas exige considerar outro escopo, que não será pedido implicitamente.

Polling proposto a cada 10 minutos com app aberto. Um `syncToken` por agenda; manter parâmetros consistentes e aplicar cancelamentos. Completar paginação antes de publicar novo cursor. Em 410, reconstruir cache dessa agenda, mantendo a geração anterior apenas como desatualizada até a troca completa. Séries e exceções ficam no cache (`singleEvents=false`); expansão local limitada ao intervalo da tela.

Esses requisitos de OAuth, escopo e cursor são **verificados** nas fontes oficiais abaixo, acesso em 24/10/2026; cadência, gerações e expansão local são decisões propostas do TomorrowPath.

## Consequências

Sem agenda conectada, tarefas continuam locais. Offline mostra data do último sucesso. Fuso, recorrência, exceções e cancelamentos precisam de testes próprios. Escrever blocos só na agenda própria “TomorrowPath” pertence à F-42/V1 e requer novo consentimento específico.

## Alternativas descartadas

Gmail está fora do escopo. Ler/escrever todas as agendas pede acesso maior que o necessário. Polling completo em todo ciclo ignora o cursor disponível. Webhook não foi escolhido para um app loopback sem endpoint público.

## Referências

- [Google — OAuth desktop](https://developers.google.com/identity/protocols/oauth2/native-app), acesso 24/10/2026.
- [Google — escopos](https://developers.google.com/workspace/calendar/api/auth), acesso 24/10/2026.
- [Google — sync](https://developers.google.com/workspace/calendar/api/guides/sync) e [Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), acesso 24/10/2026.
- [Arquitetura §2 e §4.2](../plan/03-arquitetura.md).

[Índice](README.md)
