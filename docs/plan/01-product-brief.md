# 01 — Brief de produto: TomorrowPath

Nome do produto: **TomorrowPath** (decisão do dono; ver `docs/brand/01-decisao-de-direcao.md`). Repositório:
`tomorrow-path`. Base: brainstorm (`docs/brainstorm/00-sessao.md`), síntese da pesquisa
(`docs/research/05-sintese.md`) e integração com as salas (`02-integracao-com-as-salas.md`).

**Atualizado em 26/10/2026 (iteração 7)** com o corte decidido pelo dono: investimentos (F-50 a F-52),
calendário com o ciclo da fatura (F-55) e Ajustes (F-54) no MVP 1; céu vivo (F-53) no MVP 2; OKX por
API, DriveWealth, cotações dos EUA, sono da pulseira e revisão agendada (F-60 a F-63, F-46) na V1.
Decisões de origem em `06-decisoes-pendentes.md`. O plano de execução está em
`05-plano-de-implementacao.md`.

## Visão

O caminho que liga tudo ao amanhã. O dinheiro que entra e sai, o tempo que sobra, as metas em
andamento e o que está acontecendo nas salas (o que estou lendo, o que estou jogando) aparecem
num lugar só, no dia, no mês e no ano. O TomorrowPath não substitui as salas nem o Google
Calendar: ele junta o que importa para decidir o próximo passo e mostra se o plano cabe na vida
real.

Uma frase: **ver o caminho até o amanhã e decidir o próximo passo.** Frase de marca: **"Trace your path."** (escolha do dono, 25/10/2026; em inglês, como o nome, e só junto do logotipo; ver `docs/brand/01-plataforma-de-marca.md` §5)

## Para quem e para quê

Uma pessoa, no Rio de Janeiro, que já organiza livros e jogos em apps próprios e quer o mesmo
cuidado com dinheiro e tempo. Trabalha num desktop com Windows 11 e usa um celular Android; a agenda
de trabalho vive no Google; paga quase tudo no cartão do Nubank. Tem conta no Inter, no Banco do
Brasil e no Nubank, e investe em ações, Tesouro e CDBs (B3), cripto na OKX e ações americanas pelo
Inter.

| Quando… | quero… | para… |
|---|---|---|
| a fatura fecha | revisar o mês em até 10 minutos depois que as regras aprendem (15 no primeiro mês): o que é parcela antiga, o que é novo, onde passei do limite | o mês não ser surpresa |
| começo o dia | ver reuniões, tarefas e quanto tempo livre sobra de verdade | não prometer mais do que cabe |
| termino o dia | fechar o que ficou aberto e marcar hábitos | dormir sem lista na cabeça |
| chega domingo | revisar a semana em 15 minutos (ou 5, se a semana apertou) | ajustar cedo |
| defino uma meta | saber quanto ela custa em horas e em reais | fazer planos que cabem |
| importo o relatório da B3 ou os arquivos da OKX | ver quanto tenho, onde está e quanto guardei, com a data de cada número | saber se a reserva está chegando, sem olhar cotação todo dia |
| chega dezembro | ver o ano inteiro num almanaque | ter memória e orgulho do ano |

Trabalhos emocionais: controle sem ansiedade, permissão para o hobby (sobra tempo e dinheiro),
memória.

## Princípios

1. **Rituais, não módulos.** Toda tela pertence a um momento: Hoje, Semana, Mês, Ano. Dinheiro,
   Tempo, Metas e Salas são as áreas que alimentam os rituais.
2. **Importar > digitar.** Extratos e faturas entram por arquivo, agenda e salas são lidas
   sozinhas; digitar é exceção.
3. **Os dados são do usuário.** SQLite local, exportação completa, nenhuma nuvem obrigatória.
   No MVP, integrações externas só leem, com o mínimo de escopo (a F-42, na V1, escreve numa
   agenda própria do TomorrowPath). Tokens e chaves (Google, OKX, Tiingo) ficam no cofre do Windows.
4. **Sem culpa.** Nada de streak que zera, placar vermelho ou cobrança. Margem embutida, pausar e
   desistir são estados válidos, e a volta depois de dias sem abrir é gentil.
