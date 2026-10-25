# Iteração 4 — pesquisas e decisões (cinco partes em paralelo)

Leia antes: `docs/orquestracao/contexto-comum.md`, **`docs/plan/06-decisoes-pendentes.md`** (as
respostas do dono que motivam esta rodada) e o topo de `docs/design/dados-do-dia.md` ("Iteração 4").
Planejamento: documentos; nada de código de produto; sem commits. Escreva só nas suas saídas.

## R10 — Investimentos: o que dá para importar e como mostrar o progresso

Saída: `docs/research/12-investimentos.md`. Use busca na web; fontes com data.

1. **Fontes de dados** do dono: OKX (exportação de histórico em CSV/XLSX, API com chave só de
   leitura: o que dá para ler, limites, termos); investimentos no Inter, no Banco do Brasil e no
   Nubank (o que cada um exporta: extrato de investimentos, informe de rendimentos, notas); B3 Área do
   Investidor (exportação de posição e movimentações; existe API para pessoa física?); Tesouro Direto.
2. **Cotações** gratuitas para valorizar a carteira: cripto (CoinGecko, a própria OKX), ações e FIIs
   (brapi.dev, outras), CDI/IPCA/Selic (API SGS do Banco Central). Chaves, limites, termos.
3. **Como medir progresso** sem virar app de investimento: patrimônio no tempo, aportes × resultado,
   rentabilidade (diferença entre ponderada pelo tempo e pelo dinheiro, em palavras simples),
   comparação com CDI e IPCA, alocação por tipo, cripto com variação cambial. O que mostrar e o que
   não mostrar (nada de recomendação; imposto fora do escopo).
4. **Modelo de dados mínimo** a acrescentar (ativo, posição, movimentação, cotação, aporte) e a
   relação com as metas (ex.: a viagem ao Japão guardada num investimento).
5. **Recomendação** por fase (MVP, V1, depois) e os riscos.

## R11 — Inspiração no Murano-TaxReport (somente leitura)

Saída: `docs/research/13-inspiracao-murano.md`.

O dono indicou o projeto `C:/Users/Felipe/Documents/AWS CodeCommit/Murano-TaxReport` (produto da
empresa dele, sobre carteira de cripto e imposto) como inspiração para **visualização de carteira**
e **tratamento de arquivos**. Regras: **somente leitura** (não edite, não rode build, testes,
servidores ou Docker; não abra `.env` nem arquivos de segredo); **nunca escreva URLs de remote do
git** (algumas têm credenciais); **não copie código**: descreva padrões, decisões e telas em
palavras, cite caminhos de arquivo. Comece por `README.md`, `CLAUDE.md`, `docs/` (por exemplo
`AI-FILE-IMPORT.md`, `ARCHITECTURE.md`, `b3/`), `Murano-TaxReport-UI` (páginas de carteira),
`Murano-TaxReportFiles-API` e `Murano-TaxReportExchange-API` (OKX e outras corretoras).

Conteúdo: o que existe de visualização de carteira (telas, gráficos, métricas) e o que serve ao
TomorrowPath; como o projeto lê arquivos de corretoras e bancos (detecção de formato, mapeamento,
validação, uso de IA, conferência de totais) e o que adaptar aos leitores de fatura e extrato do
TomorrowPath; o que **não** trazer (complexidade fiscal, multiusuário, dependências pesadas). Feche
com uma lista "levar / adaptar / deixar".

## R12 — Mi Band: o que dá para tirar e como chega ao PC

Saída: acrescente a seção "Xiaomi Smart Band (Mi Band)" em `docs/research/11-sono-e-smart-band.md`.
Use busca na web; fontes com data.

1. Que dados as Xiaomi Smart Band atuais (8, 9, 10 e as Pro) medem: sono (fases, nota, cochilos),
   frequência cardíaca, SpO2, estresse, passos, PAI, exercícios, ciclo, outros. Precisão do que
   importa.
