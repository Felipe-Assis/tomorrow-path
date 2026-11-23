# 07 — MCP e automação com a assinatura do Claude Code

Worker M1, iteração 4, 2026-10-25. Responde à pergunta do dono (decisão 10 em
`06-decisoes-pendentes.md`): "como funcionaria o MCP? Eu tenho assinatura do Claude Code, mas como o
app em si usaria o MCP? Tarefas agendadas?". Complementa `04-integracoes.md` §5 (F-44, servidor MCP
somente leitura) e `docs/research/09-ia-e-privacidade.md` §2.3. Fontes na seção 9, todas acessadas em
2026-10-25. **(V)** verificado na fonte; **(I)** inferido por mim.

**Atualização M2, iteração 5 (2026-10-25).** O dono respondeu: plano **Claude Max x20**, e a revisão
deve rodar **assim que o PC ligar** depois de um horário perdido. Mudou: seção 3.4 (nova: horário
perdido, Agendador x app), 3.7 (o que o Max x20 cobre), 4 (os créditos de API do Max no plano B),
7, 8 (domingo e o novo exemplo do mês) e 9. A meta "Viagem ao Japão" saiu dos exemplos.

**Atualização M3, iteração 6 (2026-10-26).** O dono respondeu (34 a 39 em `06-decisoes-pendentes.md`):
o PC é desktop, a conta do Claude é usada também por outra pessoa, e o registro do MCP fica em
arquivo local. Mudou: a nova seção "Respostas de 26/10", 3.4 (sem ajustes de bateria), 3.7 (plano B),
4, 6, 8.3 e 9.

**Atualização da execução (V-11, 28/10/2026).** O MCP (WP V-4) e a revisão agendada (WP V-6) estão no código. O
que a execução mudou em relação ao desenho acima:

- **Quem decide é o Python.** O `revisoes-pendentes.ps1` só chama `python -m app.services.reviews.inbox`; a regra
  de pendência, a trava, as tentativas e o botão "Preparar agora" usam o mesmo controlador (3.4.2 vale como
  descrito). Detalhes e o passo a passo do dono em [dev/automacao.md](../dev/automacao.md).
- **Número só com fonte.** O rascunho não traz número solto. Cada número vem em `numeros=[{ferramenta, caminho,
  valor}]` e o texto usa marcadores `{{n0}}`. O app confere cada um contra as fichas (e, em mês fechado, contra o
  snapshot) e formata. Qualquer dígito fora dos marcadores, inclusive data, invalida o rascunho (3.3).
- **Configuração própria do Claude.** A execução usa `CLAUDE_CONFIG_DIR` numa pasta `claude/` ao lado do banco, e o
  login da automação é feito nela (`claude auth login`), separado do uso diário. O molde `mcp-revisao.json` é
  preenchido na hora com o caminho do repositório e do banco.
- **Ligar é opção do dono.** Uma tabela `review_config` (uma linha, com revisão otimista) guarda se a revisão está
  ligada; vem desligada. O MCP tem o seu `mcp_enabled`, também desligado. Não há chave nova de ambiente.
- **Sem plano B por créditos de API (ainda).** O código recusa `ANTHROPIC_API_KEY` no ambiente e não tem
  fallback. O plano B de 3.7 e a decisão 35 continuam valendo como reserva, a implementar só se o login da
  assinatura falhar no Agendador.
- **`--bare`.** O comando não usa `--bare`. Se ele virou padrão do `claude -p` ou se o login da assinatura funciona
  no Agendador só se sabe na primeira execução real, que ainda não aconteceu; este arquivo não registra "o comando
  que funcionou na conta real" até lá.
- **Registro das chamadas do MCP** (R5): um arquivo por mês, sem conteúdo, com retenção de 12 meses, como previsto.
- **O que não sai:** sono, passos, humor, Pluggy e Last.fm ficam fora das fichas e das ferramentas (5.4), e o
  snapshot de `tools/list` trava a lista.

**Estado em 23/11/2026 (WP D-5b).** O que as seções 5.3 e 7 tratam como "depois" já está no código: as três
ferramentas de proposta (X-4), com as regras de 5.3, e o rascunho por fatura importada (X-5). O servidor tem hoje
16 ferramentas, 13 de leitura e 3 de proposta. A `agenda_da_semana` devolve os eventos do Google guardados sem
título (G-2, decisão 68 de `06`). A primeira execução real da revisão agendada continua pendente
(`docs/orquestracao/pendencias-do-dono.md`, passo 11), e o plano B por créditos de API segue sem código.

## Resumo

- **O app não usa o MCP; ele oferece o MCP.** Quem usa é o Claude, que consulta o TomorrowPath.
- **Sob demanda:** o dono pergunta no Claude Code ou no Claude Desktop; sem custo além da assinatura.
- **Agendado, no PC:** o Agendador do Windows roda `claude -p`, só com o MCP do TomorrowPath; volta
  um **rascunho** da revisão (semana e mês) que o dono aceita ou descarta.
- **PC desligado ou dormindo no horário:** uma tarefa só, com gatilho diário às 08:00 + "iniciar assim
  que possível" + gatilho no logon. O script decide o que está pendente e nunca gera duas vezes. Roda
  cerca de 10 minutos depois de ligar ou acordar (V). O app não dispara o Claude ao abrir: ele mostra
  "Preparar agora" quando a revisão está atrasada (3.4).
- **Max x20:** o `claude -p` usa os limites da assinatura (sessão de 5 horas e limite semanal); a
  revisão gasta muito pouco disso (V/I). O plano ainda traz **US$ 200 por mês em créditos de API**,
  que viram o plano B sem custo extra (V).
- **Tarefas na nuvem da Anthropic não alcançam o PC** nem servidores MCP locais (V).
- **Privacidade:** sai só o que as ferramentas devolvem; 30 dias com o treino desligado, 5 anos com
  ele ligado (V).
- **Conta compartilhada (26/10):** o `claude -p` agendado não aparece na lista de conversas nem em
  claude.ai/code; a outra pessoa vê só o medidor de uso subir (V/I). Para lançamentos mascarados, a
  saída mais segura é uma organização do Console com e-mail só do dono (R3 abaixo).
- **Fases:** V1 = F-44 sob demanda; logo depois, revisão agendada (F-46, proposta); escrita só de
  propostas, depois.

---

## Respostas de 26/10

Worker M3, iteração 6. O dono divide a conta do Claude com outra pessoa e não quer que ela veja
dados financeiros. Fontes lidas em **2026-10-26** (códigos na seção 9). **(V)** verificado; **(I)**
inferido; **(NV)** não verificado.

**Um aviso antes.** Os Termos de Consumidor dizem: "You may not share your Account login
information ... You also may not make your Account available to anyone else" (V, [C25]). As medidas
abaixo escondem os dados financeiros, mas a solução sem remendo é cada pessoa ter a própria conta.

### R1. O `claude -p` deixa algo visível na conta?

| Onde a outra pessoa poderia ver | O `-p` agendado aparece? | Base |
|---|---|---|
| Lista de conversas do claude.ai | Não. Sessões do Claude Code ficam no PC; Desktop, claude.ai/code e VS Code têm listas próprias | (V, [C18]); que não vira conversa do claude.ai é (I) |
| claude.ai/code e o app do Claude no celular | Não. Sessão local só entra nessa lista quando conecta ao Remote Control (V, [C19][C20]). A conexão automática vale para sessões **interativas** (V, [C19]); e com `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` o Remote Control fica indisponível (V, [C19]) | idem |
| Galeria de artefatos (claude.ai/code/artifacts) | Não, a menos que o Claude publique um. Exige login do claude.ai; desliga com `enableArtifact: false` (V, [C21]). Com `--tools ""` a ferramenta não entra na sessão (I) | idem |
| claude.ai › Configurações › Uso | **Sim**: o consumo da cota sobe, sem conteúdo (I, [C10]) | — |
| O disco do PC (mesmo usuário do Windows) | Sem `--no-session-persistence`, a transcrição inteira fica em `~/.claude/projects/<pasta>/<sessão>.jsonl`, texto puro, 30 dias (V, [C17]) | — |

**Onde o Claude Code guarda as coisas** (V, [C17]): `projects/` (transcrição completa, inclusive o
que as ferramentas devolveram, e `tool-results/`), `history.jsonl` (o que foi digitado; **não tem
prazo**, fica até alguém apagar), `file-history/`, `paste-cache/`, `debug/`. Tudo em texto puro;
a única proteção é a permissão de arquivo do Windows. O prazo padrão é 30 dias (`cleanupPeriodDays`,
mínimo 1).

**Como não deixar rastro**

| Onde | O que fazer | Base |
|---|---|---|
| Revisão agendada | já tem `--no-session-persistence`; o script também define `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1` e `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` | (V, [C6][C17][C19]) |
| Pasta `CLAUDE_CONFIG_DIR` do agendamento | `settings.json` com `"disableRemoteControl": true`, `"enableArtifact": false`, `"cleanupPeriodDays": 1` | (V, [C17][C19][C21]) |
| Pergunta sob demanda (F-44, sessão interativa) | abrir com `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1` (vale em qualquer modo), ou rodar `claude purge <pasta> --dry-run` e depois `claude purge <pasta>`; nunca usar `/remote-control` nessa conversa | (V, [C17][C18]) |
| Remote Control automático | conferir em `/config` › "Enable Remote Control for all sessions". Neste PC, `~/.claude/settings.json` não define `remoteControlAtStartup` (V, leitura local); o padrão sem ajuste não está documentado (NV). Recomendo `false` | (V, [C19]) |
| Limpar o que já existe | `claude purge --all` apaga transcrições, memória e `history.jsonl` de todos os projetos; não toca no scratchpad da pasta temporária | (V, [C17]) |

