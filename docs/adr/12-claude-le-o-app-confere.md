# ADR-12 — O Claude lê, o app confere e o dono decide

O servidor MCP só lê, e a revisão agendada só devolve um rascunho. Nenhum número do Claude chega à tela
sem ser conferido contra o app, e nenhuma ação sai do JSON.

**Registro:** 28/10/2026. **Status:** implementada nos WPs V-4 (MCP) e V-6 (revisão agendada). Falta a primeira
execução real: o login do Claude da automação, o registro da tarefa no Agendador e o `claude -p` na conta do dono.
**Requisitos:** F-44, F-46. **Complementa:** `docs/plan/07-mcp-e-automacao.md` e `docs/plan/04-integracoes.md` §5.

## Contexto

O dono tem a assinatura Claude Max x20 e quer perguntar ao Claude sobre os próprios dados e receber, todo domingo
e todo dia 1, um rascunho da revisão. O brief diz "LLM remoto não por padrão" (`01`, Fora do escopo), então
tudo isto nasce desligado. Os fatos do `claude -p`, do Agendador e dos limites estão no `07`.

## Decisão

1. **MCP somente leitura e desligado.** O servidor `tomorrowpath-mcp` (stdio) abre o SQLite com `mode=ro` e
   `query_only`, sem migrar. Cada chamada confere `settings.mcp_enabled`. São 13 ferramentas, todas com
   `readOnlyHint`. Não há ferramenta de escrita nem de SQL livre.
2. **Lista fechada do que sai.** Sono, passos, humor, Pluggy, Last.fm, diário, respostas da revisão, chaves,
   contas e arquivos importados nunca saem. A descrição de lançamento sai mascarada. O snapshot
   `tests/mcp/snapshots/tools_list.json` trava a lista: acrescentar ferramenta ou campo exige decisão e mudança
   do snapshot.
3. **Registro local das chamadas**, um arquivo por mês, sem conteúdo, com retenção de 12 meses. Se a escrita
   falha, a resposta é recusada.
4. **Uma tarefa do Agendador, dois gatilhos, o Python decide.** Diário às 08:00 e no logon, com
   `StartWhenAvailable`. O `revisoes-pendentes.ps1` só chama o controlador Python, que usa a regra pura de
   `core/reviews/pending.py`, a trava `revisoes.lock` e o limite de 3 tentativas. O botão "Preparar agora" usa o
   mesmo caminho. O app não dispara o Claude sozinho ao abrir e nunca cria a tarefa do Agendador.
5. **O rascunho é um arquivo conferido.** O JSON Schema vem do modelo Pydantic. Cada número chega como
   `{ferramenta, caminho, valor}` e o texto usa marcadores `{{n0}}`. O app confere cada um contra as fichas (em
   mês fechado, contra o snapshot) e formata. Dígito fora dos marcadores invalida o rascunho. Sugestão com ação só
   abre Tarefas ou Hábitos. Usar o texto é escolha explícita do dono.
6. **Login da assinatura numa pasta própria** (`CLAUDE_CONFIG_DIR`), com stdin fechado, prazo de 5 minutos,
   `--tools ""`, só o MCP do TomorrowPath e `--no-session-persistence`. `ANTHROPIC_API_KEY` no ambiente bloqueia a
   execução. O plano B por créditos de API (decisão 35 de `06`) continua só no papel.
7. **Ligar é do dono.** `mcp_enabled` e `review_config.enabled` vêm desligados, com revisão otimista. A tela
   avisa que o que o Claude usa vai para a Anthropic e pede para conferir que o treino está desligado.

## Estado em 23/11/2026

A decisão continua valendo. A implementação andou em dois pontos que o texto acima não cobre:

- **Ferramentas de proposta (X-4).** Além das 13 de leitura, o servidor tem `propor_tarefa`,
  `propor_partes_da_meta` e `propor_categoria`. Elas não gravam no banco, que continua aberto só para leitura:
  a proposta vira um arquivo na caixa de entrada e só é aplicada pelo toque do dono no app. Pedem aprovação a
  cada chamada e são recusadas na execução agendada. Era a alternativa "ferramentas MCP que escrevem", deixada
  para depois.
- **Agenda do Google no MCP (G-2).** A `agenda_da_semana` passou a trazer os eventos guardados, sem título
  (decisão 68 de `06`).

A primeira execução real segue pendente.

## Consequências

- Uma revisão que falha deixa só um código (`login`, `limite`, `indisponivel`, `timeout`), nunca o texto bruto do
  Claude.
- Se o `--bare` virar padrão do `claude -p`, ou se o login falhar no Agendador, a revisão para com erro seguro e o
  dono precisa do plano B (a implementar).
- Cada revisão desconta da cota do Max x20, compartilhada com o uso diário (`07` §3.7). Falta medir.
- Mudar o texto de um prompt exige mudar o arquivo em `automacao/`; um teste garante que o prompt do MCP e o da
  automação são o mesmo.

## Alternativas descartadas

- **Tarefas na nuvem da Anthropic.** Não alcançam o PC nem servidores MCP locais (`07` §3.6).
- **O app chamar a API ou o Agent SDK com o token da assinatura.** Os termos mandam usar chave de API (`07` §3.7).
- **O app disparar o `claude -p` ao abrir.** Só roda com o app aberto e esconde o atraso (`07` §3.4.3).
- **Texto livre com números do Claude.** Impossível conferir; qualquer dígito fora de marcador é recusado.
- **Ferramentas MCP que escrevem.** Ficam para depois, como decisão própria (`01`, Depois).

## Referências

- [MCP e automação](../plan/07-mcp-e-automacao.md); [Integrações §5](../plan/04-integracoes.md);
  [guia do desenvolvedor](../dev/automacao.md).
- Decisões 34 a 39 e 35 de [06](../plan/06-decisoes-pendentes.md).

[Índice](README.md)
