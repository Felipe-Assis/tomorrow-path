# 03 — Arquitetura do TomorrowPath

## 1. Resumo

O TomorrowPath será um app pessoal local, em `127.0.0.1:8792`, com um processo FastAPI e SQLite.
React organiza Hoje, Semana, Mês e o almanaque do Ano.
Importações passam por prévia, revisão e confirmação; cada lote pode ser desfeito com controle de dependências.
Compras e parcelas contam como gasto; pagamento da fatura e transferências próprias não contam.
O Google Agenda é lido sem escrita; a única escrita no Google é a de blocos de tempo, numa agenda própria do TomorrowPath, e só se o dono ligar. Tarefas, hábitos, metas e revisões pertencem ao TomorrowPath.
As salas continuam independentes, consultadas pelo backend por um resumo pequeno e versionado.
Segredos ficam no cofre do Windows, separados do banco e das exportações.
Copiar somente a infraestrutura e os componentes necessários do Gaming Room, com origem registrada.
Este documento nasceu como proposta em 24/10/2026. Em 02/11/2026 (WP D-3) ele ganhou o que já existe, e em 23/11/2026 (WP D-5b) as linhas de estado foram conferidas de novo contra o código. Onde uma linha diz "Ainda não existe", vale essa linha. O resto descreve o desenho; o código seguiu com os ajustes de `06-decisoes-pendentes.md` e dos ADRs.

**Data:** 24/10/2026. **Autoridade de escopo:** [brief do produto](01-product-brief.md), depois [integração com as salas](02-integracao-com-as-salas.md). Os IDs F-xx abaixo são desse brief, não dos apps irmãos. Decisões novas são **inferidas/recomendadas**. Fatos externos **verificados** têm URL e data na seção 10; observações locais vêm da [auditoria A1](../research/04-reuso-dos-apps-irmaos.md), lida nesta data. [Índice dos ADRs](../adr/README.md).

## 2. Componentes e execução

```mermaid
flowchart TB
  UI[React: Hoje / Semana / Mês e áreas] -->|mesma origem /api| API
  subgraph PC[PC Windows — servidor 127.0.0.1:8792]
    API[FastAPI: rotas, validação, arquivos do frontend] --> S[Serviços por área]
    S --> DB[(SQLite WAL)]
    S --> J[Fila local: importação e sincronização]
    J --> P[Parsers e cálculos em core]
    J --> DB
    J --> G[Cliente Google Calendar]
    J --> R[Cliente de resumos das salas]
    J -. V1 .-> M[Cliente Meu Pluggy]
    G --> K[Cofre Windows via keyring]
    M -.-> K
    API --> DIST[frontend/dist]
  end
  F[OFX / CSV / XLSX / PDF escolhido pelo usuário] --> J
  G -->|HTTPS só leitura| GC[Google Calendar]
  R -->|GET resumo| RR[Reading Room :8788]
  R -->|GET resumo| GR[Gaming Room :8790]
  M -. HTTPS só leitura .-> MP[Meu Pluggy — V1]
```

| Parte | Responsabilidade e limite | Requisito |
|---|---|---|
| `app/routers` | HTTP, modelos Pydantic, erros e resposta; sem fórmulas de domínio | F-00 |
| `app/services` | Casos de uso, transações SQL curtas, permissões locais e montagem dos rituais | F-10–35 |
| `core/` | Parsers, normalização, deduplicação, cálculo e mapeamento de respostas; relógio e transporte injetados quando necessários | F-11–18, F-20, F-22–35 |
| `app/jobs` | Um worker no processo; parsing bloqueante fora do event loop; persistência do andamento; sem broker ou serviço Windows | F-11–13, F-20, F-35 |
| SQLite | Um banco próprio; transações explícitas, FKs ligadas em toda conexão; WAL e timeout de escrita | F-00 |
| Clientes | Funções próprias para Google e salas; sem protocolo genérico de provedores no MVP | F-20, F-35 |

Jobs têm `queued → running → succeeded/failed/cancelled`, progresso por etapa e resultado por ID. O scheduler do processo consulta Calendar a cada 10 minutos enquanto aberto; a cadência é uma decisão de projeto, não uma garantia da API. Deduplicar jobs em voo pela combinação tipo/conta/agenda/ano. HTTP e parsing não mantêm transação SQL aberta. Gravações usam uma transação curta por aplicação de lote ou ciclo de sync. Ao reiniciar, jobs em andamento tornam-se `failed` com código `interrupted`; nova tentativa é explícita e idempotente. A interface faz polling apenas enquanto o job está ativo: SSE não é necessário neste corte.

Salas: links desde a fase 1 (F-34 antecipada conforme a decisão de integração); resumo na fase 3. Consultas têm destino fixo, timeout proposto de 2 s e corpo máximo proposto de 256 KiB. Esses valores são limites do TomorrowPath a validar, não limites das salas. `GET` no TomorrowPath lê cache; um `POST` de atualização ou scheduler busca o resumo. Falha preserva a última leitura válida, com data e indicação de indisponibilidade.

Google: OAuth desktop com PKCE S256, `state` de uso único, navegador do sistema e callback loopback temporário. O desenho pedia só `calendar.events.readonly`; o código pede também `calendar.calendarlist.readonly`, para a pessoa escolher as agendas numa lista (`04` §1.3, decisão de 29/10/2026), porque o escopo de eventos não permite listar agendas [S2, S3]. Os blocos de tempo e o Google Tasks pedem os seus escopos à parte, só quando ligados (`calendar.app.created` e `tasks.readonly`). O listener de callback é temporário, dentro do mesmo processo, com porta efêmera; a URL do produto continua 8792.

Para cada agenda, guardar um `syncToken` e um conjunto fixo de parâmetros. Sync completo usa `singleEvents=false`, conservando séries e exceções; instâncias são expandidas localmente apenas para o intervalo solicitado pela tela. Sync incremental inclui cancelamentos e só avança o cursor depois da última página aplicada. Não combinar `syncToken` com `timeMin`, `timeMax` ou `orderBy` [S1, S2]. Em 410, invalidar cursor/cache corrente dessa agenda, reconstruir em uma nova geração e só publicar a geração completa; a anterior pode aparecer como desatualizada, nunca como agenda atual. Testar RRULE, exceções e fusos antes de aceitar a fase 2.

Meu Pluggy é F-40/V1 e já existe (V-1, desligado por padrão): reaproveita o caminho de importação, revisão e deduplicação, com tabelas próprias (§4.1) e o Client Secret só no cofre. A página do fornecedor descreve o conector pessoal gratuito limitado a cinco conexões [S8]; elegibilidade e condições devem ser verificadas novamente na implementação.

## 3. Repositório e origem das cópias

Layout **atual**, conferido no repositório em 02/11/2026 (WP D-3) e de novo em 23/11/2026. Os módulos novos de cada WP entram em `app/routers`, `app/services`, `app/models`, `core` e `frontend/src/views`.

```text
tomorrow-path/
  app/                 main.py, settings.py, security.py, errors.py, db.py, oauth.py
    routers/           um arquivo por área: money_*, imports, import_profiles, investments, goals*, time_*,
                       rituals_*, rooms*, mobile, routine_import, review_proposals, settings, jobs ...
    services/          money/, imports/, investments/, goals/, time/, rituals/, reviews/, rooms.py, weather.py ...
    models/            modelos Pydantic de entrada e saída (geram o OpenAPI)
    jobs/              queue.py (fila local, um worker) e jobs de sincronização
    migrations/        SQL numerado pelo orquestrador no merge (pending/ guarda o que ainda não tem número)
  core/                lógica pura, sem I/O do app
    imports/           ofx.py, tabular.py (CSV/XLSX), routine_sheet.py, b3_*, okx_csv.py, dedup.py, pdf/
    money/ investments/ goals/ time/ reviews/
    integrations/      secrets.py (cofre do Windows) e um cliente por fonte externa (google_calendar,
                       google_tasks, pluggy, okx, tiingo, ptax, sgs, coingecko, lastfm, weather, rooms ...)
  mcp_server/          servidor MCP de leitura e propostas (desligado por padrão)
  desktop/             app Electron: janela, bandeja, captura Ctrl+Alt+T, avisos (plano 10)
  frontend/
    src/app/           App, AppShell, rotas, navegação, tema
    src/views/         uma pasta por tela: Hoje, Semana, Mes, Ano, Diario, Dinheiro, Investimentos, Metas, Salas,
                       Tempo, Ajustes, Comecar, Propostas, Mobile
    src/components/    Button, EmptyState, QuickCapture, ... (Nome/index.tsx + Nome.css, BEM)
    src/offline/       fila do celular (IndexedDB) e projeção do último Hoje
    src/api/           client.ts e types.ts (gerado)
    src/styles/        tokens.css, fonts.css, base.css
    public/            fonts/ (woff2 e licenças), ilustracoes/, preferencias.js
    e2e/               Playwright (desktop e celular)
    tests/             Vitest
    scripts/           check-api.mjs
    openapi.json       contrato gerado e versionado
  design-system/tomorrow-path/   referência visual e tokens aprovados
  docs/                plan, research, adr, brand, design, contracts, dev, orquestracao, superpowers
  scripts/             run_dev.ps1, check.ps1, gen_openapi.py, scan_secrets.py, backup.py, ai_eval_*.py
  tests/               unidades, API, contrato das salas, gate, fixtures sintéticas
  assets/              marca e aplicações
  automacao/           script e prompt da revisão agendada
  pyproject.toml       Python 3.12/uv; ferramentas do projeto
  run.py               inicia o servidor local (8792 e 8794)
```

Banco, backups e uploads temporários ficam em diretório de dados local próprio, fora dos arquivos versionados. Não usar caminhos do Reading Room/Gaming Room. Em desenvolvimento, propor Vite em `127.0.0.1:5175` com `strictPort` e proxy `/api` para 8792; não mudar portas dos irmãos. Em uso normal, FastAPI serve o build e tudo passa por 8792.

**Registro de origem obrigatório ao copiar:** arquivo original, revisão `gaming-room@07eab5c29d1366e970237c72b40864ce494059e2`, data e adaptação. Cabe em comentário curto no arquivo; arquivos sem comentários terão a origem registrada na documentação da implementação. As cópias feitas até a fase 0 trazem a origem no comentário inicial; o `frontend/package.json` usa o campo `x-origin`.

| Copiar/adaptar quando necessário | Origem no Gaming Room | Adaptação no TomorrowPath |
|---|---|---|
| Settings e factory | `app/settings.py`, `app/main.py` | Prefixo `TOMORROW_PATH_`, dados próprios, porta 8792; remover tracker e provedores de jogos |
| Migrações | mecanismo de `app/db.py` | Novo histórico `user_version`; não copiar tabelas nem migrações do catálogo |
| Proteção local e erros | `app/security.py`, `app/errors.py` | `X-TomorrowPath: 1`, hosts/origens exatos; erro HTTP plano `{code, message}` conforme este brief |
| Cofre | `core/providers/secrets.py`, `tests/memory_keyring.py` | Serviço `tomorrowpath`, uma entrada por segredo (`04` §0.2; `08` §10, ponto 5); sem credenciais dos irmãos |
| Geração de contrato | `scripts/gen_openapi.py`, `tests/test_openapi_sync.py`, `frontend/src/api/client.ts` | Modelos próprios; adaptar o cliente ao erro plano, sem herdar o envelope `error` da origem |
| Harness e scripts | `tests/conftest.py`, `tests/e2e_server.py`, `frontend/playwright.config.ts`, `scripts/check.ps1`, `scripts/run_dev.ps1` | Dados sintéticos, cofre em memória, portas próprias; encerrar só processos iniciados pelo script |
| Fila, de forma reduzida | `app/jobs/queue.py`, `app/jobs/scheduler.py` | Um worker, polling; sem broker SSE e sem importadores de jogos |
| Primitivos sob demanda | `frontend/src/components/{Button,Field,Dialog,ConfirmDialog,Checkbox,PageHeader,ErrorState,Stat,ChartTable,BarList}/` | Textos pt-BR, tokens do TomorrowPath e dependências revisadas por componente |

Fontes locais: A1 §2–4 e ADRs do Gaming Room, consultados em 24/10/2026. O envelope real do Gaming Room é `{error: {code, message, details?}}`: a cópia exige adaptação consciente, não compatibilidade presumida. Não copiar schemas, catálogo, tracker, capas, telas de domínio ou código do Reading Room. Repositórios independentes e privados; sem submódulo, monorepo ou pacote compartilhado (ADR-02).

