# Revisão independente do ajuste E2E do gate — 08/11/2026

Parecer: **aprovado, sem bloqueadores**. Revisão do diff de `importacao.spec.ts`, `inter-pdf-real.spec.ts` e `shell.spec.ts` contra o código de produto e as evidências do autor em `X:/dev-tmp/tomorrow-path/rodada-1108/gate-fix`.

## O que foi conferido

- **Snapshot testado.** SHA-256 dos três specs no disco igual ao informado pelo autor (`CF2A7A6F…`, `B32381C4…`, `8C0225C0…`). O diff do repo em `frontend/`, `app/` e `tests/` só toca esses três arquivos (27 inserções, 10 remoções); nada de produto, backend ou `fixtures.ts`.
- **Causa raiz, descartes.** Em `Mes/Importacao/index.tsx` a prévia aberta fica em `section[aria-labelledby="import-next"]`; as prévias antigas, em `Batches.tsx`, têm outro "Descartar prévia". O seletor global era ambíguo por construção. O helper escopa a seção, espera o `DELETE /api/imports/{id}/preview` (204, igual ao router) e a saída da seção. Não enfraquece nada: afirma mais do que o clique antigo.
- **Causa raiz, PDF.** `create_preview` devolve 202 com `job_id` quando o lote é novo (`reused=false`, caso da cópia regenerada); o estado `preview` nasce antes do parser. A espera pelo job `succeeded` mais `row_count: 4` e `card_statement` presente é a condição certa e sem timeout ou retry novo. O `job_id` só é nulo em `reused=true`, que não é este caminho.
- **Causa raiz, shell.** `CalendarOut` e `CalendarDay` (`app/services/rituals/calendar.py`) batem com o mock. A tela decide o vazio por `days[].entries`, `dues` e `cycles` (`Calendario/index.tsx:76`); o mock antigo limpava só `dues` e `fixed_bills`. O novo zera as três fontes e os totais, mantém a estrutura e a data de cada dia. A asserção `.empty-state`, axe, título e tema permanece igual.
- **Reprodução.** O wrapper `delayed-server.py` só atrasa 2 s o leitor PDF de conteúdo marcado; `polluted-setup.cjs` cria conta, lançamento em 2026-10 e duas prévias por HTTP local. Banco limpo com o código antigo: 5 passam. Poluído com o código antigo: 5 falham, nas causas acima. Poluído com o código novo: 10 passam em desktop e celular (`green-polluted.log`). `workers=2` e `retries=0` mantidos.
- **Relatório do autor** (`docs/reviews/2026-11-08-gate-falhas.md`) coerente com o que vi nos logs e no código.

## Limitações

- Não reexecutei nenhum teste: o RED e o GREEN do autor já cobrem a informação e a suíte completa fica com o coordenador. A revisão é de leitura de código mais logs.
- O `green-clean` (16 casos) está só no relatório do autor; não abri o log.
- O shell continua dependendo de mock do calendário (padrão já existente no spec). Se outro endpoint da rota `/mes/*` ganhar sinal de "tem dados", o estado vazio pode voltar a depender do banco compartilhado.
- Sem leitura de `.env`, cofre, banco pessoal, rede externa ou Docker.
