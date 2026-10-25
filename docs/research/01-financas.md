# R1 — Finanças pessoais e importação de dados no Brasil

## 1. Resumo

- **Comece por arquivos, não por sincronização.** OFX da conta corrente sai de quase todos os bancos grandes (Itaú, Bradesco, BB, Santander, Inter, Nubank), mas a **fatura do cartão quase sempre só vem em PDF**. Por isso o MVP precisa de importação de OFX e CSV e de leitores de PDF de fatura para os bancos que o Felipe usa.
- **Open Finance para pessoa física: não dá para acessar direto.** Só instituições autorizadas pelo Banco Central recebem dados [S1]. **Dá, sim, por um intermediário:** o Meu Pluggy é gratuito e expõe os dados do próprio titular por API, com limite de 5 conexões e sem SLA [S3][S4][S5]. O Actual Budget já usa esse caminho [S6]. É a melhor opção de sincronização para depois do MVP, mas tem um risco: o BC estuda regras novas para dados que saem do ambiente regulado [S9].
- **Agregador pago não serve para uso pessoal.** A Pluggy cobra a partir de R$ 2.500/mês [S3]. A Belvo é citada a cerca de R$ 6 mil/mês por um desenvolvedor, valor não verificado [S8].
- **O que mais quebra nos apps brasileiros é a fatura:** pagamento da fatura contado como gasto, parcelas, estornos, IOF e a sincronização de cartão que falha [S15]. O modelo de dados precisa tratar fatura e parcela como conceitos próprios, e o pagamento da fatura como transferência.
- **Categorização:** use regras determinísticas que aprendem com as correções do usuário, como no Actual [S36]. Um LLM local fica como opcional. Nada de LLM remoto por padrão.
- **Nunca:** scraping de internet banking nem guardar senha de banco (é o modelo do Guiabolso, que gerou disputa com o Bradesco [S12]).

## Como ler este documento

Pesquisa para o Tomorrow Path. Data de acesso de todas as fontes: **2026-10-24**.
Legenda de confiança: **V** = verificado (li a página da fonte); **V\*** = verificado só pelo
trecho mostrado na busca, sem abrir a página inteira; **I** = inferido (dedução minha ou
conhecimento geral não conferido nesta pesquisa). Os códigos `[Sn]` apontam para a seção 8.

## 2. Panorama de apps

São 24 apps em três tabelas. Os preços valem para a data de acesso. Nas colunas "Entrada" e "Categorização", **OF** = Open Finance.

### 2.1 Brasil

| App | Tipo | Como os dados entram | Categorização | Orçamento / metas | Visualizações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|---|---|
| **Mobills** | App de controle (iOS, Android, web) | Manual. Sincronização automática destacada para Nubank e Santander, com confirmação de cada transação (V [S14]). Integração via Belvo (V\* [S16]) | Automática + manual (I) | Orçamento mensal com alertas e metas de economia (V [S14]) | Gráficos de receitas e despesas, relatório mensal (V [S14]) | Premium R$ 99,90/ano (V [S14]) | Controle de vários cartões, lembrete de contas | Cartão Itaú que não sincroniza via OF por mais de 60 dias. Saldo divergente entre app e web. Suporte lento (V\* [S15]) | Fluxo "confirmar transação importada" antes de entrar no saldo |
| **Organizze** | App de controle | Manual (plano Manual). OF a partir do plano Conectado: até 3 contas/cartões, ou 10 no Plus (V [S13]) | Manual + regras (I) | "Limite de gastos" por categoria (V [S13]) | Relatórios (I) | R$ 39, 49 ou 79/mês; anual de R$ 29,90 a 69,90/mês. Teste de 7 dias (V [S13]) | Simplicidade, plano sem conexão bancária | Não achei fonte de reclamação nesta pesquisa | Separar o plano manual do conectado (no nosso caso, o modo manual é o padrão) |
| **Minhas Economias** | App de controle | Manual. A descrição cita conexão com contas e cartões via OF (V\* [S17]) | Manual (I) | Orçamento (I) | Gráficos básicos (I) | Grátis com compras no app (V\* [S17]) | Um estudo da Unicamp (2018) diz que tem menos funções, mas as essenciais (V\* [S17b]) | Usuários preferem lançamento manual e pedem somas por filtro (V\* [S17]) | Foco no essencial |
| **Meu Pluggy** | Carteira de dados OF (da Pluggy) | OF com consentimento no app do banco. Expõe os dados por **API, MCP e CLI** (V [S4]) | Básica, por categoria (V [S4]) | Não | Gastos por categoria, evolução de saldo (V [S4]) | Grátis para o titular. Até **5 conexões ativas**, sem SLA, sem categorização avançada (V [S3]) | Único caminho gratuito e legal para um indivíduo puxar os próprios dados por API | Para usá-lo com um app próprio é preciso conta no Dashboard da Pluggy, e a lista de conectores só pode ser editada durante o trial (V [S6]) | É a ponte para a sincronização na fase 2 |
| **Pierre** (CloudWalk) | Assistente financeiro com agentes de IA | OF em mais de 100 bancos; o app só lê os dados (V [S18]) | Automática. Um agente "corrige suas categorias e aprende com você" (V [S18]) | Alerta de limite de gastos. Metas não aparecem (V [S18]) | Relatórios personalizados, sem foco em gráficos (V [S18]) | Básico grátis (1 banco); Pro R$ 39/mês; Premium R$ 199/mês (V [S18]) | Detecta cobrança duplicada ou suspeita, avisa de contas a pagar | Um assinante relatou não ter gostado da análise (relato isolado, V\* [S18b]) | Alertas pontuais ("cobrança duplicada", "assinatura subiu") em vez de painel |
| **Kinvo** (BTG) | Consolidador de investimentos | Conexão com a B3 (ações, FIIs, ETFs, BDRs, Tesouro), com sincronização manual. BTG direto. OF (V\* [S19]) | n/a | Metas de investimento (V\* [S19]) | Rentabilidade, risco, cobertura do FGC (V\* [S19]) | Free até 10 ativos; Premium pago, valor não encontrado (V\* [S19]) | Consolida a B3 sem digitação | 98 reclamações no Reclame Aqui em 6 meses: B3 que não sincroniza, migração forçada, OF "só mostra de 2026" e por isso perde o histórico (V\* [S20]) | Importar a posição da B3, e não só as movimentações |
| **Gorila** | Consolidador de investimentos | Integração com a B3, lançamento manual, parceria por API com a Genial (V\* [S21]) | n/a | Não verificado | Carteira consolidada | Grátis até 3 portfólios; planos pagos voltados a profissionais (V\* [S21]) | Cálculo de renda fixa | Não verificado | Lançamento manual de renda fixa com cálculo automático |
| **Nubank** (app do banco) | Banco | Só os dados do próprio banco. Não junta cartões de outras instituições, mesmo conectadas via OF (V [S2]) | Automática no cartão, com tags próprias (V\* [S22]) | Não verificado | Gastos por categoria (V\* [S22]) | Grátis | Categoria já vem na transação | Não consolida outros bancos (V [S2]) | Tags além de categoria |
| **Itaú** (app do banco) | Banco | Só os dados do Itaú | "Controle de Gastos": categorização automática de conta e cartão, mais de 100 categorias para ajuste manual (V\* [S23]) | Limite mensal por categoria com alerta (V\* [S23]) | Gastos por categoria | Grátis | Conta e cartão juntos | Categorias que não batem com a compra (V\* [S23]) | Limite por categoria com alerta perto do teto |
| **Inter** (app do banco) | Banco | Só os dados do Inter | Não verificado nesta pesquisa | Não verificado | Não verificado | Grátis | — | — | — |
| **Guiabolso** (fechado) | Agregador e controle | Pedia a **senha do banco** e lia o internet banking (V\* [S12]) | Automática | Sim (I) | Sim | Grátis | Foi o primeiro grande agregador no Brasil | Disputa com o Bradesco sobre o uso de senhas: ação no TJSP e investigação no Cade, encerrada em 2020 com acordo de cerca de R$ 23,8 mi pago pelo banco (V\* [S12]). **Fechou em novembro de 2022**, após a compra pelo PicPay (2021) e a integração ao app do PicPay. Os dados podiam ser baixados em planilha (V\* [S11]) | Exportação final em planilha. O modelo de senha é exatamente o que não se deve repetir |