### R2. Plano B por créditos de API: o que o Console mostra e quem vê

| Ponto | Fato |
|---|---|
| Conta | Console e claude.ai "are separate accounts, though you can use the same email address for both"; entra por Google ou link por e-mail (V, [C22]) |
| Uso | tokens por modelo, data, chave de API e workspace (V, [C23]) |
| Custo | dólares por modelo e mês, por workspace; "not possible to break down usage or cost by individual users" (V, [C23]) |
| Conteúdo das chamadas | a página de uso e custo não mostra prompt nem resposta (V, [C23]); o playground "doesn't store your prompts or conversations on Anthropic's servers" (V, [C24]). Não achei página de logs com o conteúdo das chamadas à API (NV: verificado pela ausência nas páginas lidas) |
| Quem vê uso e custo | papéis Developer, Billing e Admin; o papel User só usa o playground (V, [C23][C27]). Admin da organização vê todos os workspaces (V, [C26]) |
| Retenção de entradas e saídas | a Central de Privacidade (atualizada em 01/07/2026): "within 30 days of receipt or generation"; sinalizado por violação: até 2 anos (V, [C29]). A página de retenção da API diz que o conteúdo "is not retained by default", exceto nos modelos Fable e Mythos, que exigem 30 dias (V, [C28]). As duas fontes não batem; **assumir até 30 dias** (I) |
| Treino | "Retained data is never used for model training without your express permission" (V, [C28]) |
| Retenção zero | é acordo por organização, pelo time de vendas; o uso dentro do Console não entra (V, [C28]). Para uma pessoa física, tratar como indisponível (I) |
| Créditos do Max | vincular em claude.ai › Configurações › Faturamento; "Sign in to the Claude Console with the same email you use on claude.ai"; uma organização só; "Everyone with an API key in the linked organization can use the balance" (V, [C16]) |

**Quem consegue entrar** (I): quem tiver acesso ao e-mail ou à conta Google do login do Console. Se
o Console usar o mesmo e-mail que a outra pessoa já usa para entrar no claude.ai, ela consegue
entrar também e ver uso e custo (não o conteúdo).

### R3. "Sem histórico": o que isso quer dizer de verdade

| Caminho | Na Anthropic | Visível para quem entra na conta | No PC |
|---|---|---|---|
| Assinatura, `claude -p`, treino desligado | 30 dias (V, [C7]); sinalizado: 2 anos (V, [C30]) | só o medidor de uso (I) | nada, com as opções de R1 |
| Assinatura, treino ligado | até 5 anos (V, [C7][C30]) | idem | idem |
| API pela organização do Console | até 30 dias (assumido, R2); sinalizado: 2 anos; sem treino (V, [C28][C29]) | números de uso e custo, sem conteúdo (V, [C23]) | o que o app gravar (`ai_request`, 09 §3.5) |

"Sem histórico visível" é realista: nenhuma tela da conta mostra o texto que saiu (V/I acima).
"Sem histórico nenhum" não é: a Anthropic guarda o conteúdo por até 30 dias (ou mais, se sinalizado),
em lugar que nenhum usuário da conta abre (I).

**O que eu faria, em ordem:**

1. **Lançamentos mascarados (09, caminho D):** organização do Console própria, criada com um e-mail
   que só o dono usa, workspace "TomorrowPath", chave só desse workspace no cofre do Windows e limite
   de gasto mensal (disponível fora do Default Workspace, V, [C26]). Não está claro se os créditos do
   Max chegam a uma organização com outro e-mail (V do texto, I da regra, [C16]); se não chegarem, o
   custo é de centavos por mês (09 §2.2).
2. **Revisão agendada:** pode continuar no `-p` com a assinatura, porque leva só fichas agregadas, com
   as opções de R1 e o treino desligado. Conferir em claude.ai/settings/data-privacy-controls (V,
   [C7]); a decisão 36 diz que o dono acredita que está desligado.
3. **Melhor de tudo:** a outra pessoa ter a própria conta. Some a regra dos termos e o medidor de uso
   deixa de ser compartilhado.
4. **Windows:** se a outra pessoa usa este PC, que use outro usuário do Windows; no mesmo usuário ela
   lê `~/.claude` e o banco do app, e o BitLocker não ajuda (I).

### R4. Desktop: ajustes de bateria fora

Saíram `-AllowStartIfOnBatteries` e `-DontStopIfGoingOnBatteries` do comando (3.4.2), a linha da
bateria em 3.4.1 e 8.3, e a pergunta "o PC é notebook?". O `WakeToRun` continua desligado: a revisão
roda uns 10 minutos depois de ligar ou acordar, sem acordar o PC (3.4.1).

### R5. Registro das chamadas do MCP em arquivo local

O servidor MCP grava uma linha por chamada; o banco continua aberto só para leitura.

| Item | Proposta (I) |
|---|---|
| Arquivo | `%LOCALAPPDATA%\TomorrowPath\logs\mcp-AAAA-MM.jsonl`, um por mês, só acrescenta |
| Nunca no stdout | no stdio, o servidor "MUST NOT write anything to its `stdout` that is not a valid MCP message"; o stderr é livre, mas o cliente pode ignorá-lo (V, [M1]). Por isso arquivo próprio, não stderr redirecionado |
| Campos | `ts`, `ferramenta`, `argumentos` (só período e limites, como `{"mes":"2026-10"}`), `itens` devolvidos, `bytes`, `ms`, `resultado` (`ok`, `erro`, `vazio`), `origem` (`agendada` quando o script define `TOMORROWPATH_ORIGEM=agendada`, senão `sob_demanda`), `sha256` da resposta |
| Nunca entra | o conteúdo devolvido: valores, descrições, títulos, nomes |
| Se não conseguir gravar | a ferramenta devolve erro e não manda os dados: registro de saída que falha não pode virar saída sem registro |
| Prazo | 12 meses; o app apaga os arquivos mais antigos ao abrir |
| Na tela | "O que saiu deste PC" (09 §3.5) junta este arquivo e a tabela `ai_request` |
| Testes | linha gravada por chamada; nada além de JSON-RPC no stdout; pasta sem permissão de escrita recusa a chamada; nenhum valor ou descrição no arquivo |

---

## 1. O que é o MCP neste desenho

MCP é um jeito padrão de um programa oferecer ferramentas a um assistente de IA. Aqui:

```
Você ──pergunta──▶ Claude (Claude Code ou Claude Desktop)
                       │  "preciso dos gastos de outubro"
                       ▼
             servidor MCP do TomorrowPath  (processo local, aberto pelo Claude)
                       │  lê o banco em modo leitura
                       ▼
                 SQLite do TomorrowPath
```

| Pergunta | Resposta |
|---|---|
| Quem pensa? | O Claude, nos servidores da Anthropic (I, por construção) |
| O que o TomorrowPath faz? | Responde a chamadas de ferramenta com dados já calculados pelo `core/`, os mesmos números da tela (04 §5.3) |
| O app "chama" o Claude? | Não. O app nunca envia nada ao Claude por conta própria. Na automação (seção 3), quem dispara o Claude é o Agendador do Windows, e o app só lê o arquivo de rascunho que volta |
| Precisa do app aberto? | Não. O servidor MCP é um processo separado que o Claude abre e fecha (04 §5.3) |
| Precisa de internet? | O servidor, não: ele não faz chamada de rede. O Claude, sim |

Se um dia o app precisar redigir algo sozinho, sem o Claude Code no meio, o caminho é outro: a API
com chave (seção 4) ou um modelo local (09 §2.4). Isso não é MCP.

## 2. Uso sob demanda (F-44)

Já especificado em 04 §5: servidor stdio, banco aberto só para leitura, sem rede, sem keyring, dez
ferramentas de consulta, desligado por padrão. Na prática:

1. O dono liga "Claude (MCP)" em Ajustes. O app mostra o comando para colar uma vez:
   `claude mcp add --transport stdio --scope user tomorrowpath -- uv --directory <repo> run tomorrowpath-mcp`.
   O escopo `user` fica em `~/.claude.json` e vale em todos os projetos; o escopo `project` iria para
   o `.mcp.json` do repositório, que vai para o Git (V, [C3]). No Claude Desktop, a configuração é o
   `claude_desktop_config.json` (04 §5.6).
2. O dono pergunta, por exemplo: "quanto gastei com restaurante em outubro?" ou "monte meu plano de
   hoje com o que cabe".
3. O Claude escolhe a ferramenta (`gastos_por_categoria`, `agenda_do_dia`, `tarefas_abertas`), pede
   permissão na primeira vez e responde.

O que esta pesquisa acrescenta à F-44:

| Item | Proposta | Base |
|---|---|---|
| **Ferramentas de ficha** | `ficha_da_semana(inicio)` e `ficha_do_mes(mes)`: devolvem a ficha de fatos já usada pela Semana (09 U3). Todo número que o Claude escrever sai daqui | (I); regra G7 de 09 |
| **Prompts MCP** | `revisao_da_semana`, `revisao_do_mes`, `dividir_meta`. No Claude Code viram comandos `/tomorrowpath:revisao_da_semana (MCP)` | (V, [C3]) |
| **Anotações** | `readOnlyHint: true` em toda ferramenta de leitura: o Claude Code passa a rodar essas chamadas em paralelo | (V, [C3]) |
| **Permissão sem perguntar toda hora** | regra de permissão `mcp__tomorrowpath__*` libera só as ferramentas deste servidor | (V, [C4]) |
| **Tamanho** | o Claude Code avisa acima de 10.000 tokens de saída de ferramenta e corta em 25.000; texto acima de 50.000 caracteres vira arquivo | (V, [C3]) |

## 3. Uso agendado: a revisão da semana e a do mês como rascunho

### 3.1 As opções de agendamento e onde cada uma roda

| Opção | Onde roda | Precisa do PC ligado | Vê o banco e o MCP local | Serve? |
|---|---|---|---|---|
| **Agendador do Windows + `claude -p`** | no PC | sim | sim | **sim, recomendada** |
| **Tarefa agendada local do Claude Desktop** (aba Code) | no PC | sim, e o app do Claude aberto | sim: usa os servidores de `~/.claude.json` | sim, sem script, mas com menos trava (3.5) |
| `/loop` dentro de uma sessão | no PC | sim, e a sessão aberta | sim | não: some ao fechar a sessão; tarefas recorrentes expiram em 7 dias (V, [C2]) |
| Tarefa agendada na nuvem ("routines") | máquina da Anthropic | não | **não** | não (3.6) |
| Managed Agents com agendamento (API) | nuvem; execução local exigiria um worker próprio | — | só com worker local | não: cobrado por token, beta, muito para uma revisão por semana (I; skill `claude-api`) |

Fatos de cada linha: Claude Desktop local roda "only while the desktop app is running and your
computer is awake"; se o PC dormir no horário, a execução é pulada e, ao acordar, roda **uma** vez a
mais recente perdida nos últimos 7 dias (V, [C1]). Intervalo mínimo pelo formulário: 1 hora (V, [C1]).

### 3.2 Como fica com o Agendador do Windows

```
Domingo 08:00, ou ~10 min depois de ligar o PC  Agendador do Windows
                  │ roda revisoes-pendentes.ps1 (no repositório do TomorrowPath)
                  │ o script pergunta ao core/ o que está pendente (3.4); se nada, sai
                  ▼
               claude -p  (sem janela, com o login da assinatura)
                  │ só uma ferramenta ligada: o MCP do TomorrowPath
                  ▼
               servidor MCP ──leitura──▶ SQLite
                  │
                  ▼
               resposta em JSON validado por schema
                  │
                  ▼
   %LOCALAPPDATA%\TomorrowPath\caixa-de-entrada\revisao-semana-2026-10-19.json
                  │
                  ▼
   o app lê o arquivo, confere os números e mostra o rascunho na Semana
```

**O comando** (ilustrativo; caminhos reais saem da A2):

```powershell
claude -p --model sonnet --effort medium `
  --tools "" `
  --strict-mcp-config --mcp-config "$repo\automacao\mcp-revisao.json" `
  --allowedTools "mcp__tomorrowpath__*" `
  --permission-mode dontAsk --permission-prompts none `
  --max-turns 8 --no-session-persistence `
  --output-format json --json-schema (Get-Content "$repo\automacao\rascunho.schema.json" -Raw) `
  (Get-Content "$repo\automacao\revisao-semanal.md" -Raw)
```

| Opção | O que faz | Por que aqui |
|---|---|---|
| `-p` | roda sem interface e sai; código 0 em sucesso (V, [C5]) | é o modo para scripts |
| `--tools ""` | desliga todas as ferramentas embutidas (Bash, leitura e escrita de arquivo, web) (V, [C6]) | o Claude não toca em arquivo nem em rede; só fala com o TomorrowPath |
| `--strict-mcp-config` + `--mcp-config` | usa só os servidores do arquivo, "ignoring all other MCP configurations" (V, [C6]) | nenhum outro conector (Gmail, Drive) entra na mesma conversa |
| `--allowedTools "mcp__tomorrowpath__*"` | libera sem perguntar só as ferramentas deste servidor (V, [C4]) | sem isso, chamada que pede aprovação é negada no `-p` (V, [C5]) |
| `--permission-mode dontAsk` + `--permission-prompts none` | nega tudo o que pediria aprovação e avisa o Claude para não insistir (V, [C5]) | ninguém está olhando no domingo às 08:00 |
| `--max-turns 8` | limita as voltas; sai com erro se passar (V, [C6]) | evita uma execução que não termina |
| `--no-session-persistence` | não grava a conversa em disco (V, [C6]) | sem isso, a transcrição fica em texto puro em `~/.claude/projects/` por 30 dias (V, [C7]) |
| `--output-format json` + `--json-schema` | devolve `structured_output` validado; se faltar, a execução não produziu rascunho (V, [C5]) | o app recebe dados, não texto solto |
| `--model sonnet --effort medium` | modelo e esforço da sessão (V, [C6]) | gasta menos da cota que o padrão; a revisão é curta (I) |

A revisão do mês usa o mesmo comando, com `revisao-mensal.md` no lugar do prompt da semana e o
mesmo schema.

**Não usar `--bare`:** o modo enxuto não lê o login da assinatura nem `CLAUDE_CODE_OAUTH_TOKEN`, só
`ANTHROPIC_API_KEY` ou `apiKeyHelper` (V, [C5][C8]). A Anthropic avisa que o `--bare` "will become the
default for `-p` in a future release" (V, [C5]); o risco e a saída estão em 3.7.
Para isolar o Claude agendado das configurações pessoais (hooks, plugins, `CLAUDE.md` global), o
script usa uma pasta de configuração própria com `CLAUDE_CONFIG_DIR`; cada pasta tem seus ajustes,
histórico e login, e o `.credentials.json` passa a ficar nela (V, [C8]). O dono entra na conta uma
vez nessa pasta (I).

**Pasta de trabalho:** sem `--bare`, o `-p` roda os hooks de `.claude/settings.json` e conecta o
`.mcp.json` da pasta onde é chamado, sem perguntar (V, [C5]). Por isso o script roda a partir de
`%LOCALAPPDATA%\TomorrowPath\revisao\` (pasta vazia do app), **não** do repositório, que pode ter
configuração de desenvolvimento do Claude Code (I).

**O que o script faz antes e depois** (I):

1. Para se `ANTHROPIC_API_KEY` estiver definida: ela tem precedência sobre o login e, no `-p`, "the
   key is always used when present" (V, [C8]); cobraria pela API (V, [C10]). Define, só para o
   processo filho, `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1`, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` e
   `TOMORROWPATH_ORIGEM=agendada` (Respostas de 26/10, R1 e R5).
2. Pega a trava (3.4) e pergunta ao `core/` o que está pendente. Se nada, sai em menos de um segundo,
   sem rede e sem Claude.
3. Para cada revisão pendente, uma por vez: roda o comando com prazo de 5 minutos.
4. Se o código de saída for 0 e houver `structured_output`, grava o JSON num arquivo temporário e
   renomeia (o app nunca lê arquivo pela metade).
5. Se falhar, grava `revisao-semana-2026-10-19.erro.json` com o motivo (login vencido, limite de uso,
   sem internet, servidor MCP não carregou). `system/init` lista os servidores MCP; os pulados por
   configuração inválida vêm em `mcp_server_errors` (V, [C5]).

A configuração do Agendador e o que acontece com o PC desligado ou dormindo estão em 3.4.

### 3.3 O rascunho e como ele volta ao app

O arquivo segue um schema pequeno (I):

| Campo | Conteúdo |
|---|---|
| `tipo` | `semana` ou `mes` |
| `periodo` | `2026-10-19` a `2026-10-25` (semana) ou `2026-10` (mês) |
| `frases` | 3 a 5 frases curtas, sem julgamento |
| `sugestoes` | até 3, cada uma com `texto` e, se houver, a ação proposta (`mover_tarefa`, `pausar_habito`…) |
| `numeros` | os números citados, com a ferramenta de origem |
| `gerado_em`, `modelo` | para o registro |

Regras do lado do app (I):

- Confere cada número do texto contra a sua própria ficha (G7 de 09). Número que não bate descarta o
  rascunho inteiro e mostra: "O rascunho da revisão tinha um número que não confere. Ele foi
  descartado."
- O rascunho **nunca** muda tarefa, meta, hábito ou lançamento. Cada sugestão é um botão que o dono
  toca, se quiser; só então o app faz a mudança, pelo caminho normal.
- Textos na tela (seguindo a regra de manchetes sem jargão da V2): "Rascunho da revisão, preparado
  pelo Claude hoje às 08:04. Os números foram conferidos." Botões: "Usar como ponto de partida" e
  "Descartar".
- Arquivo de erro vira aviso discreto na Semana (ou no Mês): "A revisão de domingo não foi preparada:
  o Claude pediu para entrar na conta de novo." Nada de alerta vermelho. O aviso tem o botão
  "Preparar agora" (3.4).

