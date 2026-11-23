# 06 — Decisões do dono

Atualizado em 25/10/2026 com as respostas do dono à lista da revisão final; revisto em 02/11/2026 (WP D-3) com as decisões da execução e da rodada de 02/11, em 09/11/2026 (WP D-4) com a lista do que segue em aberto, e em 23/11/2026 (WP D-5b) com essa lista conferida contra o código. "Decidido" vale como
requisito; "em estudo" está numa pesquisa da iteração 4.

## Respostas e decisões

| # | Assunto | Decisão | Estado |
|---|---|---|---|
| 1 | Bancos e corretoras | **Inter, Banco do Brasil e Nubank** (conta e cartão); corretora de cripto **OKX**. Leitores de fatura da F-13 começam por Nubank, Inter e BB | decidido |
| 2 | Planilhas e investimentos | importar históricos e **ver o progresso dos investimentos**: OKX por CSV (ou API só de leitura), bancos pelo Excel da Área do Investidor da B3, cotações sem chave (OKX, B3, Banco Central). Tela `investimentos.html`. Pesquisas: `docs/research/12-investimentos.md`, `13-inspiracao-murano.md` | decidido (V1) |
| 3 | Celular | **Android** (Health Connect, Gadgetbridge e push da PWA disponíveis) | decidido |
| 4 | Estado | **Rio de Janeiro**: cidade padrão do céu vivo e do clima, calendário financeiro do RJ (IPVA e IPTU do Rio) | decidido |
| 5 | Dados das salas no Hoje | o que estou lendo e jogando agora, com o progresso | decidido |
| 6 | Frase de marca | proposta: **"Você traça o caminho."**; reserva: "Um caminho traçado por você." (12 opções em `docs/brand/01-plataforma-de-marca.md` §5) | decidido: o dono escolheu "Trace your path" (veja o 21) |
| 7 | Sono e pulseira | Mi Band pelo **Gadgetbridge** com exportação automática do banco SQLite e Syncthing até uma pasta no PC; reserva: exportação do Health Connect. Só o sono entra (V2); passos e frequência cardíaca opcionais (`11-sono-e-smart-band.md` §6) | decidido, depende do modelo |
| 8 | Arrastar tarefa para a linha do dia | depois do MVP | decidido pelo coordenador |
| 9 | Atalhos de teclado | números: 1 Hoje, 2 Semana, 3 Mês, 4 Ano | decidido pelo coordenador |
| 10 | MCP | o app **oferece** ferramentas por MCP; o Claude Code ou o Claude Desktop usa. Agendado: Agendador do Windows roda `claude -p` com a assinatura, só com o MCP do TomorrowPath, e devolve um rascunho que o dono confere (F-46, `docs/plan/07-mcp-e-automacao.md`) | decidido (V1) |
| 11 | Revisão de lançamentos em sequência | fila na própria tela | decidido pelo coordenador |
| 12 | Escala da linha do dia no Hoje | das 5h à 1h da manhã, para caber o acordar e o dormir | decidido |
| 13 | Clima no Encerramento | leitura das 22:00, com ícone de noite | decidido |
| 14 | Modo de demonstração do céu | vai para Ajustes › Sobre | decidido |
| 15 | Celular: próximo passo logo depois da manchete | sim | decidido |
| 16 | Colina do Ano | neutra | decidido |
| 17 | Modo Volta com o céu vivo | sim | decidido |
| 18 | Visões "Dias" e "Dinheiro" do Ano | o dono não quer tirar sem ver: **refazer as duas como telas de verdade**, dentro da casca, para avaliar | decidido pelo coordenador |
| 19 | Salas sem botão primário | manter | decidido |
| 20 | Manchetes e rótulos | **menos jargão e menos cara de IA**: frases diretas, como se diria a alguém; sem termos internos ("marcos", "modo Prateleira") nem trocadilho com a marca | decidido (revisão de texto na iteração 4) |

## Perguntas novas (das pesquisas da iteração 4)