5. **Uma meta tem custo.** Toda meta pode dizer quantas horas e quantos reais pede, e o TomorrowPath
   mostra se cabe.
6. **Hub, não suíte.** O que tem dono fica com o dono (salas, Google). O TomorrowPath é dono do que
   ninguém guarda bem: transações, metas, hábitos, revisões.
7. **Da família das salas.** Mesma regra-mãe: um lugar, não um painel; interface discreta; um acento;
   status nunca só por cor.
8. **Funciona no celular.** Toda tela do MVP tem versão de celular (390 px), com alvos de toque de
   44 px. No celular os rituais são os mesmos, com o que faz sentido fazer na rua: consultar o
   Hoje, capturar tarefa, marcar hábito, fazer o encerramento, enviar o PDF da fatura e revisar
   lançamentos. Requisito do dono (2026-10-24).

## Rituais e telas

| Ritual | Frequência e tempo-alvo | O que acontece |
|---|---|---|
| **Hoje** (plano) | diário, 3–5 min | agenda do Google + tarefas; Livre (tempo sem compromisso, já com 30% de margem), Planejado e Sobra do dia, com os termos de `docs/brand/02-voz-e-tom.md`, "Vocabulário fixado"; o que estou lendo e jogando; próximo vencimento; o céu do dia, com nascer e pôr do sol e o clima do Rio (F-53) |
| **Hoje** (encerramento) | diário, 2 min | cada pendência vai para amanhã, outro dia ou é deixada de lado; hábitos do dia; uma linha de diário opcional |
| **Semana** | domingo, 15–25 min (versão curta de 5) | o que foi feito; tempo por área; gastos da semana; metas no ritmo; o que vem |
| **Mês** (calendário) | quando quiser | o mês do dia 1 ao fim, com o ciclo da fatura marcado (no Nubank, de 25 a 24; fecha dia 24 e vence dia 1) e a camada opcional Vencimentos (F-55) |
| **Mês** (fechamento) | quando a fatura fecha (dia 24 no Nubank); ≤ 15 min no 1º mês, ≤ 10 min a partir do 3º | importar extrato e fatura; revisar só o que as regras não resolveram; parcelas antigas separadas das compras novas; limites por categoria; fechar o mês (passos Importado → Revisado → Fechado; botão "Fechar outubro") |
| **Ano** (almanaque) | dezembro e janeiro | retrospectiva de dinheiro, livros, jogos, metas e hábitos; plano do ano seguinte |

Áreas (navegação secundária): **Dinheiro** (contas, lançamentos, faturas, categorias, regras,
limites e Investimentos), **Tempo** (agenda, tarefas, hábitos, sono), **Metas** (áreas da vida,
metas, etapas), **Salas** (Reading Room, Gaming Room e Listas: filmes, séries e cursos).
**Ajustes** (F-54) guarda as integrações e o estado de cada uma, a posição da barra lateral, o tema,
os horários (janela de sono, margem do dia, cidade do céu) e a exportação.

## Escopo por fase

### Fase 0 — fundação (sem valor visível)

| ID | Item |
|---|---|
| F-00 | Esqueleto copiado do Gaming Room com registro de origem: settings, migrações, erros, segurança de loopback, OpenAPI, testes, `check.ps1`, `run_dev.ps1` |
| F-01 | Design system no código: `tokens.css` a partir de `design-system/tomorrow-path/`, fontes locais, primitivos copiados sob demanda |

Antes da Fase 0 vem a **Fase -1** (testes T-1 a T-4, `05-plano-de-implementacao.md` §9 e
`09-fase-menos-1.md`). F-00 e F-01 não dependem dela e podem começar já. Só os leitores de arquivo
bancário (F-11 a F-13) esperam os arquivos do dono.

### MVP — fase 1: Dinheiro e investimentos

