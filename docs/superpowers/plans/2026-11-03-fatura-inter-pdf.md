# Importação da fatura Inter em PDF — plano de implementação e orquestração

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Etapas usam caixas para acompanhamento. Implementação e aceites concluídos em 03/11/2026; evidências em `docs/orquestracao/2026-11-03-fatura-inter-pdf.md`. A limpeza dos temporários em X foi bloqueada pela revisão automática.

**Goal:** importar a fatura Inter em PDF com conferência, prévia, vínculo à fatura e possibilidade de desfazer, sem duplicar gastos ou pagamentos.

**Architecture:** leitor local e determinístico com pdfplumber, integrado ao pipeline de importação existente. Metadados da fatura acompanham o lote; a confirmação cria ou associa o documento e os lançamentos atomicamente. A UI reutiliza Mês › Importação, Dinheiro › Fatura e o envio móvel.

**Tech Stack:** Python 3.12, FastAPI, SQLite, pdfplumber já instalado, React/TypeScript, pytest e Playwright existentes.

**Spec:** requisitos e decisões deste documento; complementa `docs/plan/05-plano-de-implementacao.md` (0.2, 1.5), `docs/plan/03-arquitetura.md`, ADR-03 e ADR-05. Para este cartão, a informação do dono em 03/11/2026 substitui a premissa antiga: o Inter fornece a fatura apenas em PDF.

## Restrições globais

- Processamento local, sem IA remota, OCR ou dependência nova de produção. Não esperar a I-3 nem a revisão da A-1 para executar este leitor.
- Escopo inicial: layout da amostra disponibilizada. Outros layouts são recusados explicitamente; não prometer suporte universal a PDFs do Inter.
- Dinheiro em centavos inteiros; despesa negativa, estorno positivo. Total impresso é metadado, nunca um lançamento.
- Arquivo real não entra em fixture, commit, relatório público ou serviço externo. Não persistir identificadores do cartão para reconhecer layout.
- Manter upload temporário conforme ciclo existente de `import_upload`; senha nunca em banco, query string, logs ou temporário. Amostra sem senha: PDF protegido é erro recuperável na primeira entrega, não novo fluxo de credenciais.
- Não alterar migrações aplicadas. Não usar `period_key` para substituir lotes de cartão: manter `None`.
- Respeitar meses fechados, revisões otimistas, categorias manuais e dependências do desfazer.
- Testes e artefatos descartáveis em `X:/dev-tmp/tomorrow-path/inter-pdf/`. Se X: indisponível, informar; não voltar silenciosamente ao C:.

## Evidências e desenho funcional

Análise em 03/11/2026, por três agentes de investigação (backend, UI e PDF), sem alterações no produto. A chamada real a `extract_pdf` da amostra devolveu `PdfReadError: pdf_layout_unknown`.

- A amostra tem 15 páginas e texto extraível, sem criptografia.
- O levantamento encontrou 117 linhas do ciclo atual nas páginas 3–11, incluindo 47 parceladas. As páginas 12–13 apresentam próxima fatura/saldo futuro e devem ficar fora do realizado atual.
- A soma de controle do documento é: débitos do ciclo menos estornos igual ao total impresso. Há também pagamento por débito automático relativo ao ciclo anterior. Incluí-lo na soma atual produziria resultado incorreto. Os valores reais foram conferidos em memória e não são reproduzidos no plano versionado.
- Seis IOFs já estão dentro dos débitos; não somar novamente os resumos de encargos. A fixture deve usar valores sintéticos e expectativas próprias.
- Datas de compra têm ano explícito, inclusive de anos anteriores. A data de corte encontrada na seção futura não pode ser usada como fechamento atual.
- Cartões físicos/virtuais têm cabeçalhos repetidos; destino inicial é uma conta consolidada escolhida pelo dono.
- Moeda original e cotação aparecem em linhas auxiliares; IOF não deve ser vinculado à compra apenas pela proximidade.