| # | Pergunta | Por quê |
|---|---|---|
| 21 | Qual a frase de marca: "Você traça o caminho." ou outra da lista? | identidade, banner, abertura |
| 22 | Onde estão os investimentos nos bancos (Caixinhas do Nubank, CDB do Inter, CDB/poupança/fundos no BB, Tesouro)? | decide se o Excel da B3 basta ou se precisa do Pluggy |
| 23 | O dinheiro do Japão está separado num lugar só? Qual? | ligação da meta com o investimento |
| 24 | Na OKX há saldo em Earn ou staking? | o CSV comum não cobre tudo |
| 25 | Pode mandar um Excel da B3 e um CSV da OKX com valores trocados? | conferir colunas antes de construir |
| 26 | Qual o modelo exato da Mi Band? Quer manter o app Mi Fitness (nota de sono)? | o Gadgetbridge substitui o Mi Fitness |
| 27 | Plano do Claude: Pro ou Max? O PC fica ligado no domingo de manhã? Quer a revisão do mês automática também? | limites de uso e agendamento da F-46 |

## Respostas às perguntas novas (2026-10-25)

| # | Decisão | Estado |
|---|---|---|
| 21 | Frase de marca: **"Trace your path"** | decidido pelo dono |
| 22 | Carteira: ações e ETFs no Brasil, Tesouro Direto, CDBs, cripto na OKX, **ações e ETFs americanos pela APEX via Banco Inter** | decidido; fontes em estudo (E2, E3) |
| 23 | Não há dinheiro separado para o Japão: a meta "Viagem ao Japão" era dado de exemplo e sai. No lugar, o exemplo passa a ser **"Reserva de emergência: 6 meses de custo de vida"**, guardada no Tesouro Selic e num CDB do Inter (valores fictícios) | decidido pelo coordenador |
| 24 | Há **staking na OKX**: entra na API e na tela de Investimentos | decidido; API em estudo (E1) |
| 25 | Extratos reais em `C:/Users/Felipe/Documents/Extratos` (B3 e OKX) e chave da OKX no `.env` local (fora do git) | em análise (E1, E2) |
| 26 | **Xiaomi Smart Band 8** (suportada pelo Gadgetbridge) | decidido |
| 27 | **Claude Max x20**; a revisão agendada roda assim que o PC ligar depois do horário perdido | decidido; detalhes em estudo (M2) |

## O que as pesquisas da iteração 5 encontraram

| Assunto | Achado | Fonte |
|---|---|---|
| Custódia nos EUA | o Inter **trocou a APEX pela DriveWealth em 15/07/2025**; o extrato chega por e-mail todo mês, sem CSV nem API para o cliente; dividendos com 30% retidos. Cotações dos EUA: Tiingo (grátis, uso pessoal), Alpha Vantage de reserva; câmbio pela PTAX | `docs/research/12-investimentos.md` §8 |
| OKX | chave do `.env` confirmada **só leitura** (sem restrição de IP e sem validade: vale restringir o IP na OKX). Patrimônio = conta de trading + **On-chain Earn (staking), fora do saldo de trading**; histórico de lançamentos até fev/2021, ordens só 3 meses | `docs/research/14-okx-api.md` |
| Extratos | o **Relatório Consolidado mensal da B3** (desde 2019) dá a linha de patrimônio; o Funding History da OKX é quase todo rendimento de staking; relatórios de IR e PDFs são redundantes | `docs/research/15-extratos-do-dono.md` |
| Revisão agendada | Agendador do Windows com gatilho diário às 08:00, "executar assim que possível após um início agendado perdido" e gatilho no logon; o app mostra "Preparar agora" se estiver atrasada; Max x20 cobre `claude -p` | `docs/plan/07-mcp-e-automacao.md` §3.4 e §3.7 |

## Respostas de 2026-10-26

