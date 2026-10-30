# Revisão de código e tela — V-2

**Parecer: NÃO APROVADO.** Critical: 0. Important: 3. Médios: 1. Minor: 0.

Base `4500d27d124ed63890c7b49143e7133f9bedbeda`; HEAD `11f3d4b1803ecaf70408eea908ce1feda588eb80`.

## Important 1 — nova autorização perde a agenda e os blocos locais

`app/jobs/google_calendar.py:149` e `app/services/time/blocks.py:70`. Após criar uma agenda e um bloco, uma reconexão bem-sucedida mesmo com a mesma conta apaga `calendar_connection`; as FKs apagam `block_calendar` e `time_block`. Na próxima escrita cria-se outra agenda TomorrowPath e os blocos antigos deixam de ser editáveis ou removíveis pelo app. Isso também acontece no ciclo desligar, autorizar leitura e ligar de novo. O teste `tests/test_time_blocks.py:255` confirma que o destino é descartado, mas não verifica a repetição segura na mesma conta. Identificar a conta de forma verificável, preservar o vínculo quando for a mesma e manter o isolamento na troca de conta; testar ambos os casos e o ciclo completo. Não reutilizar agenda apenas pelo nome.

## Important 2 — resultado incerto de criação permite agendas duplicadas

`app/services/time/blocks.py:71` e `core/integrations/google_calendar.py:217`. Se `calendars.insert` criar a agenda mas a resposta se perder, ou se persistir o ID falhar, a próxima tentativa vê ID nulo e executa outro POST, criando outra agenda. Desabilitar o retry dentro de uma chamada não impede a repetição pelo usuário ou após reinício. O teste `tests/test_google_blocks_client.py:20` verifica apenas uma invocação. Registrar duravelmente o estado incerto e exigir reconciliação segura antes de outra criação; testar resposta perdida, falha de persistência e retomada. A API sem chave idempotente exige tratar explicitamente a incerteza, sem adotar uma agenda homônima não comprovada.

## Important 3 — desconexão falha enquanto a revogação continua indisponível

`app/routers/time_calendar.py:150` e `tests/test_time_blocks.py:285`. Após falha de revogação ao desligar, tentar desconectar com o Google ainda indisponível retorna 503 antes de remover o vínculo local; logo a desconexão não funciona nesse estado. O teste muda `revoke_failure` para falso antes de desconectar e não cobre a situação. Permitir desconexão local segura mantendo o bloqueio e uma pendência durável de revogação, sem alegar que a revogação remota aconteceu; cobrir falha persistente e reinício.

## Médio 1 — teste de exclusão e exportação não prova o resultado completo

`tests/test_time_blocks.py:70`, `:128` e `:136`: o servidor simulado responde 204 ao DELETE sem excluir o evento do estado, e o teste termina exigindo que um evento permaneça. Ele confirma o destino da requisição, mas não prova que o bloco foi removido remotamente ou que repetir a exclusão não duplica efeitos. `tests/test_time_blocks.py` no teste de migração apenas confere a presença das tabelas em `EXPORT_TABLES`, sem examinar um arquivo de exportação com linhas reais. Fazer o mock aplicar a exclusão, verificar estado remoto e local e exercitar a exportação com registros sintéticos.

## Verificações

- `tests/test_time_blocks.py tests/test_google_blocks_client.py`: **28 passed**, Python da `.venv`, `-B`, sem cache do pytest e banco temporário externo. Nenhuma rede real.
- `frontend/e2e/time-blocks.spec.ts`, porta 8810, projetos desktop e celular: **8 passed**. A primeira tentativa com banco fora da worktree foi recusada pelo servidor e2e, que exige diretório temporário `tmp/e2e-*`; a segunda usou o diretório temporário previsto e limpeza automática. Capturas por `testInfo.outputPath`, em `reviews/v2-e2e-results/`.
- Inspecionadas as oito capturas de consentimento e estado desligado em Dia/Noite, desktop/390 px: textos combinados visíveis, sem corte observado. O e2e verifica axe, foco e ausência de rolagem horizontal no diálogo e alvos móveis. O texto e a composição foram conferidos com MASTER e voz §6.
- O teste de destino verifica requisições de criação/edição/exclusão apenas para a agenda retornada pelo app; primary e a agenda homônima simuladas não são destinos de escrita. O escopo adicional é pedido ao ligar. O desligamento bloqueia escrita e persiste `precisa_entrar` antes de revogar; falha conserva a pendência. Migração é encontrada pelo nome e aplica duas vezes. Não há arrastar tarefa introduzido no diff.
- O relatório do autor registra as ampliações de escopo autorizadas. Não identifiquei segredo ou dado real introduzido no diff. Não consultei `.env`, Extratos, banco real nem variáveis de ambiente; não rodei gate completo nem usei Docker. Não foi executado teste real com Google.
- Worktree rastreada, índice, branch e HEAD permanecem inalterados. TodoWrite não está disponível nas ferramentas desta sessão.
- O diretório temporário externo `reviews/v2-pytest-tmp` permaneceu: a remoção foi rejeitada pela política automática; contém somente dados sintéticos de teste.