### 2.2 Global

| App | Tipo | Como os dados entram | Categorização | Orçamento / metas | Visualizações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|---|---|
| **YNAB** | Orçamento por envelope | Importação direta só em bancos de EUA, Canadá, Reino Unido e UE; fora disso, arquivo (V [S24]) | Regras por favorecido (I) | Envelope: "dar um trabalho a cada real" (V [S24]) | Relatórios de gasto e patrimônio (I) | US$ 14,99/mês ou US$ 109/ano; 34 dias grátis (V [S24]) | O método educa | Aumentos de preço sucessivos irritaram usuários antigos (V\* [S25], blog pessoal; valores exatos não confirmados) | A pergunta "para que serve este dinheiro?" |
| **Monarch Money** | Agregador e orçamento | Sincronização; o usuário escolhe o provedor (Plaid, MX ou Mastercard) quando um falha (V\* [S27]) | Automática + regras (I) | Orçamento por categoria ou grupo (V [S26]) | **Sankey de fluxo de caixa** compartilhável, com opção de esconder valores (V\* [S28]) | US$ 14,99/mês ou US$ 99,99/ano (V [S26]) | Sankey, flexibilidade de orçamento | Conexões que caem: incidentes recorrentes com MX e Plaid na página de status (V\* [S27]) | Sankey mensal; trocar de fonte quando uma falha |
| **Copilot Money** | Agregador (Apple) | Sincronização com bancos, corretoras e cripto (V [S29]) | IA aprende o padrão e marca cada transação (V [S29]) | Orçamento com rollover (V [S29]) | Fluxo de caixa, **gasto diário**, patrimônio, assinaturas (V [S29]) | US$ 95/ano; 1 mês grátis (V [S29]) | Visual caprichado, detecção de assinaturas | App de Mac lento com seleção múltipla; sincronização com AMEX quebrada por meses (V\* [S30]) | Gasto diário e lista de assinaturas |
| **Lunch Money** | Web app de orçamento | Sincronização, **CSV e PDF** (populares fora dos EUA) e API pública (V\* [S31]) | Regras (I) | Orçamento por categoria (I) | Relatórios | A partir de US$ 60/ano (V\* [S31]) | **Multimoeda** (V\* [S31]) e API aberta | Pedidos em aberto de upsert e delete na API (V\* [S31]) | Importação de CSV e PDF como caminho de primeira classe |
| **Tiller** | Planilha alimentada por banco | Feeds via Yodlee para Google Sheets ou Excel (V\* [S32]) | "AutoCat" (V [S32]) | Templates de planilha (V [S32]) | O que a planilha fizer | US$ 99/ano; 30 dias grátis (V [S32]) | O dado é do usuário, em planilha | Contas desconectando com frequência e bancos fora do ar por longos períodos (V\* [S32b]) | Os dados ficam acessíveis em planilha (no nosso caso, exportar para CSV/XLSX) |
| **Wallet** (BudgetBakers) | App de controle | Manual; sincronização com mais de 15 mil bancos no Premium (V\* [S33]) | Automática no Premium (V\* [S33]) | Orçamentos, metas (I) | Gráficos variados (I) | Preços em euro variam por loja (V\* [S33]); não achei preço em reais | Cobertura internacional | Cobertura brasileira não confirmada | — |
| **Emma** | Agregador (Reino Unido) | Open Banking do Reino Unido (V\* [S34]) | Automática; categorias próprias só no Pro (V\* [S34]) | Orçamento mensal no Plus (V\* [S34]) | Patrimônio no Pro, assinaturas (V\* [S34]) | Grátis (2 logins); Plus £ 4,99; Pro £ 9,99; Ultimate £ 14,99/mês (V\* [S34]) | Aponta assinaturas a cortar | Recursos que eram grátis passaram para o plano pago (V\* [S34]) | Sugestão de assinaturas a cancelar |
| **Spendee** | App de controle | Manual; sincronização bancária no Premium (V\* [S35]) | Manual + automática (I) | Orçamentos, carteiras compartilhadas (V\* [S35]) | Gráficos elogiados (V\* [S35]) | Não encontrado | Rapidez, design | "Sincronização quase nunca funciona", bancos não suportados (V\* [S35]) | Carteiras separadas (ex.: viagem) |

### 2.3 Self-hosted, open source e texto puro