| # | Assunto | Decisão |
|---|---|---|
| 28 | Extratos dos EUA | o Inter fornece extratos da **DriveWealth** (em `C:/Users/Felipe/Documents/Extratos/Extratos DriveWealth`) |
| 29 | Ativos nos EUA | ações, ETFs e **REITs** listados nos EUA (nada de UCITS ou fundo internacional) |
| 30 | CDB na B3 × app do banco | não conferido; o dono considera parecido o suficiente: a B3 vale como fonte |
| 31 | Tiingo | sim; chave criada pelo dono no `.env` (`TIINGO_API_KEY`) e testada em 26/10 com cotação pública (resposta 200, preços diários com dividendos e desdobramentos) |
| 32 | Revisão do mês | só no **dia 1** (coincide com o vencimento da fatura) |
| 33 | Horário de referência | 08:00 no domingo e no dia 1 |
| 34 | PC | **desktop** (sem ajustes de bateria) |
| 35 | Plano B por créditos de API | só se o login der problema. O Console mostra só tokens e custo, sem conteúdo; a organização é criada no próprio cadastro, com o e-mail do dono. Não testado: exige login dele |
| 36 | Treino com dados | o dono acredita que está desligado (conferir em claude.ai › Configurações › Privacidade) |
| 37 | Lançamentos mascarados para a IA | aceitos. Rastro só local, que o dono aceita; nada aparece no claude.ai. **Testado em 26/10**: `claude -p` com a assinatura, `--no-session-persistence` e `CLAUDE_CODE_SKIP_PROMPT_HISTORY=1` respondeu sem gravar sessão (precisa de stdin fechado no Agendador: `< NUL`) |
| 38 | BitLocker | desligado; o dono **não vai ligar** (desktop em casa). O app não depende disso |
| 39 | Registro das consultas do MCP | arquivo local próprio |
| 40 | Fatura do Nubank | **fecha dia 24 e vence dia 1**. O calendário segue do dia 1 ao fim do mês, com o ciclo da fatura (25 a 24) marcado; o fechamento do mês é puxado pelo dia 24 |
| 41 | Contas fixas no calendário | camada **opcional** "Vencimentos"; por padrão ficam fora da intensidade, como marcos |
| 42 | Semana em tela grande | abre nas janelas, com as faixas a um toque |

## Decisões tomadas na execução (26/10/2026)

| # | Assunto | Decisão |
|---|---|---|
| 43 | Horas de leitura no resumo do Reading Room (S-2) | `reading_minutes` vai como `unknown` com valor `null`, como manda o contrato congelado (`04` §3). A linha S-2 do plano pedia `estimated` e foi corrigida: o app não inventa estimativa |
| 44 | Contas fixas (camada Vencimentos, WP 1.18) | conta fixa é **recorrente**: nome, dia do mês, valor esperado e categoria opcional, cadastrada uma vez; cada mês pode ligar a conta à saída real, que então sai do calor sem sair do total |
| 45 | Meta sem prazo (WP 3.7) | sem prazo e sem ritmo, a meta não mostra "atrás" nem "adiantada"; com ritmo semanal (ex.: horas por semana), o estado compara só com a semana atual ("esta semana: 2 de 4 h"), nunca com um prazo inexistente |
| 46 | Manchete de Salas (WP 3.7) | aceita temporariamente com o título inteiro do livro/jogo; encurtar quando houver uso real |
| 47 | Dados que o Ano não tem (WP V-3, orquestrador em 28/10/2026) | o Ano usa só o que já existe, sem mudar contrato nem criar tabela. Livros e jogos entram como totais do ano pelo contrato das salas (`hub-summary-v1`); a Prateleira por mês e a lista um por um só mostram o que o app data: filmes e outros itens de lista concluídos, metas concluídas, última parcela e hábito pausado. Livro e jogo um por um dependem de ampliar o contrato das salas (pendência). Viagem e a camada Agenda de Ano › Dias ficam de fora até existirem os dados; "Tudo" usa só as camadas com dado e diz isso |

## Decisões tomadas na execução (28/10/2026, fase 1)

| # | Assunto | Decisão |
|---|---|---|
| 47b | Guardado sem movimento (WPs 1.13 e 1.16) | na tela Investimentos, conta sem movimento elegível até a data mostra guardado e rendeu como "sem dado" (`sem_movimentacao`). O alinhamento de `GET /investments/summary` foi concluído no follow-up registrado na decisão 61 |
| 48 | Fechar o mês em um clique (WP 1.9b) | "Fechar outubro" faz a conferência das contas e das faturas listadas e o fechamento juntos, e a tela mostra o que será conferido antes. O passo a passo continua no guia. Reabrir pede motivo |
| 49 | Importação de banco (atualizada em 03/11/2026) | OFX e mapeamento CSV/XLSX continuam disponíveis. A fatura Inter só é fornecida em PDF: a amostra de outubro destravou o leitor local dedicado, com conferência do total e confirmação das datas. Outros layouts/bancos e perfis prontos continuam dependendo do T-1. Plano: `docs/superpowers/plans/2026-11-03-fatura-inter-pdf.md` |
| 50 | Meu Pluggy só em reais (V-1) | outra moeda é recusada com `pluggy_currency`. O sinal das faturas do cartão (crédito inverte o sinal da API) é hipótese a conferir na primeira busca real do dono. Segue desligado por padrão |
| 51 | OKX, DriveWealth e cotações (V-7 a V-9) | registrados como ajustes no ADR-11 (28/10/2026). Falta conferir com o PDF real, a primeira leitura da OKX e a do Tiingo e da PTAX |

