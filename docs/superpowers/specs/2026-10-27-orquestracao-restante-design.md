# Orquestração do que falta: ordem e escolha de modelo

Data: 27/10/2026. Base: `docs/plan/05-plano-de-implementacao.md` (o plano), `docs/orquestracao/progresso.md`
(36 de 76 WPs integrados) e `docs/orquestracao/execucao.md`. Este documento muda só a ordem e a política de
modelos. O escopo, as fontes obrigatórias e os critérios de aceite de cada WP continuam os da tabela do plano.

## 1. Intenção

O dono testou o app e quer fechar tudo o que foi previsto antes de pedir ajustes de preferência. Ele não tem
agora os extratos dos bancos nem tempo para montar o Google Cloud e o Tailscale. Por isso a execução avança em
tudo o que não depende dele e deixa essas três pendências, e os releases, para o fim.

O projeto é paralelo ao trabalho do dono. Os créditos do Claude renovam por semana e os do Codex mais cedo.
A escolha de modelo segue a regra da §3 para gastar o mínimo sem perder qualidade onde ela importa.

**Objetivos**
- Integrar no `main` todos os WPs do MVP, da V1 e do "Depois" que não dependem do dono.
- Deixar cada pendência do dono descrita em um passo curto, para ele resolver quando tiver tempo.

**Fora do escopo agora**
- Ajustes de preferência do dono. Ele pede depois que o previsto fechar.
- Releases (1.12, 2.8, 3.8, V-12). Todos exigem uso real e o gate verde duas vezes. Ficam para o fim.

**O que seria um fracasso mesmo com tudo verde**
- Dado financeiro real em fixture, mensagem, captura ou relatório. As regras de `dados-financeiros-reais`
  continuam: workers nunca abrem `C:\Users\Felipe\Documents\Extratos` nem o `.env`.
- Chamada à OKX que não seja `GET` só de leitura.
- Fechamento do mês que só funciona com os leitores dos bancos, travando o resto de novo.

## 2. Ordem (decidida com o dono)

O DAG do plano continua valendo, com três mudanças:

1. **1.9 (fechamento do mês) deixa de depender de 1.4 e 1.5.** O fechamento usa o que já entra hoje: B3,
   OKX, lançamento manual, importação genérica (1.2) e o leitor OFX (1.3). Quando 1.4 e 1.5 chegarem, entram no
   fechamento sem mudar o ritual.
2. **1.3 (OFX) sai do bloqueio da 0.2.** É feito pela norma do OFX com fixture sintética. Quando os extratos
   reais chegarem, a 0.2 acrescenta fixtures anonimizadas dos bancos e a 1.3 é conferida contra elas.
3. **V-8 (DriveWealth) não espera a 1.5.** Ela cria a base de leitura de PDF em `core/imports/pdf/`, que a 1.5
   reaproveita depois. As fixtures sintéticas da DriveWealth já existem em `tests/fixtures/investimentos/drivewealth`.

Também deixa de valer a condição "depois do MVP em uso" das ondas Q e R e a condição "se houver uso" do Depois.

### Ondas

| Onda | WPs | Depende de |
|---|---|---|
| A | 1.3, 1.9a, V-1, V-4, V-7, V-9, V-10, V-8, X-1, X-7, X-8, X-13, docs 2.12 e 3.10 | só do que já está no `main` |
| B | 1.9b, X-2, X-14 | 1.9a, V-9, V-7 |
| C | V-3, V-5, V-6, docs 1.19 | 1.9b, V-4, 2.7 |
| D | X-3, X-4, X-5, X-9, X-10, docs V-11 (parcial) | V-3, V-6, V-10 |
| Fim | ver §5 | o dono |

A 1.9 fica dividida em duas partes para separar a regra da tela: **1.9a**, estado do fechamento, serviço e
rotas (`app/services/rituals/month.py`, `app/routers/rituals_month.py`), e **1.9b**, a tela Mês, com fechamento e
importação (`frontend/src/views/Mes/`). Os critérios de aceite da 1.9 no plano se dividem pelo que cada parte
toca. O e2e `mes.spec.ts` fica na 1.9b e cobre OFX, B3 e lançamento manual. O caso "importar PDF de fatura"
entra no e2e junto com a 1.5, no fim.

X-3, X-9 e X-10 têm um bloco no Ano e por isso vêm depois da V-3. A V-5 é uma linha dentro do fechamento e vem
depois da 1.9b.

O X-11 (widget do Windows) vai para o fim. A pesquisa (`docs/research/02-rotina-e-agenda.md`, opção F)
aponta o widget de PWA do Widgets Board do Windows 11, em Adaptive Cards, e ele precisa da PWA da 1.11.

O X-1 (Movimentação e Negociação da B3) dependia da V-12 só para vir depois do release. Agora depende só da 1.14.

### Paralelismo