| ID | Item |
|---|---|
| F-10 | Contas (corrente, cartão, carteira) e categorias com um conjunto inicial em pt-BR |
| F-11 | Importar OFX com deduplicação por FITID + chave de conteúdo |
| F-12 | Importar CSV com perfil por banco (mapeamento salvo e testado) |
| F-13 | Ler o PDF da fatura dos cartões que o usuário tem hoje, com pré-visualização antes de gravar |
| F-14 | Fatura, parcela ("3/10") e pagamento de fatura como transferência; estorno; IOF; compra em dólar |
| F-15 | Transferências entre contas próprias sugeridas e confirmadas |
| F-16 | Regras de categoria que aprendem com a correção |
| F-17 | Ritual do fechamento do mês: importado → revisado → fechado |
| F-18 | Limites por categoria; fluxo do mês; parcelas futuras comprometidas |
| F-19 | Desfazer importação; exportar tudo (CSV/XLSX) |
| F-50 | Importar o Relatório Consolidado mensal da B3 (Excel da Área do Investidor): posição por ativo de ações, ETFs, FIIs, Tesouro e CDB; linha de patrimônio mês a mês; ações emprestadas da aba Empréstimos somadas à posição |
| F-51 | Importar os CSVs da OKX (Funding History e Trading History): depósitos e saques em reais, compras e vendas; o rendimento de staking fica separado, somado por dia e moeda |
| F-52 | Tela Investimentos: carteira por tipo, linha de patrimônio, meta ligada (exemplo: reserva de emergência no Tesouro Selic e num CDB do Inter), de onde vem cada número e a data dele. Aplicação, resgate e remessa ao exterior são transferência, nunca gasto |
| F-54 | Ajustes, base: integrações com estado (última leitura, erro com data), posição da barra lateral, tema e exportação. Cresce em cada fase: a fase 2 traz Google Agenda, cidade do céu e janela de sono (F-25); a V1 traz OKX, Tiingo, pasta do Gadgetbridge e MCP |
| F-55 | Calendário do mês do dia 1 ao fim, com o ciclo da fatura marcado (Nubank: fecha dia 24, vence dia 1) e a camada opcional Vencimentos, desligada por padrão: contas fixas entram como marca, fora da intensidade de gasto |

Notas da fase 1:

- Até a F-61 e a F-62, a conta dos EUA (Inter, custódia DriveWealth) entra na carteira com saldo
  informado à mão e a data (`docs/research/12-investimentos.md` §8.6). Hoje a V-8 lê o extrato em PDF e a V-9
  traz as cotações, mas o saldo à mão continua valendo como alternativa.
- A meta ligada da F-52 entrou na fase 3 (WP 3.9): a reserva de emergência é uma meta, ligada aos pares
  conta–ativo que você escolhe, e conta o guardado.
- Estado da fase 1 em 28/10/2026: entregues F-10, F-14 a F-19 (com OFX), F-50 a F-52, F-54 e F-55, e na V1 a
  OKX por API, as cotações, o Meu Pluggy e a B3 anual. Em 02/11/2026: CSV e XLSX de qualquer banco ou planilha
  entram por mapeamento de colunas e perfil salvo (I-1), com carga histórica (I-1b); a tela da fatura (F-1) e as
  transferências entre contas (F-2) existem. Desde 03/11, o layout validado de fatura Inter em PDF tem leitor
  dedicado. Perfis prontos por banco (F-12) e outros layouts de PDF (F-13) ainda dependem de amostras do T-1.
- Pesquisas: `docs/research/12-investimentos.md`, `14-okx-api.md` e `15-extratos-do-dono.md`. As
  fixtures da F-50 e da F-51 são sintéticas (`docs/research/fixtures-extratos/`).

### MVP — transversal: celular

Requisito do dono: o suporte a celular faz parte do MVP, não da V1.

| ID | Item |
|---|---|
| F-02 | Layout responsivo em toda tela do MVP (desktop 1440 px, tablet, celular 390 px), alvos de toque de 44 px, navegação inferior no celular |
| F-03 | **Entregue (1.11 e 2.6), falta o Tailscale real.** App instalável no celular, servido pelo Tailscale (HTTPS só na sua rede privada; no PC, o app continua acessível só pelo próprio computador), com a identidade do Tailscale conferida; entra no fim da fase 1 para o envio de arquivos e se completa na fase 2 |
| F-04 | No celular: consultar o Hoje, capturar tarefa, marcar hábito, encerramento, enviar PDF/CSV/OFX da fatura ou extrato, revisar lançamentos do fechamento. **Entregue em parte (2.6):** Hoje, anotar tarefa, marcar hábito e enviar OFX ou PDF para a prévia. Planilha e CSV pedem mapeamento e ficam no PC. Encerramento e revisão de lançamentos ficam no PC |
| F-05 | **Entregue (2.6).** Fila offline (IndexedDB) só para captura de tarefa e marcação de hábito, sincronizada quando o PC responder; o resto mostra "sem conexão com o PC" |