| App | Tipo | Como os dados entram | Categorização | Orçamento / metas | Visualizações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|---|---|
| **Actual Budget** | Local-first, open source | QIF, OFX, QFX, CAMT.053, CSV; sync via GoCardless e SimpleFIN (V [S36]); **Pluggy para o Brasil**, experimental desde a 25.4.0 (V [S6][S7]) | Regras com estágios pre/default/post. **Cria regra sozinho** a partir da categoria mais comum do favorecido e pergunta antes de renomear (V [S36b]) | Envelope (V [S36]) | Relatórios customizáveis (I) | Grátis; hospedagem paga opcional (V [S36]) | Offline, criptografia ponta a ponta, sync próprio | Os tokens da Pluggy ficam no servidor, fora da criptografia ponta a ponta (V\* [S6]) | **Aprendizado de regras**, importador de arquivos, conector Pluggy |
| **Firefly III** | Self-hosted, AGPL | Data importer separado: CSV, GoCardless, SaltEdge (V\* [S37]) | Motor de regras (V [S37]) | Orçamentos, "piggy banks" para metas (V [S37]) | Relatórios de receitas e despesas (V [S37]) | Grátis | Contabilidade de dupla entrada, multimoeda, API REST | Curva de aprendizado (tipos de conta, ordem das regras); lançamento manual atrapalha o casamento com o importado (V\* [S37b]) | Tipos de conta (ativo, despesa, receita) que deixam transferência explícita |
| **Maybe Finance** (arquivado) | Self-hosted, AGPL | Docker; sincronização (I) | Automática (I) | Sim (I) | Patrimônio | — | — | **Repositório arquivado em 27/07/2025**, sem manutenção (V [S38]). Continua no fork comunitário "Sure" (V\* [S38b]) | Lição: produto de finanças pessoais é difícil de sustentar como negócio |
| **Beancount + Fava** | Texto puro, dupla entrada | Arquivo `.beancount`; importadores escritos pelo usuário (I) | Por importador e regras (I) | Plugins (I) | Interface web Fava (V [S39]): balanço, receitas e despesas (I) | Grátis | Dados auditáveis em texto, versionáveis em git | Exige escrever código de importação (I) | Dados em formato aberto que o usuário consegue ler |
| **hledger** | Texto puro, dupla entrada | `import` de CSV com arquivo `.rules` por banco (V [S40]) | Regras por CSV (V [S40]) | Periodic transactions (I) | `hledger web`, balanço, DRE diária (V [S40]) | Grátis | Regras de CSV declarativas, uma por banco | Curva de aprendizado (I) | **Um arquivo de regras por banco** para mapear colunas: o mesmo padrão serve para nossos importadores |

## 3. Importação no Brasil

### 3.1 Formatos de exportação por banco

A maior parte das fontes são guias de contabilidade, não páginas oficiais dos bancos, e vários são de 2020. Os nomes de menu mudam. Trate esta tabela como ponto de partida e confira cada banco quando for implementar.

| Banco | Conta corrente | Fatura do cartão | Limite de histórico | Confiança |
|---|---|---|---|---|
| **Nubank** | Pedido pelo app ("Pedir extrato" → "Exportar extrato"), chega por e-mail em **PDF, OFX e CSV** [S42] | Fatura fechada em PDF, enviada por e-mail como segunda via [S42b]. **Não achei CSV ou OFX da fatura** | Por mês | V\* (há fonte que diz que só vem PDF; conflito) |
| **Itaú** | Internet banking: extrato por período → "Salvar em outros formatos" → **OFX (Money 2000)** [S41] | Não verificado | **60 dias** segundo guias [S41] | V\* |
| **Bradesco** | "Saldos e Extratos" → "Salvar como arquivo" → **OFX** [S41] | Não verificado | 60 dias segundo um guia de 2020 [S41b] | V\* |
| **Banco do Brasil** | Extrato → exportar → **"Money 2000+ (ofx)"** [S41] | Não verificado | 60 dias, sem data na fonte | V\* |
| **Santander** | "Conta corrente" → "Extrato (Money)" → exportar **OFX** [S41] | Não verificado | 60 dias segundo guia de 2020 | V\* |
| **Inter** | "Conta Digital" → "Extrato" → exportar **OFX** (guia de 2020) [S41] | Não verificado | Não verificado | V\* |
| **C6** | Exportar extrato por e-mail, até **180 dias**, arquivo protegido por senha; formato não confirmado [S43] | **PDF** com senha, só depois do fechamento [S43] | 180 dias | V\* |
| **BTG** | Não encontrei instrução para pessoa física. Há API para empresas via ERP [S44b] | Não verificado | — | Não verificado |
| **XP** | Não encontrei instrução de OFX | Fatura do cartão XP visível **em planilha Excel** no app (matéria sem data) [S44] | — | V\* |

O que vem em cada formato (I, com base no padrão OFX e na prática):
- **OFX**: data, valor com sinal, descrição curta e um **FITID** (id único por transação) que ajuda muito a deduplicar. Não traz categoria. Bancos brasileiros às vezes geram OFX em SGML antigo (OFX 1.x) com encoding Latin-1, então o leitor precisa ser tolerante.
- **CSV**: colunas variam por banco. Às vezes já traz categoria (Nubank, I). Separador e formato de número em pt-BR (`1.234,56`).
- **PDF**: é o formato mais comum para a fatura. Traz parcelas, IOF, cotação do dólar e encargos, mas exige um leitor por banco e pode ter senha (C6 [S43]).
- **XLSX**: raro em bancos; comum na B3 [S46].

### 3.2 Fatura do cartão: o que o modelo precisa entender

