# Automação: Agendador do Windows e Claude

Guia de quem mantém a revisão agendada (F-46). Para ligar a revisão como usuário, veja a seção "Revisão agendada
pelo Claude" do [guia do usuário](../guia-do-usuario.md). O desenho e os motivos estão em
[07](../plan/07-mcp-e-automacao.md) §3.

**Estado em 28/10/2026.** O código e os testes estão prontos (WP V-6), mas a tarefa ainda não foi registrada no
Agendador e o `claude -p` ainda não rodou de verdade. O que está abaixo é o que o código faz. A primeira execução na
conta do dono ainda não aconteceu; quando acontecer, o resultado entra no [07](../plan/07-mcp-e-automacao.md) §3.7.

## Peças

| Peça | Onde | O que faz |
|---|---|---|
| `automacao/revisoes-pendentes.ps1` | repositório | Ponto de entrada da tarefa. Sai com erro se `ANTHROPIC_API_KEY` existir. Chama `python -m app.services.reviews.inbox` (com `--manual` quando vem do botão) |
| `app/services/reviews/inbox.py` | repositório | Controlador: decide o que está pendente, pega a trava, roda o Claude, confere e grava o rascunho |
| `core/reviews/pending.py` | repositório | Regra pura de pendência, com relógio injetado |
| `automacao/revisao-semanal.md`, `revisao-mensal.md`, `revisao-fatura.md` | repositório | Prompts da semana, do mês e da fatura. Os prompts do servidor MCP usam o mesmo texto (um teste confere) |
| `automacao/rascunho.schema.json` | repositório | JSON Schema do rascunho, gerado do modelo Pydantic (um teste confere) |
| `automacao/mcp-revisao.json` | repositório | Molde da configuração do MCP. O controlador preenche `args` e `env` na hora |
| `revisoes/` | ao lado do banco | Pasta de trabalho: rascunhos (em `caixa-de-entrada/`), `estado.json`, `revisoes.lock`, `claude/` (configuração do Claude) e `revisao/` (pasta onde o Claude roda) |

## Quando uma revisão está pendente

- **Semana:** depois de domingo às 08:00 (fuso de São Paulo), se não existe `revisao-semana-<segunda>.json`, se a
  revisão da semana não foi concluída no app e se não houve 3 falhas.
- **Mês:** depois do dia 1 às 08:00, se não existe `revisao-mes-<AAAA-MM>.json` e não houve 3 falhas.
- **Fatura:** a fatura mais recente de cada cartão, sem esperar domingo nem dia 1, se ela chegou por uma
  importação confirmada ou foi cadastrada à mão, se ainda não tem rascunho e se não houve 3 falhas.
- Só o período mais recente. Se o PC ficou desligado duas semanas, só a última é preparada.
- Semana, mês e faturas no mesmo dia rodam um depois do outro, sob a mesma trava.
- Falha grava `<arquivo>.erro.json` só com um código (`login`, `limite`, `indisponivel`, `timeout`...) e conta uma
  tentativa em `estado.json`. Nova tentativa automática só no gatilho seguinte e depois de pelo menos 1 hora.
  Depois de 3, só pelo botão "Preparar agora".

## A trava

`revisoes.lock` é criado em modo exclusivo. Trava com mais de 20 minutos é considerada abandonada, e uma trava
curta do sistema (`revisoes.takeover`) serializa a recuperação, inclusive se o processo morrer. O Agendador usa
`-MultipleInstances IgnoreNew`, e o botão do app usa a mesma trava, então duas revisões nunca rodam juntas.

## O comando do Claude

O controlador roda `claude -p` com stdin fechado, prazo de 5 minutos e pasta de trabalho isolada do repositório.
As opções são estas (em `launch_claude`):

| Opção | Por quê |
|---|---|
| `--model sonnet --effort medium` | A revisão é curta. Usa o limite do Sonnet, não o do Fable |
| `--tools ""` | Nenhuma ferramenta embutida |
| `--strict-mcp-config --mcp-config <root>/mcp-revisao.json` | Só o servidor `tomorrowpath` |
| `--allowedTools "mcp__tomorrowpath__*"` | Só as ferramentas do TomorrowPath |
| `--permission-mode dontAsk --permission-prompts none` | Nunca pergunta |
| `--max-turns 8` | Teto de rodadas |
| `--no-session-persistence` | Não guarda a sessão |
| `--output-format json --json-schema <schema>` | Saída estruturada, conferida pelo app |

