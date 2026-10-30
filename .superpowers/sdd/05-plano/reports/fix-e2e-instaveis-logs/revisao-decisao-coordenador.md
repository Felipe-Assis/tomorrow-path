# Decisão do coordenador sobre o gate

Task: task_8a6099ec8666. Dispatch: ctx_1ede7ac77ffe.
Resposta recebida pelo comando bloqueante `orca orchestration ask`, após a falha externa também no desktop isolado:

> Entregar correções com a falha externa registrada. O coordenador aceita o gate com essa exceção: ajustes.spec.ts:281 e ajustes-design.spec.ts:67 são instáveis de outra área, já vistos em pacotes que não os tocam, e viram um pacote próprio. Não amplie o escopo. Termine o celular isolado, commit e worker_done.

O escopo continua em Review.tsx e reviews.spec.ts. Os dois testes de Ajustes não foram modificados nem tratados como corrigidos neste pacote.
A decisão foi confirmada na mensagem durável msg_bedaf3bfd0be (2026-10-30T01:55:55Z), entregue ao Dispatch e reconhecida pelo worker.