## 4. Modelo de dados do MVP

### Convenções

- PK `id` é inteiro local, salvo chaves compostas indicadas. FKs com exclusão restrita por padrão. Cadastros referenciados são arquivados, não apagados.
- Instantes em UTC ISO 8601; datas civis `YYYY-MM-DD`, mês `YYYY-MM`; fuso de apresentação `America/Sao_Paulo`. Eventos de dia inteiro preservam datas e fim exclusivo, sem conversão para meia-noite UTC.
- Dinheiro BRL em `INTEGER` de centavos. Decimal de quantidade/cotação serializado como texto decimal e calculado com Decimal; nunca dinheiro em float. API limita inteiros à faixa exata suportada pelo cliente JavaScript.
- `created_at`, `updated_at` e `revision` acompanham registros editáveis; `expected_revision` detecta edição concorrente e prévia vencida. JSON só para documentos delimitados: mapeamento, respostas, snapshot ou payload externo, nunca um sistema de objetos definido pelo usuário.
- Campos `?` são opcionais. Valores ausentes não viram zero. Índices de consulta por data, estado e FKs; unicidade e `CHECK` defendem as invariantes descritas.

### 4.1 Dinheiro

| Entidade / F-xx | Campos principais e chaves | Regras |
|---|---|---|
| `account` — F-10, F-14, F-15 | `id`, nome, instituição?, `kind` corrente/cartão/carteira, `currency=BRL`, `opening_balance_cents`, `opening_date`, `closing_day?`, `due_day?`, `archived_at?` | Conta própria; saldo inicial não é receita. Cartão usa saldo negativo para dívida. Dia de fechamento/vencimento é previsão; datas reais pertencem à fatura. |
| `import_profile` — F-12, F-13 | `id`, nome, banco, formato, `parser_version`, encoding, separador, mapa de colunas, formato de data/número, convenção de sinal, `revision` | Existe desde a I-1 (migração 43): guarda o mapeamento que a pessoa salva. **Ainda não existem** os perfis prontos por banco (WP 1.4, esperam os arquivos do passo T-1). Perfil CSV/XLSX e identificação do leitor PDF por banco. Uma alteração exige nova prévia; não guardar senha do PDF. |
| `import_batch` — F-11–13, F-19 | `id`, `account_id`, `profile_id?`, hash SHA-256, nome exibido sanitizado, formato, versão do parser/perfil, estado, contagens, datas, `undo_at?`, `revision` | Estados `preview/committed/undone/failed`. Mesmo hash+conta em lote ativo é reapresentado, não reaplicado; lote desfeito pode ser reimportado explicitamente. Upload bruto temporário, apagado após aplicação/cancelamento/expiração. |
| `import_row` — F-11–14, F-19 | PK `(batch_id,row_number)`, dados normalizados, hash de conteúdo, FITID?, candidatos, decisão, `transaction_id?`, `effect` criar/vincular/alterar/ignorar, `before_json?`, `after_revision?` | Proveniência por linha para deduplicação e undo. Snapshot só dos campos/registros alterados pelo lote. Dados financeiros protegidos como o banco; nenhum payload bruto em log. |
| `transaction` — F-10–19 | `id`, `account_id`, `posted_on`, `competence_month`, `amount_cents` com sinal, `kind` receita/despesa/estorno/transferência, descrição original e normalizada, `category_id?`, categoria origem/manual?, `review_state`, `invoice_id?`, `installment_id?`, `reversal_of_id?`, `iof_of_id?`, `source`, `external_namespace?`, `fitid?`, `content_key`, `original_currency?`, `original_minor_units?`, `original_scale?`, `exchange_rate_decimal?`, `iof_cents?`, `iof_mode?`, `voided_at?` | Débito negativo, crédito positivo também no cartão. BRL do documento é autoridade. `review_state` pendente/revisado; pendente não compõe totais definitivos. Categoria não decide se é transferência. `UNIQUE(account_id,external_namespace,fitid)` para FITID ativo não nulo; conteúdo é índice de candidatos, não UNIQUE. |
| `transfer` — F-14, F-15 | `id`, `from_account_id`, `to_account_id`, `amount_cents>0`, `out_transaction_id?`, `in_transaction_id?`, `invoice_id?`, `kind` própria/pagamento_fatura, estado proposta/confirmada | Contas distintas; ao menos uma ponta observada. Cada transação participa de no máximo uma transferência; pontas confirmadas têm valores opostos iguais. Permitir uma ponta aguardando extrato, sem inventar lançamento. Taxas ficam fora, como despesa separada. Pagamentos parciais permitem várias transferências na mesma fatura. |
| `invoice` — F-14, F-17 | `id`, `account_id`, competência, `closes_on`, `due_on`, total informado, saldo anterior?, ajustes informados?, `statement_status`, `reconciled_at?` | `UNIQUE(account_id,competence_month)` no corte mensal. Aberta/fechada é estado do documento; paga/parcial/em aberto é derivado dos pagamentos confirmados e total devido. Total informado não cria despesa. Conferir itens, créditos e saldo anterior antes de conciliar. |
| `installment_purchase` — F-14, F-18 | `id`, cartão, descrição, data da compra?, total de parcelas, total em centavos?, qualidade informado/estimado, `first_month?`, `cancelled_at?` | Identidade da compra parcelada. Não exigir total exato quando só se conhece `2/3`; estimativa nunca substitui valor informado. Não fundir compras só porque comerciante e valor coincidem. |
| `installment` — F-14, F-18 | `id`, `purchase_id`, número, mês esperado, `expected_amount_cents`, qualidade, estado prevista/lançada/cancelada | `UNIQUE(purchase_id,number)`; `1≤number≤total`. `transaction.installment_id` é único para lançamento de parcela; estorno usa `reversal_of_id`. Previsão não vira transação; ao chegar documento, vincular a parcela existente. |
| `category` — F-10, F-16, F-18 | `id`, nome, tipo receita/despesa, `parent_id?`, arquivada | Máximo dois níveis, sem ciclos. Estorno herda categoria da compra, quando conhecida. Transferência não tem categoria de gasto. |
| `category_rule` — F-16 | `id`, prioridade, ativa, `account_id?`, descrição exata/contém, faixa de centavos?, `category_id`, origem correção/manual | Condições simples combinadas por AND; primeira regra aplicável vence. Sem regex livre no MVP. Correção oferece criar regra e mostra seu alcance; nunca sobrescreve categoria manual já revisada. |
| `monthly_limit` — F-18 | PK `(month,category_id)`, `limit_cents≥0` | Só despesa. Não somar limites de pai e filho: aceitar limite no pai ou nos filhos no mesmo mês, nunca ambos. |
| `month_close` — F-17 | PK `month`, estado importado/revisado/fechado, `revision`, data do fechamento? | Fechar exige resolver pendências, conciliar faturas escolhidas e confirmar cobertura das contas. Corrigir mês fechado exige reabertura explícita. |
| `month_event` — F-17, F-19 | `id`, mês, de/para, instante, motivo, `snapshot_json`, `operation_id` único | Append-only; fechamento guarda totais, limites, contas/faturas cobertas e versão da fórmula. Reabrir acrescenta evento; não reescreve fechamento anterior. |
| `asset` — F-50–52 (ADR-11) | `id`, nome, `kind` (ação, FII, ETF, REIT, Tesouro, renda fixa, cripto, moeda, outro; `futuro` e `direito` só para recusar), `market` (B3, EUA, OKX, nenhum), `symbol?`, `quote_currency` BRL/USD/USDT, `price_source`, `price_asset_id?`, emissor/indexador/vencimento/taxa contratada (texto), `archived_at?`, `revision` | Índice único de (mercado, símbolo) entre os ativos ativos. Nascem dois ativos de moeda: dólar (PTAX de venda) e USDT em reais. Renda fixa e Tesouro não têm cotação: o valor vem do arquivo. A taxa contratada é texto, nunca rentabilidade medida. |
| `position` — F-50–52 (ADR-11) | PK `(account_id, asset_id, as_of, venue, situation)`, quantidade?, valor nativo?, `value_cents?`, `applied_cents?`, `fx_rate?`, `fx_source?`, `fx_date?`, origem arquivo/manual/api/calculada, qualidade medida/estimada/desconhecida, `batch_key?`, `value_source?` | Foto datada e append-only. `venue` (trading, funding, earn; vazio fora da OKX) e `situation` (livre, emprestada, staking) fazem parte da chave. A posição atual é a mais recente de cada par conta–ativo, somando as partes. Câmbio vem junto com fonte e data, ou nenhum dos três. |
| `investment_movement` — F-50, F-51 (ADR-11) | `id`, `account_id`, `asset_id?`, `posted_on`, `kind` fechado (entrada de dinheiro, retirada, compra, venda, conversão, rendimento, imposto retido, taxa, vencimento, câmbio, evento, aplicação interna, airdrop), quantidade?, `amount_cents?`, valor e moeda nativos?, `fee_cents?`, câmbio?, `brl_quality?` medido/estimado, `linked_movement_id?`, `transfer_id?`, `external_namespace?`, `external_id?`, `batch_key?` | Só entrada de dinheiro e retirada mexem no guardado, e a B3 usa compra, venda e vencimento (ADR-11, ajuste da 1.13). `UNIQUE(account_id, external_namespace, external_id)` quando há ID. Reimportar o mesmo lote substitui, não soma. |
| `price` — F-52, F-62 (ADR-11) | PK `(asset_id, date, source)`, preço como texto decimal, moeda, `fetched_at` | Uma cotação de fechamento por dia e fonte. `source` aceita `manual` (PTAX e saldo digitados) e `alpha-vantage` (reserva). |
| `okx_import_record`, `b3_annual_import` — F-50, F-51 | `okx_import_record`: PK `(account_id, source, external_id)` e o payload normalizado. `b3_annual_import`: PK `(account_id, source, year)` | Apoio da deduplicação: a OKX une CSVs sobrepostos pelos IDs de origem; a B3 registra os anos que a Movimentação ou a Negociação já cobre, para a reimportação substituir o ano. |

**Competência e saldo.** Para cartão, a competência é o mês da fatura; para débito/crédito em conta ou carteira, o mês de lançamento. Essa convenção alimenta Mês, categorias e limites. Saldo da conta usa data de lançamento e inclui transferências; fluxo consolidado de consumo exclui transferências. Mostrar o rótulo “por mês da fatura” para não vender esse total como movimento de caixa bancário.

**Moeda e IOF.** `original_minor_units=1999`, escala 2, moeda USD, `amount_cents=-10915` preservam o exemplo STEAMGAMES.COM. Cotação informada é preferida; se só houver divisão, marcar `109,15/19,99 ≈ 5,460230115` como cotação efetiva inferida. IOF de 437 centavos pode ser outra transação com `iof_of_id`; nesse caso `iof_cents` na compra é apenas referência e `iof_mode=separate`. Se o valor BRL da própria linha já inclui o imposto, usar `included` e não somar novamente. IOF desconhecido permanece nulo; nenhuma alíquota legal fixa é embutida no parser (ADR-03).

**Estorno.** Crédito positivo `kind=estorno`, ligado à compra quando identificável; reduz despesa da categoria no mês em que aparece, não aumenta receita. Estorno parcial não altera o lançamento original. Sem vínculo confiável, fica em revisão; não cancelar parcelas futuras automaticamente só porque houve crédito.

**Deduplicação em duas etapas (ADR-05).** FITID tem escopo de conta e namespace do arquivo. Mesmo FITID com campos divergentes vira conflito, nunca sobrescrita silenciosa. Sem ID confiável, comparar chave versionada de conta, data, valor BRL, descrição normalizada conservadora e número/total da parcela. Mesmo arquivo é idempotente; documentos distintos com chave igual geram sugestão, pois podem existir duas compras legítimas idênticas. Aproximação de data até três dias é somente sugestão. Normalização não apaga identificadores de parcela nem a descrição original. Importar OFX+CSV+PDF sobrepostos preserva a ligação de todas as observações ao lançamento escolhido.

Na prévia, chave de conteúdo igual em documento distinto vem ligada por padrão, e o usuário pode separar; lançamento manual exige confirmação do casamento (R01 §4.2).

