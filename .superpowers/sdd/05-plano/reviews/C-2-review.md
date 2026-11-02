Resultado: não aprovado — HEAD 8ec48c33aac416cec1214ff0b51e459edeb6d292 — alto: 3; médio: 2; baixo: 0.

## Achados

1. **Alto — edição durante envio perde o texto** (`desktop/capture.html:22`). O campo continua editável enquanto o POST está pendente. Se a pessoa acrescentar ou trocar o texto antes da resposta bem-sucedida, apenas o título anterior é enviado e, um segundo depois, a janela é destruída com a edição nova. Desabilitar a edição durante o envio ou conservar e reabrir qualquer alteração posterior; testar com resposta pendente.

2. **Alto — reenvio de texto alterado pode confirmar tarefa que não foi salva** (`desktop/capture-core.js:37`, `desktop/capture.html:27`). Se o servidor gravar a tarefa mas a resposta se perder, a pessoa vê erro, altera o título e reenvia com o mesmo `client_id`. `insert_task` devolve a tarefa existente sem sobrescrever (`app/services/time/tasks.py:85`), e a interface diz que guardou o texto alterado, que é perdido. Preservar o pedido original para repetir a mesma operação e oferecer um caminho explícito para novo texto com outro identificador, tratando a incerteza do primeiro envio; testar resposta perdida e edição.

3. **Alto — resposta de janela antiga altera o estado da nova** (`desktop/main.js:119`, `desktop/main.js:153`). É possível enviar, pressionar Esc antes da resposta e abrir outra captura. O POST antigo, ao terminar, chama `capture.succeed()` ou `capture.fail()` na variável global agora associada à janela nova; pode liberar sua trava enquanto seu POST está pendente e trocar seu identificador. Uma nova tentativa, após resposta perdida, pode então criar duplicata. Vincular cada requisição à instância que a iniciou e proteger o ciclo de vida entre janelas; testar respostas fora de ordem.

4. **Médio — critérios de interface e integração sem testes de regressão** (`desktop/tests/capture-core.test.js:1`). Os seis testes exercitam apenas o módulo puro: não falham se a janela apagar o rascunho no blur, Esc deixar de limpar, a confirmação não aparecer, o evento for enviado à origem errada ou o renderer permitir envio duplicado. Acrescentar testes proporcionais para esses fluxos, inclusive janelas e respostas pendentes, além do smoke manual previsto.

5. **Médio — comando de aceite não executa os testes** (`desktop/package.json:11`). `node --test desktop/tests`, exigido literalmente pelo spec, falha no Node 22.21.1 com `MODULE_NOT_FOUND`; o relatório reconhece a divergência. Ajustar o contrato/comando de aceite com o coordenador ou fornecer uma entrada compatível e verificável.

## Evidências

- `git diff main...HEAD`: sete arquivos em `desktop/`, todos dentro do escopo; HEAD e árvore de trabalho não foram alterados.
- `node --test desktop/tests`: falhou, Node 22.21.1 interpreta o diretório como módulo ausente.
- `node --test desktop/tests/*.test.js`: 6 passaram, 0 falharam. Os testes cobrem limites ASCII de 500/501, fuso, ID e trava no módulo puro.
- A verificação de origem em `notifyTasksChanged` compara a origem interpretada com `APP_URL` e exclui `file:`; não identifiquei execução deliberada fora da origem do app.
- Gate integral não foi repetido, conforme roteiro. O relatório do autor registra interrupção do gate e uma falha intermitente no e2e celular que passou isoladamente; portanto não comprova o aceite de gate integral verde. Smoke Electron permanece para o coordenador.