Variáveis do processo filho: um conjunto mínimo do Windows (`PATH`, `SystemRoot`, `USERPROFILE`, `APPDATA`,
`LOCALAPPDATA`, `TEMP`...) mais `CLAUDE_CONFIG_DIR=<root>/claude`, `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1`,
`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` e `TOMORROWPATH_ORIGEM=agendada`. A configuração do Claude fica numa
pasta própria (`settings.json` com `disableRemoteControl`, sem Artifacts e com `cleanupPeriodDays: 1`), então o
login da automação é separado do seu login de uso diário. O `--bare` **não** é usado: ele não lê o login da
assinatura (07 §3.7). Nada indicou que ele virou padrão, mas isso só se confirma na primeira execução real.

O controlador lê stdout e stderr em blocos de até 64 KiB, com teto conjunto de 1 MiB. Passou do teto, encerra só a
árvore de processos que ele iniciou e grava o código `indisponivel`, sem guardar o texto bruto.

## O que o app confere antes de mostrar

- O rascunho segue o JSON Schema e o período pedido.
- Cada número vem como `numeros=[{ferramenta, caminho, valor}]`, e o texto usa marcadores `{{n0}}`. O app confere a
  fonte, o caminho e o valor contra as fichas do MCP (e, em mês fechado, contra o snapshot) e só então preenche
  os marcadores formatados. Dígito fora dos marcadores, inclusive data, invalida o rascunho.
- Uma sugestão com ação só abre Tarefas ou Hábitos; nunca executa nada vindo do JSON.
- A escolha de usar o texto é sua. Na Semana, o texto vai para o campo da fase Rever, e o salvamento é o normal.
  No Mês, o texto aproveitado é gravado em `.texto.json`, na mesma pasta.

## Passo a passo do dono

1. Ajustes › Revisão agendada: ligar. Desligada, o controlador sai sem preparar nada (resultado `desligado`).
2. Copiar e rodar "Entrar na conta do Claude". O comando define `CLAUDE_CONFIG_DIR`, cria a pasta e roda
   `claude auth login`.
3. Copiar e rodar "Criar a tarefa no Agendador". Ele cria `\TomorrowPath\Revisoes` com:
   - gatilho diário às 08:00 e gatilho no logon do usuário com `Delay = PT3M`;
   - `-StartWhenAvailable` (recupera o horário perdido), `-MultipleInstances IgnoreNew`, limite de 15 minutos;
   - usuário atual, `-LogonType Interactive`, `-RunLevel Limited` (sem administrador e sem senha guardada).
4. "Testar agora" roda `Start-ScheduledTask -TaskPath '\TomorrowPath\' -TaskName 'Revisoes'`.
5. Teste de horário perdido, uma vez: mude o gatilho diário para daqui a 2 minutos, ponha o PC para dormir, acorde
   5 minutos depois e, uns 10 minutos depois, confira `Get-ScheduledTaskInfo` (última execução e resultado).

Para remover: `Unregister-ScheduledTask -TaskPath '\TomorrowPath\' -TaskName 'Revisoes' -Confirm:$false` e, se quiser,
apague a pasta `revisoes/` ao lado do banco. Os rascunhos já usados ficam no app.

## O que ainda não foi conferido

- O login real na pasta própria, a criação da tarefa e a primeira execução com a assinatura.
- A recuperação de horário perdido do Windows (o teste do passo 5).
- Se o `--bare` vira padrão do `claude -p` ou se o login da assinatura falha no Agendador. Nesse caso, o plano B
  (07 §3.7; decisão 35 de [06](../plan/06-decisoes-pendentes.md)) usa créditos de API com uma chave no cofre. Ele **não** está
  implementado: hoje uma `ANTHROPIC_API_KEY` herdada do ambiente é recusada, sem fallback.
- O quanto cada revisão gasta da cota do Max x20 (`total_cost_usd` do JSON, e claude.ai › Configurações › Uso).

## Testes

Nenhum teste chama o `claude -p`: o processo filho é simulado. Os testes ficam em `tests/reviews/` e conferem a
regra de pendência, a trava, as tentativas, os limites de saída, o schema, o texto dos prompts e a conferência
dos números. O snapshot de `tools/list` do MCP (`tests/mcp/snapshots/tools_list.json`) não muda com a revisão.