### MVP — fase 2: Tempo

| ID | Item |
|---|---|
| F-20 | Google Calendar só leitura (OAuth desktop com loopback, `syncToken`, tokens no cofre do Windows). **Entregue (2.1), com a API simulada.** Entra também no "Cabe / não cabe" e nas ferramentas de agenda do MCP (G-2) |
| F-21 | Tarefas locais mínimas (título, data, meta, estado) com captura rápida por atalho. **Entregue (2.2).** Hoje todas as entradas usam a mesma gravação (PC, colar lista, celular, app desktop com Ctrl+Alt+T, proposta do Claude e Google Tasks) |
| F-22 | Hoje: plano com capacidade e encerramento |
| F-23 | Hábitos com força (fórmula do Loop), "não falhe duas vezes", pausa, versão mínima |
| F-24 | Semana: revisão guiada em 3 fases, versão curta |
| F-25 | Janela de sono manual (deitar e acordar), em Ajustes › Horários, que define as pontas da linha do horizonte e a capacidade do dia; meta de **regularidade** do horário como hábito com margem, nunca como nota (pesquisa: `docs/research/11-sono-e-smart-band.md`) |
| F-53 | Céu vivo do Hoje: a cor do céu segue a altura do sol, com nascer e pôr calculados no aparelho (SunCalc, Rio de Janeiro, sem rede); clima do Open-Meteo pelo backend, só com a cidade, cache de 60 min, MET Norway de reserva. Sem rede, o céu continua pela hora (pesquisa: `docs/research/10-ceu-vivo.md`) |

### MVP — fase 3: Metas e salas

| ID | Item |
|---|---|
| F-30 | Áreas da vida → metas → etapas → hábitos/tarefas, sem tipos definidos pelo usuário. A tela para criar, renomear e arquivar áreas é a G-1 |
| F-31 | Meta com custo em horas e em reais; aviso de "não cabe" contra agenda e orçamento |
| F-32 | Linha de ritmo com tolerância; metas sem prazo por padrão; pausar e desistir visíveis |
| F-33 | Listas finitas nativas (filmes, séries, cursos) com % |
| F-34 | Links para as salas com estado aberta/fechada |
| F-35 | Contrato de resumo `GET /api/hub/summary` no Gaming Room e no Reading Room; metas de leitura e jogo alimentadas por ele |

### V1 — logo depois do MVP

| ID | Item |
|---|---|
| F-40 | Sincronização opcional por Meu Pluggy (até 5 conexões) |
| F-41 | ~~Hoje no celular~~ movido para o MVP (F-02 a F-05) |
| F-42 | Blocos de tempo de metas escritos numa agenda própria do TomorrowPath no Google |
| F-43 | Ano: almanaque com retrospectiva cruzada e plano do ano seguinte |
| F-44 | Servidor MCP somente leitura para perguntar ao Claude sobre os próprios dados |
| F-45 | Alertas pontuais no fechamento (cobrança duplicada, assinatura que subiu) |
| F-46 | Revisão agendada pelo Claude Code, junto com a F-44: o Agendador do Windows roda `claude -p` com a assinatura do dono (Max x20), só com o servidor MCP do TomorrowPath, às 08:00 do domingo (semana) e do dia 1 (mês), com gatilho no logon e "iniciar assim que possível" se o PC estava desligado. Devolve um rascunho que o dono confere no app; se atrasar, o app mostra "Preparar agora" (`docs/plan/07-mcp-e-automacao.md`) |
| F-60 | OKX por API só leitura: sincronização diária de saldos, trading, On-chain Earn (staking, que fica fora do saldo de trading) e lançamentos novos; segredo no cofre do Windows (a chave que hoje está no `.env` local passa para o cofre) e nunca em log (`docs/research/14-okx-api.md`) |
| F-61 | Ler o extrato mensal da DriveWealth (PDF da conta internacional do Inter): posições e dividendos em dólar, com o imposto retido (`DIVNRA`) em linha própria. Custo das posições vindas da Apex digitado uma vez, do relatório anual de IR. Etiqueta REIT definida pelo dono na primeira importação (`docs/research/15-extratos-do-dono.md` §10) |
| F-62 | Cotações dos EUA pelo Tiingo (fechamento diário, chave grátis no cofre) e câmbio pela PTAX do Banco Central; evolução da carteira em reais e em dólar, com a data e a fonte de cada câmbio |
| F-63 | Sono da Xiaomi Smart Band 8 pelo Gadgetbridge, com o banco exportado para uma pasta do PC pelo Syncthing: janela de sono real e meta de sono como hábito de horário. Só deitar e acordar entram; o registro manual vence o da pulseira (`docs/research/11-sono-e-smart-band.md` §6) |