**Repetidos que já entraram (migração 52, 12/12/2026).** `core/money/duplicates.py` sugere pares de mesma conta,
mesmo valor com sinal, até três dias de diferença e nomes parecidos, sem o prefixo do intermediador, o rótulo da
parcela e os números. É `provavel` quando as origens são diferentes; `possivel` quando a mesma importação listou os
dois, quando o banco deu FITIDs diferentes no mesmo namespace ou quando a cobrança é frequente (três iguais da mesma
origem em 30 dias). Dentro da mesma importação, cobrança frequente ou com FITIDs diferentes nem é sugerida. Também não
se sugere par de duas importações da mesma fonte (formato e namespace) cujos períodos não se cruzam; entre fontes
diferentes o filtro não vale, porque cada uma pode datar a compra em um dia. O período vai da primeira à última data das linhas, sem
as parcelas de número maior que 1, que na fatura em PDF trazem a data da compra, meses antes. Ficam de fora
transferências, números diferentes de parcela, contas diferentes e o que já foi marcado como distinto na prévia. Só se comparam lançamentos de mesma conta
e valor dentro da janela. `duplicate_decision(first_id, second_id, kept_id?, voided_id?, …)` guarda a resposta da
pessoa: sem `kept_id`, são diferentes. "É o mesmo" usa `voided_at`, é recusado (`409 duplicate_blocked`) quando
quebraria um vínculo e guarda o necessário para desfazer. O anulado continua respondendo pelo que ficou: o FITID e a
chave de conteúdo dele levam a próxima importação ao lançamento mantido, e o vínculo do Pluggy muda de dono.
O ativo com o FITID exato tem precedência sobre o anulado. Dois FITIDs do mesmo banco não podem virar um só, nem por
meio de um terceiro lançamento: o próximo arquivo traria o anulado de volta. Desfazer a importação do mantido exige
desfazer antes a decisão. Desfazer a última importação que trazia o anulado encerra a decisão (`ended_at`): ela continua
em "Decididos", sem desfazer, e a próxima importação volta a perguntar. Ao desfazer a decisão, o lançamento entra na
fatura da competência, mesmo criada depois, e recebe de volta as linhas de importação que chegaram ao mantido por meio
dele (`via` em `candidates_json`), inclusive o FITID que uma delas tenha gravado; com a fatura conciliada ou o mês fechado, é recusado. O alerta de cobrança
repetida do Fechamento não mostra os pares respondidos como diferentes.

Receita digitada e receita importada (13/12/2026) formam par `possivel` com qualquer nome, porque "Salário" e o texto
do banco são a mesma renda; entre duas importadas, o nome continua valendo. Com o extrato de conta: cada linha igual
do arquivo novo ocupa uma linha já gravada, e a anulada ainda ocupa a dela, então a segunda linha igual fica para a
pessoa e a terceira é nova. Anular uma compra ou desfazer a decisão confere de novo os pagamentos de fatura à espera.
O pagamento lido do extrato entra na busca ligado, pendente ou ainda como gasto, contra gasto digitado com qualquer nome,
se nenhum dos dois já tiver par pelo nome.
Ele não é anulado em favor do digitado, porque só ele é conferido com as compras do cartão.

**Desfazer (F-19).** Prévia lista efeitos e dependências. Em uma transação SQL: anular criações exclusivas do lote, remover seus vínculos de origem e restaurar alterações que ainda tenham a revisão esperada. Uma transação também observada por outro lote permanece; sua proveniência continua válida. Transferências/parcelas criadas no lote só são revertidas se não houver uso posterior. Se houver edição posterior, fatura fechada ou vínculo dependente, devolver `409 undo_dependency` com contagens seguras; permitir reabrir o mês/desfazer lotes dependentes antes de repetir. Não desfazer parcialmente, nem apagar correção manual. O lote e sua trilha ficam com estado desfeito; novas consultas excluem valores anulados. O usuário pode reimportar o arquivo depois. Não é event sourcing de todo o banco: o diário de efeitos existe especificamente para F-19.

**Contas fixas no calendário (WP 1.18, decisão do coordenador em 26/10/2026).**
`fixed_bill(id, name, day_of_month, amount_cents, category_id?, active, revision)` descreve uma
conta recorrente. O dia vai de 1 a 31; em mês mais curto, vence no último dia. O valor é previsto,
em centavos de BRL. `fixed_bill_link(fixed_bill_id, month, transaction_id?)` liga uma ocorrência
a uma saída revisada do mês, com `transaction_id` único. O vínculo tira essa saída da intensidade
do calendário, mas conserva o total gasto. Desativar preserva os vínculos já feitos. Desde a N-5
(23/11/2026), `first_month?` e `months_count?` (1 a 12) descrevem a conta que não vence todo mês
(IPVA, IPTU): ela vale nos `months_count` meses seguidos a partir de `first_month` e repete todo
ano; os dois nulos mantêm a regra de todo mês. Um mês que já estava fechado quando a conta foi
criada não ganha vencimento novo. O "dia fixo" do Ano conta só as contas de todo mês. Faturas vêm
de `invoice`; pagamentos confirmados continuam transferências, sem nova despesa. Cadastro e
edição ficam na folha do calendário; os GETs não gravam ocorrências.

**Investimentos e fechamento.** O snapshot do fechamento guarda o valor por conta de investimento, por classe e por moeda, com o câmbio do dia, e o mês fechado não muda quando o dólar muda (ADR-11, itens 8 e 9 e o ajuste da 1.9a). Guardado em reais, valor de hoje e a regra de dedupe estão no ADR-11. A exportação completa inclui as tabelas desta seção.

**Fontes da V1 que já estão no código** (`pending/okx_sync.sql`, `quotes.sql`, `pluggy.sql`). `okx_connection` (singleton com a conta, os cursores e o último erro seguro) e `okx_api_event` (eventos normalizados da API, só leitura) servem à OKX por API (V-7); a foto diária entra em `position` com origem `api`. `quote_config` e `quote_attempt` controlam a reserva do Alpha Vantage e uma tentativa por fonte, ativo e dia (V-9). `pluggy_config`, `pluggy_item`, `pluggy_account`, `pluggy_link`, `pluggy_batch` e `pluggy_row` guardam a ligação do Meu Pluggy com as contas, os identificadores de origem e o lote de prévia, que usa `import_batch` com `format='api'` (V-1). Nenhuma delas guarda segredo: as chaves ficam só no cofre do Windows.

### 4.2 Tempo

| Entidade / F-xx | Campos principais e chaves | Regras |
|---|---|---|
| `calendar_connection` — F-20 | `id`, nome exibido, referência do cofre, escopos concedidos, estado, último erro seguro | Um vínculo Google do usuário; token OAuth só no cofre. Desconectar revoga/remove segredo e permite escolher apagar cache. |
| `calendar_sync` — F-20 | PK `(connection_id,calendar_id)`, nome, fuso, selecionada, `sync_token?`, parâmetros fixos/versionados, `generation`, último sucesso, estado | Cursor é por agenda, não por evento. Sem OAuth nesta tabela; só salvar novo cursor com o conjunto completo aplicado. |
| `external_event` — F-20, F-22 | PK `(connection_id,calendar_id,external_id,generation)`, título?, início/fim ou datas civis, fuso, estado, transparência, resposta do próprio usuário?, `recurring_event_id?`, `original_start?`, `recurrence?`, `etag?`, `updated_at_source`, `fetched_at` | Cache mínimo; cancelamento pode vir só com ID. Série/ocorrência excepcional não podem ser contadas duas vezes. Não guardar descrição, convidados ou anexos se não necessários. Ocupado apenas quando não cancelado, não recusado e não transparente. |
| `task` — F-21, F-22, F-24, F-30 | `id`, `client_id` único (UUID do cliente), título, `planned_on?`, `due_on?`, estado aberta/feita/largada, `estimate_min?`, `actual_min?`, `done_at?`, `area_id?`, `revision` | Data planejada difere do vencimento. A captura repetida com o mesmo `client_id` devolve a mesma tarefa (idempotente; base da fila offline). Estimativa atende capacidade F-22; minutos realizados opcionais atendem revisão F-24, sempre rotulados como autorrelato. Na tela, `largada` aparece como **Deixada de lado** (voz §6). Meta/marco vêm de `goal_link`, sem FK duplicada. |
| `habit` — F-23, F-30 | `id`, nome, gatilho, versão mínima, `frequency_n`, `frequency_days`, `period_anchor`, `frequency_segments` (JSON validado), alvo por registro?, unidade?, início, arquivado, `area_id?`, `auto_rule?` (JSON fechado: `acordar_ate`/`deitar_ate`, hora, tolerância), `revision` | `0<N≤D`; frequência diária ou N vezes por período explícito. Alterar frequência abre segmento datado de hoje, sem reescrever o passado; trocar para diário começa hoje (início no passado é 422 `before_today`). O período flexível cortado por uma troca fica fora da conta (nem pune nem premia). `period_anchor` é o início do segmento atual. Força derivada, não verdade gravada. |
| `habit_record` — F-23 | PK `(habit_id,local_date)`, resultado feito/mínimo/falta, valor?, minutos reais?, `recorded_at`, origem pc/celular/sono | Uma contribuição diária; repetir PUT não duplica. Ausência no dia aberto é desconhecida; dia encerrado (anterior a hoje em São Paulo) sem marca vira falta somente se elegível. A tela não oferece "falta". Marca manual muda a origem para PC e vence a marca automática do sono. Correção retroativa recalcula os dias seguintes. |
| `pause` — F-23, F-32 | `id`, `habit_id?`, `goal_id?`, início, fim exclusivo?, motivo?, `revision` | Exatamente um alvo; períodos sem sobreposição no mesmo alvo (gatilho `pause_overlap`, 409). Dia pausado não entra no cálculo e não consome dia do período; pausa de meta suspende ritmo. Encerrar pausa conserva o intervalo. |
| `day_close` — F-22 | PK `local_date`, estado rascunho/encerrado, decisões sobre pendências (JSON), linha de diário? (até 500 caracteres), `closed_at?`, `revision` | Fechar e aplicar adiar/largar tarefas na mesma transação. Decisões guardam, por tarefa, estado e dia anteriores e novos e a revisão; conflito não aplica metade. Dia futuro é 422. Reabrir é explícito: devolve as tarefas que ninguém mexeu depois (`restored`) e lista as que mudaram (`kept`). |
| `day_visit` — F-22 | linha única (`id=1`), `last_on`, `previous_on?` | Abertura do Hoje gravada por `POST /rituals/today/visit` (o GET não escreve). Dá a "última abertura em 18/10" da Volta. |
| `weekly_review` — F-24 | PK `week_start`, modo completa/curta, etapa limpar/rever/planejar, respostas por etapa, `snapshot_json?`, `finished_at?`, `revision` | Semana segunda–domingo em fuso local; outra data de início é 422 `week_start`, semana futura é 422 `week_future`. Retomar rascunho; versão curta é revisão válida. O snapshot da ficha é gravado na conclusão e não muda depois; registra cobertura e minutos estimados/autorrelatados, não atividade inventada. |
| `sleep_night` — F-25, F-54 | `id`, `wake_date`, `bed_at`, `wake_at`, `asleep_min?`, fonte manual/confirmado/gadgetbridge/garmin/google_health, `source_ref?`, `recorded_at`; único por `(wake_date, fonte)` | Data da noite é a do despertar em São Paulo. Manual e confirmado não têm `asleep_min`. Na leitura, a precedência é manual > confirmado > aparelho. Remover o manual preserva a do aparelho. |
| `day_override` — F-22 | PK `local_date`, margem 20, 30 ou 40 | Margem gravada só para o dia. Aceitar a oferta após noite curta grava 40; recusar grava a margem atual. Uma escolha por dia. |
| `weather_cache` — F-53, F-54 | linha única, provedor open_meteo/met_norway, payload JSON da resposta, `fetched_at`, `last_attempt_at` | Cache do clima do Rio, lido pelo Hoje e pelo Encerramento. Até 6 h inclusive pode servir a última leitura; depois, `data=null`. A tentativa é reservada antes do HTTP, e falha também espera 60 min. `settings.weather_enabled` (padrão ligado) liga e desliga. |

### 4.3 Metas, listas e salas

Nas medidas de metas e de progresso, `BRL` significa centavos inteiros. As colunas de medida
não têm afinidade no SQLite: um `CHECK` por unidade exige armazenamento inteiro para BRL e texto
decimal exato para as demais unidades. Custos e aportes em centavos usam colunas `INTEGER`.

