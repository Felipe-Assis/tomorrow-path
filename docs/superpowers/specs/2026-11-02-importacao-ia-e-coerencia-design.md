# Rodada de 02/11/2026: importação genérica, IA de formato, coerência da captura e lacunas

Data: 02/11/2026. Base: `main` em `e11809f` (68 de 77 WPs integrados). Este documento define o escopo, as
ondas e os modelos desta rodada. O processo de cada WP continua o de
`docs/superpowers/plans/2026-10-28-orquestracao-restante.md` (despacho, gate, revisão, merge em série) e as
regras de `.superpowers/sdd/05-plano/global-constraints.md`.

## 1. Por que esta rodada

O dono perguntou o que ficou pendente, se há incoerência entre as telas na hora de anotar uma tarefa, como está a
carga inicial de dados e se dá para importar uma planilha genérica, com IA como reserva. Três auditorias
(02/11) responderam:

- **Pendências oficiais:** 0.2, 1.4 e 1.5 (sem extratos reais), releases, X-11 e X-12.
- **Lacunas que o plano dava como feitas:** a tela da fatura é um vazio e o fechamento do mês pode travar em
  "Fatura sem conciliar" (com o Meu Pluggy ligado, trava sempre); não há tela para confirmar transferência entre
  contas nem para ligar estorno e IOF à compra; `/metas/areas` é um vazio; o "Cabe / não cabe" e as ferramentas
  de agenda do MCP ignoram o Google Agenda, que já entrou; a opção "Extrato CSV" do celular sempre falha.
- **Captura de tarefa:** 9 entradas, 4 caminhos de inserção no banco. O app desktop duplica tarefa (sem
  `client_id`, sem trava de envio) e corta o título em 200 caracteres (o resto aceita 500). Anotar pelo
  Encerramento deixa a lista velha e o "Encerrar o dia" dá 409. Área só se escolhe na captura do PC e nunca
  depois. Tarefa importada do Google Tasks nunca aparece no Hoje nem na Semana. Rótulos diferentes para a mesma
  coisa ("Para quando" e "Planejada para"; "Quanto tempo" e "Estimativa (min)"; "Guardar" e "Salvar").
- **Importação:** só OFX entra como extrato. Não há CSV/XLSX genérico, mapeamento de colunas, perfil salvo,
  primeira carga nem carga em lote de tarefas, hábitos e metas. Não há IA remota.
- **Docs:** README, `docs/README.md`, guia, brief, arquitetura, plano e CHANGELOG ainda falam em "fase de
  planejamento" ou dizem que celular, Google e app desktop não existem.

## 2. Decisões do dono (02/11/2026)

| # | Decisão |
|---|---|
| 1 | Chave da OpenAI em Ajustes, gravada no cofre (`openai.api_key`), com "Trazer do .env" uma vez a partir de `OPENAI_API_KEY`. |
| 2 | Para a OpenAI saem **linhas mascaradas com valor**, não só a estrutura. Exceção à G4 registrada no ADR-13. |
| 3 | Carga inicial cobre **dinheiro** (planilha antiga ou extrato de qualquer banco, com mapeamento de colunas e perfil salvo) **e rotina** (modelo de planilha para tarefas, hábitos e metas). |
| 4 | Entram também: fatura e transferências, áreas da vida, agenda no "Cabe" e no MCP, docs atualizados. |

## 3. Decisões do orquestrador

- **Importação genérica é a 1.4 sem os perfis por banco.** O leitor tabular com mapeamento entra agora. Os
  perfis prontos por banco continuam esperando os extratos reais (0.2); quando chegarem, viram perfis salvos do
  mesmo formato. O critério "layout desconhecido nunca é lido errado" continua: arquivo sem perfil vai para o
  mapeamento, nunca para um palpite gravado.
- **Contrato único de mapeamento:** `docs/contracts/import-mapping-v1.schema.json`. O perfil salvo (I-1), a
  sugestão da IA (A-1) e a tela (I-2) usam o mesmo formato. Mudança no contrato só pelo orquestrador.
- **A IA propõe como ler, nunca os números** (ADR-13). Para PDF (I-3), cada valor proposto tem de aparecer
  literalmente na linha de origem e a soma tem de bater com o total impresso, quando houver.
