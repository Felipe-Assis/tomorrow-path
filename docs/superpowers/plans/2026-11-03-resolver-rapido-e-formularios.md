# Resolver rápido e campos de competência/data

> Execução solicitada pelo dono após importar a fatura Inter. Reusar o fluxo e os componentes existentes; não criar outro sistema de categorias.

## Objetivo

Evitar revisar 116 lançamentos individualmente. As regras aprovadas já categorizam na importação; faltam regras ativas, visibilidade na prévia e uma ação de revisão em lote. Corrigir também o campo de competência que aceita texto de data inválida quando o navegador não suporta `type=month`.

## Decisões de produto

- Regras continuam em Dinheiro › Regras, com link visível e contagem de regras ativas no fluxo.
- A importação PDF mostra a categoria de cada item e quantos estão sem categoria; categorias já atribuídas pelas regras são preservadas.
- Resolver rápido fica em Dinheiro › Lançamentos, respeitando mês, conta e categoria dos filtros. Também pode ser aberto pelo destino da importação.
- Agrupar para apresentação por conta, tipo e descrição normalizada sem o sufixo de parcela. Não alterar descrição nem identidade financeira. Mostrar itens/datas/valores ao expandir e permitir escolher itens dentro de cada grupo.
- Nada fica selecionado por padrão. Oferecer selecionar os que já têm categoria e aplicar categoria aos selecionados. Escolher por grupo evita classificar automaticamente compras ambíguas como Amazon.
- O botão explicita o efeito: categorizar e marcar como revisados os N selecionados. Não exige um clique de revisão por item. Seleções sem categoria válida não podem ser enviadas.
- Opção explícita para salvar regras dos grupos escolhidos, limitadas à conta e ao texto exibido. Regras só afetam próximas importações; não aplicar a outros meses ou a itens já revisados. Prioridade e correspondência seguem o contrato existente de regras.
- Transferências e itens com vínculos que exigem revisão específica não são resolvidos silenciosamente pelo lote. Nunca mudar valores, datas, conta, competência ou vínculos.
- Não ativar/criar regras nem alterar os lançamentos reais do dono durante desenvolvimento e testes.

## Contrato de backend

Adicionar `POST /api/money/transactions/resolve-quick` ao router de dinheiro.

Entrada estrita `QuickResolveIn`: `items` (1 a 500, IDs únicos), cada item com `transaction_id`, `expected_revision`, `category_id` obrigatório; `rules` opcional, lista de `RuleIn` (até 500). Saída `QuickResolveOut`: `resolved_count`, `saved_rule_count`.

Aplicar em uma transação SQLite curta: validar tudo antes de escrever; rejeitar revisão desatualizada, item revisado/anulado, mês fechado, transferência e categoria inexistente/arquivada ou tipo incompatível. Preservar decisões manuais anteriores fora da seleção. Usar o serviço existente de atualização para manter os invariantes de estorno/IOF e rejeitar efeitos colaterais sobre itens revisados não selecionados. Mesmo valor de categoria não deve converter origem `regra` em `manual` sem necessidade.

Regras opcionais usam os modelos e serviço existentes, validam conta/categoria/descrição e correspondem a pelo menos um item escolhido com a mesma categoria. Não permitir regra global neste atalho. Não substituir regras existentes; reaproveitar uma regra idêntica ativa. Falha em qualquer item ou regra desfaz o lote inteiro. Um segundo envio com revisões antigas não cria regras duplicadas.

Arquivos previstos: `app/models/money_quick.py`, `app/services/money/quick_resolution.py`, `app/routers/money_core.py`, testes focados e OpenAPI/types gerados. Sem migração, tabela ou dependência nova.

## Frontend

Reusar categorias, regras, botões, folhas e temas existentes. Um componente `Lancamentos/ResolverRapido.tsx` controla grupos, seleção explícita, categorias e regras futuras. O servidor decide o que pode aplicar. Em conflito, preservar escolhas, avisar e atualizar antes de reaplicar. Não afirmar que resolveu tudo quando só carregou uma página; máximo de 500 itens por ação.

A fila individual permanece disponível. Corrigir seu filtro de conta/categoria, hoje ignorado na consulta dos pendentes. Atualizar consultas de dinheiro e calendário após o lote. Mostrar resultado e link para regras sem obrigar a navegar para cadastrar cada uma.

Na prévia PDF, exibir categoria/origem e o resumo de itens sem categoria. Isso não marca os itens como revisados.

Criar um `components/FormInput` reutilizável para mês/data, com label, exemplo, normalização e erro acessível. Não depender do suporte do navegador a `type=month`.

- Competência: aceitar `10/2026`, `102026` e ISO `2026-10`, exibir `10/2026`, enviar `2026-10`. Data completa é erro claro, sem truncar silenciosamente.
- Data: aceitar `24/10/2026`, `24102026` e ISO `2026-10-24`, exibir `24/10/2026`, enviar ISO. Validar calendário e ano bissexto, sem adivinhar formato americano.
- Manter digitação parcial/cursor e valores durante erro de rede. Não enviar campo incompleto ou inválido. Erros associados ao campo e foco no primeiro inválido.
- Reusar os campos no resumo de importação e edição das datas da fatura. Validar fechamento versus vencimento antes do PATCH, mantendo validação do servidor.

## Orquestração e aceite

- [x] Diagnóstico: zero regras ativas; categorização existente na prévia não implica revisão em lote; `type=month` explica o valor inválido da captura.
- [x] Backend: endpoint atômico e testes de revisão, categorias, mês fechado, vínculos e rollback; gerar contrato cedo. Commit 965db3d, 112 testes aprovados; revisão Astra sem bloqueios em 713ce52.
- [x] Frontend: resolver rápido, visibilidade das categorias e campos formatados; testes de parsers e navegador com dados sintéticos. Commit 546631b; build/lint/TypeScript, 360 testes unitários e 62 cenários desktop/390 aprovados.
- [x] Revisões independentes: Astra/high para backend e Opus/high para UI, focadas nesta alteração. Aprovações em 713ce52 e de112dd; quatro ajustes da UI corrigidos antes da aprovação final.
- [x] Aceite real em desktop/390 px: grupo categorizado/revisado, regra salva e usada na próxima importação, itens revisados preservados, falha sem efeito parcial; datas brasileiras válidas e inválidas, sem 422 genérico. PDF sintético confirmou categoria/origem por regra na prévia e no commit.
- [x] Integrar na main local, build e reiniciar o servidor do repositório para o dono usar, preservando o banco pessoal. Remover worktree/branch integrados e temporários próprios quando a política permitir. Main integrada, 42 testes focados e build verificados; servidor novo em 8792, endpoint e assets conferidos. Worktree removido pelo Orca; temporários em X preservados porque a revisão automática bloqueou a exclusão recursiva por política.

Workers: Sol/high ou xhigh no backend conforme risco, Sol/high no frontend; revisores conforme acima. Compartilhar checkout isolado com ownership separado. Testar com Python e node_modules compatíveis da main, saídas em `X:/dev-tmp/tomorrow-path/quick-resolution/`; não instalar nem usar Docker. A ferramenta TodoWrite não está disponível; este checklist e o ledger local registram o andamento.
