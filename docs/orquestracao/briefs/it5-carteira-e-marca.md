# Iteração 5 — carteira real, OKX, frase de marca e agendamento (cinco partes em paralelo)

Respostas do dono (2026-10-25):
- **Frase de marca: "Trace your path"** (curta, em inglês, como o nome).
- **Investimentos**: ações, Tesouro Direto, CDBs, cripto; **ações e ETFs americanos pela APEX, via
  Banco Inter**. **Não existe dinheiro para o Japão**: a meta "Viagem ao Japão" era dado de exemplo
  mal entendido e vai sair das telas.
- **OKX com staking.** Chave de API no `.env` do repositório (variáveis `OKX_API_KEY`,
  `OKX_SECRET_KEY`, `OKX_PASSPHRASE`). Extratos reais em `C:/Users/Felipe/Documents/Extratos`
  (pastas "Extratos B3" e "Extratos OKX").
- **Mi Band: Xiaomi Smart Band 8.**
- **Claude Max x20.** A revisão agendada não pode depender de o PC estar ligado na hora exata: deve
  rodar assim que o PC ligar depois do horário marcado.

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/plan/06-decisoes-pendentes.md`,
`docs/research/12-investimentos.md` e a sua parte abaixo. Planejamento: documentos e protótipos;
nada de código de produto; sem commits.

## Regras de privacidade e segurança (valem para todos)

- **Segredos**: nunca imprima, registre em log, escreva em arquivo ou cole em mensagem o valor das
  variáveis do `.env`. Leia o `.env` só em memória, dentro do script que faz a chamada.
- **Dados financeiros reais**: nada de valores, saldos, quantidades, CPF, nomes, números de conta,
  endereços de carteira ou IDs de ordem em arquivos do repositório, em mensagens ou em capturas.
  Escreva só estrutura (colunas, tipos, períodos cobertos, quantidade de linhas, quais ativos
  existem por tipo, sem quantidade). Fixtures, se fizer, são **sintéticas** com valores inventados.
- Não copie os extratos para o repositório. Scripts de inspeção ficam em `docs/research/tmp-<parte>/`
  e são apagados no fim (se a política bloquear, peça ao coordenador).

## E1 — API da OKX (carteira e staking), com teste somente leitura

Saída: `docs/research/14-okx-api.md`. Use a documentação oficial da OKX API v5 (busca e leitura na web).

1. Autenticação (assinatura HMAC SHA256, cabeçalhos, passphrase, horário do servidor), limites de
   requisição, permissões de chave (Read, Trade, Withdraw) e como conferir a permissão.
2. Endpoints **só de leitura** para: saldo da conta de trading, conta de funding, Earn/Simple Earn
   (poupança e empréstimo), **staking** (on-chain/DeFi, ETH e SOL staking, se existirem), histórico
   de depósitos e saques, histórico de ordens e de contas (bills), cotações em BRL e USD. Para cada um:
   o que retorna, paginação, até quando vai o histórico.
3. **Teste real, somente leitura**, com a chave do `.env` e só a biblioteca padrão do Python: chame
   primeiro o endpoint de configuração da conta e **confira se a chave é só leitura**. Se a chave
   tiver Trade ou Withdraw, **não faça mais nenhuma chamada** e avise o coordenador pelo `ask` (o dono
   deve recriar a chave só de leitura). Se for só leitura, chame só GETs e registre no documento
   **apenas**: quais endpoints responderam, quantos itens/moedas vieram, quais tipos de produto
   aparecem (ex.: "há posições de staking"), períodos cobertos. Nenhum valor.
4. Como a API se compara aos CSVs que o dono já baixou (Funding History, Trading History) e ao
   extrato mensal em PDF: o que cada fonte cobre e qual usar para cada coisa.
5. Recomendação para o TomorrowPath (sincronização periódica, só leitura, segredo no cofre do
   Windows) e riscos.

## E2 — Extratos reais do dono: o que é relevante

Saída: `docs/research/15-extratos-do-dono.md`.

Inspecione **somente leitura** `C:/Users/Felipe/Documents/Extratos` (B3: Informe Empréstimo,
Movimentação, Negociação, Relatório Consolidado; OKX: relatórios de IR 2024 e 2025, extrato de
setembro de 2026, Funding History e Trading History em CSV). Para cada arquivo: formato, colunas ou
seções, período coberto, número de linhas, tipos de evento e de ativo (sem quantidades nem valores),
encoding, separador, armadilhas (datas, números com vírgula, fusos, cabeçalhos repetidos). Diga
quais são **relevantes** para ver o progresso dos investimentos no TomorrowPath, quais são
redundantes e quais não servem (por exemplo, os relatórios de IR). Proponha o mapeamento de cada
arquivo útil para o modelo de dados de `12-investimentos.md` §4 e o que falta (ex.: posição dos ETFs
americanos, que não está na B3). Pode criar fixtures **sintéticas** (valores inventados, mesmas
colunas) em `docs/research/fixtures-extratos/`.

## E3 — Ações e ETFs americanos via Inter/APEX, e a carteira brasileira

Saída: acrescente a seção "Carteira do dono" no fim de `docs/research/12-investimentos.md`.

1. Conta internacional do Inter (custódia na APEX): o que dá para exportar (extratos mensais, notas
   de corretagem, relatórios, CSV?), pelo app do Inter e pelo portal da APEX; o que existe de API;
   como chegam dividendos, impostos retidos e câmbio.
2. Cotações gratuitas de ações e ETFs americanos (com e sem chave: Stooq, Alpha Vantage, Finnhub,
   Twelve Data, outras): limites e termos; câmbio USD/BRL (PTAX do Banco Central).
3. Revisão para a carteira real: ações e ETFs no Brasil, Tesouro Direto e CDBs (a B3 cobre?),
   cripto na OKX com staking, ações e ETFs nos EUA. Para cada classe: fonte de dados, cotação,
   frequência, o que mostrar.
4. Atualize a recomendação de fases e diga o que muda no modelo de dados (moeda do ativo,
   custodiante, conversão).

## V3 — Frase de marca "Trace your path"

Saídas: `docs/brand/01-plataforma-de-marca.md` (§5: escolhida pelo dono), `02-voz-e-tom.md` (onde a
frase aparece), `03-identidade-visual.md`, `docs/brand/01-decisao-de-direcao.md`,
`docs/plan/01-product-brief.md`, `README.md`, `assets/brand/readme-banner.svg`, as aplicações
rasterizadas em `assets/brand/aplicacoes/` (banner, abertura, capa do almanaque, nos dois temas,
recompostas com o SVG e as fontes reais; a arte de fundo pode ser reaproveitada), o splash do
`design-system/tomorrow-path/ui-kit.html`, e **só a linha da frase** em
`docs/design/drafts/ajustes.html` (Ajustes › Sobre) e `docs/design/drafts/ano.html` (capa). Decida a
grafia (com ou sem ponto final, maiúsculas) e registre. Em pt-BR, explique na plataforma por que a
frase fica em inglês e como ela convive com a interface em português. Recapture o que mudar.

## M2 — Revisão agendada que roda quando o PC ligar

Saída: atualize `docs/plan/07-mcp-e-automacao.md`. Confirme em documentação oficial (Microsoft para o
Agendador de Tarefas; Anthropic para o Claude Code e os limites do Claude Max x20).

1. Configuração do Agendador do Windows para rodar a tarefa **assim que possível depois de um horário
   perdido** (o PC estava desligado ou dormindo), com gatilho semanal (domingo) e mensal (dia 1 ou
   fechamento da fatura), sem rodar duas vezes, e o que acontece com o PC em suspensão.
2. Alternativa sem depender do Agendador: o próprio app, ao abrir, vê que a revisão da semana está
   atrasada e dispara o `claude -p`. Compare e recomende.
3. O que o Claude Max x20 cobre para esse uso (limites de uso, janelas de 5 horas, uso por scripts
   não interativos), com fonte.
4. Atualize o exemplo do domingo e acrescente o da revisão do mês.