**Estado em 28/10/2026.** Entregues e integrados: F-40 (V-1), F-43 (V-3), F-44 (V-4), F-45 (V-5), F-46 (V-6, com a
tarefa do Agendador por registrar), F-60 (V-7), F-61 (V-8), F-62 (V-9) e F-63 (V-10). O F-42 (blocos de tempo no
Google) entrou com a V-2, testado com a API simulada; falta a conta Google real (passo P-G). Cada fonte entregue nasce desligada ou sem chave, e o app mostra
"sem dado" ou "sem atualização desde" até o dono fazer o passo dele (chaves em Ajustes, Gadgetbridge com
Syncthing, login do Claude da automação, tarefa no Agendador). O release 1.0 (V-12) e as medições da V1 vêm depois.

### Depois, se houver uso

Movimentação e Negociação da B3 (proventos, compras e vendas por ativo); comparação com o CDI e a
inflação ("no CDI, seria R$ X") e o percentual ponderado pelo tempo no detalhe; passos e frequência
cardíaca de repouso da pulseira, desligados por padrão; ferramentas MCP que propõem rascunhos;
importar Google Tasks; LLM local para sugerir categoria do que sobrou sem regra; importar CSV do
Letterboxd/IMDb/Trakt; Last.fm; registro de humor de 1 toque; widget do Windows; bot de mensagem
para captura.

**Já entraram deste bloco (28/10/2026):** Movimentação e Negociação da B3 (X-1); CDI, inflação e percentual
ponderado pelo tempo (X-2); passos e frequência cardíaca de repouso (X-3); LLM local para sugerir categoria
(X-7); importar CSV de filmes do Letterboxd, IMDb e Trakt (X-8); Last.fm (X-9); humor de 1 toque (X-10); uma
conta ou ativo dividido entre metas (X-13); CoinGecko para a moeda que a OKX não cota (X-14). Seguem fora:
ferramentas MCP que propõem rascunhos, importar Google Tasks, widget do Windows e bot de mensagem.

### Fora do escopo

- Gmail.
- App nativo de celular: o celular é atendido pela PWA (F-03).
- IA que reagenda o dia; LLM remoto por padrão (a F-46 só roda se o dono ligar).
- Streak, moedas, pets; tipos de objeto definidos pelo usuário; dupla entrada contábil.
- **Aconselhar sobre investimento ou calcular imposto.** O app **acompanha** a carteira (F-50 a
  F-52, F-60 a F-62): mostra quanto tem, onde está e quanto guardou. Não recomenda comprar, vender
  ou rebalancear, não mostra cotação ao vivo e não calcula IR, DARF ou ganho de capital. O imposto
  retido nos dividendos americanos aparece porque vem no extrato, não porque o app calcula.
- Saúde e exercício. Exceção: o horário de dormir e acordar (F-25, F-63), sem nota, fases ou alerta.
- Recursos sociais; multiusuário.
- Scraping de banco e senha de banco; agregador pago. Pluggy fica só para contas e cartões (F-40);
  os investimentos vêm da B3, da OKX e da DriveWealth.

## Fontes de dados