O usuário escolhe a conta de cartão e o PDF, aguarda a leitura e confere competência, fechamento, vencimento e totais. Data ausente precisa de confirmação: nome do arquivo e vencimento não bastam para afirmar a competência. Depois revisa as possíveis duplicatas, confirma e abre a fatura para categorização e conciliação já existentes.

O pagamento anterior aparece em um resumo separado, com data e valor, como informação do documento. Na primeira entrega não cria receita nem transferência automaticamente: o vínculo ao extrato usa o fluxo de transferências existente. Isso evita inventar a conta de origem ou pagar a fatura errada.

"Total do PDF confere" comprova extração; "fatura conciliada" continua exigindo revisão dos itens e ação explícita. A conferência do PDF considera todas as linhas do documento, enquanto o resumo de importação distingue o que será criado, vinculado ou já existia.

### Contrato a estabilizar antes da implementação paralela

Criar no módulo neutro `core/imports/pdf/card_statement.py` os tipos imutáveis `CardStatementMetadata` e `StatementPayment`, reutilizados pelos adaptadores, evitando import circular com o registro PDF. `inter.py::parse_text(text: str) -> ImportBatch` devolve linhas atuais e metadados opcionais em `ImportBatch.card_statement`; DriveWealth mantém o valor padrão `None`. `ParsedDocument` recebe o mesmo campo opcional. Pagamentos anteriores são metadados separados das `NormalizedRow`.

Campos de `CardStatementMetadata`: `bank` (literal `inter`), `competence_month: str | None`, `closes_on: date | None`, `due_on: date`, `informed_total_cents: int`, `parsed_total_cents: int`, `difference_cents: int`, `previous_payments: tuple[StatementPayment, ...]`. `StatementPayment` contém `posted_on: date` e `amount_cents: int` positivo. Não preencher datas que o documento não informa. Diferença = interpretado menos impresso; só zero permite continuar.

Expor no `BatchOut` o campo opcional `card_statement`, incluindo esses dados mais `invoice_id: int | None`, `confirmed: bool` e a revisão da fatura alvo quando existente. Datas são ISO no HTTP. Persistir a estrutura validada em coluna JSON opcional do lote e o estado necessário ao desfazer em snapshot de propriedade do lote. Usar os padrões JSON e revisão existentes, sem tabela de perfis PDF.

Adicionar `PATCH /api/imports/{batch_id}/card-statement`: entrada estrita com `expected_revision`, `competence_month`, `closes_on`; saída `BatchOut`. Confirma datas, resolve fatura existente por conta/competência e captura sua revisão. O vencimento e total extraídos não são editáveis nesta ação. Toda alteração de competência refaz decisões e verificações dependentes dela antes de confirmar, evitando reaproveitar uma prévia inconsistente. Nenhuma fatura/transação financeira é criada pelo PATCH.

O commit existente exige `confirmed=true`, diferença zero e revisão atual da fatura alvo. Fatura existente com datas/total diferentes exige correção explícita na tela da fatura e nova confirmação da prévia; não sobrescrever. Cria fatura quando ausente; associa itens existentes aceitos como duplicatas apenas quando não pertencem a outra fatura. Conflito de vínculo bloqueia. Mesma conta e mês não significam autorização para substituir um lote anterior.

O undo restaura apenas vínculos/metadados cuja revisão ainda corresponde ao efeito do lote. Fatura criada pelo lote só pode ser removida se não houver edição, pagamento, outro lote ou dependência posterior; caso contrário, bloquear e mostrar a dependência. Guardar snapshots e revisões para provar essa condição. Reusar a transação SQLite e o plano de undo existentes.

Regras adicionais fechadas na revisão do plano:

- Nova prévia começa com `confirmed=false`. O PATCH valida e confirma atomicamente; mudança de datas/alvo invalida a confirmação anterior e só volta a confirmar depois de revalidar, sempre incrementando a revisão.
- Duplicata precisa ter competência igual à confirmada e vínculo de fatura compatível. Competência diferente bloqueia e exige correção explícita; a chave de conteúdo atual não inclui competência.
- A criação da fatura neste fluxo deve permitir associação restrita: não chamar a associação ampla de `create_invoice`, que hoje captura todos os itens sem fatura da conta/mês. Criar o documento sem essa captura e vincular apenas itens aceitos pelo lote, com snapshot. Gasto manual alheio ao lote permanece intacto.
- No commit, reconsultar conta/competência mesmo se a confirmação encontrou fatura ausente: criação concorrente devolve conflito. Em fatura existente, validar também saldo anterior e ajustes; pagamento anterior não preenche esses campos.
- Divergência de extração produz lote `failed`, com `total_divergente`, seguindo erro de leitor existente; não há resumo conferido nem confirmação disponível nesse estado. A primeira entrega não oferece edição das linhas para forçar a soma.
- P2 testa competência divergente em duplicata, criação concorrente, gasto manual alheio ao lote e undo de vínculo a duplicata preexistente, restaurando `invoice_id` sem apagar ou invalidar a transação.

## Orquestração

| Tarefa | Responsável sugerido | Depende de | Entrega e arquivos sob sua responsabilidade |
|---|---|---|---|
| P0 — contrato e amostra | Coordenador + backend | — | Ratificar contrato acima, fechar inventário e listar casos ambíguos antes do código |
| P1 — leitor e fixtures | Agente de parsing Python | P0 | `core/imports/pdf/`, `tests/test_inter_pdf.py`, fixtures PDF e privacidade |
| P2 — serviço e API | Agente backend | P1 | `app/services/imports/`, modelos/rotas, migração e domínio de fatura/undo |
| P3 — UI desktop e móvel | Agente frontend | P0; integração após P2 | Importação, resumo, envio móvel, erros e testes frontend |
| P4 — integração e revisão | Revisor independente + coordenador | P2, P3 | E2E, regressões, documentos e conferência local da amostra |

P1 e estrutura da P3 podem ocorrer em paralelo depois do contrato, com mocks apenas nos testes. P2 pode preparar schema/API em paralelo contra o contrato ratificado; sua validação integrada espera P1. O backend é dono do OpenAPI e entrega a geração ao frontend após congelar o contrato; não permitir edições concorrentes em tipos gerados. Revisor não implementa a mesma tarefa que revisa. Cada worker recebe escopo, caminhos, interfaces, critérios de aceite e aviso de que há outros agentes trabalhando; não reverter mudanças alheias.

Modelos aprovados para execução: P1 e P3 com GPT-6.1 Sol/high; P2 com GPT-6.1 Sol/xhigh; revisão técnica com GPT-6 Astra/high; revisão da UI com Claude Opus/high, após P3 e antes do aceite final. A revisão da UI inclui a interface funcionando, estados de erro e uso em celular, além do código. Conferir modelo e esforço efetivos no recibo de cada lançamento.

Na execução, usar worktrees isolados pelo mecanismo adotado no ambiente e uma branch de integração. Se executar sob Orca, criar Run/Tasks/Dispatches com dependências acima, aguardar e validar `worker_done` e liberar workers conforme a skill. Execução autorizada em 03/11/2026; Run `run_ba527ffe3f9e`, branch de integração `feat/inter-pdf`.

## Foco da revisão

1. Pagamento anterior e resumos de financiamento confundidos com gastos do ciclo: testes P1 e P2.
2. Total correto com linha perdida e outra duplicada: inventário por seção, multiplicidade e testes P1.
3. Parcelas antigas atribuídas ao mês da compra ou corte futuro usado como fechamento: P1/P2/P3.
4. Reemissão ou vínculo com item manual alterando silenciosamente fatura existente: P2.
5. Falha parcial, concorrência e undo depois de pagamento/edição: P2/P4.

## P0 — fixar o contrato e o inventário