## Decisões tomadas na execução (28/10/2026, V1 e "Depois")

| # | Assunto | Decisão |
|---|---|---|
| 52 | Revisão agendada e MCP (V-4, V-6) | registradas no ADR-12: MCP só de leitura e desligado, rascunho com número por referência, Python decide o que está pendente, sem chave de API e sem escrita. O plano B por créditos (35) segue só no papel |
| 53 | Pulseira (V-10, X-3) | pasta e aparelho ficam em `band_import_state`, não em `settings` (R11 sugeria `settings`); o arquivo se chama `Gadgetbridge`, sem extensão. Unidades (minutos, milissegundos) são hipótese até haver um arquivo real. Passos e FC sem `import_batch_id` (o dado é regerável pelo arquivo); desligar apaga os números; média arredondada para inteiro |
| 54 | Humor (X-10) | três categorias (leve, normal, pesado), sem nota nem média. "Sem registro" conta a partir do primeiro dia com humor registrado, para os dias anteriores à função não pesarem. Fora do MCP |
| 55 | Importar listas (X-8) | o layout do CSV do Trakt é nosso (o Trakt não tem exportação oficial) e precisa ser conferido com um arquivo real. Linha com data de visto ou nota entra como concluída. Itens do mesmo filme vindos de sites diferentes não se juntam |
| 56 | Modelo local (X-7) | só endereço de loopback; URL de outro host desliga a função. Duas chaves: `TOMORROW_PATH_LOCAL_LLM_URL` e `TOMORROW_PATH_LOCAL_LLM_MODEL`. Nada é guardado; o aceite é o PATCH de categoria que já existe |
| 57 | Last.fm (X-9) | sem linha em `integration_state`: o estado "sem atualização desde" aparece na própria seção. Trocar a chave exige desconectar; desconectar apaga o resumo |
| 58 | Ano com blocos de fonte (V-3, X-3, X-9, X-10) | cada fonte registra um provedor (`register_year_block`) e o frontend mapeia a chave a um componente. Provedor sem dado devolve `None` e o bloco não aparece |
| 59 | Cotação da CoinGecko e metas divididas (X-14, X-13) | registradas no ADR-11 (28/10/2026) |
| 60 | Estorno e categoria da compra (follow-up 1.6 B1, 29/10/2026) | o estorno ligado segue sempre a categoria da compra: recategorizar a compra muda os estornos ligados, e o estorno ligado não aceita categoria própria. Se um estorno ligado estiver em mês fechado, a recategorização da compra é recusada como qualquer mudança em mês fechado |
| 61 | Guardado sem movimentação no resumo de investimentos (follow-up 1.13, 29/10/2026) | a regra "sem movimentação elegível dá guardado desconhecido (`sem_movimentacao`)" passa da tela para `valuation.summary`, e vale para a API, o MCP, o fechamento do mês e os índices. Meses já fechados guardam o que foi congelado |
| 62 | Ano sem livros e jogos um por um, viagem e camada Agenda (29/10/2026, dono) | ficam de fora. Livro e jogo um por um exigiriam mudar o Reading Room e o Gaming Room, e o S-1 ainda espera o merge do dono; viagem não tem fonte de dado e volta com a Agenda do Google (eventos de dia inteiro); a camada Agenda depende da 2.1 |

## Decisões da rodada de 02/11/2026

Detalhes e motivos em `docs/superpowers/specs/2026-11-02-importacao-ia-e-coerencia-design.md` (decisões do dono e
do orquestrador).