| Fonte | Como entra | Escopo ou chave | Fase |
|---|---|---|---|
| Extrato da conta (Inter, BB, Nubank) | arquivo OFX/CSV | — | MVP 1 (F-11, F-12). OFX entregue. CSV e XLSX entram por mapeamento com perfil salvo (I-1, I-2); o perfil pronto por banco espera o T-1 |
| Fatura do cartão (Nubank, Inter, BB) | PDF (leitor por banco) ou CSV | PDF escaneado ou protegido por senha não é aceito na entrega atual | MVP 1 (F-13). Layout validado do Inter em PDF entregue em 03/11; outros layouts dependem de amostras. Também entra em OFX (quando o banco oferece), CSV ou XLSX |
| Planilhas antigas | CSV/XLSX com mapeamento | — | MVP 1. Entregue (I-1, I-1b, I-2): mapeamento, perfil salvo, carga histórica com categorias e data de corte |
| Planilha de rotina (tarefas, hábitos e metas) | modelo `.xlsx` ou CSV, cabeçalhos fixos em pt-BR | — | Entregue (R-1, R-2), em Começar |
| B3, Área do Investidor | Relatório Consolidado mensal (Excel), baixado pelo dono; Movimentação e Negociação do ano (X-1) | — | MVP 1 (F-50). Entregue |
| OKX, histórico | CSVs de Funding History e Trading History, baixados pelo dono | — | MVP 1 (F-51). Entregue |
| OKX, dia a dia | API só leitura, uma vez por dia | chave `read_only` no cofre | V1 (F-60). Entregue (V-7); falta a primeira leitura real |
| Inter EUA (custódia DriveWealth) | extrato mensal em PDF, por e-mail; relatório anual de IR para o custo | — | MVP 1 à mão; V1 (F-61). Extrato em PDF entregue (V-8); falta conferir um PDF real |
| Tiingo | API, fechamento diário de ações e ETFs dos EUA | chave grátis, uso pessoal, no cofre | V1 (F-62). Entregue (V-9); Alpha Vantage como reserva, desligada |
| PTAX (Banco Central) | dados abertos, cotação de venda do dia útil | sem chave | V1 (F-62). Entregue (V-9) |
| Open-Meteo (reserva: MET Norway) | API pelo backend; só a cidade sai; cache de 60 min | sem chave; atribuição CC BY 4.0 | MVP 2 (F-53) |
| Nascer e pôr do sol | SunCalc no aparelho, sem rede | — | MVP 2 (F-53) |
| Google Calendar | API, só leitura | `calendar.events.readonly` | MVP 2 (F-20). Entregue (2.1), com a API simulada |
| Google Tasks | API, só leitura, importação manual das tarefas abertas | `tasks.readonly`, pedido só quando o dono liga | Depois (X-6). Entregue, com a API simulada |
| Agenda própria no Google (blocos de tempo) | cria e edita eventos só numa agenda TomorrowPath | `calendar.app.created`, pedido só quando o dono liga | V1 (F-42, V-2). Entregue, com a API simulada |
| Reading Room / Gaming Room | `GET /api/hub/summary` no loopback | resumo | MVP 3 (F-35) |
| Xiaomi Smart Band 8 | Gadgetbridge exporta o banco SQLite; Syncthing leva a pasta ao PC; o app lê uma cópia | pasta local, fora do repositório | V1 (F-63). Entregue (V-10; passos e FC em X-3, desligados); falta montar a pulseira e conferir as unidades com um arquivo real |
| CDI e IPCA (Banco Central, SGS 12 e 433) | dados abertos, uma vez por dia, depois que o dono liga em Ajustes › Cotações | sem chave | Depois (X-2). Entregue, desligado |
| CoinGecko | API de preço em reais da moeda que a OKX não cota; uma vez por dia; "Powered by CoinGecko" | sem chave | Depois (X-14). Entregue |
| Last.fm | API só leitura, artistas e faixas do ano; uma vez por dia | chave no cofre; usuário público | Depois (X-9). Entregue; falta a chave do dono |
| Modelo local (Ollama) | `127.0.0.1`, só texto do lançamento e nomes de categoria; nada guardado | `TOMORROW_PATH_LOCAL_LLM_URL` e `_MODEL` | Depois (X-7). Entregue, desligado |
| Open Finance (contas e cartões) | Meu Pluggy (API do titular) | leitura | V1 (F-40). Entregue (V-1), desligado por padrão; falta conferir o sinal do cartão com dados reais |

## Critérios de sucesso