- [x] Conferir localmente páginas de lançamentos, resumo e futuro pela extração de texto e layout. Registrar seções, contagens e equação; não armazenar dados de identificação no relatório.
- [x] Validar as decisões acima com os contratos de `NormalizedRow`, `InvoiceIn`, `InvoicePatch` e migrações disponíveis no momento da execução; reservar o próximo número de migração em `app/db.py`.
- [x] Montar expectativas sintéticas independentes para despesas, estornos, pagamento anterior, parcelas, IOF e USD. Incluir caso com soma compensada indevidamente para provar que total isolado não basta.
- [x] Revisão do contrato antes de liberar P1/P3. Saída: assinaturas, esquema e política de datas inequívocos.

## P1 — leitor Inter e fixtures

**Arquivos:** criar `core/imports/pdf/inter.py`, `tests/test_inter_pdf.py`; alterar registro `core/imports/pdf/__init__.py`, `tests/fixtures/pdf/gerador.py` e README. Estender teste de privacidade existente para a fixture.

**Interface:** `parse_text(text: str) -> ImportBatch`; metadados definidos acima; `namespace='pdf:inter:card'`, `parser_version='inter-card-v1'`, `period_key=None`. Não inventar FITID.

- [x] Escrever testes dourados com valores sintéticos: contagem, soma por tipo, parcelas e metadados exatos. Exigir `parsed_total_cents == informed_total_cents` e `difference_cents == 0`.
- [x] Rodar e confirmar falha antes de implementar.
- [x] Gerar PDF sintético reproduzindo seções, cabeçalhos repetidos, várias páginas e linhas quebradas; não apenas texto linear artificial.
- [x] Implementar reconhecimento por conjunto de marcadores do layout, com seleção única e sem afrouxar o reconhecimento DriveWealth. Preservar caminho de erro para layout ambíguo.
- [x] Ler apenas seções conhecidas, separar pagamentos anteriores, parcelas, estornos e moeda original. Não associar IOF automaticamente sem evidência. Recusar linhas monetárias não reconhecidas dentro da seção atual.
- [x] Testar limite de crédito, pagamento mínimo, planos de financiamento, resumo de juros e próxima fatura excluídos; anos anteriores, compra repetida legítima, texto vazio, inválido, protegido, cabeçalho alterado, divergência e quebra de página.
- [x] Rodar `uv run pytest tests/test_inter_pdf.py tests/test_drivewealth_pdf.py -q --basetemp=X:/dev-tmp/tomorrow-path/inter-pdf/pytest-p1`; resultado esperado: todos passam. Rodar varredura de privacidade com configuração local de termos proibidos, sem imprimir termos.
- [x] Commit: `feat: ler fatura Inter em PDF`.

## P2 — backend, persistência e confirmação atômica

**Arquivos:** `app/services/imports/readers.py`, `batches.py`, novo `card_statement.py` nessa pasta para validação/metadados, `app/models/imports.py`, `app/routers/imports.py`, `app/services/money/invoices.py`, `app/db.py` e nova migração `app/migrations/pending/card_statement_import.sql`.

**Interfaces:** `read_card_pdf(content: bytes) -> ParsedDocument` em `readers.py`, registrado em `READERS[Source.pdf]`; PATCH e `BatchOut.card_statement` conforme contrato. Reutilizar criação de fatura e undo existentes; manter essa política fora do leitor puro.