- **Carga de rotina por modelo de planilha, sem IA:** cabeçalhos fixos em pt-BR, tolerantes a caixa e acento,
  prévia linha a linha, lote que se desfaz. Mapeamento livre fica para quando houver pedido.
- **Uma inserção de tarefa:** `insert_task(con, body)` em `app/services/time/tasks.py` (feito pelo orquestrador
  em `e11809f`). A C-1 leva o celular, a proposta e o Google Tasks para ela; a R-1 usa a mesma função.
- **Tarefa do Google Tasks com prazo** passa a ter `planned_on = due_on` na importação (aparece no Hoje e na
  Semana no dia do prazo). Sem prazo, continua sem dia.
- **Área arquivada** é recusada na criação, como já é na proposta e no MCP.

## 4. Ondas

No máximo 6 workers ao mesmo tempo (limite de portas do Windows). Ao fim de cada etapa, o orquestrador roda
`/product-management:brainstorm` sobre o que entrou, registra lacunas e oportunidades em
`docs/orquestracao/execucao.md` e ajusta a etapa seguinte.

### Etapa 1 — base (sem dependência entre si)

| WP | O quê | Implementa | Revisa | Porta e2e |
|---|---|---|---|---|
| C-1 | Captura coerente no app web e no backend | Opus 5.5 medium | Terra high (código) | 8811 |
| C-2 | Captura do app desktop sem duplicata | Sonnet 5.5 medium | Terra high | 8812 |
| I-1 | Leitor tabular CSV/XLSX com mapeamento e perfil salvo | Sol high | Astra medium | 8813 |
| A-1 | Base de IA remota (OpenAI): cofre, mascaramento, registro, sugestão de mapeamento | Sol high | Astra high (segurança) | 8814 |
| R-1 | Carga de rotina por planilha: backend | Sonnet 5.5 medium | Terra high | 8815 |
| F-1 | Tela da fatura: conciliar, parcelas, estorno e IOF ligados à compra | Opus 5.5 high | Sol medium (código) + Opus medium (tela) | 8816 |

### Etapa 2 — telas e PDF (depois do merge da etapa 1)

| WP | O quê | Implementa | Depende de |
|---|---|---|---|
| I-2 | Tela de importação genérica: detectar, mapear, salvar perfil, "Pedir sugestão à IA"; Ajustes › IA; corrigir o CSV do celular | Opus 5.5 high | I-1, A-1 |
| I-3 | PDF de banco sem leitor: texto local, IA com linhas mascaradas, conferência de valor e total | Sol high | A-1, I-1 |
| R-2 | Tela de carga inicial e página "Começar" (primeiro uso) | Opus 5.5 high | R-1, I-1 |
| F-2 | Transferências entre contas: sugerir, confirmar, desfazer | Opus 5.5 medium | — |
| G-1 | Áreas da vida: tela para criar, renomear, arquivar | Opus 5.5 medium | — |
| G-2 | Google Agenda no "Cabe / não cabe" e nas ferramentas de agenda do MCP | Sol high (MCP é borda) | — |

### Etapa 3 — docs, correções e fechamento

| WP | O quê | Implementa |
|---|---|---|
| D-3 | README, `docs/README.md`, guia do usuário, brief, arquitetura, plano 05, 06, CHANGELOG, `dev/celular.md` | Sonnet 5.5 medium, Haiku low na linguagem |
| fixes | Achados alto e médio das revisões e do brainstorm | autor, um degrau acima |

## 5. O que seria fracasso mesmo com tudo verde

- Qualquer valor, descrição ou nome real em fixture, log, relatório ou mensagem do Orca.
- Um envio à OpenAI sem prévia confirmada, em segundo plano, do celular, ou com a chave em arquivo de texto.
- Um número na tela que veio da IA sem passar pelo leitor local e pela conferência.
- Arquivo de layout desconhecido gravado com palpite.
- Duas tarefas criadas por um só Enter, em qualquer entrada.

## 6. Arquivos de conflito previsível

`app/main.py` (registro de router), `app/db.py` (`_MIGRATIONS`, numerado pelo orquestrador),
`app/services/money/exports.py` (tabela nova na exportação), `frontend/src/app/routes.tsx`,
`frontend/openapi.json` e `src/api/types.ts` (regenerados no merge), navegação de Ajustes. Cada WP cria a sua
pasta e acrescenta só uma linha nesses arquivos.