No máximo **6 workers ao mesmo tempo** (decisão do orquestrador). Mais do que isso, os gates simultâneos
esgotam as portas do Windows (`net::ERR_NO_BUFFER_SPACE`, registrado em `execucao.md`) e o e2e falha à toa.
Dentro da onda, sobe primeiro quem desbloqueia a onda seguinte: 1.9a, V-4, V-9, V-7, V-10.

A integração continua em série, feita pelo orquestrador. Cada merge renumera a migração, regenera
`openapi.json` e `types.ts` e roda o gate completo no `main`. Os arquivos de conflito previsível estão na §7 do
plano. Ajustes recebe cartões de V-1, V-7, V-9 e V-10 na onda A. Esses WPs criam cada um sua própria pasta em
`frontend/src/views/Ajustes/` e só acrescentam uma linha na navegação de Ajustes.

## 3. Escolha de modelo

O dono decidiu dois pontos: Opus 5.5 para telas e UX, e Sonnet 5.5 para código objetivo. O resto foi proposto
pelo orquestrador e aceito pelo dono, com o Sol 6.1 high no lugar do Astra como padrão do código difícil.

Os modelos do Codex, pela descrição no próprio Codex: **Astra 6**, inteligência de ponta para o trabalho mais
exigente; **Sol 6.1**, o modelo de trabalho para código; **Terra 6.1**, equilibrado para trabalho direto.

### Como decidir, nesta ordem

1. **A tarefa muda o que o dono vê ou faz na tela?** Opus 5.5. Esforço `high` para tela nova e `medium` para
   ajuste ou cartão em tela existente.
2. **É código com risco?** Sol 6.1 `high`. Entra aqui o código que pode errar dinheiro (conta, conversão,
   conciliação, leitor de PDF), o que toca segredo ou a borda de segurança e o contrato que outros WPs consomem.
3. **É código com especificação fechada?** Sonnet 5.5 `medium`. Entra aqui o formato descrito com fixture, o
   CRUD, o cliente HTTP sem segredo e a regra simples.
4. **É mecânico?** O orquestrador faz, ou manda para o Terra 6.1 `low`. Exemplos: resolver conflito de merge,
   regenerar contrato, renumerar migração, trocar texto.
5. **É documentação?** O Sonnet 5.5 `medium` escreve e o Haiku 5.5 `low` revisa só linguagem e formatação.

Um WP com regra e tela pega o modelo da parte maior. Se as duas forem grandes, o WP é dividido, como a 1.9.

### Revisão

Quem revisa nunca é o mesmo modelo que escreveu.

| Autor | Revisão de código | Revisão de tela | Segurança |
|---|---|---|---|
| Opus 5.5 | Sol 6.1 `medium` | outra sessão do Opus 5.5 `medium` | — |
| Sonnet 5.5 | Sol 6.1 `medium` | Opus 5.5 `medium`, se houver tela | — |
| Sol 6.1 | Astra 6 `medium` | Opus 5.5 `medium`, se houver tela | Astra 6 `high`, se tocar segredo, MCP, borda ou automação |
| Astra 6 | Sol 6.1 `high` | Opus 5.5 `medium`, se houver tela | Sol 6.1 `high` |

Achado alto ou médio volta ao autor com um nível de esforço acima e vira teste de regressão. Achado baixo vira
pendência em `execucao.md`. Depois da correção, o merge não exige nova revisão (regra de economia em vigor).

### Escalada

- A mesma tarefa falhou duas vezes no gate ou na revisão: o modelo sobe um degrau. Terra vai para Sonnet ou
  Sol; Sonnet vai para Sol `high`; Sol vai para Astra `medium`; Astra `medium` vai para Astra `high`.
- Falha intermitente ou depuração difícil: Astra 6 `high`, com `superpowers:systematic-debugging`.
- `xhigh` ou acima só com o motivo registrado em `execucao.md`.
- O Fable continua fora da execução.

### Orquestrador

A sessão principal do Claude Code escreve o spec de cada WP com as fontes obrigatórias, despacha pelo Orca,
integra, roda o gate e atualiza `progresso.md` e `execucao.md`.

### Atribuição por WP