| Situação | Como costuma aparecer | Tratamento recomendado |
|---|---|---|
| **Parcelamento** ("3/10") | Linha com sufixo tipo `PARC 03/10` ou "3 de 10" (I). Os bancos são inconsistentes: uns lançam todas as parcelas de uma vez, outros mês a mês, outros só a parcela atual. A Pluggy documenta essa variação (V\* [S48]) | Criar uma **compra parcelada** (valor total, nº de parcelas) e ligar cada parcela a ela. Projetar parcelas futuras como compromisso nas próximas faturas. Na Pluggy, os campos `installmentNumber` e `totalInstallments` existem para Itaú, Caixa, Santander e Bradesco (V\* [S48]). O Securo, app open source, usa esses campos para mostrar um selo "3/12" em cada compra (V\* [S49]) |
| **Estorno** | Linha com valor negativo (crédito) na fatura, às vezes em outra fatura que não a da compra (I) | Ligar à compra original quando a descrição bater; contar como redução do gasto na categoria, e não como receita |
| **IOF** | Linha separada de IOF sobre compra internacional (I). Alíquota de **3,5%** desde o Decreto 12.466/2025, mantida pelo STF depois de disputa com o Congresso (V\* [S45]) | Categoria própria (ex.: "Taxas › IOF") ou anexar à compra internacional |
| **Compra em dólar** | Valor em moeda estrangeira, cotação e valor em reais na fatura (I) | Guardar valor original, moeda e valor em BRL. Usar o valor em BRL da fatura como verdade |
| **Anuidade** | Linha recorrente, às vezes parcelada (I) | Detectar como recorrente/assinatura |
| **Pagamento da fatura** | Débito na conta corrente ("Pagamento de fatura") e crédito na fatura ("Pagamento recebido") (I) | **Transferência** entre conta corrente e cartão, nunca gasto nem receita. É o erro clássico de dupla contagem |
| **Transações recentes sem fatura** | Na API da Pluggy, transações dos últimos 7 dias chegam como `PENDING`, sem `billId` (V\* [S48]) | Marcar como pendentes e reconciliar quando a fatura fechar (ids podem mudar, ver 4.2) |

### 3.3 Open Finance Brasil para pessoa física

**Pergunta: uma pessoa física pode acessar os próprios dados via Open Finance sem ser instituição autorizada?**

**Resposta: não diretamente. Depende de intermediário, e com intermediário, sim.**

- **Não, direto.** A Resolução Conjunta nº 1/2020 diz que o Open Finance é implementado por "instituições financeiras, instituições de pagamento e demais instituições autorizadas a funcionar pelo Banco Central do Brasil" (art. 1º). Define a instituição receptora de dados como "instituição participante" (art. 2º, IV) e o cliente como pessoa que *não* é uma dessas instituições (art. 2º, II) (V [S1]). Um artigo acadêmico de 2025 resume assim: "A obtenção dos dados por meio do Open Finance é limitada a instituições financeiras, portanto pessoas físicas [...] não têm acesso aos dados" (V [S2]).
- **Sim, por intermediário.** Agregadores autorizados recebem os dados e repassam ao titular. O **Meu Pluggy** é gratuito e permite ver as contas, cartões, transações e empréstimos conectados, exportar para planilha e acessar por API, MCP e CLI (V [S4][S5]). A página de preços da Pluggy descreve o "conector MeuPluggy" como "um proxy gratuito que acessa os dados que o usuário já conectou no Meu Pluggy", limitado a **5 conexões ativas por titular, sem SLA, sem Pix, sem categorização avançada e sem KYC**, e não pensado para construir produto para terceiros (V [S3]).
- **Como funciona na prática** (V [S5][S2]): (1) cadastro em meu.pluggy.ai e consentimento no app do banco, uma vez por banco; (2) conta no Dashboard da Pluggy; (3) adicionar o conector MeuPluggy; (4) criar uma aplicação para obter `client_id` e `client_secret`; (5) vincular o Meu Pluggy via OAuth; (6) chamar a API. Os dados são atualizados uma vez por dia (V [S5]).
- **Ressalvas:**
  - O trial do Dashboard dura 15 dias. Depois disso a conexão continua, mas a lista de conectores **não pode mais ser editada**. Configure tudo de uma vez (V [S6]).
  - A Pluggy pode apagar uma transação e recriá-la com outro id quando o banco altera a descrição. Um projeto acadêmico teve duplicatas por isso e passou a recarregar tudo a cada extração (V [S2]).
  - O escopo regulatório garante pelo menos **12 meses** de histórico de transações (art. 5º, §5º, II, V [S1]). Histórico mais antigo depende de arquivo. Um usuário da Kinvo reclamou que o OF "só mostra de 2026" (V\* [S20]).
  - Desde a Resolução Conjunta nº 7/2023, o consentimento deixou de ter teto de 12 meses e vale pelo prazo "compatível com as finalidades" (V [S1]).
  - **Risco regulatório:** em março de 2026 o BC apresentou uma proposta para regular o repasse de dados do Open Finance a empresas fora do ambiente regulado, com consentimento "1x1x1" por parceiro. A aprovação era esperada entre abril e maio de 2026 (V [S9]). **Não verifiquei se foi aprovada nem se afeta o Meu Pluggy.** Inferido: um repasse para o próprio titular, sem parceiro comercial, parece fora do alvo, mas isso precisa ser conferido antes da fase 2.

**Agregadores pagos (para comparação; nenhum serve para uso pessoal):**

| Agregador | Plano / preço | Uso pessoal? | Fonte |
|---|---|---|---|
| Pluggy | Dados a partir de R$ 2.500/mês (500 conexões), Pagamentos a partir de R$ 500/mês, 15 dias de teste sem cartão | Só via Meu Pluggy (grátis, 5 conexões) | V [S3] |
| Belvo | Sem preço público. Um desenvolvedor relata cerca de R$ 6 mil/mês | Não (I) | V\* [S8] (relato, não verificado) |
| TecnoSpeed | Relato de R$ 1.500 de entrada + R$ 540/mês | Não (I) | V\* [S8] (relato) |
| Klavi | B2B, foco em crédito; sem preço público | Não | V\* [S51] |

### 3.4 E-mails de notificação (Gmail) como fonte alternativa

- **Para quê:** alertas de compra no cartão chegam quase em tempo real, antes da fatura. Servem para mostrar "gasto de hoje" e conferir a fatura depois (I). Também dá para pegar o PDF da fatura que os bancos mandam por e-mail (Nubank e C6 mandam por e-mail [S42b][S43]).
- **Limite técnico:** os escopos de leitura do Gmail são "restritos". Se os dados forem guardados ou transmitidos por servidor, o Google exige uma avaliação de segurança anual (V\* [S47]). Apps não verificados com **menos de 100 usuários** não sofrem as restrições (V\* [S47b]). Inferido: para um app local de um usuário só, com OAuth em modo de teste e o próprio Felipe como usuário de teste, isso é viável. O token expira periodicamente nesse modo (I), o que pede um fluxo de reautorização fácil.
- **Fragilidade:** o formato do e-mail muda sem aviso e cada banco tem o seu (I). Use apenas como fonte complementar, nunca como fonte de verdade.
- O R2 (rotina e agenda) também vai tratar do Gmail. Vale compartilhar a mesma autorização.