- [x] Adicionar testes em `tests/test_imports_api.py`, `test_imports_service.py`, `test_imports_migration.py`, `test_money_links_imports.py` e `test_money_invoice_screen_api.py`; confirmar que falham antes da implementação.
- [x] Acrescentar migração aditiva e serialização validada. Conta de destino precisa ser cartão ativo; total monetário e datas validados no servidor. PDF DriveWealth não pode entrar como fatura.
- [x] Integrar leitura e PATCH de confirmação de datas. Fatura sem competência/fechamento confirmados não pode ser aplicada. Não alterar política de saldo de abertura silenciosamente para acomodar compras antigas.
- [x] Implementar commit e snapshots de undo na mesma transação dos itens. Extrair regra compartilhada de conferência apenas se necessário para não duplicar a fórmula atual. Não marcar conciliação final automaticamente.
- [x] Testar hash repetido idempotente, PDF regenerado sem duplicação, dois commits concorrentes, fatura existente, mudança de revisão entre prévia/commit, conta errada, mês fechado, total divergente, rollback completo e undo com dependências.
- [x] Testar duas compras iguais, parcela n e n+1, cruzamento PDF/manual/OFX e duas prévias do mesmo documento; conferir todos os itens finais da fatura, não apenas os novos do lote.
- [x] Testar pagamento anterior sem receita/transferência nova; importação do extrato continua responsável pela confirmação do pagamento no fluxo existente. Testar que previsões parceladas não viram despesas extras.
- [x] Rodar os cinco módulos de teste acima mais P1 com `uv run pytest ... -q --basetemp=X:/dev-tmp/tomorrow-path/inter-pdf/pytest-p2`; exigir aprovação e regressão OFX/CSV/XLSX preservada.
- [x] Gerar contrato com `uv run python scripts/gen_openapi.py`; no frontend, `npm run gen:api`. Revisar diff e entregar contrato à P3.
- [x] Commit: `feat: importar PDF Inter com vínculo à fatura`.

## P3 — UI de importação, fatura e celular

**Arquivos:** `frontend/src/views/Mes/Importacao/Mapeamento/model.ts`, `Importacao/index.tsx`, novo `Importacao/FaturaResumo.tsx`; `frontend/src/views/Mobile/Upload.tsx`; fatura existente em `frontend/src/views/Dinheiro/Fatura/` apenas onde necessário para navegação/atualização. Tipos gerados em `frontend/src/api/types.ts`.

**Interface:** usar `BatchOut.card_statement`, PATCH de confirmação e `invoice_id` após commit. Servidor é autoridade sobre bloqueios; UI não calcula conciliação financeira.

- [x] Consultar skills frontend-design e frontend-design-premium antes de alterar UI e preservar referências existentes em `docs/design`; nenhuma tela nova é necessária.
- [x] Ampliar `importKind()` para `pdf`; atualizar `frontend/tests/importacao.test.ts` com `.pdf` e `.PDF`, preservando detecção tabular.
- [x] Aceitar PDF no seletor e enviá-lo diretamente a `/api/imports/preview?format=pdf`, sem inspeção tabular. Exibir/filtrar conta de cartão compatível, mantendo validação backend.
- [x] Resumo com competência, fechamento confirmável, vencimento, total do PDF, total interpretado e diferença. Separar pagamento anterior e montante novo a importar. Mensagem de competência substitui “cada lançamento entra no mês da própria data”.
- [x] Estados: lendo, falhou, aguardando datas, duplicatas/conflitos, pronto, confirmando, importado e descartado. Confirmação permanece bloqueada durante leitura, datas pendentes, divergência ou conflito. Ao retomar prévia, dados persistidos reaparecem.
- [x] Mensagens específicas para PDF inválido, protegido, sem texto, layout desconhecido e `total_divergente`; não sugerir CSV para este cartão. Exemplo: “Não foi possível conferir esta fatura. Nenhum lançamento foi importado.” Nunca afirmar que nenhum dado temporário foi salvo.
- [x] Depois do commit, oferecer “Revisar fatura” com `invoice_id`. Invalidar consultas de fatura/dinheiro, lotes e mês para não deixar totais antigos na tela.
- [x] No celular, adicionar “Fatura Inter em PDF”, enviar como PDF bancário e manter revisão no PC. Caso destinos não exponham tipo de conta, backend deve acrescentá-lo ao DTO de destino antes de habilitar filtro; não inferir tipo pelo nome. Arquivo não entra em fila offline.
- [x] Escrever testes para os estados acima e rodar `npm test -- --run tests/importacao.test.ts`, `npm run check:api`, `npm run lint`, `npm run build` em `frontend`; direcionar saída descartável para X: na execução.
- [x] Commit: `feat: revisar importação da fatura Inter`.