| Medida | Alvo | Fase |
|---|---|---|
| Tempo do fechamento do mês | ≤ 15 min no 1º mês; ≤ 10 min a partir do 3º | MVP 1 |
| Lançamentos categorizados sem toque | ≥ 80% no 3º mês; ≥ 90% no 6º | MVP 1 |
| Pagamento de fatura contado como gasto | zero (teste automatizado) | MVP 1 |
| Aplicação, resgate ou remessa ao exterior contados como gasto | zero (teste automatizado) | MVP 1 |
| Patrimônio importado da B3 | igual, ao centavo, à soma do Relatório Consolidado do mês, com as ações emprestadas (teste com fixture) | MVP 1 |
| Valores na tela Investimentos | todos com fonte e data; valor sem dado aparece como "sem dado", nunca zero | MVP 1 |
| Dias com o Hoje aberto | ≥ 5 por semana durante 4 semanas seguidas | MVP 2 |
| Céu do Hoje sem rede | abre com a cor certa pela hora; o clima mostra a hora da última leitura | MVP 2 |
| Revisões semanais feitas (incluindo a curta) | ≥ 3 de cada 4 semanas | MVP 2 |
| Metas com custo em horas ou reais | todas as metas ativas | MVP 3 |
| Patrimônio da OKX pela API | trading + Earn somados; diferença para a avaliação da própria OKX ≤ 2% ou aviso | V1 |
| Rascunho da revisão agendada | pronto antes de o dono abrir a Semana em ≥ 3 de cada 4 domingos; nenhum número diferente do app | V1 |
| Noites com sono registrado sem digitar | ≥ 5 de 7 nas semanas em que a pulseira foi usada | V1 |
| Dado novo no MCP sem decisão | zero: sono, passos, humor, Pluggy e Last.fm não aparecem nas ferramentas nem nas fichas (teste e snapshot de `tools/list`) | V1 |
| Fonte fora do ar | o app abre e mostra "sem atualização desde <data>", sem zero e sem erro na tela principal (um teste por fonte) | V1 |

As medições de uso da V1 (rascunho pronto em ≥ 3 de 4 domingos; noites sem digitar ≥ 5 de 7; patrimônio da OKX
conferido com a avaliação da própria OKX) só começam depois do release 1.0 e dos passos do dono. Hoje o que existe
é o teste automatizado de cada critério.

## Stack

A mesma das salas, para reaproveitar padrões e o jeito de trabalhar: Python 3.12 com `uv`,
FastAPI, Pydantic v2, SQLite WAL; React 19, Vite, TypeScript estrito, TanStack Query; CSS puro por
componente com tokens; fontes locais. Servidor em `127.0.0.1:8792` (as salas usam 8788 e 8790).
Windows 11, sem Docker obrigatório.

## Perguntas para o dono

Respondidas (detalhe em `06-decisoes-pendentes.md`):

| # | Pergunta | Resposta |
|---|---|---|
| 1 | Quais bancos e cartões entram no primeiro fechamento? | Inter, Banco do Brasil e Nubank, conta e cartão; os leitores da F-13 começam por eles (decisão 1). A fatura do Nubank fecha dia 24 e vence dia 1 (decisão 40) |
| 2 | Há planilhas antigas que valem importar? | Sim, as de investimento: Relatório Consolidado da B3 e CSVs da OKX (decisões 2 e 25), que viraram F-50 e F-51. Os extratos ficam em `C:/Users/Felipe/Documents/Extratos`, fora do repositório |
| 3 | Hábitos: o PC basta ou o celular é necessário desde o início? | Celular desde o MVP (F-02 a F-05), num Android (decisão 3) |
| 4 | Quais dados das salas aparecem todo dia no Hoje? | O que estou lendo e jogando agora, com o progresso (decisão 5). Os 2 ou 3 campos exatos de cada sala se confirmam na T-4 |
| 5 | O nome agrada? | TomorrowPath, numa palavra (24/10/2026). Frase de marca: "Trace your path." (decisão 21) |

Ainda em aberto (a Fase -1 recolhe, `09-fase-menos-1.md`):

1. Quais agendas do Google entram além da principal, e o escopo `calendar.calendarlist.readonly`
   pode ser pedido? (T-4)
2. Pode baixar no app do Inter os extratos mensais da DriveWealth de out/2025 a ago/2026 e guardá-los
   na pasta dos extratos? O app só oferece 12 meses. (F-61)