### 3.5 Investimentos

- **B3 Área do Investidor:** traz posição, extratos de bolsa, balcão e Tesouro Direto, histórico de negociações e movimentações (V\* [S46]). Gera arquivos em **PDF e Excel**, com histórico desde novembro de 2019 (V\* [S46b]). É o melhor arquivo para importar posição e movimentações de renda variável e Tesouro.
- **APIs da B3:** só para bancos, corretoras e fintechs aprovados pela B3, com consentimento do investidor dado na área logada (V\* [S46c]). Pessoa física não usa direto.
- **Fora da B3** (renda fixa privada, previdência, fundos): depende de Open Finance ou de lançamento manual (V\* [S19]).
- **Consolidadores** (Kinvo, Gorila): a conexão com a B3 quebra com frequência (V\* [S20]). Inferido: para o Tomorrow Path, basta **saldo por conta de investimento** importado do Excel da B3 e atualizado à mão para o resto. Rentabilidade detalhada fica com esses apps.

### 3.6 O que é proibido ou arriscado

| Prática | Por quê | Fonte |
|---|---|---|
| **Scraping de internet banking** com a senha do usuário | Foi o modelo do Guiabolso e terminou em disputa judicial e no Cade com o Bradesco. Bancos podem bloquear e mudam a página sem aviso. Viola os termos de uso dos bancos (I). Hoje existe alternativa regulada | V\* [S12] |
| **Guardar senha ou token do banco** | Vazamento = acesso à conta. Mesmo o Actual alerta que os tokens da Pluggy ficam no servidor fora da criptografia ponta a ponta | V\* [S6] |
| **Senha do PDF da fatura** (ex.: CPF, dígitos do cartão no C6) | Não guardar; pedir na hora ou usar o cofre de credenciais do sistema operacional | V\* [S43] para a senha; o resto é I |
| **Enviar transações a um LLM remoto sem consentimento** | Dados financeiros são pessoais; a LGPD exige base legal e finalidade (I) | I |
| **Repassar dados a terceiros** | O conector MeuPluggy não é para produto de terceiros | V [S3] |

## 4. Categorização e conciliação

### 4.1 Categorização

| Camada | Como funciona | Exemplo de quem faz | Privacidade |
|---|---|---|---|
| 1. Categoria do banco | Usar a categoria que vem no CSV ou na API (Nubank e Itaú categorizam [S22][S23]; o Meu Pluggy tem categorias [S4]) | Bancos | Local |
| 2. Regras explícitas | "Descrição contém UBER → Transporte". Condições por texto, regex, valor, conta | Actual, Firefly III, hledger (V [S36b][S37][S40]) | Local |
| 3. Aprendizado com correções | Quando o usuário corrige, criar ou atualizar uma regra para o favorecido (categoria mais frequente). Perguntar antes de renomear | **Actual** (V [S36b]); Pierre "aprende com você" (V [S18]); Copilot (V [S29]) | Local |
| 4. LLM local (opcional) | Sugerir a categoria só para o que nenhuma regra pegou; o usuário confirma e a confirmação vira regra (I) | — | Local; custo de CPU/GPU |
| 5. LLM remoto | Mesmo papel do 4, com melhor qualidade | Pierre, Copilot (I quanto ao provedor) | **Os dados saem da máquina.** Só com opt-in explícito, mandando descrição e valor, nunca nome ou conta (I) |

Recomendação: camadas 1 a 3 no MVP. A camada 4 depois. A 5 só como opção desligada por padrão. Normalize a descrição antes de aplicar regras (maiúsculas, remover "PARC 03/10", datas e códigos de terminal; I).

### 4.2 Duplicatas e conciliação

- **Mesma transação importada duas vezes** (dois OFX que se sobrepõem): use o FITID do OFX quando houver. Senão, uma chave com conta + data + valor + descrição normalizada, com tolerância de ±1 a 3 dias na data (I).
- **Ids instáveis na Pluggy:** a transação pode ser recriada com novo id quando o banco muda a descrição (V [S2]). Aplique a mesma chave de conteúdo também nos dados vindos da API.
- **Extrato da conta × fatura:** o débito "Pagamento de fatura" na conta e o crédito "Pagamento recebido" na fatura são o mesmo evento. Concilie como **uma transferência** e não conte nenhum dos dois como gasto (I). Os gastos reais são as linhas da fatura.
- **Alerta de e-mail × fatura:** a compra do alerta vira "pendente" e é casada com a linha da fatura quando ela chegar. Diferenças de valor acontecem em compras em dólar (I).
- **Lançamento manual × importado:** o Firefly III avisa que transação lançada à mão atrapalha o casamento com a importada (V\* [S37b]). Sugira o casamento e deixe o usuário confirmar.

### 4.3 Transferências entre contas próprias

- Pix ou TED entre contas do Felipe aparece como saída num banco e entrada no outro (I). Detecte pelo par: mesmo valor, sinal oposto, datas próximas, contas próprias. Sugira e deixe o usuário confirmar.
- Aplicação e resgate em investimento são transferências, não gasto (I).
- O Firefly III resolve isso com tipos de conta (ativo, despesa, receita) (V\* [S37b]). Para nós basta marcar a conta como "própria" e ter o tipo de transação "transferência" (I).

## 5. Modelo de dados mínimo

Sem SQL. "Importação" é a única entidade fora da lista do brief. Entra porque permite desfazer um arquivo importado errado e evita reimportar o mesmo arquivo.

| Entidade | Campos principais | Observação |
|---|---|---|
| **Conta** | nome, instituição, tipo (corrente, poupança, cartão, investimento, dinheiro), moeda, própria? | Cartão é uma conta com dia de fechamento e de vencimento |
| **Transação** | conta, data, valor (com sinal), descrição original, descrição normalizada, categoria, status (pendente, confirmada), origem (OFX, CSV, PDF, API, e-mail, manual), id externo, chave de deduplicação, moeda e valor originais | A descrição original nunca é alterada |
| **Transferência** | transação de saída, transação de entrada | Inclui o pagamento de fatura e o par Pix entre contas próprias |
| **Fatura** | conta cartão, competência (mês), fechamento, vencimento, total, status (aberta, fechada, paga) | Transações do cartão apontam para a fatura |
| **Compra parcelada / Parcela** | valor total, nº de parcelas, primeira data; cada parcela = transação com nº "k de n" | Gera os compromissos futuros |
| **Categoria** | nome, pai (hierarquia de 2 níveis), tipo (gasto, receita) | Hierarquia curta |
| **Regra** | condições (texto, regex, valor, conta), ações (categoria, renomear), ordem, criada automaticamente? | Inspirada no Actual |
| **Orçamento** | categoria, mês, valor planejado | Começar por limite por categoria; envelope completo é opcional |
| **Meta** | nome, valor-alvo, prazo, conta ou reserva ligada, progresso | Liga com os objetivos de vida (R3) |
| **Importação** | arquivo, hash, data, conta, nº de transações | Permite desfazer e evita reimportar |

