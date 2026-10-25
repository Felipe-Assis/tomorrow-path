# Brief R2 — Pesquisa: rotina, tarefas, agenda, hábitos e metas

Leia antes: `docs/orquestracao/contexto-comum.md`.

## Saída (único arquivo que você escreve)

`docs/research/02-rotina-e-agenda.md`

## Pergunta que o documento responde

Como o Tomorrow Path deve ajudar a organizar o dia (tarefas, reuniões, rotina), os hábitos e as
metas, o que os apps existentes fazem bem ou mal, e o que é viável integrar com Google
(Calendar, Gmail, Tasks) num app pessoal que roda no PC?

## Conteúdo obrigatório

1. **Resumo** (até 10 linhas) com conclusões e recomendação.
2. **Panorama de apps** (tabela), cobrindo pelo menos:
   - planejamento diário e time blocking: Sunsama, Motion, Akiflow, Reclaim.ai, Amie, Morgen,
     Notion Calendar, Structured, Tiimo;
   - tarefas: Todoist, TickTick, Things 3, Microsoft To Do, Google Tasks;
   - hábitos: Habitica, Streaks, Loop Habit Tracker, Finch, Atoms, Habitify, Fabulous;
   - metas: Griply, Strides, modelos de "Life OS" no Notion, OKR pessoal;
   - revisão e diário: Day One, rituais de revisão diária/semanal (Sunsama, GTD).
   Colunas: tipo, ritual central, integrações, preço, pontos fortes, reclamações recorrentes
   (com fonte), o que vale copiar.
3. **Rituais que funcionam e por que as pessoas abandonam**: planejamento do dia, encerramento
   do dia, revisão semanal, capacidade (quanto cabe no dia), "nunca falhar duas vezes" versus
   sequência (streak) que pune. Cite estudos ou fontes quando houver.
4. **Viabilidade de integração** (tabela por API: o que lê, o que escreve, autenticação, cotas,
   restrições):
   - Google Calendar API: ler eventos, criar blocos de tempo, webhooks/sync incremental;
   - Gmail API: escopos restritos, verificação do app pelo Google, modo de teste com usuário
     externo (validade do refresh token), alternativa "Internal" só para Workspace; o que dá
     para fazer com escopo mínimo (ex.: só metadados, só uma label);
   - Google Tasks API; feeds ICS; Microsoft Graph (Outlook/To Do); Todoist API;
   - como um app que roda em `127.0.0.1` no PC faz o fluxo OAuth (app "desktop", loopback
     redirect) e onde guarda os tokens.
5. **O problema do celular**: hábitos e tarefas são registrados fora do PC. Compare opções:
   PWA acessada pela rede local ou por VPN (Tailscale), usar Google Calendar/Tasks como
   "superfície de captura" no celular e o app como superfície de planejamento, bot de mensagem,
   widget. Diga o que você recomendaria e por quê.
6. **Modelo de dados mínimo** (tarefa, evento, bloco de tempo, hábito, registro de hábito,
   meta, marco, revisão), em tabela curta. Sem SQL.
7. **Recomendação**: MVP, depois, nunca, com motivo.
8. **Fontes** com URL e data de acesso.

## Aceite observável

- O arquivo existe, começa pelo resumo e cobre as 8 seções.
- Pelo menos 20 apps no panorama.
- A seção de Gmail diz claramente o que acontece com um app pessoal não verificado (validade do
  token, limite de usuários de teste) com fonte oficial do Google.
- Cada fato de terceiro tem fonte; o que não foi verificado está marcado como inferido.

## Ferramentas

Use busca e leitura na web. Se uma página exigir login, registre isso e siga em frente.