| # | Assunto | Decisão |
|---|---|---|
| 63 | Importação genérica | o leitor tabular com mapeamento entra antes dos perfis por banco. Contrato único em `docs/contracts/import-mapping-v1.schema.json`, usado pelo perfil salvo, pela sugestão da IA e pela tela. Arquivo com formato desconhecido nunca é gravado por palpite |
| 64 | IA remota (ADR-13) | a OpenAI só propõe como ler o arquivo, nunca os números. A-1 e I-2b integradas em 08/11 após revisão de segurança: chave no cofre, cabeçalhos com aliases e pistas fechadas, consentimento sobre a prévia exata, histórico só de metadados/hash e revisão humana do mapeamento. Desligada por padrão; avaliação remota G16 depende da chave do dono. PDF com IA continua adiado: exige valores literais na origem e soma igual ao total impresso |
| 65 | Carga inicial | cobre dinheiro (planilha antiga ou extrato de qualquer banco, com perfil salvo) e rotina (modelo de planilha para tarefas, hábitos e metas, sem IA, com lote que se desfaz) |
| 66 | Uma inserção de tarefa | `insert_task` em `app/services/time/tasks.py` serve a todas as entradas. Tarefa do Google Tasks com prazo entra com `planned_on = due_on`. Área arquivada é recusada na criação |
| 67 | Fatura, transferências e áreas | tela da fatura (F-1), transferências entre contas com lote de alta confiança (F-2) e tela das áreas da vida (G-1). Nenhuma regra de dinheiro mudou |
| 68 | Google Agenda no "Cabe" e no MCP | o Cabe usa a agenda guardada, com a mesma conta de tempo livre do Hoje. O MCP devolve evento só com início, fim, dia inteiro e se ocupa tempo, sem título (G-2; restrição da revisão de segurança) |
| 69 | Celular e CSV | o envio pelo celular não oferece CSV: sem perfil não há leitura, e o mapeamento é no PC |

## Decisões da rodada de 09/11/2026

Detalhes e motivos em `docs/superpowers/specs/2026-11-09-auditoria-correcoes-e-journal.md`.

| # | Assunto | Decisão |
|---|---|---|
| 70 | Fechar mês | mês futuro é recusado; o mês corrente continua permitido (decisão 40: o fechamento é puxado pelo dia 24) |
| 71 | Ação isolada × link | ação isolada vira botão fantasma com ícone; link sublinhado fica para navegação dentro de frase |
| 72 | Ajustes | `/ajustes` é um índice de cartões por grupo e cada seção é uma subpágina `/ajustes/<seção>`; os endereços antigos com `#` redirecionam |
| 73 | Mascote e elemento vivo | Sem personagem que fala: o guia de voz (§ o que evitar) e o banco de ideias já recusam mascote por infantilizar. O dono sugeriu "mascote talvez, ou algo que evolua com a rotina": entra o Caminho, uma paisagem feita dos dias da pessoa, com um andarilho em silhueta que nunca fala nem cobra. Escolha do orquestrador; o dono pode rever |
| 75 | Lembretes | desligados por padrão e só pelo app desktop; push no celular exigiria servidor fora do PC. O do mês fica nos três primeiros dias, para não virar cobrança (Z-01) |
| 76 | Letra manuscrita | Shantell Sans só nas palavras da própria pessoa; o app nunca fala em manuscrito |
| 77 | Diário e celular | fora do `/m`, porque a resposta traz dado financeiro (WP 2.6) |
| 78 | Livre de verdade | conta faturas até o fim do mês, parcelas que nenhuma fatura carrega e gasto de cartão do mês sem fatura, em reais |
| 74 | Endereços curtos | `/dinheiro` abre `/dinheiro/contas` e `/tempo` abre `/tempo/agenda` |

## Pendências baixas da fase 1

Sem decisão do dono. Cada uma tem dono no WP que a toca.

- ~~Texto de Dinheiro › Importar sobre extrato e fatura de banco.~~ Resolvido na I-2: a opção "banco" diz que OFX,
  CSV e XLSX entram por Mês › Importação e leva ao mês atual.