## 6. Visualizações que funcionam

Regra dos apps irmãos: "um lugar, não um dashboard". Proponho poucas visões, cada uma respondendo a uma pergunta.

| Visualização | Pergunta que responde | Quem faz bem | Prioridade para nós |
|---|---|---|---|
| **Fluxo de caixa mensal** (entradas × saídas × saldo do mês) | "Sobrou ou faltou?" | Copilot (V [S29]), Firefly III (V [S37]), Mobills (V [S14]) | MVP |
| **Gasto por categoria vs. limite** | "Onde estourei?" | Itaú Controle de Gastos (V\* [S23]), Organizze (V [S13]) | MVP |
| **Fatura atual + compromissos futuros de parcelas** | "Quanto do mês que vem já está gasto?" | Não achei app que destaque isso (I). É específico do Brasil | MVP (diferencial) |
| **Assinaturas e recorrentes** | "O que eu pago todo mês sem perceber?" | Copilot (V [S29]), Emma (V\* [S34]), Pierre com alertas (V [S18]) | Depois |
| **Calendário de gastos** (gasto por dia) | "Em que dias eu gasto?" | Copilot com "daily spending" (V [S29]) | Depois |
| **Sankey de entradas e saídas** | "Para onde vai cada real que entra?" | Monarch (V\* [S28]), PocketSmith (V\* [S50]) | Depois (bonito, mas mensal e pouco acionável) |
| **Orçamento por envelope** | "Quanto ainda posso gastar nesta categoria?" | YNAB (V [S24]), Actual (V [S36]) | Depois, opcional |
| **Evolução de patrimônio** | "Estou ficando mais rico?" | Copilot (V [S29]), Emma Pro (V\* [S34]), Kinvo para investimentos (V\* [S19]) | Depois, quando houver saldos de investimento |

## 7. Recomendação

### MVP

| Item | Motivo |
|---|---|
| Importação de **OFX** (conta corrente) com deduplicação por FITID + chave de conteúdo | É o formato que todos os bancos grandes exportam [S41]. O FITID resolve a maior parte das duplicatas |
| Importação de **CSV** com mapeamento por banco (um "perfil" por banco, como o `.rules` do hledger) | Nubank exporta CSV [S42]; planilhas antigas do Felipe também entram assim. O padrão do hledger é simples e testável [S40] |
| **Leitor de PDF de fatura** só para os 1 ou 2 cartões que o Felipe usa, com pré-visualização antes de gravar | A fatura quase só existe em PDF [S42b][S43] e é o pedido central do projeto. Um leitor genérico de PDF é caro e frágil; um por banco é viável (I) |
| Fatura, parcela e pagamento de fatura como **transferência** no modelo | É o erro mais comum. Sem isso o fluxo de caixa mente (I) |
| Conciliação de transferências entre contas próprias (sugerida, confirmada pelo usuário) | Evita gasto e receita falsos (I) |
| Regras + aprendizado com correções (estilo Actual) | Determinístico, local, explicável [S36b] |
| Limite por categoria, fluxo mensal, fatura + parcelas futuras | São as três perguntas que o usuário faz todo mês |
| Desfazer importação e exportar tudo para CSV/XLSX | Os dados são do usuário. Lição do Guiabolso (exportação final) [S11] e do Tiller [S32] |

### Depois

| Item | Motivo |
|---|---|
| **Sincronização via Meu Pluggy** (conector MeuPluggy, até 5 conexões) | Grátis, legal e já usada pelo Actual [S3][S6]. Fica fora do MVP por três motivos: trial que trava a configuração [S6], ids instáveis [S2] e a regra do BC ainda em aberto [S9]. Guardar o `client_secret` no cofre do Windows (I) |
| Excel da B3 (posição e movimentações) | Cobre ações, FIIs e Tesouro sem API [S46b] |
| Alertas de compra pelo Gmail | Dá o "gasto de hoje" antes da fatura; viável para um usuário só [S47b]. Divide a autorização com o R2 |
| LLM **local** para sugerir categoria só do que sobrou sem regra | Melhora a cobertura sem tirar dados da máquina (I) |
| Assinaturas, calendário de gastos, sankey, patrimônio | Úteis, mas só depois de ter alguns meses de dados limpos |
| Metas financeiras ligadas aos objetivos de vida | Integração com o R3 |
| Leitores de PDF para outros bancos | Só se o Felipe trocar de banco ou adicionar cartões |

### Nunca

| Item | Motivo |
|---|---|
| Scraping de internet banking ou guardar senha de banco | Arriscado, frágil e superado pelo Open Finance [S12] |
| Contratar agregador pago (Pluggy Dados, Belvo etc.) | R$ 2.500/mês ou mais para um usuário [S3][S8] |
| Mandar transações a um LLM remoto por padrão | Privacidade; o ganho não justifica (I). No máximo opt-in por lote, sem dados identificáveis |
| Recomendação de investimento, cálculo de IR, rentabilidade detalhada | Fora do escopo; Kinvo e Gorila já fazem e mesmo assim quebram com frequência [S20] |
| Painel cheio de gráficos | Contraria a regra-mãe dos apps irmãos ("um lugar, não um dashboard") |
| Ser a fonte de verdade contábil (dupla entrada completa) | Firefly e Beancount mostram que isso aumenta muito a curva de aprendizado [S37b]. Um modelo simples com transferências explícitas basta (I) |

## 8. Fontes

Todas acessadas em **2026-10-24**. "Lida" = página aberta e lida; "trecho" = só o trecho da busca.