### 3.4 Quando o PC estava desligado ou dormindo no horário

Decisão do dono (27 em `06-decisoes-pendentes.md`): a revisão não pode depender de o PC estar ligado
às 08:00; deve rodar assim que o PC ligar depois do horário perdido.

#### 3.4.1 O que o Agendador oferece (fatos)

| Ajuste | O que a Microsoft diz | Fonte |
|---|---|---|
| **Iniciar assim que possível** (`StartWhenAvailable`) | "the Task Scheduler can start the task at any time after its scheduled time has passed". Padrão: desligado. Tarefa atrasada entra na fila e começa "after a delay. The default delay is 10 minutes". Vale "only to time-based tasks with an end boundary or time-based tasks that are set to repeat infinitely" | (V, [W3]) |
| Uma instância por vez (`MultipleInstances`) | `IgnoreNew`: "Does not start a new instance if an existing instance of the task is running" | (V, [W4][W6]) |
| Acordar o PC (`WakeToRun`) | "Task Scheduler wakes the computer before it runs the task"; a tela pode ficar apagada | (V, [W6][W8]) |
| Prazo (`ExecutionTimeLimit`) | sem ajuste, o limite é "three days" | (V, [W6]) |
| Gatilhos no PowerShell | `New-ScheduledTaskTrigger` tem Once, Daily, Weekly, AtStartup e AtLogOn; **não tem mensal** | (V, [W5]) |
| Gatilho mensal | só pelo `schtasks /create /sc monthly /d 1` (dia 1 é o padrão) ou por XML | (V, [W1]) |
| Só com o dono conectado | `/it`: "run the scheduled task only when the run as user ... is logged on" | (V, [W1]) |

O que eu deduzo desses fatos (I):

- Um gatilho diário ou semanal sem data de fim conta como "repeat infinitely"; o
  `StartWhenAvailable` vale para ele. Confirmar no teste do fim desta seção.
- **PC desligado às 08:00:** ao ligar, a execução perdida entra na fila e roda uns 10 minutos depois.
  Se o PC ficou desligado vários dias, a documentação não diz se sai uma execução atrasada ou uma por
  dia perdido; tanto faz: `IgnoreNew` impede duas ao mesmo tempo e o script não gera a mesma revisão
  duas vezes (3.4.2).
- **PC dormindo (suspensão) às 08:00:** igual ao desligado: roda uns 10 minutos depois de acordar. Não
  recomendo `WakeToRun`: acordar o desktop sozinho num domingo para uma revisão de 3 minutos não vale,
  e a recuperação já cobre o caso; há também relatos de que PCs com Modern Standby ignoram o
  temporizador de despertar (fórum Microsoft Q&A, não documentação oficial, [W9]). Quem quiser
  conferir no próprio PC usa `powercfg /waketimers`.
- **Bateria:** não se aplica. O PC é desktop (decisão 34), então os ajustes de bateria ficam no
  padrão (I).
- **PC ligou, mas o dono não entrou na conta:** com "somente quando o usuário estiver conectado", a
  tarefa não tem onde rodar. Por isso entra um segundo gatilho, no logon.

#### 3.4.2 A configuração recomendada: uma tarefa, dois gatilhos, o script decide

Em vez de uma tarefa semanal e outra mensal, **uma tarefa só**, que roda o mesmo script
`revisoes-pendentes.ps1`:

| Gatilho | Para quê |
|---|---|
| Diário às 08:00, com "iniciar assim que possível" | PC ligado às 08:00, ou recuperação ~10 min depois de ligar ou acordar |
| No logon do dono, com espera de 3 minutos | PC ligado depois do horário e dono entrando na conta mais tarde |

O script pergunta ao `core/` o que está pendente e só chama o Claude se houver algo. Nos outros dias,
sai em menos de um segundo, sem rede. Assim, a tarefa mensal deixa de existir como gatilho do
Windows, e o problema "o PowerShell não tem gatilho mensal" some.

**A regra do que está pendente** (função pura em `core/`, com relógio injetado, usada pelo script e
pela tela; I):

| Revisão | Pendente quando | Fica feita quando |
|---|---|---|
| Semana | já passou domingo 08:00 da semana (segunda a domingo, fuso local) | existe `revisao-semana-<segunda>.json`, **ou** o dono já concluiu a revisão da semana no app (`weekly_review.finished_at`), ou já houve 3 tentativas automáticas |
| Mês | já passou dia 1 às 08:00 do mês seguinte | existe `revisao-mes-<AAAA-MM>.json`, ou 3 tentativas automáticas |

- **Só o período mais recente.** Se o PC ficou desligado duas semanas, gera a revisão da última; a
  anterior não é recuperada (I: um rascunho de duas semanas atrás não ajuda).
- **Nunca duas vezes:** (1) a trava `revisoes.lock`, criada em modo exclusivo; trava com mais de 20
  minutos é considerada abandonada; (2) o arquivo de saída já existe; (3) `IgnoreNew` no Agendador. O
  botão do app usa a mesma trava.
- **Tentativas:** falha (sem internet, limite de uso, login vencido) grava o `.erro.json` e conta uma
  tentativa em `estado.json`. Nova tentativa automática só no próximo gatilho (próximo logon ou
  próximas 08:00) e com pelo menos 1 hora de intervalo; depois de 3, só pelo botão. Não uso o "reiniciar
  se falhar" do Agendador: a documentação não diz se ele olha o código de saída do script (I).
- **Semana e mês no mesmo dia** (1º de novembro de 2026 é domingo): roda a da semana, depois a do
  mês, uma de cada vez, sob a mesma trava (exemplo em 8.2).

**Fatura ou dia 1?** Recomendo **dia 1**. A tela Mês e o fechamento usam o mês do calendário; o dono
tem cartão no Nubank e no Inter, com datas de fechamento diferentes, então não existe "o" dia do
fechamento; e a fatura entra no app pela importação (F-13), que pode chegar dias depois. A revisão do
mês cita a fatura que fechou no mês. Um rascunho por fatura, se o dono quiser, usa a mesma regra com
outro tipo de pendência ("fatura importada e ainda sem revisão"), depois (I).

**O comando para criar a tarefa** (ilustrativo; o app mostra pronto em Ajustes, com os caminhos do
dono; sem administrador, porque a tarefa é do próprio usuário, I):

```powershell
$script = "$repo\automacao\revisoes-pendentes.ps1"
$acao = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File `"$script`""
$diario = New-ScheduledTaskTrigger -Daily -At 08:00
$logon  = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$logon.Delay = "PT3M"   # espera de 3 minutos depois do logon (I: propriedade do objeto, não parâmetro)
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
$quem = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskPath "\TomorrowPath\" -TaskName "Revisoes" `
  -Action $acao -Trigger $diario, $logon -Settings $ajustes -Principal $quem
```

| Parte | Por quê |
|---|---|
| `-LogonType Interactive` | equivale a "somente quando o usuário estiver conectado": o login do Claude está no perfil do dono (V, [C8]) e nada de senha guardada no Agendador (I) |
| `-StartWhenAvailable` | a recuperação depois do horário perdido (V, [W3]) |
| `-MultipleInstances IgnoreNew` | os dois gatilhos nunca rodam juntos (V, [W4]) |
| `-ExecutionTimeLimit 15 min` | duas revisões de até 5 minutos cabem; nada fica preso 3 dias (V, [W6]) |
| sem `-WakeToRun` | ver 3.4.1 |
| `-WindowStyle Hidden` | a janela do PowerShell pode piscar por um instante ao começar (I) |

Equivalente sem PowerShell, se preferir: o `schtasks /create /xml` com o mesmo conteúdo (V, [W1]). A
opção "Executar a tarefa assim que possível após uma inicialização agendada ser perdida", na aba
Configurações do Agendador, é o mesmo `StartWhenAvailable` (I).

**Teste depois de criar** (I): (1) em Ajustes, "Testar agora" roda a tarefa com
`Start-ScheduledTask -TaskPath "\TomorrowPath\" -TaskName "Revisoes"`; (2) teste de horário perdido:
mudar o gatilho diário para daqui a 2 minutos, pôr o PC para dormir, acordar 5 minutos depois e
conferir, uns 10 minutos depois, a última execução em `Get-ScheduledTaskInfo` (campos de última
execução, resultado e execuções perdidas). Se não rodar, o gatilho diário não contou como "repeat
infinitely" e é preciso dar uma data de fim distante a ele.

#### 3.4.3 Alternativa sem o Agendador: o app vê o atraso ao abrir

O servidor do app já tem um agendador interno (`app/jobs/scheduler.py`, 03 §2) que roda enquanto o
app está aberto (ADR-01: "Não executar jobs quando o app estiver fechado"). Ao abrir, ele poderia
usar a mesma regra de pendência e disparar o `claude -p` como um job.