- Resolvido: Ajustes › Meu Pluggy abre a revisão no mês da importação, em Mês › Importação.
- Resolvido: estornos ligados acompanham a categoria da compra; mês fechado impede a mudança (decisão 60).
- ~~Regra de categoria com prioridade 0 em conflito exige ajuste manual da regra anterior (1.7).~~ Resolvido na
  N-4: Dinheiro › Regras sobe e desce cada regra, e a ordem da lista é a ordem em que valem. A ordem gravada
  começa em 100, então a regra sugerida por uma correção (prioridade − 1) passa à frente da regra do topo, e
  regra nova entra no fim. Só uma regra gravada pela API com prioridade 0 ainda empata; reordenar na tela resolve.
- ~~Ajustes aponta B3, Inter e OKX para `/dinheiro/importar` sem escolher o tipo (1.10).~~ Resolvido na I-2: os
  links abrem `?origem=b3`, `?origem=drivewealth` e `?origem=okx`.
- Renda fixa da B3 só guarda a soma por emissor, indexador e vencimento. O lote individual não é guardado
  (1.14).
- ~~O leitor da OKX não separa airdrop de staking em tipo próprio (1.16).~~ Resolvido na N-5 (23/11/2026): o
  `Received` do CSV de Funding vira movimento `airdrop`, fora do rendimento de staking e do guardado, e aparece
  como "Airdrop" na prévia da importação. A migração converte os já importados. A sincronização pela API
  continua sem ler airdrop: a pesquisa 14 não documenta o código desse tipo de lançamento.

## Ainda em aberto, menores

Revisto em 09/11/2026 e em 23/11/2026. Só ficam as perguntas que ninguém respondeu e que nenhuma tela decidiu na
prática. Nenhuma bloqueia código. O que anda sem resposta do dono está no plano da rodada de 23/11
(`docs/superpowers/plans/2026-11-23-pendencias-sem-o-dono.md`).

- **Banco de ideias** (`docs/brainstorm/01-banco-de-ideias.md`, §20), cinco perguntas:
  - 1: três tarefas em destaque por dia, ou um limite por horas.
  - 2: a noite é mesmo quando você lê e joga, ou isso varia.
  - 3: quais categorias são fixas e quais variáveis.
  - 4: o "livre de verdade" soma todas as contas correntes em reais; falta saber se alguma reserva deve ficar de fora.
  - 6: se você quer ver o custo por hora do hobby (e o "comprou e ainda não jogou").
- **Finanças no Brasil** (`docs/research/08-financas-no-brasil-e-comportamento.md`, §7), quatro perguntas: adiantamento,
  PLR, 13º e férias; aluguel, reajuste e plano de saúde; conta conjunta ou despesa dividida; uso de Pix no crédito ou
  parcelamento de fatura. A primeira (estado e cidade) foi respondida pela decisão 4. O calendário de IPVA e IPTU
  do Rio que a decisão 4 promete entrou na N-5 (23/11/2026) como modelos de conta fixa em Mês › Calendário: cota
  única ou parcelas mensais (3 no IPVA, 10 no IPTU) a partir do mês escolhido, repetindo todo ano. O app não
  inventa a data oficial, que muda a cada ano e pelo final da placa; a pessoa informa o dia e o valor.
- **IA e privacidade** (`docs/research/09-ia-e-privacidade.md`, §5.3), duas perguntas: se a outra pessoa da conta pode ter
  a própria conta do Claude e se há um e-mail só seu para uma organização do Console. Só importam se o plano B por
  créditos de API (decisão 35) for usado.
- **Ano** (`docs/brainstorm/02b-visualizacoes-ano-e-situacionais.md`, §4, linha "O que fica para o dono"): o Relógio do ano e as "Doze coisas" do fim de
  ano não têm decisão nem tela, e ficaram fora da rodada de 23/11 até o dono responder. A altura da colina ficou como a sobra do mês, e a volta aparece depois de um dia
  inteiro sem abrir o app; as duas foram resolvidas na implementação.
Já respondidas e fora da lista: visualizações do mês (`02a-…` §7, decisões 42, 40 e 41), arrastar tarefa e atalhos de
`03-interacoes` §9 (decisões 8 e 9), o desfazer de hábito no celular (a tela `/m` ganhou o botão "Desfazer marcação"
no próprio hábito em 19/11, commit `74a5a00`, sem aviso temporário), e no banco de ideias a 5 (decisão 40), a 7 (decisões 37 e 52), a 8 (atalho global
Ctrl+Alt+T, entregue) e a 9 (decisão 64).