## P4 — aceite integrado e documentação

**Arquivos:** `frontend/e2e/importacao.spec.ts`, `fatura.spec.ts`, `mes.spec.ts`, `mobile-revisions.spec.ts`; `README.md`, `docs/guia-do-usuario.md`, `docs/orquestracao/{progresso,pendencias-do-dono}.md`, `docs/plan/06-decisoes-pendentes.md`, `CHANGELOG.md`. Marcar a correção histórica em `docs/brainstorm/05-rodada-1102-etapa2.md` sem apagar o contexto original.

- [x] E2E com fixture sintética: PDF → datas → revisão de duplicatas → confirmar → abrir fatura → revisar itens → conciliar → fechar mês. Em cenário separado, desfazer antes do fechamento; depois de fechar, exigir reabertura conforme regra existente.
- [x] Testar divergência/layout desconhecido sem criar gastos, continuação da prévia enviada pelo celular e retomada depois de reload. Cobrir 390 px/desktop, teclado, foco, claro/escuro e axe.
- [x] Rodar Playwright com `TOMORROW_PATH_E2E_DATA_DIR` e `PLAYWRIGHT_OUTPUT_DIR` em X:, porta exclusiva e banco descartável. Não reutilizar banco de desenvolvimento nem teste em uso por outra sessão.
- [x] Conferir amostra real apenas em ambiente local descartável: contagens, soma, parcelas, IOF, USD e pagamento anterior. Isso não autoriza importar a amostra no banco pessoal. Limpar o banco/capturas após conferência.
- [x] Executar regressões relevantes de importação e fatura e checks de lint/tipos/API; revisor independente examina contrato, dinheiro, privacidade, atomicidade e undo. Não aceitar só screenshots ou soma final como prova.
- [x] Atualizar documentos: suporte restrito ao layout validado, procedimento, limites e PDF como único formato disponível do Inter. Adicionar anotação de correção ao brainstorming antigo; retirar indicação de que CSV/OFX resolve essa fatura. Revisar referências a T-1/0.2/1.5 sem declarar outros bancos concluídos.
- [x] Commit da integração e documentação. Commits integrados na `main` local; árvore do worktree limpa e HEAD contido no destino conferidos. Worktree e branch de integração removidos pelo Orca; alterações preexistentes de outras tarefas preservadas.
- [ ] Remover os temporários em `X:/dev-tmp/tomorrow-path/inter-pdf/`: bloqueado pela revisão automática, inclusive com caminho literal conferido. A implementação e os aceites estão concluídos; esta limpeza permanece pendente.

## Critério de conclusão e oportunidades posteriores

Concluído quando a fixture passa pelo fluxo completo, a amostra real confere localmente, uma repetição não duplica gastos, falhas não deixam efeitos financeiros parciais, undo respeita dependências e a UI explica competência/pagamento anterior. Suporte não depende de CSV alternativo nem de envio a IA.

Depois, mediante necessidade: outras versões do layout e meses; reconhecimento/vínculo assistido do pagamento anterior ao extrato; sugestões conservadoras de identidade de parcelas entre faturas; senha em memória com desenho compatível com jobs; leitor de outros bancos. Não incluir esses itens na primeira entrega como dependências hipotéticas.

### Verificações deste planejamento

- [x] Código e documentação investigados por backend e frontend.
- [x] Amostra analisada localmente, contagens/equação e seções futuras identificadas.
- [x] Rejeição atual confirmada executando o leitor instalado.
- [x] Plano com contratos, responsáveis, dependências, testes e critérios de aceite.
- [x] Implementação e testes da funcionalidade: execução e revisão concluídas em 03/11/2026.

A ferramenta TodoWrite não está exposta nesta sessão; as caixas deste documento registram o acompanhamento possível, sem alegar uso de ferramenta indisponível.
