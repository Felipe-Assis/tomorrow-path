Resultado: não aprovado — HEAD db48fa5b3176936f5846ae5cf5b513f44d1d11f3 — 0 altos, 2 médios, 0 baixos.

## Achados

1. **Médio — O teste do Cabe verifica a requisição, mas não a atualização mostrada** (`frontend/e2e/metas.spec.ts:466`). O POST da tarefa é simulado e a resposta de fit continua fixa; o teste termina verificando apenas que houve mais uma requisição. Uma regressão que consulta novamente o fit mas continua exibindo o cálculo anterior passaria, embora o aceite exija que o Cabe atualize sem recarregar. Simule uma resposta de fit diferente após criar a tarefa e confira a mudança visível, ou use dados sintéticos e servidor real para verificar o cálculo antes e depois.

2. **Médio — Falta regressão para a Semana aberta durante a criação** (`frontend/src/views/Tempo/Tarefas/api.ts:19`; `frontend/src/views/Semana/api.ts:10`). A implementação invalida corretamente o prefixo `ritual`, mas nenhum teste novo demonstra que a Semana em exibição muda depois de anotar. Por exemplo, trocar essa invalidação pelas chaves de Hoje e Encerramento manteria os testes de captura e de encerramento verdes enquanto a Semana ficaria desatualizada. Acrescente e2e que abra a Semana, crie uma tarefa planejada nela e confira a lista ou os totais alterados sem recarga.

## Evidências

- Li o spec C-1, a revisão da rodada, as restrições, o documento de decisões, o relatório do autor e o diff `git diff main...HEAD`; os arquivos alterados estão no escopo autorizado.
- Os quatro caminhos usam `insert_task`; os recibos do celular, a validação da proposta e a identidade Google permanecem nos respectivos chamadores. O teste cobre recusa de área arquivada na API e na proposta; celular e Google não aceitam área na entrada, de modo que não há como enviar área arquivada por esses contratos.
- Google: testes de integração cobrem prazo com `planned_on`, prazo ausente, reimportação preservando data movida e visibilidade no Hoje. O e2e de Hoje usa resposta simulada, como autorizado ao autor.
- Itens de interface 5–11: verificados no diff e nos e2e, incluindo área arquivada existente, rascunho, mensagens, estado vazio, atributos acessíveis e erro de áreas. Captura, propostas e Google usam a invalidação compartilhada; as ressalvas sobre Cabe e Semana estão acima.
- `python -m pytest tests/test_task_single_insert.py tests/test_google_tasks_api.py -q -p no:cacheprovider`, com basetemp em `X:/dev-tmp/tomorrow-path/C-1-rev/pytest`: **32 passaram**.
- Porta 8811: `npx playwright test e2e/tasks.spec.ts e2e/hoje.spec.ts e2e/offline.spec.ts e2e/propostas.spec.ts e2e/google-tasks.spec.ts e2e/metas.spec.ts --output X:/dev-tmp/tomorrow-path/C-1-rev/playwright`: **172 passaram, 2 ignorados** (testes exclusivos do celular no projeto desktop), nos projetos desktop e celular. Metas foi incluída para cobrir Cabe. O servidor exige banco descartável sob `tmp/e2e-*` da worktree e o removeu no teardown; demais temporários foram direcionados ao X:.
- O e2e usou o build `frontend/dist` preexistente, posterior aos fontes da mudança; nenhum rebuild ou alteração de código foi feito. A worktree terminou limpa e no mesmo HEAD. Não rodei o gate completo, conforme o roteiro de revisão.
- Limpeza pendente: a política bloqueou `Remove-Item -LiteralPath 'X:\dev-tmp\tomorrow-path\C-1-rev' -Recurse -Force`; o coordenador precisa remover essa pasta temporária de testes.
