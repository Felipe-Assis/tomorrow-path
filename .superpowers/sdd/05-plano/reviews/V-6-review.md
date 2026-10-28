# Revisão de código — V-6

Veredito: **não aprovado**. Critical: **0**; important: **3**; minor: **1**.

Base: `b26c192`; HEAD revisado: `a0161c08ddff57e1ecc34126a5e818e7a378d687`.
Revisão somente leitura da worktree `V-6-revisao-agendada`; o único arquivo escrito é este relatório externo.

## Important

### I1 — Rascunho válido pode impedir salvar a revisão semanal

Local: `frontend/src/views/Semana/Rascunho.tsx:25`, `frontend/src/views/Semana/Review.tsx:85`; contratos em `app/services/reviews/inbox.py:41` e `app/services/rituals/week.py:39`.

O rascunho permite de três a cinco frases com até 600 caracteres cada. “Usar como ponto de partida” concatena todas e preenche `answers.rever`, cujo contrato aceita somente 500 caracteres. Um rascunho normal com mais de 500 caracteres é mostrado como conferido, marcado como usado e preenchido; ao avançar/concluir, a API recusa a revisão com 422. O campo `maxLength=500` não limita o valor preenchido programaticamente. O usuário recebe apenas o erro genérico de gravação e precisa descobrir que deve encurtar o texto.

Reprodução executada em memória, sem banco: três frases sintéticas de 204 caracteres passaram por `validate_draft` com fichas simuladas; a junção teve 616 caracteres e `ReviewIn` a rejeitou com `string_too_long` em `answers.rever`.

Correção sugerida: compatibilizar o limite do texto renderizado com o destino, ou oferecer edição com limite e mensagem explícita antes de consumir o rascunho. Não truncar silenciosamente. Acrescentar regressão que usa um rascunho acima de 500 caracteres e percorre a gravação da revisão, pois o e2e atual só verifica o preenchimento sem PUT.

### I2 — Usar o rascunho mensal perde as edições e remove o acesso ao texto

Local: `frontend/src/views/Mes/Fechamento/index.tsx:118`, `frontend/src/views/Semana/Rascunho.tsx:26` e `app/routers/reviews.py:217`.

No Mês, o componente é montado sem `onUse`. O toque marca imediatamente o arquivo como `.usado.json`, mas o conteúdo editável vive apenas no estado `working` do componente; não há operação para guardar a edição ou incorporá-la ao fechamento. Cenário: abrir o rascunho do mês, usar, editar, navegar para Importação e voltar. As edições desapareceram e o bloco fica oculto porque o GET retorna `usado` sem frases. Nem o texto original pode ser reaberto pela interface. Na Semana também existe perda do acesso ao original se sair antes de gravar pelo fluxo normal.

Evidência por inspeção do fluxo completo: `read_draft` retorna somente o status ao encontrar o arquivo usado (`app/services/reviews/inbox.py:250`); o componente oculta esse status quando não há estado local. O relatório do autor declara a edição mensal apenas local, mas essa limitação não resolve a perda de trabalho no fluxo entregue.

Correção sugerida: manter o rascunho reabrível até haver um destino explícito para o texto, e permitir recuperar/salvar as edições após a ação do usuário. Marcar como consumido somente quando o aproveitamento tiver sido concluído. Acrescentar e2e de uso, edição, saída e retorno, incluindo o Mês.

### I3 — Preparar agora pode nunca atualizar o resultado na tela aberta

Local: `frontend/src/views/Semana/Rascunho.tsx:14` e `:30`; disparo em `app/routers/reviews.py:132` e `app/services/reviews/inbox.py:584`.

O endpoint responde 202 logo após `Popen`, antes de o PowerShell iniciar o Python e criar `revisoes.lock`. A tela invalida a consulta uma única vez e só continua consultando quando o GET já trouxe `busy=true`. Cenário: o GET após o 202 chega antes da criação da trava, retorna `busy=false`, e o processo termina mais tarde. A consulta fica sem polling, o rascunho não aparece e o aviso “Preparando a revisão” permanece até outra causa externa de refetch, como sair e voltar à janela. Não há botão de atualização no estado normal.

Evidência por inspeção da ordem assíncrona; não foi iniciada automação real. A suíte de UI não cobre o botão de preparação com início atrasado do processo.

Correção sugerida: acompanhar localmente a preparação solicitada e continuar consultando durante a fase de início, com prazo e tratamento de falha, ou devolver um estado de início registrado antes do 202. Testar `202 → busy=false → busy=true → pronto` sem navegação nem mudança de foco.

## Minor

### M1 — Última execução automática não é registrada quando não há pendência

Local: `app/services/reviews/inbox.py:538`.

`last_run` é gravado somente dentro do loop dos períodos. Depois de já existir rascunho, os próximos gatilhos e “Testar agora” terminam normalmente sem atualizar essa data. A seção 07 §3.4.3 prevê usar o estado para mostrar a última execução da tarefa; a data antiga deixa de ajudar a distinguir tarefa funcionando de tarefa que parou.

Correção sugerida: registrar separadamente a execução automática concluída sem trabalho, preservando a data de geração se ela também for útil. Teste com duas execuções e arquivo já existente na segunda.

## Escopo, critérios e evidências

- Lidos o brief V-6, Task 20 e Review Focus, a linha V-6 e o mapa de fontes do plano, documentos 01/04/06/07 e referências de privacidade pertinentes, as restrições globais, o relatório do autor e a seção de revisores do contrato.
- Os 29 arquivos do diff correspondem ao escopo e auxiliares autorizados. A alteração dos prompts MCP é a exceção autorizada registrada pelo autor. Não há mudança de ferramentas MCP nem dependência nova.
- Regra pura com relógio injetado, ordem semana/mês, terceira falha, trava e recuperação, arquivo atômico, processo simulado, opt-in desligado e navegação de Ajustes têm implementação e testes próprios. Os treze cenários de 07 §7 estão representados nos testes de pendência/caixa de entrada; isso não cobre as falhas de integração acima.
- Nenhum segredo ou dado real foi identificado no diff inspecionado; erros apresentados usam mensagens fixas e os subprocessos dos testes estão simulados. Não executei rede, Claude, Agendador, Docker nem banco real; não abri `.env`, Extratos ou variáveis de ambiente.
- Conferi o resumo no log `.superpowers/V-6-evidence/V-6-gate-resume2.log`: coincide com o relatório do autor, incluindo pytest 1643 aprovados, desktop 300 e celular 293, com 7 pulados. Também conferi o log dirigido com 38 aprovados. Essas são evidências da execução do autor, não um gate reexecutado por este revisor.
- Executei `.venv/Scripts/python.exe -B -m pytest tests/reviews/test_pending.py -q -p no:cacheprovider -o addopts= --assert=plain`: **5 passed in 0.09s**. Executei a reprodução em memória de I1: rascunho pronto com 616 caracteres, rejeitado pelo modelo de entrada da revisão.
- `git diff --check b26c192..HEAD` sem saída e `git status --short` vazio ao final da inspeção. Nenhum arquivo de código, índice ou branch foi alterado. Nenhum temporário de teste foi criado por esta revisão.
- TodoWrite não está disponível entre as ferramentas desta sessão; os checkpoints foram comunicados durante o trabalho.

Falta corrigir I1–I3 e acrescentar regressões proporcionais. A confirmação real de login e recuperação de horário perdido continua sendo do dono, conforme o brief, e não é tratada como falha desta entrega.