| Código | Fonte | URL | Como |
|---|---|---|---|
| S1 | BCB — Resolução Conjunta nº 1/2020 (texto consolidado, v5) | https://normativos.bcb.gov.br/Lists/Normativos/Attachments/51028/Res_Conj_0001_v5_L.pdf | lida |
| S2 | Barros, L. M.; Ribeiro, H. G. "Integração de Dados com Open Finance para Gestão Financeira Pessoal" (UCS, ERBD/SBC) | https://sol.sbc.org.br/index.php/erbd/article/download/35411/35200/ | lida |
| S3 | Pluggy — Preços | https://www.pluggy.ai/precos | lida |
| S4 | Meu Pluggy | https://meu.pluggy.ai | lida |
| S5 | GitHub pluggyai/meu-pluggy (README) | https://github.com/pluggyai/meu-pluggy | lida |
| S6 | Actual Budget — Pluggy.ai bank sync | https://actualbudget.org/docs/advanced/bank-sync/pluggyai | lida |
| S7 | Actual Budget — Release 25.4.0 | https://actualbudget.com/blog/release-25.4.0 | trecho |
| S8 | TabNews — "não consigo pagar o open finance: Pluggy R$ 2,5k/mês, Belvo R$ 6k/mês, TecnoSpeed..." | https://www.tabnews.com.br/GuilhermeVieira/estou-desenvolvendo-um-app-de-financas-pessoais-e-nao-consigo-pagar-o-open-finance-pluggy-r2-5k-mes-belvo-r6k-mes-tecnospeed-r1-5k-de-entrada-r540 | lida |
| S9 | Finsiders Brasil — BC propõe regras para parcerias no Open Finance (19/03/2026, atualizado em 17/04/2026) | https://finsidersbrasil.com.br/?p=363002 | lida |
| S10 | Mobile Time — BC tira renovação a cada 12 meses | https://www.mobiletime.com.br/noticias/26/10/2023/bc-tira-barreira-de-renovacao-de-opt-in-a-cada-12-meses-no-open-finance/ | trecho |
| S11 | Money Times — Guiabolso será extinto em novembro | https://www.moneytimes.com.br/apos-integracao-com-picpay-app-do-guiabolso-sera-extinto-em-novembro/ | trecho |
| S11b | Startups — Guiabolso será encerrado em novembro | https://startups.com.br/negocios/guiabolso-comprado-pelo-picpay-sera-encerrado-em-novembro/ | trecho |
| S12 | Forbes Brasil — Bradesco faz acordo com Cade em caso envolvendo Guiabolso (2020) | https://forbes.com.br/forbes-money/2020/10/bradesco-faz-acordo-com-cade-em-caso-envolvendo-guiabolso/ | trecho |
| S12b | Parecer da Seprac/Fazenda (amicus curiae) na ação Bradesco × Guiabolso | https://www.conjur.com.br/wp-content/uploads/2023/09/fazenda-amicus-curiae-acao-bradesco.pdf | trecho |
| S13 | Organizze — Planos | https://www.organizze.com.br/planos | lida |
| S14 | Mobills — Planos | https://www.mobills.com.br/planos/ | lida |
| S15 | Reclame Aqui — Mobills: sincronização após ativar Open Finance | https://www.reclameaqui.com.br/mobills-educacao-financeira/problemas-de-sincronizacao-e-funcionalidades-apos-ativacao-do-open-finance-na-conta-premium-mobills_ZUZD-DDnkifO6ofj/ | trecho |
| S15b | Reclame Aqui — Mobills: divergência de saldo | https://www.reclameaqui.com.br/mobills-educacao-financeira/divergencia-de-saldo-no-aplicativo-mobills-e-falhas-no-suporte_8ec0Z9Jb38txg9Me/ | trecho |
| S16 | Belvo — caso Mobills | https://belvo.com/customer-stories/mobills/ | trecho |
| S17 | App Store — Minhas Economias | https://apps.apple.com/br/app/minhas-economias/id520869873 | trecho |
| S17b | Unicamp — relatório técnico PFG-18-34 (2018) | https://www.ic.unicamp.br/~reltech/PFG/2018/PFG-18-34.pdf | trecho |
| S18 | Pierre — página oficial | https://lp.pierre.finance/ | lida |
| S18b | TabNews — relato de assinante do Pierre | https://www.tabnews.com.br/andremaia/88d0f5db-0d0b-4f03-9f4f-36f39fd63dff | trecho |
| S19 | B3 Bora Investir — 4 apps que consolidam a carteira | https://borainvestir.b3.com.br/objetivos-financeiros/investir-melhor/organize-seus-investimentos-4-apps-que-consolidam-sua-carteira/ | trecho |
| S19b | Renova Invest — análise do Kinvo (2026) | https://renovainvest.com.br/?p=19889 | trecho |
| S20 | Reclame Aqui — Kinvo (lista de reclamações) | https://www.reclameaqui.com.br/empresa/kinvo/lista-reclamacoes/ | trecho |
| S21 | Investidor10 — ferramentas de controle de investimento (2026) | https://investidor10.com.br/amp/conteudo/ferramentas-controle-de-investimento/ | trecho |
| S22 | Blog Nubank — categorização e tags no cartão | https://blog.nubank.com.br/resolucoes-2020-como-usar-o-nubank-a-seu-favor | trecho |
| S23 | Tecnoblog — Itaú estreia Controle de Gastos | https://tecnoblog.net/noticias/itau-super-app-estreia-controle-de-gastos/ | trecho |
| S23b | Blog Itaú — controle de gastos no app | https://blog.itau.com.br/artigos/como-fazer-um-controle-de-gastos-no-app-itau | trecho |
| S24 | YNAB — Pricing | https://www.ynab.com/pricing | lida |
| S25 | Blog pessoal — "It's time to cancel YNAB" | https://tiny.write.as/ridwans/its-time-to-cancel-ynab | trecho |
| S26 | Monarch — Pricing | https://www.monarch.com/pricing | lida |
| S27 | Monarch — status (incidente MX) | https://status.monarch.com/clxoq6aad1546beobo70etjp7 | trecho |
| S27b | Monarch — Guide to Connecting Your Accounts | https://help.monarch.com/hc/en-us/articles/360048393352 | trecho |
| S28 | Monarch — Cash Flow Sankey | https://www.monarchmoney.com/visualize-your-cash-flow-like-never-before | trecho |
| S29 | Copilot Money — Pricing | https://copilot.money/pricing | lida |
| S30 | The Penny Hoarder — Copilot Money review | https://www.thepennyhoarder.com/budgeting/budgeting-copilot-money-review/ | trecho |
| S31 | Lunch Money — site e base de conhecimento (multimoeda) | https://lunchmoney.app/ · https://support.lunchmoney.app/settings/multicurrency | trecho |
| S32 | Tiller — Pricing | https://tiller.com/pricing/ | lida |
| S32b | Tiller Community — contas que desconectam / problemas de feed | https://community.tiller.com/t/connected-accounts-why-do-they-disconnect-so-often/15638 · https://community.tiller.com/t/known-data-feed-issues-workarounds/3169 | trecho |
| S33 | BudgetBakers — Wallet | https://budgetbakers.com/en/products/wallet/ | trecho |
| S34 | NimbleFins — Emma, YNAB, Snoop (planos) e Which? | https://www.nimblefins.co.uk/Budgeting-apps-review-emma-YNAB-snoop · https://www.which.co.uk/money/money-saving-tips/budgeting/open-banking-budgeting-and-saving-apps-aLl3e0g9I7Ft | trecho |
| S35 | Capterra — Spendee reviews | https://www.capterra.com/p/238829/Spendee/reviews/ | trecho |
| S36 | Actual Budget — site | https://actualbudget.org/ | lida |
| S36b | Actual Budget — Rules | https://actualbudget.org/docs/budgeting/rules/ | lida |
| S37 | Firefly III — GitHub | https://github.com/firefly-iii/firefly-iii | lida |
| S37b | Firefly III data importer (docs) e comparação Firefly × Actual (beancount.io, 2026) | https://docs.firefly-iii.org/explanation/data-importer/introduction/ · https://beancount.io/blog/2026/07/26/firefly-iii-vs-actual-budget-self-hosted-open-source-budgeting-guide | trecho |
| S38 | GitHub maybe-finance/maybe (arquivado) | https://github.com/maybe-finance/maybe | lida |
| S38b | GitHub we-promise/sure (fork) | https://github.com/we-promise/sure | trecho |
| S39 | Fava | https://beancount.github.io/fava/ | lida |
| S40 | hledger | https://hledger.org/ | lida |
| S41 | Meu Contador Online — exportar OFX (Itaú, Bradesco, BB, Santander, Inter) | https://www.meucontadoronline.com.br/blog/como-exportar-o-extrato-do-itau-em-arquivo-ofx/ (e páginas equivalentes por banco) | trecho |
| S41b | Facilite — exportar OFX dos principais bancos (2020) | https://www.facilite.co/como-exportar-arquivo-ofx-dos-principais-bancos | lida |
| S42 | Tecnoblog — extrato da conta Nubank no app | https://tecnoblog.net/responde/como-tirar-o-extrato-da-conta-nubank-no-aplicativo/ | trecho |
| S42b | Tecnoblog — PDF da fatura do Nubank | https://tecnoblog.net/responde/como-obter-uma-versao-impressa-da-fatura-do-cartao-nubank/ | trecho |
| S43 | Blog C6 — extrato por e-mail e fatura em PDF (página bloqueou a leitura direta, 403) | https://www.c6bank.com.br/blog/como-receber-o-extrato-da-sua-conta-do-c6-bank-por-e-mail · https://www.c6bank.com.br/blog/como-receber-a-fatura-do-meu-cartao-do-c6-bank-em-pdf | trecho |
| S44 | Seu Crédito Digital — fatura do cartão XP em Excel | https://seucreditodigital.com.br/nova-funcao-do-cartao-de-credito-xp-funciona-pelo-excel/ | trecho |
| S44b | Omie — integração BTG via API | https://ajuda.omie.com.br/pt-BR/articles/11660172-configurando-a-integracao-com-o-banco-btg-pactual-extrato-via-api | trecho |
| S45 | Decreto 12.466/2025 (IOF) e notícia do CRCSP sobre o STF | https://www2.camara.leg.br/legin/fed/decret/2025/decreto-12466-22-maio-2025-797486-normaatualizada-pe.pdf · https://online.crcsp.org.br/portal/noticias/noticia.asp?c=9414 | trecho |
| S46 | B3 — Área do Investidor | https://b3.com.br/pt_br/produtos-e-servicos/central-depositaria/canal-com-investidores/area-do-investidor/ | trecho |
| S46b | O Especialista (Safra) — ferramenta da B3 | https://oespecialista.safra.com.br/ferramenta-da-b3-ajuda-no-controle-dos-investimentos/ | trecho |
| S46c | B3 — Integrações da Área do Investidor (APIs) | https://b3.com.br/pt_br/produtos-e-servicos/central-depositaria/canal-com-investidores/integracoes-da-area-do-investidor-apis/ | trecho |
| S47 | Google — Gmail API scopes | https://developers.google.com/workspace/gmail/api/auth/scopes | trecho |
| S47b | Google Workspace Admin — apps não verificados e Gmail | https://support.google.com/a/answer/9352843 | trecho |
| S48 | Pluggy docs — Credit Card Bills e cobertura de cartões | https://docs.pluggy.ai/docs/credit-card-bills · https://docs.pluggy.ai/docs/credit-cards-coverage | trecho |
| S49 | Securo v0.8.0 (open source, badges de parcela via Pluggy) | https://newreleases.io/project/github/securo-finance/securo/release/v0.8.0 | trecho |
| S50 | PocketSmith — Category Sankey widget | https://learn.pocketsmith.com/article/1482-widgets-the-category-sankey-widget | trecho |
| S51 | Finsiders — Klavi mira grandes instituições | https://finsidersbrasil.com.br/reportagem-exclusiva-fintechs/klavi-dobra-base-de-clientes-e-agora-mira-grandes-instituicoes-financeiras | trecho |

### Não verificado nesta pesquisa

- Preço do Kinvo Premium e dos planos pagos da Gorila.
- Categorização no app do Inter.
- Exportação da fatura do Nubank, Itaú, Bradesco, BB e Santander em CSV ou OFX. Não achei; o PDF é o caminho confirmado só para Nubank e C6.
- Se a regra do BC sobre parcerias (S9) foi aprovada e se afeta o Meu Pluggy.
- Reclamações sobre Organizze, Gorila, Wallet, Lunch Money, Actual, Beancount e hledger.
- Preço atual da Belvo (só há relato de terceiros).