| WP | Tipo | Implementa | Observação |
|---|---|---|---|
| 1.3 OFX | especificação fechada | Sonnet `medium` | fixture sintética pela norma |
| 1.9a fechamento: estado e rotas | dinheiro | Sol `high` | patrimônio no snapshot |
| 1.9b tela Mês | tela nova | Opus `high` | |
| V-1 Meu Pluggy | segredo | Sol `high` | segurança Astra `high` |
| V-3 Ano | tela nova | Opus `high` | o serviço do ano vai junto |
| V-4 MCP só leitura | contrato e segurança | Sol `high` | segurança Astra `high` |
| V-5 alertas no fechamento | especificação fechada | Sonnet `medium` | linha no fechamento com revisão Opus |
| V-6 revisão agendada | automação e segurança | Sol `high` | blocos de tela com revisão Opus; segurança Astra `high` |
| V-7 OKX por API | segredo, só `GET` | Sol `high` | segurança Astra `high` |
| V-8 DriveWealth | dinheiro, PDF | Sol `high` | cria a base de PDF |
| V-9 Tiingo e PTAX | segredo e conversão | Sol `high` | segurança Astra `high` |
| V-10 Gadgetbridge | especificação fechada | Sonnet `medium` | SQLite sintético |
| X-1 Movimentação e Negociação B3 | dinheiro | Sol `high` | |
| X-2 CDI e inflação | dinheiro | Sol `high` | |
| X-3 passos e frequência | especificação fechada | Sonnet `medium` | |
| X-4 ferramentas MCP de proposta | segurança | Sol `high` | segurança Astra `high` |
| X-5 rascunho por fatura | especificação fechada | Sonnet `medium` | |
| X-7 LLM local para categoria | especificação fechada | Sonnet `medium` | teste de rede: nada sai do PC |
| X-8 Letterboxd, IMDb, Trakt | especificação fechada | Sonnet `medium` | |
| X-9 Last.fm | segredo | Sonnet `medium` | chave no cofre; revisão Sol `medium` |
| X-10 humor de 1 toque | UX | Opus `medium` | |
| X-11 widget do Windows | borda | Sol `high` | no fim; segurança Astra `high` |
| X-13 conta dividida entre metas | dinheiro | Sol `high` | |
| X-14 CoinGecko | especificação fechada | Sonnet `medium` | |
| 1.19, 2.12, 3.10, V-11 | docs | Sonnet `medium` | Haiku `low` na linguagem |

## 4. Como cada pendência do dono fica no código enquanto não chega

O app nunca mostra integração falsa. Sem o insumo, a tela diz o estado real (por exemplo, "Google não
conectado") e o resto funciona. Isso já é a regra das telas integradas.

- Chaves da OKX e do Tiingo: o código lê do cofre do Windows (keyring `tomorrowpath`). Os testes usam respostas
  escritas à mão a partir da documentação pública de cada API (OKX, Tiingo, PTAX, Pluggy), com valores
  fictícios. O dono digita as chaves em Ajustes no fim (P-OK, P-TI) e essa primeira chamada real confere o
  formato. Nenhum worker lê o `.env` nem usa chave real.
- Revisão agendada (V-6): o WP entrega os scripts de `automacao/` e o interruptor em Ajustes, desligado. Nenhum
  worker registra tarefa no Agendador do Windows. O registro é um passo do dono no fim, junto com o login da
  conta do Claude da automação (P-CL).
- DriveWealth (V-8): como a 0.2 está parada, a V-8 cria em `tests/` o gerador de PDF sintético que o plano
  esperava da 0.2, e a 1.5 o reaproveita depois.
- Pulseira (V-10): o leitor funciona com o banco sintético. A montagem do Gadgetbridge e do Syncthing é do dono
  (P-GB).

## 5. O que fica para o fim

| Pendência do dono | Destrava |
|---|---|
| Extratos e faturas de Inter, BB e Nubank (T-1) | 0.2, depois 1.4, 1.5 e a conferência da 1.3 |
| Projeto no Google Cloud com cliente OAuth (P-G) | 2.1, depois V-2 e X-6 (Google Tasks) |
| Tailscale no PC e no celular (P-T) | 1.11, depois 2.6, X-11 (widget) e X-12 (bot) |
| Chaves em Ajustes (P-OK, P-TI), conta do Claude da automação e registro no Agendador (P-CL), Gadgetbridge (P-GB), Relatório da B3 do mês (P-B3) | verificação real de V-7, V-9, V-6, V-10 e do fechamento |
| Uso real (primeiro fechamento cronometrado, uma semana de uso) | releases 1.12, 2.8, 3.8 e V-12 |

## 6. O que muda nos documentos ao começar

- `docs/plan/05-plano-de-implementacao.md`: a §2 passa a apontar para este documento; a §4 recebe as ondas
  A a D e as três mudanças do DAG.
- `docs/orquestracao/progresso.md`: o cabeçalho da política de modelos e as linhas 1.9a e 1.9b.
- `docs/orquestracao/execucao.md`: registro das decisões deste documento.
- Memória `economia-de-modelos`: a nova regra.

## 7. Decisões do orquestrador

- Limite de 6 workers ao mesmo tempo, por causa das portas do Windows.
- A 1.9 dividida em 1.9a e 1.9b.
- O OFX feito pela norma, conferido depois com os arquivos reais.
- A atribuição de cada WP na tabela da §3.
- Revisão de segurança com o Astra `high` onde o plano previa o Fable.
- X-3, X-9 e X-10 depois da V-3; V-5 depois da 1.9b; X-11 para o fim.
- O e2e do Mês sem PDF de fatura até a 1.5.
- Respostas de API escritas à mão pela documentação pública, conferidas na primeira chamada real do dono.
- Nenhum worker registra tarefa no Agendador do Windows.
- O gerador de PDF sintético nasce na V-8.