3. Tem no e-mail os extratos da Apex até jul/2025? Sem eles, o custo inicial das posições vem do
   relatório de IR. (F-61)
4. Houve algum mês com compra, venda ou remessa na conta dos EUA? Esse extrato fecha a lista de
   códigos do leitor. (F-61)
5. Aceita trocar o Mi Fitness pelo Gadgetbridge? A nota de sono do Mi Fitness deixa de existir. (F-63)

## Apêndice: dados de exemplo para protótipos

Fictícios, mas plausíveis, para drafts e testes de layout. A fonte única das telas é
`docs/design/dados-do-dia.md`; quando os dois divergirem, ela manda. Atualizado em 26/10/2026 com
as trocas que ela já fez: fatura do Nubank (fecha 24, vence 1), conta de luz no lugar do IPVA, reserva
de emergência no lugar da viagem ao Japão, Rio de Janeiro no lugar de São Paulo.

- Data: sábado, 24 de outubro de 2026, no Rio de Janeiro. A fatura do Nubank fecha hoje (ciclo de
  25/09 a 24/10) e vence em 01/11.
- Agenda (janela pessoal 08:00–18:00): 09:00–09:45 caminhada; 11:00–12:00 almoço com a família; 15:00–16:30 conserto do
  carro; 20:00–22:00 jogo do campeonato (TV, fora da janela). Números do dia (termos da tela): 6 h 45 sem compromisso na janela; **Livre 4 h 43** (já com 30% de margem); **Planejado 1 h 25** (conta de luz 20 min, eletricista 25 min, livros 40 min); **Sobra 3 h 18** (cálculo em `03-arquitetura.md` §5.1, onde se chamam `livre`, `capacidade` e `saldo`). Dia útil de exemplo: 09:30 reunião diária (15 min), 10:00–11:30
  revisão de proposta, 14:00–15:00 reunião com cliente, 16:00 1:1.
- Tarefas: pagar a conta de luz (R$ 286,40, vence 30/10; no RJ o IPVA vence de janeiro a março);
  responder orçamento do eletricista; separar livros para doar.
- Dinheiro em outubro: entradas R$ 12.400,00; saídas R$ 9.870,35; fatura atual R$ 4.312,80 (dos
  quais R$ 1.180,00 de parcelas antigas); 3 parcelas futuras comprometidas até março: R$ 2.940,00.
  Categorias: Moradia R$ 3.200,00 (limite 3.200), Mercado R$ 1.480,22 (limite 1.600), Restaurantes
  R$ 812,40 (limite 600, passou), Transporte R$ 640,00, Assinaturas R$ 214,70, Lazer R$ 389,90,
  Saúde R$ 520,00, Casa e manutenção R$ 1.123,13 (conserto do carro incluído), Educação
  R$ 890,00, Presentes R$ 600,00. As categorias somam exatamente as saídas (R$ 9.870,35). Lançamentos para revisar: "PAG*JOSEMARIA" R$ 38,00; "AMAZON MARKETPLACE"
  R$ 157,90 (2/3); "IOF COMPRA INTERNACIONAL" R$ 4,37; "STEAMGAMES.COM" US$ 19,99 → R$ 109,15.
- Lendo (Reading Room): "Grande Sertão: Veredas", 62%; Jogando (Gaming Room): "Hollow Knight:
  Silksong", 18 h, 41% das conquistas.
- Metas: "Ler 24 livros em 2026" (19 de 24, no ritmo; ~4 h/semana); "Reserva de emergência: 6
  meses de custo de vida" (R$ 38.400 guardados de R$ 60.000; R$ 1.400/mês; no Tesouro Selic e num
  CDB do Inter; a tela de Investimentos mostra o valor de hoje, R$ 39.180); "Terminar o curso de
  japonês" (12 de 30 aulas, atrás do ritmo por 3 aulas, até 31/03/2027); "Zerar 5 jogos do backlog
  de RPG" (2 de 5, sem prazo); "Clássicos do Kurosawa" (4 de 10 filmes, sem prazo).
- Hábitos: caminhada (força 72%), leitura antes de dormir (força 58%), violão 3×/semana (pausado).
