# Brief A3 — Especificação técnica das integrações por API

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/plan/01-product-brief.md` (fontes de dados e fases) — **manda**
3. `docs/plan/02-integracao-com-as-salas.md`
4. `docs/research/01-financas.md` §3.3 (Meu Pluggy) e `02-rotina-e-agenda.md` §4–5

Arquivos bancários (OFX, CSV, PDF) **não** são seus: outro worker (R4) cuida deles.

## Saída (único arquivo)

`docs/plan/04-integracoes.md`

## Conteúdo obrigatório, por integração

Para cada uma: objetivo e fase (F-xx); autenticação passo a passo; escopos/permissões mínimos;
endpoints usados com exemplo de requisição e resposta (resumida); sincronização (incremental,
frequência, o que fazer com dado apagado); limites e cotas; onde guardar segredos e tokens (keyring
do Windows); falhas esperadas e como o app reage (texto curto para o usuário, alinhado à voz em
`docs/brand/02-voz-e-tom.md` se já existir); como testar sem rede (fixtures, `httpx.MockTransport`);
fontes oficiais com URL e data de acesso.

1. **Google Calendar** (MVP, F-20): projeto no Google Cloud, tela de consentimento "External" em
   "In production" para uso pessoal, cliente OAuth "Desktop app", fluxo loopback com PKCE em
   `127.0.0.1`, `calendar.events.readonly` (e o escopo da V1 para a agenda própria, F-42),
   `events.list` com `syncToken`, tratamento de `410 Gone`, eventos recorrentes (`singleEvents`),
   fusos, eventos de dia inteiro, recusados e "livre/ocupado".
2. **Meu Pluggy** (V1, F-40): o que é, como o titular cria a conta e as conexões, credenciais de
   API (`clientId`/`clientSecret`), autenticação, itens/contas/transações/cartões e faturas,
   paginação, IDs instáveis (como o Actual Budget lida: leia o código-fonte aberto do Actual),
   limites (5 conexões), trial e o que trava depois dele, regra do BC em discussão. Se existir
   MCP/CLI oficial, descreva.
3. **Contrato de resumo das salas** (MVP fim, F-35): JSON Schema completo de
   `GET /api/hub/summary` v1, exemplos para Reading Room e Gaming Room com os campos que já
   existem (`docs/research/04-reuso-dos-apps-irmaos.md` §5), regras de timeout, tamanho máximo,
   cache e mensagens de "sala fechada"/"versão incompatível".
4. **Tailscale Serve para a PWA** (V1, F-41): passos de configuração no Windows, HTTPS, nome de
   máquina neutro (log de certificados), como o app continua preso ao loopback, identidade
   injetada pelo Serve, o que acontece com o PC desligado.
5. **Servidor MCP somente leitura** (V1, F-44): SDK oficial em Python, transporte stdio para o
   Claude Desktop/Code, lista de ferramentas propostas (ex.: `gastos_por_categoria`,
   `agenda_do_dia`, `metas_ativas`), o que nunca expor, como configurar no Claude.

## Restrições

- Só documentos; sem código de produto, sem criar projeto no Google Cloud, sem criar conta em
  serviço nenhum. Sem commits. Repositórios irmãos somente leitura.
- Marque o que é verificado na fonte oficial e o que é inferido.

## Aceite observável

- As 5 integrações cobertas com todos os itens.
- JSON Schema do contrato de sala válido (confira com uma ferramenta local se houver).
- Fontes oficiais para Google, Pluggy, Tailscale e MCP.