| Entidade / F-xx | Campos principais e chaves | Regras |
|---|---|---|
| `life_area` — F-30 | `id`, nome, posição, arquivada | Lista simples de áreas, sem tipos definidos pelo usuário. |
| `goal` — F-30–32 | `id`, `area_id`, título, motivo?, unidade, alvo, valor inicial, início, ritmo e período?, tolerância absoluta na mesma unidade, prazo?, custo restante em minutos?, custo restante BRL?, esforço min/período?, aporte BRL/período?, modo de progresso, estado ativa/pausada/concluída/desisti | Unidades iniciais fixas: item, livro, jogo, filme, página, minuto, BRL. Meta ativa exige ao menos um custo informado; zero explícito é válido, nulo é desconhecido. Prazo opcional. Não confundir aporte com despesa nem esforço com progresso. |
| `milestone` — F-30 | `id`, `goal_id`, título, ordem, alvo parcial?, prazo?, `done_at?` | Pertence a uma meta; conclusão não acrescenta progresso automaticamente se ele já vier de outra fonte. |
| `goal_link` — F-30, F-33, F-35 | `id`, `goal_id`, `milestone_id?`, tipo tarefa/hábito/lista/item_lista/investimento/resumo_sala, FK correspondente (investimento: par conta–ativo; resumo_sala: sala+leitor+ano+medida `books_finished`/`pages_read`/`games_finished`/`play_minutes`), papel apoio/progresso | Exatamente um destino. FK de marco deve ser da mesma meta. Uma tarefa/hábito tem no máximo uma meta principal; uma meta tem uma fonte de progresso só (gatilho `mixed_progress_sources`). O par conta–ativo pode estar em vários vínculos de uma meta, mas é fonte principal de uma meta só. Item de sala individual não foi implementado: o total anual usa `resumo_sala`. |
| `goal_progress` — F-30, F-32, F-35 | `id`, `goal_id`, `observed_at`, valor absoluto, unidade, origem manual/lista/sala/carteira, qualidade measured/estimated/unknown, `source_key`, `supersedes_id?` | Observações append-only, `UNIQUE(goal_id,source_key)`. Progresso atual usa a última observação da fonte selecionada, não soma snapshots. Correção aponta para observação anterior. Nulo para desconhecido; não converter 41% de conquistas em jogos concluídos. Cada resumo de sala válido vira uma observação das metas ligadas, na mesma transação do refresh. A carteira grava o guardado do par na mesma transação da importação (falha na observação desfaz a importação). |
| `goal_state_event` — F-30, F-32 | `id`, `goal_id`, de/para, instante, motivo?, `operation_id` único | Append-only junto à atualização do estado; desisti e pausa são estados legítimos. Reativar acrescenta evento e preserva os anteriores. |
| `finite_list` — F-33 | `id`, título, domínio filme/série/curso, descrição?, arquivada | Finita e manual no MVP; sem regras dinâmicas nem busca de metadados. |
| `list_item` — F-33 | `id`, `list_id`, título, posição, estado quero/em_andamento/concluído/desisti, progresso?, total?, unidade?, `completed_at?` | Curso/série pode ter contagem de aulas/episódios, sem tabela por episódio. `% concluído=concluídos/itens`; desisti permanece no denominador e é mostrado separadamente. Remover item altera o escopo da lista de forma explícita. |
| `room_summary_cache` — F-34, F-35 | PK `(room,reader_key,year)`, `schema_version`, `generated_at`, `fetched_at`, `payload`, último erro seguro?, última tentativa | `room=reading/gaming`; `reader_key` explícito no Reading Room e vazio no Gaming Room. Payload validado antes de substituir cache. Desconhecido não vira zero; falha não apaga último sucesso. |

**Contrato das salas.** O cliente só lê `GET /api/hub/summary?year=2026` de cada sala, com seleção explícita de leitor no Reading Room. As duas salas já publicam a v1 (S-1 no Gaming Room, S-2 no Reading Room), e o esquema congelado está em `docs/contracts/hub-summary-v1.schema.json`. O JSON v1 contém sala, ano, fuso, leitor quando aplicável, `generated_at`, `now[]` (ID, título, caminho relativo e progresso com unidade/fonte) e `year` (medidas com `measured/estimated/unknown`). `fetched_at` pertence ao TomorrowPath. O cliente lê no máximo 64 KiB (bytes UTF-8, interrompe o download acima disso), sem redirect, sem proxy do ambiente e sem cookies, com timeouts de 0,5 s (conexão), 1,5 s (leitura) e 2 s (total). Valida UTF-8, JSON, versão e estrutura, nessa ordem, e confere sala, ano e leitor antes de gravar. Medida desconhecida fica `null`. Nunca consulta catálogo ou banco para completar o que o contrato não traz.

**Progresso de metas.** Escolher uma fonte principal por meta: manual, lista, resumo anual ou item de sala. Links de apoio não entram na soma. Vários itens só podem ser agregados se têm a mesma unidade, IDs distintos e regra explícita; rejeitar fonte repetida. Um item que sai de `now` não se torna concluído: preservar observação anterior com data e avisar que o resumo não cobre mais o item. Se o contrato ainda não expõe uma medida, a meta fica manual ou sem atualização, sem endpoint extra escondido.

### 4.4 Apoio operacional estritamente necessário

| Entidade / F-xx | Campos principais e chaves | Regras |
|---|---|---|
| `job` — F-11–13, F-20, F-35 | `id`, tipo, chave em voo, estado, etapa, contagens, IDs de parâmetros/resultado, erro seguro?, início/fim | Sem transações, títulos, tokens ou arquivos completos no campo de erro. Cancelamento cooperativo antes da aplicação; commit atômico não é interrompido pela metade. |
| `settings` — F-00, F-22, F-31 | PK singleton, fuso, janelas disponíveis por dia da semana, folga padrão 30%, previsões por mês (entrada, reserva e despesa por categoria)?, `revision` | Previsões são uma lista JSON de esquema fechado com mês único e IDs de categoria válidos; sem chave arbitrária. Capacidade e orçamento exigem essas entradas; sem cobertura, resposta é “faltam dados”. Hosts/portas e diretório do banco são configuração de inicialização, não editáveis pela UI. |
| `integration_state` — F-54 | `name` (PK), `status` desligada/ok/atrasada/precisa_entrar/erro, `last_success_at?`, `last_error_code?` (unavailable, unauthorized, invalid_response, timeout), `detail?` | Uma linha por integração (b3, inter, google, okx, quotes, band, mcp, tiingo, ptax e outras). B3, OKX por arquivo e a posição manual dos EUA atualizam a linha na mesma transação dos dados. GET não grava. Mostra "sem atualização desde" a data, sem zero e sem erro na tela principal. |

Não há tabela de usuário, sessão de mídia ou domínio genérico. A fila offline do celular fica no IndexedDB do aparelho; o banco guarda só os recibos do que já foi aplicado (`mobile_receipt`). Investimentos e o Meu Pluggy têm tabelas próprias (§4.1). Exportação F-19 inclui todas as tabelas de domínio e suas relações em arquivos CSV por entidade ou abas XLSX, com manifesto de versão/unidades; exclui segredos e uploads temporários. Escape de fórmulas de planilha protege títulos/descrições que começam por `=`, `+`, `-` ou `@`. Exportação e backup são operações distintas: o backup consistente do SQLite preserva o banco para restauração.

## 5. Cálculos e exemplos do apêndice