2. Como esses dados saem, num **Android**: Mi Fitness e Zepp Life → Health Connect (quais tipos o
   app escreve lá) → como um app que roda no PC recebe (a PWA não lê Health Connect); Gadgetbridge
   (quais modelos suporta hoje, exige chave de autenticação, exporta banco SQLite ou arquivo
   automático, sincronização com o PC por pasta ou Syncthing); exportação de dados da Xiaomi (pedido
   de dados pessoais).
3. **Recomendação**: o caminho mais simples e mais local para o dono, que dados entram no
   TomorrowPath (sono primeiro; passos e frequência cardíaca como opcionais) e em que fase.

## M1 — MCP e automação com a assinatura do Claude Code

Saída: `docs/plan/07-mcp-e-automacao.md` e uma nota no fim de `docs/plan/04-integracoes.md` §5
apontando para ele. Skill: `claude-api` e o guia do Claude Code (`claude-code-guide`) para tudo que
for sobre Claude; confirme em documentação oficial, não de memória.

Responda, em linguagem simples, o que o dono perguntou: "como funcionaria o MCP? Eu tenho
assinatura do Claude Code, mas como o app em si usaria o MCP? Tarefas agendadas?"

1. O que é o MCP nesse desenho: o TomorrowPath **oferece** ferramentas (servidor MCP local); quem
   usa é o Claude (Claude Code, Claude Desktop). O app não "usa" o MCP para pensar.
2. Uso sob demanda: o dono pergunta no Claude Code ou no Claude Desktop e o Claude consulta o app.
3. Uso agendado: rodar o Claude Code sem interface (modo não interativo) a partir do Agendador de
   Tarefas do Windows, com o servidor MCP do TomorrowPath configurado, para preparar a revisão da
   semana ou do mês e devolver o resultado ao app como rascunho. Diga o que a assinatura cobre, os
   limites de uso, o que a documentação permite, e alternativas (API com chave, rotinas agendadas na
   nuvem e por que elas não alcançam um servidor local).
4. Ferramentas propostas (leitura primeiro; escrita só de rascunho com confirmação), o que nunca
   expor, privacidade (o que sai do PC quando o Claude responde).
5. Recomendação por fase e um exemplo completo, passo a passo, de um domingo de manhã.

## V2 — Frase de marca e manchetes sem jargão

Saídas: `docs/brand/01-plataforma-de-marca.md` e `docs/brand/02-voz-e-tom.md` (revisar no lugar).
Skills: `ui-ux-pro-max:brand`, `design:ux-copy`, `marketing:brand-review`.

1. **Frase de marca**: o dono não se convenceu de "Um caminho que cabe.". Ele quer a ideia de "trace
   your path, forge your destiny", mas sem soar piegas nem com cara de IA. Proponha de 8 a 12 opções
   (em pt-BR e algumas em inglês, já que o nome é em inglês), curtas e concretas, cada uma com uma
   linha do porquê; corte as que parecem slogan de coach ou de banco; recomende uma e uma reserva.
2. **Manchetes sem jargão**: o dono achou as manchetes com cara de IA e cheias de termos internos.
   Exemplo dele: "29 marcos: 19 livros, 4 filmes, 2 jogos." com "modo Prateleira" no rótulo. Escreva
   regras claras para manchete, rótulo e subtítulo (frase que uma pessoa diria; sem dois-pontos com
   lista; sem trocadilho com a marca como "coube"; sem termos internos como "marco", "modo",
   "ritual", "palco", "folga" quando houver palavra comum), uma lista de termos proibidos e
   substitutos, e **reescreva a manchete, o rótulo e o subtítulo de cada tela** de
   `docs/design/drafts/` (abra os HTML) numa tabela antes → depois, usando os dados do topo de
   `dados-do-dia.md` (bancos reais, Rio, conta de luz no lugar do IPVA). Essa tabela será aplicada
   nas telas por outra onda.
3. Rode `marketing:brand-review` nos dois arquivos e registre o que corrigiu.