| Ponto | Agendador do Windows (3.4.2) | App ao abrir |
|---|---|---|
| Roda com o app fechado | **sim** | não: o servidor precisa estar rodando (ADR-01) |
| Rascunho pronto quando o dono abre | **sim**, se o PC ficou ligado uns 10 min antes | não: espera de 1 a 2 minutos com o app aberto (I) |
| Configuração no Windows | uma tarefa, criada uma vez pelo comando que o app mostra | nenhuma |
| Quem dispara o Claude | o Windows, num processo separado | o servidor do app, que passa a abrir um processo do Claude por conta própria |
| Princípio de 1: "o app nunca envia nada ao Claude por conta própria" | mantido | quebrado |
| Se a tarefa for apagada ou desligada | o app não sabe sozinho; mostra a data da última execução que leu em `estado.json` (I) | — |
| Depois de um erro (login renovado, internet de volta) | espera o próximo gatilho | tenta de novo ao abrir |

**Recomendação: o Agendador, e no app só o botão.** O Agendador é o único que cumpre o pedido ("rodar
assim que o PC ligar") sem exigir o app aberto, e deixa o rascunho pronto antes de o dono olhar. Do
lado do app, a mesma regra de pendência alimenta a Semana e o Mês: se a revisão está atrasada e não
há rascunho nem tentativa em curso, aparece "A revisão da semana ainda não foi preparada. Preparar
agora (1 a 2 min)". O toque roda o mesmo `revisoes-pendentes.ps1`, com a mesma trava. Isso cobre o
caso "o login venceu, entrei de novo" sem esperar o próximo gatilho, e o app continua sem chamar o
Claude por conta própria: só quando o dono toca.

### 3.5 Por que o Agendador e não a tarefa do Claude Desktop

A tarefa local do Claude Desktop é mais fácil de criar (formulário, sem script) e roda no PC com os
servidores MCP de `~/.claude.json` (V, [C1]). Mas:

| Ponto | Agendador + `claude -p` | Tarefa do Claude Desktop |
|---|---|---|
| Ferramentas na sessão | só o MCP do TomorrowPath (`--tools ""`, `--strict-mcp-config`) | sessão completa do Claude Code: arquivos, terminal, todos os conectores (I, pela doc [C1]) |
| Como devolve o resultado | JSON validado por schema, o script grava o arquivo | o Claude teria de gravar o arquivo com a ferramenta de escrita, com permissão para isso (I) |
| Transcrição | não gravada (`--no-session-persistence`) | fica no histórico do app (V, [C1][C7]) |
| Precisa | PC ligado e o dono conectado | PC acordado **e** o Claude Desktop aberto (V, [C1]) |
| Se o PC estava desligado | roda uns 10 minutos depois de ligar ou acordar (V, [W3]; 3.4) | roda uma vez ao abrir ou acordar, se a perda foi nos últimos 7 dias (V, [C1]) |

Para quem não quer script, a tarefa do Desktop serve, com o prompt pedindo só as ferramentas do
TomorrowPath e permissão em modo Manual (cada ferramenta nova pede aprovação e a execução para até
alguém responder, V, [C1]). Eu fico com o Agendador: a trava é do próprio comando, não do prompt.

### 3.6 Por que as tarefas na nuvem não servem

- Rodam "on Anthropic-managed cloud infrastructure", com o repositório clonado a cada execução (V,
  [C9]). O banco do TomorrowPath está no PC e não vai para o Git.
- Servidores MCP adicionados com `claude mcp add` "are stored on your machine rather than your
  claude.ai account, so they do not appear in the connectors list" (V, [C9]).
- Um conector personalizado precisa de servidor MCP remoto: o Claude conecta "from Anthropic's cloud
  infrastructure, rather than from your local device", então `localhost` e rede privada não
  funcionam (V, [C11]). Expor o banco na internet para isso contraria o local-first (I).
- Rodar a sessão da nuvem numa máquina própria ("self-hosted environments") é beta para planos Team
  e Enterprise (V, [C12]); não vale para Pro ou Max.

### 3.7 O que o Claude Max x20 cobre e os limites

O dono tem o **Max x20** (US$ 200 por mês, V, [C14]).

| Ponto | Fato |
|---|---|
| Quais planos | Pro, Max, Team e Enterprise usam o Claude Code com o login da conta (V, [C8]) |
| Sessão de 5 horas | o Max 20x "includes 20 times the Pro plan's per-session usage allowance"; o limite da sessão "will reset every five hours" (V, [C14]). A Anthropic não publica a cota em tokens ou mensagens (V, [C10][C14]) |
| Limite semanal | "a weekly usage limit that applies across all models", que zera num dia e hora fixos da conta; mais "a separate weekly limit for Fable" (V, [C10][C14]). A revisão usa Sonnet e não toca no limite do Fable (I) |
| Outros limites | a Anthropic pode limitar "in other ways, such as weekly and monthly caps or model and feature usage, at our discretion" (V, [C14]) |
| Compartilhado | "These limits are shared across Claude and Claude Code" (V, [C10]): a revisão desconta da mesma cota que o dono usa no trabalho |
| `claude -p` com o login | permitido: "you can still use the Claude Agent SDK, `claude -p`, and third-party apps with your subscription limits" (nota de 7/10/2026). Em 15/06/2026 a Anthropic "paused the previously-announced changes to Claude Agent SDK usage" (V, [C15]). Ou seja: hoje conta como uso da assinatura, mas já houve uma mudança anunciada e suspensa |
| Execução agendada | tarefas agendadas "draw down subscription usage the same way interactive sessions do" (V, [C9]); vale também para o `-p` local (I) |
| Créditos de API do Max | o Max 20x traz **US$ 200 por mês** em créditos para a plataforma de API; cobrem o Agent SDK e o `claude -p` **só quando rodam com uma chave de API do Console vinculada**, não com o login; não servem para o Claude Code interativo; vencem no fim de cada ciclo, sem acumular; exigem 7 dias de plano e vincular uma organização do Console em Configurações › Faturamento (V, [C16]) |
| Ao bater o limite | esperar a janela, ligar créditos de uso ou trocar de plano (V, [C10]). O script grava o erro e o app avisa |
| Uso permitido | "Advertised usage limits for Pro and Max plans assume ordinary, individual usage of Claude Code and the Agent SDK" (V, [C13]). Uma revisão por semana e uma por mês do próprio dono, com o binário oficial e o login dele, é uso individual comum (I). A própria Anthropic oferece tarefas agendadas no Pro e no Max (V, [C1][C9]) |
| O que **não** pode | o TomorrowPath ler o token do login (`.credentials.json`) e chamar a API com ele, ou usar o Agent SDK com o login da assinatura dentro do produto: "Developers … including those using the Agent SDK, should use API key authentication" e não podem "collect, store, or intermediate Claude.ai credentials" (V, [C13]). O produto só chama o executável `claude`; nunca toca no login |
| Login vencido | o Claude Code avisa 3 dias antes; depois, cada chamada falha com "Login expired" até o `/login` (V, [C8]). O arquivo de erro cobre isso |
| Token de um ano | `claude setup-token` gera um token para scripts, guardado em `CLAUDE_CODE_OAUTH_TOKEN`; funciona com MCP local (V, [C8]). Não recomendo: vira mais um segredo, e o login normal se renova sozinho (I) |

Quanto gasta da cota (I): a sessão do Claude Code tem prompt de sistema próprio; com as ferramentas
embutidas desligadas e 4 a 5 chamadas de ferramenta pequenas, estimo entre 20 e 40 mil tokens de
entrada e menos de 2 mil de saída por revisão. Em US$ de API, com Sonnet 5.5 (US$ 2 / US$ 10 por
milhão, skill `claude-api`), seria por volta de US$ 0,06 a 0,10 por execução. Por mês, são 4 ou 5
revisões da semana e 1 do mês: menos de US$ 1 em valor de API. No Max x20, isso é uma fração pequena
de uma única sessão de 5 horas. Medir na primeira execução com o `total_cost_usd` do JSON, que é
estimativa local (V, [C5]), e em claude.ai › Configurações › Uso.

**Horário e cota (I).** O dono usa o Claude Code em muitos agentes ao mesmo tempo. Domingo às 08:00
a sessão de 5 horas costuma estar folgada; já a recuperação "ao ligar o PC" pode cair no meio de um
dia de trabalho pesado. Se o limite estiver estourado, a revisão falha com "limite de uso", conta uma
tentativa e roda no próximo gatilho. Se isso virar rotina, a saída é o plano B abaixo, que usa outra
fonte (os créditos de API) e não a cota da sessão.

**Riscos para o uso com o login, e a saída**

| Risco | Fonte | O que fazer |
|---|---|---|
| O `--bare` virar o padrão do `-p` numa atualização; ele não lê o login nem o `CLAUDE_CODE_OAUTH_TOKEN` | (V, [C5][C8]) | o script reconhece o erro de autenticação e grava "o Claude Code mudou e não usa mais o login neste modo"; o dono troca para o plano B |
| A mudança suspensa no uso do SDK e do `-p` voltar e tirar esse uso da cota da assinatura | (V, [C15]) | idem: plano B com os créditos do Max |
| O login vencer | (V, [C8]) | arquivo de erro, aviso na Semana, `/login` na pasta do agendamento, botão "Preparar agora" |

**Plano B com os créditos do Max (sem custo extra):** vincular uma organização do Console ao Max,
criar uma chave de API só para o TomorrowPath e guardá-la no cofre do Windows (keyring, 04 §0.2). O
script lê a chave do cofre e a passa só para o processo filho, como `ANTHROPIC_API_KEY`, rodando
`claude --bare -p` com o mesmo `--mcp-config`, `--tools ""` e schema. O `--bare` só carrega MCP pela
linha de comando (V, [C5]), o que já é o que queremos. Custo: sai dos US$ 200 mensais de créditos
(V, [C16]); menos de US$ 1 por mês (I). Ganho extra: a chave de API segue os termos comerciais (sem
treino, 30 dias; V, [C7]). Custo extra: um segredo para guardar, e os créditos acabam se o dono usar
a mesma organização do Console para outras coisas (I).

**Com a conta compartilhada (26/10):** o Console mostra só números de uso e custo, sem o texto das
chamadas, mas quem entra com o mesmo e-mail vê esses números (Respostas de 26/10, R2). Se o plano B
for usado para lançamentos mascarados, a organização deve ser criada com um e-mail só do dono, mesmo
que isso custe os créditos do Max (R3).

## 4. Alternativas e quando escolher cada uma

| Alternativa | Como funciona | Custo | Privacidade | Quando |
|---|---|---|---|---|
| **Assinatura, Agendador + `claude -p`** (recomendada) | seção 3 | já pago | termos de consumidor: 30 dias ou 5 anos (V, [C7]) | primeira escolha |
| **Chave de API paga pelos créditos do Max** (plano B, 3.7) | `claude --bare -p` com `ANTHROPIC_API_KEY` do cofre, mesmo MCP e schema; ou o script chama a API direto com a ficha, sem Claude Code (V, [C5]) | sai dos US$ 200 mensais de créditos do Max x20 (V, [C16]); menos de US$ 1 por mês (I) | termos comerciais: sem treino, até 30 dias (V, [C7][C28][C29]); o Console mostra uso e custo, não o conteúdo (V, [C23]) | se o login falhar com frequência, se o `--bare` virar padrão, se a cota da sessão atrapalhar ou se o dono preferir os termos comerciais. Chave no keyring (04 §0.2) |
| Tarefa local do Claude Desktop | seção 3.5 | já pago | igual à primeira, mais a transcrição guardada | se o dono não quiser script |
| Tarefa na nuvem | seção 3.6 | já pago | — | não serve |
| Managed Agents agendado | API, beta | por token | termos comerciais | não serve: grande demais para isso |

Opinião: com o Max x20, a chave de API deixou de custar à parte (os créditos mensais pagam), mas
continua sendo um segredo a mais para guardar e uma organização do Console para vincular. Fico com
o `claude -p` com o login, que não guarda segredo nenhum no TomorrowPath, e deixo a chave paga pelos
créditos como plano B pronto, com gatilhos claros para trocar (tabela de riscos em 3.7).

## 5. Ferramentas propostas

### 5.1 Leitura (V1)

Entregue na V-4. As dez de 04 §5.4, mais:

| Ferramenta | Entrada | Saída |
|---|---|---|
| `ficha_da_semana` | `inicio` (segunda-feira) | feitos e planejados, horas por classe, saídas, categorias acima do limite, metas no ritmo ou atrás (com a medida), hábitos, o que vence nos próximos 7 dias |
| `ficha_do_mes` | `mes` | entradas, saídas, sobra, categorias, fatura, parcelas, metas do mês |
| `agenda_da_semana` | `inicio` | compromissos e tarefas da semana seguinte, horas livres |

Todas com `readOnlyHint: true`, `openWorldHint: false`, resposta pequena (04 §5.4).

### 5.2 Prompts MCP (V1)

| Prompt | O que fixa |
|---|---|
| `revisao_da_semana` | usar só `ficha_da_semana` e `agenda_da_semana`; 3 a 5 frases; todo número vem da ficha; sem julgar, sem cobrar; até 3 sugestões |
| `revisao_do_mes` | o mesmo com `ficha_do_mes` |
| `dividir_meta` | quebrar uma meta em 3 a 6 partes com estimativa de horas e reais, marcada "estimado pelo Claude, confira" (09 U6) |

Os prompts agendados (`automacao/revisao-semanal.md` e `automacao/revisao-mensal.md`) são o mesmo
texto de `revisao_da_semana` e `revisao_do_mes`, para o resultado sob demanda e o agendado saírem
iguais (I).

### 5.3 Escrita só de rascunho (entregue no X-4)

O desenho previa esperar a leitura estar em uso; as três ferramentas entraram no X-4, com estas regras (I):

- A ferramenta grava uma **proposta** na caixa de entrada (arquivo, como o rascunho da seção 3.3),
  nunca no banco. O banco continua aberto só para leitura no servidor MCP, sem exceção.
- O app mostra "Proposta do Claude" e só aplica depois do toque do dono.
- Cada ferramenta de proposta leva `_meta["anthropic/requiresUserInteraction"]: true`: o Claude Code
  pede aprovação em toda chamada, inclusive em modo automático, e no `dontAsk` nega (V, [C3]). Na
  prática, **a revisão agendada nunca consegue propor nada**; só a conversa com o dono presente.

| Ferramenta | Proposta |
|---|---|
| `propor_tarefa` | título, data, duração, área |
| `propor_partes_da_meta` | as partes que o `dividir_meta` sugeriu |
| `propor_categoria` | categoria para lançamentos ainda sem categoria |

### 5.4 O que nunca expor

Vale toda a tabela de 04 §5.5. Acrescento:

| Item | Por quê |
|---|---|
| Ferramenta que apaga, edita registro real, marca hábito ou paga | não há volta sem revisão |
| Qualquer ferramenta de escrita na execução agendada | ninguém está olhando (5.3 garante pelo `requiresUserInteraction`) |
| Outros servidores MCP ou conectores na execução agendada | título de evento e descrição de lançamento são texto de terceiros; com uma ferramenta de envio na mesma conversa, uma instrução escondida poderia mandar dados para fora (04 §5.5). O `--strict-mcp-config` e o `--tools ""` tiram essa saída |
| Diário e linha do Encerramento na ficha | íntimo (04 §5.5) |

## 6. Privacidade: o que sai do PC

| Dado | Sai? | Para onde e por quanto tempo |
|---|---|---|
| A pergunta do dono e a resposta do Claude | sim | Anthropic, termos de consumidor: 30 dias com o uso para treino desligado; 5 anos se ligado (V, [C7]). Ajuste em claude.ai › Configurações › Privacidade |
| O que cada ferramenta devolveu (fichas, lançamentos) | sim, faz parte da conversa (V, [C7]: "all user prompts and model outputs"; I para resultados de ferramenta) | idem |
| O banco inteiro, arquivos importados, PDFs, segredos | não | o servidor só devolve o que a ferramenta calcula (04 §5.5) |
| Transcrição local | fica no PC em texto puro em `~/.claude/projects/` por 30 dias; `history.jsonl` guarda o que foi digitado sem prazo (V, [C7][C17]) | na execução agendada, desligada com `--no-session-persistence` e `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1`; na sob demanda, ver Respostas de 26/10, R1 |
| Lista de sessões em claude.ai/code | só sessões ligadas ao Remote Control ou na nuvem (V, [C19][C20]) | Remote Control desligado nas conversas com dados do TomorrowPath |
| Registro das chamadas do MCP | fica no PC, sem conteúdo (Respostas de 26/10, R5) | — |
| Métricas de uso do Claude Code | sim, sem código, prompts nem caminhos (V, [C7]) | desligar com `DISABLE_TELEMETRY=1` ou `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` |
| `/feedback` e "posso ver a transcrição?" da pesquisa de satisfação | só se o dono aceitar; `/feedback` guarda 5 anos, a pesquisa até 6 meses (V, [C7]) | não usar nessas conversas; o script agendado define `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` |

Texto para Ajustes (atualiza 04 §5.1, sem jargão): "Quando o Claude usa estas ferramentas, as
respostas delas vão para a Anthropic junto com a conversa. Antes de ligar, confira em claude.ai que o
uso das conversas para treino está desligado. Assim elas ficam guardadas por 30 dias, não 5 anos."

## 7. Recomendação por fase

| Fase | O que entra | Por quê |
|---|---|---|
| MVP | nada de Claude. A ficha da semana existe no `core/` porque a Semana (F-24) já usa | o MCP é V1; a ficha não depende de IA |
| **V1** | **F-44** sob demanda, com as ferramentas de ficha, `agenda_da_semana`, os três prompts MCP e `readOnlyHint` | custo zero, nenhuma linha de IA no produto, dados saem só quando o dono pergunta |
| **V1, logo depois** | **F-46 (proposta): revisões agendadas como rascunho, semana e mês.** Regra de pendência no `core/`, script `revisoes-pendentes.ps1` com trava e tentativas, uma tarefa do Agendador (diária 08:00 + logon, "iniciar assim que possível"), dois prompts e um schema, caixa de entrada, leitura e conferência no app, aviso de erro e botão "Preparar agora" | é o que o dono pediu; usa a F-44 sem mudar nada nela |
| Depois, se houver uso | ferramentas de proposta (5.3); rascunho por fatura importada (3.4.2) | só quando a leitura tiver provado valor |
| Plano B | chave de API paga pelos créditos do Max, com `claude --bare -p` (3.7) | se o login falhar com frequência, se o `--bare` virar padrão ou se a cota da sessão atrapalhar |

Tamanho do trabalho da F-46 (I): pequeno. Um script, três arquivos de texto (dois prompts e um
schema), a regra de pendência, um leitor de JSON com validação no app e um bloco na Semana e no Mês.
Testes sem rede, com relógio injetado: domingo antes e depois das 08:00; PC desligado de sábado a
quarta (gera só a semana mais recente); semana e mês no mesmo dia; revisão já concluída à mão (não
gera); trava ocupada e trava abandonada; terceira falha (para de tentar); rascunho válido; número que
não confere; arquivo pela metade; arquivo de erro; schema inválido.

## 8. Exemplos completos

Dados de `docs/design/dados-do-dia.md` (todos fictícios). Números que não estão lá vêm marcados como
derivados; o coordenador deve acrescentá-los à tabela de dados do dia. Horários de ligar e acordar o
PC são do exemplo.

**Uma vez, antes (10 minutos):**

1. Em Ajustes › Claude (MCP), o dono liga a opção, lê o texto de privacidade e confere em claude.ai
   que o treino está desligado.
2. Cola o comando `claude mcp add …` (seção 2) para o uso sob demanda.
3. Em Ajustes › Revisão automática, liga "Preparar a revisão da semana (domingo, 08:00)" e "Preparar a
   revisão do mês (dia 1, 08:00)". Texto abaixo: "Se o PC estiver desligado ou dormindo nesse
   horário, a revisão é preparada uns 10 minutos depois de você ligar." O app mostra dois comandos:
   um para entrar na conta na pasta de configuração própria do agendamento e o
   `Register-ScheduledTask …` de 3.4.2. O dono roda os dois e clica em "Testar agora".

### 8.1 Domingo, 25 de outubro de 2026: a semana, com o PC dormindo às 08:00

**Sábado, 22:10.** O Encerramento fecha o dia: caminhada e conta de luz feitas, o orçamento do
eletricista vai para domingo, "Separar livros para doar" vai para sábado 31/10. O dono põe o PC para
dormir às 22:30.

**Domingo, 08:00.** O PC está dormindo; o Agendador não o acorda (sem `WakeToRun`). Nada acontece.

**Domingo, 09:12.** O dono acorda o PC para ver um filme. Por volta das 09:22, a execução perdida das
08:00 sai da fila (V, [W3]) e roda `revisoes-pendentes.ps1`.

1. O script confere que não há `ANTHROPIC_API_KEY` definida, pega a trava e pergunta ao `core/` o que
   está pendente: a semana de 19/10. O mês não (outubro ainda não acabou).
2. Chama o `claude -p` da seção 3.2. O Claude chama `ficha_da_semana("2026-10-19")`,
   `agenda_da_semana("2026-10-26")` e `metas_ativas()`. Três respostas pequenas saem do PC; nada mais.
3. O script grava `caixa-de-entrada\revisao-semana-2026-10-19.json` às 09:25 e solta a trava.

**O rascunho:**

> Semana de 19 a 25 de outubro: 15 tarefas e hábitos feitos e R$ 1.751,23 de saídas. A leitura segue
> no ritmo: 19 de 24 livros. O curso de japonês está 3 aulas atrás. As metas pedem 12 horas por
> semana e você teve 10 livres: faltaram 2. A fatura do Nubank fecha na quarta, 28/10.

Sugestões: "Escolher qual meta abre mão de 2 horas na semana que vem" · "Responder o orçamento do
eletricista hoje (25 min)" · "Decidir se o violão volta ou continua pausado desde 02/10".

(15 feitos e R$ 1.751,23 são o fim do sábado nos dados do dia; o orçamento de domingo ainda não foi
feito às 09:22.)

**Domingo, 09:40.** O dono abre o TomorrowPath. O Hoje mostra: "A revisão da semana está pronta para
você (15 min)." Na Semana, o app já conferiu os números contra a própria ficha. O dono troca uma
frase, toca "Usar como ponto de partida" e segue as três fases da revisão (F-24). Toca na sugestão do
orçamento: a tarefa já está em domingo, então o app só confirma. As outras duas ficam como decisões
dele, sem mudança automática.

**Se o PC estivesse ligado às 08:00:** o mesmo, com o arquivo às 08:03. **Se o dono tivesse feito a
revisão à mão às 09:00, antes de acordar o PC:** às 09:22 o `core/` responde "nada pendente" e o
script sai sem chamar o Claude.

### 8.2 Domingo, 1º de novembro de 2026: semana e mês no mesmo dia, com o PC desligado

**Sábado, 31/10, 23:00.** O dono desliga o PC.

**Domingo, 08:00.** PC desligado. Nada acontece.

**Domingo, 10:20.** O dono liga o PC e entra na conta às 10:21.

1. **10:24**, gatilho de logon (3 minutos de espera). O script pega a trava e pergunta o que está
   pendente: a semana de 26/10 **e** o mês de outubro.
2. Roda a da semana primeiro (as mesmas três ferramentas de 8.1). Grava
   `revisao-semana-2026-10-26.json` às 10:27.
3. Roda a do mês: o Claude chama `ficha_do_mes("2026-10")` e `metas_ativas()`. Grava
   `revisao-mes-2026-10.json` às 10:30 e solta a trava.
4. **~10:30**, a execução perdida das 08:00 sai da fila. O script pergunta o que está pendente:
   nada. Sai em menos de um segundo, sem chamar o Claude. Se ela tivesse saído da fila com a primeira
   ainda rodando, o `IgnoreNew` nem a deixaria começar.

**O rascunho do mês:**

> Outubro: entraram R$ 12.400,00 (salário e um freela de R$ 2.000,00) e saíram R$ 11.400,75.¹
> Sobraram R$ 999,25, menos da metade da média do ano (R$ 2.110); o conserto do carro (R$ 780,00)
> explica boa parte. A fatura do Nubank fechou em 28/10 e vence em 05/11. A reserva de emergência
> está em R$ 38.400 de R$ 60.000 (64%). A leitura segue no ritmo.

Sugestões: "Separar R$ 1.470 para as parcelas de novembro" · "Rever o limite de Restaurantes para
novembro" · "Conferir os lançamentos de outubro que ainda estão sem categoria".

¹ Derivado: R$ 10.779,35 até o fim de 24/10 (dados do dia) + R$ 621,40 de 25 a 31/10 (inventado para
o exemplo). Sobra derivada: R$ 12.400,00 − R$ 11.400,75 = R$ 999,25. As parcelas de novembro
(R$ 1.470) e a meta de reserva vêm dos dados do dia.

**Domingo, 10:40.** O dono abre o TomorrowPath. O Hoje mostra: "A revisão da semana e a do mês estão
prontas (15 min e 10 min)." A do mês aparece no Mês de outubro; o app confere cada número contra a
própria ficha do mês antes de mostrar.

### 8.3 Se algo der errado

| Situação | O que acontece |
|---|---|
| PC desligado ou dormindo às 08:00 | roda uns 10 minutos depois de ligar ou acordar, ou 3 minutos depois do logon (3.4) |
| Sem internet ao ligar | arquivo de erro, uma tentativa contada; tenta de novo no próximo gatilho, com pelo menos 1 hora de intervalo |
| Login vencido | arquivo de erro → na Semana: "A revisão de domingo não foi preparada: o Claude pediu para entrar na conta de novo." Depois do `/login`, o dono toca "Preparar agora" |
| Limite de uso do Max atingido | mesmo caminho, com "o limite de uso do Claude acabou por agora; a revisão tenta de novo mais tarde" |
| Três falhas seguidas | para de tentar sozinho; fica só o botão "Preparar agora" |
| Tarefa do Agendador apagada | o app mostra em Ajustes "Última revisão automática: 18/10" e o atraso na Semana, com o botão |

Em todos os casos, a revisão manual continua igual.

## 9. Fontes

Todas acessadas em **2026-10-25**. Documentação do Claude Code em `code.claude.com/docs/en/`.

| Código | Fonte | O que foi usado |
|---|---|---|
| C1 | [Desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks.md) | tarefa local x nuvem; app aberto e PC acordado; uma execução de recuperação em 7 dias; permissão por tarefa; MCP por arquivo de configuração; tabela comparativa |
| C2 | [Run prompts on a schedule](https://code.claude.com/docs/en/scheduled-tasks.md) | `/loop` preso à sessão; expiração em 7 dias |
| C3 | [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp.md) | escopos e onde ficam; limites de 10.000/25.000 tokens e 50.000 caracteres; `readOnlyHint`; `requiresUserInteraction`; prompts MCP como comandos |
| C4 | [Configure permissions](https://code.claude.com/docs/en/permissions.md) | regras `mcp__<servidor>__*` |
| C5 | [Run Claude Code programmatically](https://code.claude.com/docs/en/headless.md) | `-p`; `--bare` exige chave de API e "will become the default for `-p` in a future release"; sem `--bare`, hooks e `.mcp.json` da pasta rodam sem perguntar; negação no modo Manual; `dontAsk`; `--permission-prompts none`; `--json-schema` e `structured_output`; `system/init` e `mcp_server_errors`; `total_cost_usd` estimado. Relido em 2026-10-25 (M2) |
| C6 | [CLI reference](https://code.claude.com/docs/en/cli-reference.md) | `--tools`, `--strict-mcp-config`, `--mcp-config`, `--allowedTools`, `--permission-mode`, `--permission-prompts`, `--max-turns`, `--no-session-persistence`, `--model`, `--effort`, `--json-schema`; todas conferidas de novo em 2026-10-25 (M2) |
| C7 | [Data usage](https://code.claude.com/docs/en/data-usage.md) | retenção de 30 dias ou 5 anos nos planos pessoais; transcrição local por 30 dias; telemetria e como desligar; `/feedback` 5 anos; pesquisa até 6 meses |
| C8 | [Authentication](https://code.claude.com/docs/en/authentication.md) | ordem de precedência (chave de API antes do login; no `-p`, sempre usada se existir); credenciais no Windows e dentro do `CLAUDE_CONFIG_DIR`; aviso de vencimento; `claude setup-token`; `--bare` não lê `CLAUDE_CODE_OAUTH_TOKEN`. Relido em 2026-10-25 (M2) |
| C9 | [Automate work with scheduled tasks](https://code.claude.com/docs/en/routines.md) | nuvem da Anthropic; clone novo; servidores locais fora dos conectores; mesma cota da assinatura; limites por hora |
| C10 | [Use Claude Code with your Pro or Max plan](https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan) | cota de 5 horas e semanal compartilhada; limite semanal separado do Fable no Max; o que fazer ao bater o limite; `ANTHROPIC_API_KEY` cobra pela API. Sem números de cota. A página diz só "Updated yesterday" (relida em 2026-10-25, M2) |
| C11 | [Get started with custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-MCP) | conector personalizado conecta a partir da nuvem da Anthropic; rede local não funciona. Lido pelo resumo da busca, não pela página inteira |
| C12 | [Self-hosted environments](https://code.claude.com/docs/en/self-hosted-environments.md) | beta só para Team e Enterprise |
| C13 | [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance.md) | termos de consumidor para Pro e Max; "ordinary, individual usage"; regras de uso do login e do Agent SDK |
| C14 | [What is the Max plan?](https://support.claude.com/en/articles/11049741-what-is-the-max-plan) | Max 20x = 20 vezes a cota por sessão do Pro; sessão zera a cada 5 horas; limite semanal em todos os modelos, com dia e hora fixos; outros limites a critério da Anthropic; US$ 200 por mês. A página diz "Updated over a week ago" |
| C15 | [Use the Claude Agent SDK with your Claude plan](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) | `claude -p` e Agent SDK seguem usando os limites da assinatura (nota de 7/10/2026); mudança anunciada suspensa em 15/06/2026. Não diz o que pode e o que não pode em automação pessoal |
| C16 | [Monthly API credits for Max and Team plans](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-and-team-plans) | US$ 200 por mês no Max 20x; cobrem `claude -p` só com chave de API do Console vinculada; não cobrem o Claude Code interativo; vencem no fim do ciclo; 7 dias de plano e vínculo de organização. Não li os "Supplemental Credit Terms". A página diz "Updated this week" |
| W1 | [schtasks create](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-create) (Microsoft Learn, atualizado em 2025-10-22) | `/sc weekly /d SUN /st`, `/sc monthly` (dia 1 por padrão), `/it`, `/xml` |
| W2 | [Task Settings](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc722178(v=ws.11)) (Microsoft Learn, versão antiga) | usado pela M1; substituído pela W3, que é a referência atual da API do Agendador |
| W3 | [TaskSettings.StartWhenAvailable](https://learn.microsoft.com/en-us/windows/win32/taskschd/tasksettings-startwhenavailable) (Microsoft Learn, atualizado em 2020-12-11) | iniciar depois do horário perdido; padrão desligado; fila com espera padrão de 10 minutos; vale para tarefas por horário com fim ou repetição infinita |
| W4 | [TaskSettings.MultipleInstances](https://learn.microsoft.com/en-us/windows/win32/taskschd/tasksettings-multipleinstances) (atualizado em 2020-12-11) | `IGNORE_NEW` não inicia nova instância se uma estiver rodando |
| W5 | [New-ScheduledTaskTrigger](https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtasktrigger) (atualizado em 2025-05-14) | gatilhos Once, Daily, Weekly, AtStartup, AtLogOn; sem gatilho mensal |
| W6 | [New-ScheduledTaskSettingsSet](https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtasksettingsset) (atualizado em 2025-05-14) | `-StartWhenAvailable`, `-WakeToRun`, `-MultipleInstances`, `-AllowStartIfOnBatteries`, `-DontStopIfGoingOnBatteries`, `-ExecutionTimeLimit` (padrão de 3 dias) |
| W7 | [DisallowStartIfOnBatteries](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskschedulerschema-disallowstartifonbatteries-settingstype-element) (atualizado em 2020-12-11) | padrão verdadeiro: sem ajuste, não começa na bateria. Sem uso desde 26/10 (PC desktop) |
| W8 | [WakeToRun](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskschedulerschema-waketorun-settingstype-element) (atualizado em 2020-12-11) | acorda o PC; a tela pode ficar apagada |
| W9 | [Regarding waking up from sleep on a Modern Standby PC](https://learn.microsoft.com/en-us/answers/questions/1660115/regarding-waking-up-from-sleep-on-a-modern-standby) (Microsoft Q&A, fórum) | relatos de que o temporizador de despertar não funciona em Modern Standby. **Fórum, não documentação**; lido pelo resumo da busca |
| S1 | skill `claude-api` (cache de 2026-10-06) | preços do Sonnet 5.5; Managed Agents com agendamento e worker local |

**Fontes da M3, todas acessadas em 2026-10-26.** C7 foi relida nesse dia (retenção de 30 dias ou 5
anos, transcrição local, telemetria e pesquisa).

| Código | Fonte | O que foi usado |
|---|---|---|
| C17 | [Explore the .claude directory](https://code.claude.com/docs/en/claude-directory.md), seção Application data | o que fica em `~/.claude` e por quanto tempo; `cleanupPeriodDays` (padrão 30, mínimo 1); `history.jsonl` sem prazo; texto puro; `CLAUDE_CODE_SKIP_PROMPT_HISTORY`; `claude purge` |
| C18 | [Manage sessions](https://code.claude.com/docs/en/sessions.md) | listas de sessão separadas por Desktop, claude.ai/code e VS Code; onde ficam as transcrições; sessões do `-p` fora do seletor; `--no-session-persistence` |
| C19 | [Remote Control](https://code.claude.com/docs/en/remote-control.md) | só liga com comando ou com conexão automática para sessões interativas; transcrição guardada nos servidores enquanto conectado; `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` deixa indisponível; `disableRemoteControl` |
| C20 | [Desktop application](https://code.claude.com/docs/en/desktop.md), "Control which sessions appear on your other devices" | sessão local aparece em claude.ai/code e nos apps só depois de conectar ao Remote Control |
| C21 | [Share session output as artifacts](https://code.claude.com/docs/en/artifacts.md) | artefato privado da conta até ser compartilhado; exige login do claude.ai; `enableArtifact: false` |
| C22 | [Log in to your Console account](https://support.claude.com/en/articles/13371040-log-in-to-your-console-account) (atualizado em 18/08/2026) | Console e claude.ai são contas separadas, podem usar o mesmo e-mail; Google ou link por e-mail |
| C23 | [Cost and usage reporting in the Claude Console](https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-claude-console) ("Updated this week") | o que as páginas de uso e custo mostram; sem divisão por usuário; papéis que veem |
| C24 | [How do I use the playground?](https://support.claude.com/en/articles/8606378-how-do-i-use-the-playground) ("Updated this week") | o playground não guarda prompts nos servidores; o Workbench antigo guardava |
| C25 | [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) | proibição de compartilhar login e de deixar a conta disponível a outra pessoa |
| C26 | [Workspaces](https://platform.claude.com/docs/en/manage-claude/workspaces.md) | admin da organização vê todos os workspaces; limite de gasto por workspace, fora do Default |
| C27 | [Claude Console roles and permissions](https://support.claude.com/en/articles/10186004-claude-console-roles-and-permissions) (atualizado em 18/08/2026) | o que cada papel vê |
| C28 | [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) | sem treino; conteúdo "not retained by default" exceto Fable/Mythos (30 dias); Console fora da retenção zero; sinalizado até 2 anos |
| C29 | [How long do you store my organization's data?](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) (atualizado em 01/07/2026) | API: "within 30 days"; sinalizado 2 anos; pontuações 7 anos; feedback 5 anos |
| C30 | [How long do you store my data?](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data) (atualizado em 01/07/2026) | consumidor: apagado em até 30 dias; treino ligado até 5 anos; sinalizado 2 anos |
| M1 | [MCP, Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) (versão 2025-11-25) | no stdio, nada além de mensagem MCP no stdout; stderr livre e possivelmente ignorado pelo cliente |

### Perguntas para o dono

Respondidas em 2026-10-25 (Max x20; rodar assim que o PC ligar) e em 2026-10-26 (dia 1; 08:00; PC
desktop; plano B só se o login der problema; registro do MCP em arquivo local).

1. A outra pessoa pode ter a própria conta do Claude? Se sim, metade de R1 a R3 deixa de ser
   necessária.
2. Você tem um e-mail que só você usa para criar a organização do Console (R3)?
3. Em `/config`, "Enable Remote Control for all sessions" está ligado? Recomendo desligar.