Todos os exemplos usam o [apêndice do produto](01-product-brief.md#apêndice-dados-de-exemplo-para-protótipos). Valores adicionais estão marcados como **hipótese de cálculo**. Não foi consultado dado financeiro real.

### 5.1 Capacidade do dia — F-22

> **Nomes na interface** (vocabulário fixado em `docs/brand/02-voz-e-tom.md`): o que esta seção
> chama de `capacidade` (tempo livre já sem a folga) aparece na tela como **Livre**; `Σ estimativas`
> aparece como **Planejado**; `saldo` aparece como **Sobra**. No exemplo: Livre 4 h 43, Planejado
> 1 h 25, Sobra 3 h 18. O `livre` desta fórmula (antes da folga) não aparece na tela.

`livre = duração(janelas disponíveis − união dos intervalos ocupados)`

`capacidade = floor(livre × (1 − folga)); saldo = capacidade − Σ estimativas das tarefas abertas planejadas`

União evita descontar duas reuniões simultâneas duas vezes; recortar intervalos aos limites do dia/janela. Não descontar de novo um hábito que já está na agenda. Eventos de dia inteiro ocupados bloqueiam a janela; transparentes são apenas lembretes. Sem duração de evento ou estimativa de tarefa, mostrar cobertura incompleta.

Exemplo de **24/10/2026**: hipótese de janela pessoal 08:00–18:00 = 600 min. Caminhada 45 + almoço 60 + carro 90 = 195 min ocupados. O jogo às 20:00 está fora da janela; o apêndice não informa seu fim. Livre = 405 min; capacidade com 30% = `floor(283,5)=283 min` (4 h 43). Hipóteses para as três tarefas citadas: IPVA 20 min, orçamento do eletricista 25 min, separar livros 40 min, se escolhidas para hoje. Planejado = 85 min; saldo = 198 min (3 h 18). O IPVA vencer em 30/10 não o agenda automaticamente hoje.

### 5.2 Força do hábito — F-23

Recorrência matemática verificada no Loop: `f=N/D`, `m=0,5^(√f/13)`, `S_d=m×S_anterior+(1−m)×x_d` [S4]. Usar `0≤S≤1`; exibir `100S%`, sem arredondar o estado intermediário. Hábito novo começa em `S=0` na data de início, sem simular faltas anteriores ao cadastro; percentuais do apêndice são condições iniciais fictícias do exemplo, não valores importados de histórico real. A fonte define a recorrência, não toda a política do TomorrowPath.

Para hábito diário: `x=1` se feito ou versão mínima; `x=0` se falta em dia já encerrado. Pausa congela a força; dia atual ainda aberto não reduz. Hipótese: os 72% da caminhada do apêndice são a força **antes** da marca de hoje. Com `m≈0,9480775`, fazer hoje produz `0,72m+1(1−m)=0,734538`, ou **73,45%**; faltar produz **68,26%**, sem zerar. Para leitura a 58%, fazer hoje daria **60,18%**. Não inferir as marcas passadas desses percentuais.

**Adaptação explícita para N por período:** a fonte `Score.kt` não especifica como transformar calendário flexível em `x`. No TomorrowPath, agrupar D dias elegíveis a partir de `period_anchor`, sem dias pausados; quando o período terminar, definir `x=min(1,repetições/N)` e aplicar a recorrência D vezes (`S_novo=m^D S_antigo+(1−m^D)x`). Durante período aberto, mostrar força consolidada e marcas parciais separadas. Isso evita punir descanso planejado, mas não afirma equivalência ao algoritmo completo do Loop. Violão 3×/7 dias pausado no apêndice não muda a força; o valor anterior não foi fornecido. Duas faltas só geram aviso em duas oportunidades vencidas (dias diários ou períodos flexíveis), nunca notificação em descanso ou pausa. Validar essa política antes da fase 2 (ADR-09).

### 5.3 Linha de ritmo — F-32

`esperado(t)=min(alvo, inicial + ritmo_por_período × períodos_ativos_decorridos)`

Se houver prazo e nenhum ritmo escolhido: `ritmo=(alvo−inicial)/períodos_ativos_até_prazo`. Sem prazo e sem ritmo, mostrar progresso, sem dizer atrasado. Faixa `[max(0,esperado−tolerância), min(alvo,esperado+tolerância)]`. Pausas não avançam períodos ativos; manter prazo fixo exige recalcular ritmo após a pausa e informar a mudança, nunca fazê-la silenciosamente.

Exemplo “Ler 24 livros em 2026”, 19 feitos: hipóteses de início 01/01, inicial zero, avaliação no fim de 24/10, sem pausas, alvo até fim de 31/12 e tolerância de 1 livro. São 297/365 dias: esperado `24×297/365=19,5288`; faixa **18,5288–20,5288**. Com 19, está no ritmo. Conquistas de Silksong a 41% não representam 0,41 jogo terminado.

### 5.4 Custo e “cabe / não cabe” — F-31

Comparar sempre o **mesmo horizonte**. Para cada semana: `demanda_min = esforço previsto das metas + tarefas sem sobreposição`; `oferta_min = Σ capacidade diária`. Um esforço de meta já representado por tarefa não é somado duas vezes. Para cada mês: `disponível_cents = entradas_previstas − despesas_previstas − reserva − aportes de outras metas`. Cada obrigação entra uma vez: parcelas previstas já incluídas numa categoria não são subtraídas novamente. Repetir comparação por semana/mês até o horizonte; não compensar falta em novembro com sobra em março sem saldo reservado explícito.

Previsões mensais em `settings` são entradas explícitas do usuário; mês anterior não se repete automaticamente. Por categoria, usar `max(previsão_total_da_categoria, despesas_líquidas_revisadas + parcelas_ainda_previstas_naquele_mês)`; somar categorias uma vez, incluindo uma linha explícita sem categoria quando necessária. Um limite mensal pode preencher a previsão por escolha do usuário, mas não prova que todos os gastos estão cobertos. Essa previsão é o total esperado da categoria, já incluindo suas parcelas. Aportes de meta são reservas do plano, não transações de despesa; se um custo de meta já estiver na previsão de categoria, marcá-lo no pedido de avaliação como coberto e não subtrair novamente. A resposta identifica a cobertura adotada. Falta de previsão/categoria/custo obriga a resposta de dados insuficientes.

`cabe = demanda_min≤oferta_min E aporte_necessário≤disponível_cents`. Se faltam estimativas/agenda/cobertura financeira, retornar **dados insuficientes**. “Cabe no orçamento” e “no ritmo da meta” são respostas distintas. Metas sem prazo podem comparar o ritmo escolhido ao próximo mês; isso não promete data de conclusão.

Viagem: `24.000−7.200=R$16.800` restantes; a R$1.400/mês são 12 aportes. Hipótese de aportes de nov/2026 a out/2027 e nenhuma pausa: atinge o alvo. Custo de tempo informado é zero. Usando outubro como **cenário de referência**, e supondo despesas completas, nenhuma reserva extra e repetição desse orçamento, sobra `12.400−9.870,35=R$2.529,65`; aporte de 1.400 cabe e deixa **R$1.129,65**. Isso não prova que os próximos 12 meses cabem; o apêndice não fornece suas previsões.

Leitura pede 4 h/semana. RPG tem 60 h restantes: hipótese de 10 semanas de planejamento pede 6 h/semana. Juntas pedem 10 h; se a capacidade semanal residual, já descontadas outras tarefas, for **8 h (hipótese)**, faltam 2 h: não cabe nesse horizonte. Com 4 h para RPG, levaria 15 semanas. A lista Kurosawa está em `4/10=40%`, mas não tem duração dos filmes nem custo monetário: não declarar que cabe sem informar ao menos um custo e a cobertura dos demais.

### 5.5 Parcelas futuras — F-18

Decisão da WP 1.6 (26/10/2026): sem total informado, repetir apenas nas parcelas futuras o valor
observado, como estimativa. Com total informado, dividir os centavos pelo número de parcelas e
distribuir o resto nas primeiras, preservando valores já informados. Cada linha importada nasce
com identidade própria; unir com uma previsão existente exige confirmar os IDs da parcela e do
lançamento. A exceção é a fatura em PDF: a parcela se junta sozinha à compra já vista em outra
fatura PDF quando conta, data da compra, descrição e total de parcelas são iguais e o valor só
difere no arredondamento. Essa parcela herda a categoria e a origem da parcela ativa mais recente
da compra, antes das regras; categoria arquivada ou de outro tipo não é herdada. A prévia mostra uma
estimativa; na gravação, vale a categoria atual da compra a que a parcela se ligou.

Extrato da conta do Inter e do Banco do Brasil (13/12/2026): `core/imports/inter_account.py` e
`bb_account.py` leem e conferem o saldo; `core/imports/account_statement.py` classifica; o lote, a
prévia e o desfazer são os de sempre. O nome do titular e as escolhas por contraparte ficam no
`mapping_json` de um `import_profile` com `layout: inter_conta` ou `bb_conta`, sem coluna nova. O
grupo não é gravado: sai do texto da descrição, na prévia e em Transferências. Pagamento de fatura
sem as compras do cartão no app é despesa "Fatura sem detalhe"; com elas, transferência
(`app/services/money/statement_transfers.py`). Contrato em
`docs/superpowers/specs/2026-12-12-extrato-conta-inter.md`.

Em OFX e planilhas, aplicação, resgate e remessa reconhecidos no extrato ficam como transferência pendente,
sem confirmar conta de destino nem criar contrapartida.
Confirmar e desfazer pagamento exigem meses abertos apenas para as pontas observadas. Assim, pagar
em novembro a fatura de outubro não reabre outubro, e desfazer esse vínculo também não. O
fechamento guarda a foto da fatura; o vínculo muda só o estado derivado (pago/parcial), não a foto
(auditoria A5, 09/11/2026; antes, desfazer exigia reabrir o mês da fatura).

`comprometido(m)=Σ expected_amount_cents das parcelas ativas do mês m ainda não contabilizadas como lançamento revisado naquele mês`.

Para a visão total de obrigações, incluir uma única vez a parcela realizada **ou** prevista por identidade `(purchase_id,number)`. Para “futuras”, usar meses posteriores ao mês selecionado. Não somar total original da compra, previsões e linhas da fatura entre si.

O apêndice informa **R$2.940,00 em três parcelas futuras até março**; não dá os meses/valores individuais. Hipótese demonstrativa: R$980 em novembro, janeiro e março; soma `98.000×3=294.000 centavos`. Importar a parcela de novembro troca previsão por realizado, mantendo a obrigação de novembro em R$980, não R$1.960. A linha AMAZON de R$157,90 (2/3) sugere uma terceira parcela, mas não se sabe se ela já está nos R$2.940: não adicioná-la a esse agregado de exemplo sem reconciliar sua origem.

### 5.6 Fluxo do mês e fatura — F-14, F-17, F-18

`entradas = Σ créditos revisados de receita`.

`saídas_líquidas = −Σ valores revisados de despesa/estorno por competência`.

`fluxo = entradas − saídas_líquidas`; excluir anulados, prévias e ambas as pontas de transferência. Estorno positivo reduz saídas. O saldo de cada conta inclui suas transferências observadas, sem inventar contrapartida ausente.

Outubro: `1.240.000−987.035=252.965 centavos`, ou **R$2.529,65**. Para essa conta, a hipótese é que as linhas tenham sido revisadas e já estejam incluídas no total do apêndice; enquanto houver lançamentos “para revisar”, apresentar o total provisório separado do confirmado. A fatura de R$4.312,80 já representa compras, não uma despesa adicional quando paga. Se fosse somada de novo, saídas virariam R$14.183,15 e fluxo −R$1.783,15: caso de regressão obrigatório. Pela divisão do apêndice, parcelas antigas = R$1.180 e restante da fatura = `4.312,80−1.180=R$3.132,80`; o restante precisa ser classificado antes de ser chamado de “compras novas”, pois pode conter taxas/créditos.

Restaurantes excedeu o limite em `812,40−600=R$212,40`; Mercado tem `1.600−1.480,22=R$119,78` restantes. As sete primeiras categorias somam R$7.257,22. O apêndice atualizado acrescenta Casa e manutenção R$1.123,13, Educação R$890,00 e Presentes R$600,00: `7.257,22+1.123,13+890+600=R$9.870,35`, conciliando as categorias com as saídas do mês.

## 6. API do MVP

Prefixo `/api`; routers por área. IDs internos não são caminhos de arquivo. Erro HTTP plano **`{code, message}`**, mensagem segura em pt-BR: 400 formato, 404 ausência, 409 conflito/revisão/dependência, 422 validação e 503 integração indisponível. Listas grandes paginadas com filtros explícitos; datas ISO, dinheiro em centavos, quantidades decimais como strings. `POST` de job retorna 202 e ID; consultas GET não fazem escrita de domínio. Edições recebem revisão esperada; confirmação de importação também recebe versão/hash da prévia. Erros do FastAPI, inclusive 422, usam o mesmo contrato sem ecoar conteúdo sensível.

OpenAPI deriva dos modelos Pydantic e gera `frontend/openapi.json` e `src/api/types.ts`; teste compara schema e tipos. Swagger pode ficar disponível localmente em `/docs`. Não depender do OpenAPI inteiro das salas.

O saldo manual da tela Investimentos usa `PUT /investments/balance/manual`. A chamada salva saldo e PTAX na mesma transação e substitui todas as partes do par conta–ativo apenas na data informada. O `overview` entrega um token SHA-256 do histórico desse par e das cotações USD, inclusive quando ainda não existe posição. O formulário conserva a leitura de abertura e envia o token como `expected_revision`. O servidor confere o token sob `BEGIN IMMEDIATE` e retorna 409 sem gravar nada quando o conteúdo mudou. Os endpoints de partes e importadores da 1.13 continuam disponíveis, e suas alterações invalidam o token. Decisão do coordenador na correção da 1.16, sem migração.

Cada combinação de métodos na tabela representa operações distintas no mesmo recurso; `{id}` é sempre validado no servidor.

Investimentos (WP 1.20): `POST /investments/imports/b3/preview` e `/confirm`, e
`POST /investments/imports/okx/preview` e `/confirm` recebem corpo bruto
`application/octet-stream`, com `account_id` e `filename` na query e o mesmo limite da 1.2.
O arquivo fica só em memória. A confirmação reenvia os bytes e o `preview_sha256` recebido na
prévia; o hash vincula conteúdo, fonte, conta e mês. Para B3, `month=YYYY-MM` é obrigatório
nas duas chamadas e prevalece sobre o nome; a prévia mantém os avisos de divergência das datas
internas e a confirmação exige `month_confirmed=true`. Alterar arquivo, conta ou mês exige
nova prévia. A OKX identifica Funding/Trading pelo cabeçalho. Só a confirmação grava e atualiza
`integration_state`, usando os serviços da 1.14/1.15 e sua deduplicação.

Na OKX, a prévia e o resultado contam apenas os grupos presentes no arquivo.
Cada grupo inclui as partes já registradas na mesma conta e fonte. Uma ordem de
Trading usa a data do último recebimento positivo. Para uma ordem gravada, só
um recebimento novo e posterior pode avançar a data. Um reenvio ou uma taxa
isolada não desloca o movimento entre meses. Dentro de um CSV, a validação
das linhas precede a comparação das células de IDs repetidos. Entre arquivos,
a comparação usa o registro normalizado que o hub guarda.

Ao confirmar, o serviço reconstrói a prévia dentro da transação de escrita.
Se os movimentos ou avisos conferidos mudaram, devolve `409 investment_preview_changed`
antes de gravar. Um mesmo ID com dados incompatíveis resulta em `409 okx_id_conflict`.
Veja os [testes do serviço](../../tests/test_okx_imports.py) e os
[testes da API](../../tests/test_investment_imports_api.py). A tela de envio pertence à 1.10.

| Método e caminho (após `/api`) | Efeito / F-xx |
|---|---|
| `GET /health` | Estado mínimo do processo, sem caminhos ou dados pessoais — F-00. |
| `GET /settings` | Preferências permitidas e cobertura das configurações — F-00, F-22. |
| `PATCH /settings` | Altera fuso, janelas, folga e previsões permitidas — F-22, F-31. |
| `GET /money/accounts` | Lista contas e saldos com data/cobertura — F-10. |
| `POST /money/accounts` | Cadastra conta própria — F-10. |
| `PATCH /money/accounts/{id}` | Corrige cadastro ou arquiva — F-10. |
| `GET /money/transactions` | Lançamentos por mês/conta/categoria/revisão — F-10–18. |
| `POST /money/transactions` | Exceção manual, com prévia de possível duplicata — F-10. |
| `PATCH /money/transactions/{id}` | Revisa, categoriza ou vincula estorno/IOF — F-14, F-16. |
| `GET /money/categories` | Categorias ativas e arquivadas — F-10. |
| `POST /money/categories` | Cria categoria no limite de dois níveis — F-10. |
| `PATCH /money/categories/{id}` | Renomeia, reordena hierarquia ou arquiva — F-10. |
| `GET /money/category-rules` | Regras ordenadas — F-16. |
| `POST /money/category-rules` | Cria regra aprovada a partir de correção — F-16. |
| `PATCH /money/category-rules/{id}` | Altera/desativa regra — F-16. |
| `GET /money/category-rules/coverage?month=` | Percentual de lançamentos do mês que receberam categoria por regra, sem toque — F-16. |
| `POST /money/category-rules/preview` | Simula alcance sem gravar categoria — F-16. |
| `POST /money/category-rules/apply` | Aplica regra aos IDs pendentes aprovados — F-16. |
| `GET /money/limits?month=` | Limites e consumo sem transferências — F-18. |
| `PUT /money/limits/{month}/{category_id}` | Define/substitui limite mensal — F-18. |
| `DELETE /money/limits/{month}/{category_id}` | Remove limite de mês aberto — F-18. |
| `GET /money/invoices` | Faturas, vencimentos e situação de pagamento — F-14. |
| `GET /money/invoices/{id}` | Itens, parcelas, estornos e pagamentos — F-14. |
| `POST /money/invoices` | Cadastro manual excepcional ou preparação do primeiro arquivo — F-14. |
| `PATCH /money/invoices/{id}` | Corrige datas/total e confirma conciliação — F-14, F-17. A tela é `/dinheiro/faturas/:id` (F-1). |
| `GET /money/recurring-spend` | O que se repete: valor por mês, média, total e valores mensais por estabelecimento ou categoria, só leitura. A tela é `/dinheiro/recorrentes`. |
| `GET /money/installments?from=&to=` | Compromissos com fonte/qualidade por mês — F-18. |
| `PATCH /money/installment-purchases/{id}` | Confirma identidade, total ou cancelamento; revalida previsões — F-14. |
| `GET /money/transfer-suggestions` | Candidatos próprios/fatura sem casamento automático, com as duas pontas — F-15. |
| `GET /money/transfers` | Lista as transferências confirmadas, com as pontas (F-2). |
| `GET /money/installment-purchases?account_id=` | Compras parceladas do cartão, com a revisão exigida pelo `PATCH` (F-1). |
| `POST /money/transfers` | Confirma par ou ponta identificada aguardando extrato — F-14, F-15. |
| `GET /money/transfer-groups`, `POST /money/transfer-groups/confirm` | Transferências do extrato da conta por motivo; confirma o grupo inteiro com uma conta de destino, ou nada. |
| `GET /money/invoice-payments`, `POST /money/invoice-payments/confirm` | Pagamentos do extrato com as faturas detalhadas que podem quitar; confirma vários pares, ou nenhum. |
| `POST /money/transfers/undo` | Desfaz várias transferências de uma vez, ou nenhuma. |
| `PATCH /imports/{id}/account-statement` | Nome do titular e escolhas por contraparte; refaz a prévia do mesmo arquivo. |
| `DELETE /money/transfers/{id}` | Desfaz vínculo em período aberto e devolve pontas à revisão — F-15. |
| `POST /imports/inspect` | Lê CSV/XLSX sem gravar: amostra, formatos, palpite de mapeamento e perfis que batem pelo cabeçalho; `sheet` e `header_row` opcionais — F-12. Existe (I-1, I-2). |
| `GET /imports/profiles` | Perfis salvos (mapeamento validado pelo contrato `import-mapping-v1`). Existe (I-1). Os perfis prontos por banco esperam os arquivos do T-1 (WP 1.4). |
| `POST /imports/profiles` | Salva mapeamento validado e o `category_map` da carga histórica — F-12. Existe (I-1, I-1b). |
| `PATCH /imports/profiles/{id}` | Nova revisão do perfil, exigindo nova prévia — F-12. Existe (I-1). |
| `DELETE /imports/profiles/{id}` | Apaga o perfil; recusa com `perfil_em_uso` se uma prévia ou lote confirmado o usa. Existe (I-2). |
| `GET /imports/batches/{id}/category-hints` | Textos de categoria do lote, com contagem e correspondência atual — carga histórica. Existe (I-1b). |
| `POST /imports/preview` | Aceita `cutoff_on` para CSV/XLSX; `POST /imports/{id}/commit` aceita `historical: true` em lote tabular. Existe (I-1b). |
| `GET /routine-import/template.xlsx`, `POST /routine-import/preview`, `POST /routine-import/commit`, `GET /routine-import/batches`, `DELETE /routine-import/batches/{id}` | Carga de rotina por planilha (tarefas, hábitos e metas): prévia sem estado, commit tudo-ou-nada com `preview_sha256`, desfazer que recusa se algo mudou. Existe (R-1). |
| `GET /imports` | Histórico dos lotes e possibilidade de undo — F-19. |
| `POST /imports/preview` | Recebe upload e conta/perfil; retorna job de parsing, sem lançar valores — F-11–13. |
| `GET /imports/{id}` | Prévia paginada, totais, duplicatas e erros por linha — F-11–13. |
| `PATCH /imports/{id}/rows/{row}` | Confirma interpretação, duplicata ou transação distinta — F-11–16. |
| `POST /imports/{id}/commit` | Aplica lote aprovado uma única vez — F-11–13. |
| `POST /imports/{id}/undo-preview` | Simula undo e dependências, sem mudar domínio — F-19. |
| `POST /imports/{id}/undo` | Reverte efeitos atomicamente ou recusa conflito — F-19. |
| `DELETE /imports/{id}/preview` | Descarta prévia não aplicada e upload temporário — F-19. |
| `GET /exports?format=csv` ou `format=xlsx` | Download completo das entidades de domínio, sem segredo — F-19. |
| `POST /backups` | Produz backup consistente no diretório próprio — F-00, F-19. |
| `GET /money/fixed-bills` e `POST /money/fixed-bills` | Lista e cadastra conta fixa recorrente (dia do mês, valor esperado, categoria opcional) — F-55 (WP 1.18). |
| `PATCH /money/fixed-bills/{id}` e `DELETE /money/fixed-bills/{id}?expected_revision=` | Edita, ou desativa preservando os vínculos já feitos — F-55. |
| `PUT /money/fixed-bills/{id}/links/{month}` | Liga a conta do mês a uma saída revisada, ou desliga; não grava ocorrência por GET — F-55. |
| `GET /rituals/months/{month}/calendar` | Dias do mês, ciclo da fatura, intensidade do gasto e vencimentos; só leitura — F-55. |
| `GET /investments/overview?as_of=` | Tela Investimentos: guardado, valor de hoje, onde está o dinheiro, histórico e o token `expected_revision` do saldo manual — F-52 (WP 1.16). |
| `GET /investments/summary?as_of=` | Totais por conta, classe e moeda, com origem e data — F-52. |
| `GET /investments/positions?as_of=&account_id=` e `GET /investments/positions/history` | Posição atual e histórico por par conta–ativo — F-50–52. |
| `PUT /investments/positions/manual` e `PUT /investments/balance/manual` | Posição à mão e saldo da conta dos EUA com a PTAX, na mesma transação — F-52. |
| `GET /investments/movements` e `POST /investments/movements` | Movimentações por conta, mês e tipo (paginado), e lançamento manual — F-50, F-51. |
| `GET /investments/assets`, `POST /investments/assets` e `PATCH /investments/assets/{id}` | Cadastro de ativos, com revisão esperada — F-50–52. |
| `GET /investments/prices?asset_id=` e `PUT /investments/prices` | Cotações de fechamento e cotação à mão — F-52, F-62. |
| `POST /investments/imports/{b3,okx,drivewealth}/{preview,confirm}` | Prévia e confirmação por fonte, descritas acima. A DriveWealth (V-8) exige `difference_confirmed` quando o resumo do extrato difere da soma das posições, e as classes dos ativos novos. B3 também lê Movimentação e Negociação (X-1) — F-50, F-51, F-61. |
| `POST /investments/imports/drivewealth/initial-cost` | Custo inicial de um par conta–ativo, uma vez, como `entrada_de_dinheiro` estimada — F-61. |
| `GET /okx`, `PUT` e `DELETE /okx/credentials`, `POST /okx/sync` | OKX por API só de leitura: estado, conexão (segredos só no cofre), desconexão que preserva o histórico e atualização — F-60 (V-7). |
| `GET /pluggy`, `PUT /pluggy/credentials`, `POST /pluggy/items`, `DELETE /pluggy/items/{id}`, `PUT /pluggy/accounts/{external_id}`, `POST /pluggy/sync`, `POST /pluggy/disconnect`, `POST /pluggy/missing/{transaction_id}` | Meu Pluggy: configuração, itens, mapa conta–conta, busca que monta uma prévia em `/imports`, e a decisão sobre lançamento que sumiu da origem — F-40 (V-1). |
| `GET /quotes`, `PUT` e `DELETE /quotes/keys/{provider}`, `PATCH /quotes/fallback`, `POST /quotes/refresh`, `GET /quotes/evolution` | Cotações do Tiingo e PTAX, reserva do Alpha Vantage, atualização e evolução da carteira — F-62 (V-9). |
| `PUT /goals/portfolio/allocation` | Divide um par conta–ativo entre metas — F-31, F-52. |
| `GET /jobs/{id}` | Progresso e resultado seguro — F-11–13, F-20, F-35. |
| `POST /jobs/{id}/cancel` | Solicita cancelamento antes de aplicação atômica — F-11–13. **Ainda não existe**: só `GET /jobs/{id}`. |
| `POST /jobs/{id}/retry` | Repete falha usando checkpoint/IDs, sem duplicar aplicação — F-11–13, F-20, F-35. **Ainda não existe.** |
| `GET /time/calendar/status` | Conexão, agendas e última atualização — F-20. Existe (2.1). |
| `GET /time/calendar` | Eventos do cache no intervalo, com a atualidade — F-20. Existe (2.1). |
| `PUT /time/calendar/credentials` | Guarda o Client ID e o Client Secret no cofre — F-20. Existe (2.1). |
| `POST /time/calendar/connect` | Inicia OAuth e retorna URL de autorização — F-20. Existe (2.1). |
| `DELETE /time/calendar/connection` | Desconecta, revoga o acesso e apaga o cache — F-20. Existe (2.1). |
| `PUT /time/calendar/calendars` | Seleciona `primary` e IDs adicionais, sem ampliar escopos — F-20. Existe (2.1). |
| `POST /time/calendar/sync` | Sincronização incremental ou completa, quando necessária — F-20. Existe (2.1). |
| `GET /time/google-tasks/status`, `POST /time/google-tasks/connect`, `POST /time/google-tasks/import`, `DELETE /time/google-tasks/connection` | Importação manual das tarefas abertas do Google Tasks, com consentimento incremental (`tasks.readonly`) — X-6. Existe. |
| `GET /time/blocks/status`, `GET /time/blocks`, `POST /time/blocks/enable`, `POST /time/blocks/disable`, `PUT /time/blocks/{id}`, `DELETE /time/blocks/{id}` | Blocos de tempo numa agenda própria do Google (`calendar.app.created`), só depois de o dono ligar — F-42, V-2. Existe. |
| `POST /mobile/sync` | Fila do celular: só tarefa e marca de hábito, até 100 itens por lote, com recibo por identificador; o PC vence conflitos — F-05 (2.6). Existe. |
| `GET /time/tasks` | Tarefas por data/estado/meta — F-21. |
| `POST /time/tasks` | Captura rápida; estimativa pode ser preenchida depois — F-21. |
| `PATCH /time/tasks/{id}` | Agenda, conclui, larga ou corrige tarefa — F-21. |
| `GET /time/habits` | Hábitos, marcas e força consolidada — F-23. |
| `POST /time/habits` | Cadastra gatilho, frequência e versão mínima — F-23. |
| `PATCH /time/habits/{id}` | Edita/arquiva e preserva segmentos históricos de frequência — F-23. |
| `PUT /time/habits/{id}/records/{date}` | Marca/corrige dia de forma idempotente — F-23. |
| `DELETE /time/habits/{id}/records/{date}` | Remove marca equivocada e recalcula — F-23. |
| `POST /pauses` | Pausa hábito ou meta com intervalo — F-23, F-32. |
| `PATCH /pauses/{id}` | Encerra/corrige intervalo sem perder histórico — F-23, F-32. |
| `GET /weather` | Lê só o cache do clima do Rio; `at=` (com fuso) escolhe a hora da série; `data=null` se desligado, sem dado ou com mais de 6 h — F-53, F-54. |
| `POST /weather/refresh` | Atualiza o clima se o cache venceu (60 min); o frontend chama ao abrir e a cada 60 min — F-53. |
| `PUT /weather/settings` | Liga ou desliga o clima (padrão ligado) — F-53. |
| `GET /time/sleep?from=&to=` | Noites registradas, com a precedência manual > confirmado > aparelho — F-25. |
| `PUT /time/sleep/{wake_date}` | Registra ou corrige a noite (manual ou confirmado), idempotente — F-25. |
| `DELETE /time/sleep/{wake_date}` | Remove a noite manual ou confirmada do dia e refaz as marcas automáticas dos hábitos — F-25. |
| `PUT /time/sleep/{wake_date}/margin` | Aceita (40%) ou recusa a oferta de margem após noite curta; uma escolha por dia — F-22, F-25. |
| `GET /goals/areas` | Áreas da vida — F-30. |
| `POST /goals/areas` | Cria área simples — F-30. |
| `PATCH /goals/areas/{id}` | Renomeia/arquiva área — F-30. |
| `GET /goals` | Metas por área/estado, ritmo e cobertura — F-30–32. |
| `POST /goals` | Cria meta com unidade, alvo e custo — F-30, F-31. |
| `GET /goals/{id}` | Meta, marcos, vínculos e observações — F-30–35. |
| `PATCH /goals/{id}` | Edita plano ou estado, registrando evento — F-30–32. |
| `POST /goals/{id}/progress` | Observação manual absoluta ou correção explícita — F-30, F-32. |
| `GET /goals/{id}/history` | Eventos e observações imutáveis — F-30, F-32. |
| `POST /goals/{id}/milestones` | Cria marco — F-30. |
| `PATCH /goals/{id}/milestones/{milestone_id}` | Edita ou conclui marco — F-30. |
| `POST /goals/{id}/links` | Liga tarefa/hábito/lista/item/medida da sala — F-30, F-35. |
| `DELETE /goals/{id}/links/{link_id}` | Remove vínculo e recalcula cobertura, sem apagar origem — F-30, F-35. |
| `GET /goals/{id}/fit?from=&to=&covered_by_category=` | Compara custo com tempo e orçamento no mesmo horizonte; o tempo vem das janelas de Ajustes › Horários, descontada a agenda do Google guardada quando ela está conectada e em dia (`calendar_coverage`; G-2); `no-store`, não escreve — F-31. |
| `GET /goals/{id}/portfolio` e `PUT /goals/{id}/portfolio` | Lê e grava os pares conta–ativo que formam o progresso da meta ligada à carteira (gravação atômica por revisão) — F-31, F-52. |
| `GET /lists` | Listas finitas — F-33. |
| `POST /lists` | Cria lista manual — F-33. |
| `GET /lists/{id}` | Itens e progresso — F-33. |
| `PATCH /lists/{id}` | Edita/arquiva lista — F-33. |
| `POST /lists/{id}/items` | Adiciona item ao escopo — F-33. |
| `PATCH /lists/{id}/items/{item_id}` | Edita progresso, estado ou ordem — F-33. |
| `DELETE /lists/{id}/items/{item_id}` | Remove item após aviso da mudança de denominador — F-33. |
| `POST /lists/{id}/import/preview`, `POST /lists/{id}/import` e `DELETE /lists/{id}/import/{batch}` | Importa itens de lista de um arquivo do Letterboxd, do IMDb ou do Trakt, com prévia e desfazer (X-8) — F-33. |
| `GET /time/band` e `PUT /time/band` | Pasta do Gadgetbridge e aparelho escolhido; a pasta é validada como texto local (V-10) — F-25, F-63. |
| `POST /time/band/read` e `POST /time/band/batches/{id}/undo` | Lê as noites da cópia do banco do Gadgetbridge e desfaz um lote; o registro manual vence — F-25, F-63. |
| `GET /rooms` | Portas, disponibilidade e última consulta — F-34. |
| `GET /rooms/{room}/summary?year=` | Resumo validado do cache com leitor configurado — F-35. |
| `POST /rooms/{room}/refresh` | Busca apenas endpoint de resumo fixo — F-34, F-35. |
| `PUT /rooms/reading/reader` | Seleciona ID explícito sem trocar leitor ativo da sala — F-35. |
| `GET /rituals/today?date=` | Janela, noite, capacidade, tarefas, tarefas trazidas de dias anteriores, hábitos, salas e fatura; agenda só quando conectada (`calendar_connected`); `no-store`, não escreve — F-22. |
| `POST /rituals/today/visit` | Grava a abertura do Hoje e devolve a anterior (base da Volta) — F-22. |
| `POST /rituals/today/tasks` | Muda estado e dia planejado de várias tarefas, todas ou nenhuma; revisão vencida é 409 e não aplica nada — F-22. |
| `GET /rituals/days/{date}/close` | Rascunho/resultado do encerramento — F-22. |
| `PUT /rituals/days/{date}/close` | Salva decisões ou conclui atomicamente — F-22. |
| `POST /rituals/days/{date}/reopen` | Reabre encerramento sem desfazer tarefas silenciosamente — F-22. |
| `GET /rituals/weeks/{week_start}` | Revisão, tempo por área, gastos e próximo período — F-24. |
| `PUT /rituals/weeks/{week_start}` | Salva etapa ou conclui revisão completa/curta — F-24. |
| `GET /rituals/months/{month}` | Fluxo, categorias, parcelas e estado do fechamento — F-17, F-18. |
| `POST /rituals/months/{month}/review` | Marca revisado quando pendências forem resolvidas — F-17. |
| `POST /rituals/months/{month}/close` | Grava fechamento e snapshot imutável — F-17. |
| `POST /rituals/months/{month}/reopen` | Reabre com motivo e evento, liberando correção — F-17. |

Callback OAuth é `GET /oauth/callback` no listener temporário, fora de `/api` e fora da SPA. É a única exceção intencional ao GET sem efeito: consome `state` válido de uso único e troca o código; não aceita mutação financeira. O servidor MCP (V-4) é um processo à parte, fora de `/api`. A tabela acima cobre o desenho do MVP e parte da V1; rotas que vieram depois (Ano, Diário, lembretes, IA, sugestões) não estão todas nela. A lista completa e atual é o `frontend/openapi.json`, gerado do código.

## 7. Frontend, rotas e tokens

| Rota | Ritual/área e fase |
|---|---|
| `/` → `/hoje` | Hoje reúne capacidade e próximos passos; mostrar só áreas já entregues, sem números fictícios. |
| `/hoje/encerrar` | Encerramento F-22, fase 2. |
| `/semana` | Revisão F-24, fase 2; semana, etapa e vista (`?inicio=…&etapa=…&vista=faixas`) na URL. As faixas só aparecem a partir de 1024 px (decisão 42). |
| `/mes/:month`, `/mes/:month/fechamento`, `/mes/:month/importacao` | Calendário F-55, Fechamento F-17 e Importação de extrato e fatura em OFX (WP 1.9b), ligados por um segmentado de links. |
| `/ano/:year` | Almanaque do Ano (F-43, V-3): Meses, Dias, Dinheiro e Prateleira. `/ano` abre o ano atual. Meses usa `details` (meses de parcela e lugares por categoria), `installments` (parcelas do mês e a próxima queda) e `spending` (mês com entrada e sem gastos não tem sobra) de `GET /api/rituals/years/{year}`. |
| `/diario` | Semanas do Diário com achados e a folha do dia (13/12). Cálculo em `core/money/journal.py`, leitura em `app/services/rituals/journal.py`; o nome da loja sai de `core/money/recurring_spend.py`. Fora do `/m` (decisão 77). |
| `/dinheiro/investimentos` | Carteira, histórico, fontes e datas dos valores (F-52; WP 1.16). |
| `/dinheiro/contas`, `/dinheiro/lancamentos`, `/dinheiro/faturas/:id`, `/dinheiro/transferencias`, `/dinheiro/importar`, `/dinheiro/categorias`, `/dinheiro/regras`, `/dinheiro/limites`, `/dinheiro/recorrentes` | Operações que alimentam Mês. `/dinheiro` abre `/dinheiro/contas` (decisão 74). |
| `/tempo/agenda`, `/tempo/tarefas`, `/tempo/habitos` | Fonte detalhada para Hoje e Semana. `/tempo/agenda` mostra a agenda do Google guardada (2.1); `/tempo` abre `/tempo/agenda` (decisão 74). |
| `/metas`, `/metas/:id`, `/metas/areas`, `/listas/:id` | Metas, custos, listas finitas e marcos. |
| `/salas` | Links desde a fase 1; resumo na fase 3; listas nativas também acessíveis aqui. |
| `/ajustes`, `/ajustes/<seção>` | Índice de cartões por grupo; cada seção é uma subpágina (decisão 72): Integrações, Google Agenda, Meu Pluggy, OKX, Cotações, Last.fm, Importação de planilhas, Claude (MCP), Revisão agendada, Sugestão de categoria, IA (OpenAI), Horários, Lembretes, Pulseira, Aparência e reserva, Backup, Exportar e Sobre (inclui a demonstração do céu). |
| `/comecar`, `/comecar/rotina` | Primeira experiência e carga de rotina por planilha (R-2). |
| `/m/*` | Telas do celular pelo Tailscale Serve (2.6). |

**Estado e consultas.** TanStack Query para dados do servidor; URL para mês, data e filtros; formulário local para edição não salva. Não copiar transações nem agenda para localStorage. Cache persistente de dados financeiros no navegador continua proibido. A fila offline existe só no celular e só para tarefa e marca de hábito (2.6). Atalho de captura funciona com o TomorrowPath em foco; o atalho global Ctrl+Alt+T vem do app desktop (`10-app-desktop-electron.md`).

| Família de query keys | Invalidar quando |
|---|---|
| `['money','accounts']`, `['money','transactions', filtros]`, `['money','invoices', id]`, `['money','limits', month]`, `['money','installments', intervalo]` | Commit/undo/revisão/transferência/estorno; invalidar meses efetivamente afetados. |
| `['imports', id]`, `['jobs', id]` | Alterar prévia ou job terminar; polling para estados ativos. |
| `['time','events', from, to]`, `['time','tasks', filtros]`, `['time','habits', intervalo]` | Sync aplicado, tarefa alterada, marca/pausa corrigida. |
| `['goals', filtros]`, `['goal', id]`, `['goal-fit', id, horizonte]`, `['lists', id]` | Progresso, custo, vínculo, agenda, orçamento ou lista mudarem. |
| `['rooms', room, reader, year]` | Novo resumo válido; reader/ano impedem misturar identidades. |
| `['ritual','today', date]`, `['ritual','week', start]`, `['ritual','month', month]` | Toda mutação relevante de suas fontes; respostas incluem atualidade e cobertura. |

Edições financeiras confirmadas só aparecem como concluídas após resposta do servidor. Marcar hábito pode mostrar estado pendente local, mas falha restaura a marca anterior e oferece repetir. Requisições canceladas ao navegar não devem virar aviso de “servidor offline”.

**Tokens para código (F-01; ADR-08).** A origem visual é `design-system/tomorrow-path/tokens.css` e `fonts.css`, lidos em 24/10/2026; o design system está sendo consolidado em paralelo. Na implementação, copiar `tokens.css` para `frontend/src/styles/tokens.css` com registro de origem e comparar os arquivos no gate. Copiar fontes/licenças para `frontend/public/fonts`; adaptar apenas as URLs de `fonts.css` para `/fonts/...`. Importar fonts, tokens e base uma vez no shell; componentes consomem nomes semânticos `room-ui v1`, nunca hex de marca direto. CSS BEM por componente; sem Tailwind/CSS-in-JS. Tema Dia é padrão e Noite é escolha explícita, conforme tokens atuais; atributos de área/sala só usam extensões documentadas. Mudança de token nasce no design system e é refletida no frontend na mesma entrega; não manter dois valores concorrentes. Tabelas textuais acompanham gráficos; estado tem texto/ícone, além de cor.

## 8. Segurança e privacidade

| Controle | Decisão do TomorrowPath |
|---|---|
| Escuta e Host | Bind só em `127.0.0.1`: 8792 para o PC e 8794 para a entrada do Tailscale Serve, com política própria (`04` §4.3 e §4.4); allowlist exata de Host/porta para app e dev; rejeitar fora antes de servir API ou SPA. Não confiar em `X-Forwarded-Host` no MVP. |
| Mutação | Exigir `X-TomorrowPath: 1` e validar Origin/Referer presentes contra origens locais exatas; ausência permitida só para cliente local sem navegador, que ainda precisa do cabeçalho. GET de domínio não altera dados. Callback OAuth tem validação própria de state/PKCE/expiração. |
| CORS | Nenhum middleware CORS. Frontend usa mesma origem/proxy; backend consulta salas. Não abrir LAN para facilitar testes. |
| Conteúdo | CSP restritiva, fontes/scripts locais e proibição de framing; conteúdo externo é texto, sem HTML cru. Links das salas limitados às origens cadastradas. |
| Segredos | `keyring` com backend Windows suportado [S5], namespace próprio. Refresh/access token não entram em SQLite, exportação, resposta ou log. Não usar fallback de texto se o cofre falhar. Backup exige reconectar em outro perfil Windows. |
| Arquivos | Upload por seletor, nunca abrir caminho arbitrário recebido em JSON. Arquivo temporário com nome gerado e tamanho/páginas/tempo limitados; rejeitar caminhos UNC/dispositivos. Senha PDF só em memória durante leitura. Arquivo com OCR necessário fica como não suportado neste corte, sem serviço remoto. Decisão da WP 1.2, 26/10/2026: o upload fica como BLOB em `import_upload`, apagado ao confirmar ou descartar, em vez de arquivo temporário; motivo: atomicidade com o lote e nenhum arquivo solto no disco. |
| Logs | Apenas códigos, duração, contagem e IDs internos de operação. Sem valor, descrição, conta bancária, título de evento, payload, senha ou token; também sanitizar exceções e validações. Redigir query string do callback para não registrar código OAuth. |
| Integrações | Destinos fixos HTTPS no Google; salas com IP/porta/caminho permitidos, sem redirect, cookies ou encaminhamento de cabeçalho de mutação. Sem telemetria, Gmail ou senha bancária. LLM remoto só nos dois usos que o dono liga, ambos desligados por padrão: o Claude pelo MCP (ADR-12) e a sugestão de formato de planilha pela OpenAI (ADR-13). |
| Backup e migração | `user_version` sequencial, backup consistente via API SQLite antes de reconstruir tabela [S6]. Validar integridade/FKs e versão na mesma migração; falha mantém banco anterior utilizável. Não copiar apenas `.db` aberto em WAL [S7]. Testar restauração. |
| Limite da proteção | App pessoal sem login no MVP. SQLite e backups contêm informações pessoais em claro no disco; cofre protege segredos, não os lançamentos. Não promete isolamento contra processos maliciosos no mesmo perfil Windows. |

F-41 muda a fronteira de acesso. O ADR-10 adiava o Tailscale Serve à V1 e foi substituído: a base entrou na 1.11 e as telas do celular na 2.6, ainda sem conferência com o Tailscale real (`docs/orquestracao/pendencias-do-dono.md`, passo 3). O que vale antes de expor: revisar Host/origem do proxy, identidade autorizada, proteção contra cabeçalhos forjados e armazenamento offline. Não basta trocar bind para `0.0.0.0`.

## 9. Testes e critérios obrigatórios

Esta fase entregou documentos; os testes abaixo são o plano de aceite da implementação. Não foram executados testes de produto nem abertos bancos dos irmãos.

| Camada | Estratégia e casos obrigatórios |
|---|---|
| Parsers | pytest com fixtures sintéticas/anonimizadas de cada banco aceito: OFX com encoding/formatos distintos, CSV pt-BR, XLSX, PDF com parcela/estorno/IOF/câmbio, arquivo vazio/corrompido/senha errada e total divergente. Sem números reais de conta/CPF nos fixtures. |
| Finanças | **Pagamento de fatura nunca vira gasto**, antes/depois de chegar a segunda ponta; transferência própria nunca vira receita; gasto novo, parcela antiga, previsão e estorno contados uma vez; IOF separado/incluso; saldo inicial fora do fluxo; soma em centavos. |
| Importação/undo | Repetir arquivo/commit não duplica; OFX+CSV sobrepostos; FITID divergente pede revisão; duas compras idênticas permanecem possíveis; crash antes/depois do commit; undo completo, compartilhamento entre lotes e conflito com edição posterior; reimportação após undo. |
| Tempo e metas | Reproduzir seção 5; união de reuniões sobrepostas, fora da janela, dia inteiro, fuso, estimativa ausente; pausa/retorno/correção retroativa; N por período e versão mínima; tolerância no limite, custo zero vs desconhecido, duas fontes iguais não duplicam progresso. |
| Integrações | `httpx.MockTransport`, relógio e cofre em memória: paginação, cancelamento, 410, falha na última página sem avançar cursor, 401/reautorização, 429/backoff; recorrências e exceções; sala fechada, versão errada, leitor/ano errado, unknown/estimated, redirect e corpo excessivo. |
| API | TestClient com DB temporário: `{code,message}` em todos os erros, 409 de revisão, endpoints/enum por OpenAPI, cabeçalho/Host/origem, não vazamento em validação/logs, callback inválido e repetido; nenhum GET de domínio escreve. |
| Migrações e backup | Fixture de cada versão anterior; reconstrução com backup, rollback em falha, FKs/integridade, restauração em cópia e reconexão ao cofre separada; geração de OpenAPI nunca toca banco real. |
| Frontend | Vitest/Testing Library para decisões de risco: prévia vs confirmado, falha ao marcar, duplicata ambígua, formulário com conflito e dados incompletos. Verificação de foco/teclado e contraste, texto equivalente aos gráficos. |
| E2E | Playwright, servidor e DB descartáveis: importar→revisar→fechar→reabrir→desfazer; agenda simulada→planejar→encerrar; hábito pausado; meta com custo→não cabe; sala indisponível mantendo o restante da tela. |
| Gate | `check.ps1`: lint/tipos, unidades/API/migração, OpenAPI/tipos sincronizados, build e E2E dos fluxos entregues; copiar só os comandos pertinentes do Gaming Room. Sem Docker obrigatório. |

Aceite de cada fase exige cobertura de estados vazio/carregando/erro/desatualizado, além do caminho de sucesso. Regra de cálculo nova exige fixture de fronteira, não apenas teste que repete sua implementação. Os números de sucesso do produto (tempo de fechamento, uso semanal) exigem observação do uso; teste automatizado não prova esses resultados.

## 10. Riscos, perguntas abertas e fontes

### Riscos e próximos passos

Tabela de 24/10/2026, mantida como registro. Em 23/11/2026 já estão resolvidas no código as linhas do resumo de sala (S-1, S-2 e 3.5), da PWA e do acesso externo (1.11 e 2.6) e da expansão de recorrências (`python-dateutil`, 2.1). O que segue em aberto está em `06-decisoes-pendentes.md` e em `docs/orquestracao/pendencias-do-dono.md`.

| Questão | Decisão até esclarecer / impacto |
|---|---|
| Quais bancos/cartões e PDFs reais? | F-13 depende de amostras anonimizadas. Criar somente leitores desses bancos; não prometer PDF universal. |
| Planilhas históricas e formatos | F-12 usa mapeamento CSV; XLSX entra pelo mesmo perfil conforme fontes do brief. Confirmar planilhas antes de implementar leitor. |
| Resumo de sala ainda não existe | F-35 requer trabalho aditivo futuro em cada irmão, fora desta tarefa. Até lá, links e dados desconhecidos; nunca leitura direta do banco. |
| Leitor do Reading Room e medidas de meta | Fixar reader ID e medidas expostas; `now` não é catálogo completo. Meta por item fora de `now` pode precisar de atualização manual. |
| Custos e disponibilidade incompletos | “Cabe” só com horizonte/cobertura suficientes. Janela diária, fim do jogo na TV, duração do 1:1 e estimativas não constam totalmente do apêndice. |
| Força semanal difere do Loop completo | Recorrência é a mesma; consolidação por período é adaptação proposta. Validar UX e fixtures para 3×/semana, pausas e alteração de frequência antes da fase 2. |
| OAuth e agendas compartilhadas | Confirmar consentimento/escopos em conta de teste e acesso por ID; não adicionar calendarlist ou Gmail implicitamente. Tratar token revogado sem perder tarefas. |
| Expansão de recorrências | Necessária para capacidade correta. Selecionar biblioteca mantida na implementação, testar RRULE/exceções/fusos; não escrever um interpretador improvisado. |
| Deduplicação ambígua | Conteúdo não prova identidade. Revisão extra custa tempo, mas evita apagar compra legítima. Medir o objetivo de fechamento após usar arquivos reais. |
| Undo com dependências | Pode exigir reabrir mês ou desfazer lote posterior. Interface deve antecipar a dependência e nunca perder correção silenciosamente. |
| Fechamento vs caixa | Definição por competência de fatura precisa estar visível; se o usuário pedir caixa diário consolidado, será outro relatório, não mudança silenciosa da fórmula. |
| PWA e acesso externo | F-41 continua V1; autenticação do proxy e conflitos offline precisam de desenho próprio. |
| Dependências e SQLite distribuído | Fixar versões/lockfiles e conferir correções de SQLite antes da implementação. Este documento não valida versões binárias instaladas. |

### Fontes e grau de verificação

As recomendações deste documento são decisões de projeto, não promessas dos fornecedores. Fontes técnicas externas abaixo foram abertas em **24/10/2026**; não foram executadas APIs autenticadas. Não se verificou funcionamento com contas Google, bancos ou Meu Pluggy do usuário.

| Ref. | Fonte, URL e afirmação verificada |
|---|---|
| S1 | [Google — sincronização incremental](https://developers.google.com/workspace/calendar/api/guides/sync), acesso 24/10/2026. `nextSyncToken` na última página, cancelamentos no incremental e reconstrução em 410. |
| S2 | [Google — Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), acesso 24/10/2026. Restrições de filtros com syncToken, séries/instâncias e ID `primary`. |
| S3 | [Google — OAuth desktop](https://developers.google.com/identity/protocols/oauth2/native-app) e [escopos Calendar](https://developers.google.com/workspace/calendar/api/auth), acesso 24/10/2026. PKCE/loopback e separação entre leitura de eventos e lista de agendas. |
| S4 | [Loop — Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt), acesso 24/10/2026. Recorrência da força e frequência N/D; não valida a política de pausas/períodos adotada aqui. Implementar a matemática com testes próprios, sem copiar código do projeto. |
| S5 | [keyring — documentação](https://keyring.readthedocs.io/en/latest/), acesso 24/10/2026. Backend Windows Credential Locker entre os suportados. |
| S6 | [SQLite — Backup API](https://www.sqlite.org/backup.html), acesso 24/10/2026. API própria para snapshot consistente do banco. |
| S7 | [SQLite — WAL](https://www.sqlite.org/wal.html), acesso 24/10/2026. WAL usa arquivos associados ao banco; o backup precisa tratar o estado completo. |
| S8 | [Pluggy — preços e uso pessoal](https://www.pluggy.ai/precos), acesso 24/10/2026. Conector MeuPluggy para dados próprios, gratuito e limitado a cinco conexões; revalidar condições na V1. |
| S9 | [Tailscale — Serve](https://tailscale.com/docs/features/tailscale-serve), acesso 24/10/2026. Proxy para serviço local dentro da tailnet; suporte HTTPS. Escolha e adiamento são decisões do TomorrowPath. |

Fontes locais lidas em 24/10/2026: [R1 finanças §3–5](../research/01-financas.md), [R2 rotina §3.2, §4 e §6](../research/02-rotina-e-agenda.md), [R3 interesses §7](../research/03-interesses-e-life-os.md), [A1 reuso](../research/04-reuso-dos-apps-irmaos.md), [síntese](../research/05-sintese.md), brief e decisão de integração. Modelo de formato: `C:/Users/Felipe/Documents/GitHub/gaming-room/docs/plan/03-architecture.md` e `docs/adr/*.md`, lidos sem modificações. Campos/ADRs do catálogo não foram transplantados para o modelo do TomorrowPath.

### Conferência desta entrega

- Dez seções e seis cálculos com exemplos; 34 entidades, todas com requisito F-xx na própria linha.
- Dez ADRs e índice; links locais e estrutura de tabelas conferidos, arquivos em UTF-8.
- Cálculos recalculados por script: capacidade 283 min, caminhada 73,45%/68,26%, leitura 60,18%, ritmo 19,5288 livros e fluxo R$2.529,65. Categorias atualizadas conciliam R$9.870,35.
- Somente este documento e `docs/adr/` foram escritos pela tarefa A2; sem código de produto, commits, instalações, containers ou alterações nos repositórios irmãos. Testes de execução do produto continuam sendo trabalho futuro da implementação.
