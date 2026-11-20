# Revalidação do hub e das salas

Ponto de partida em 19/11: TomorrowPath `323f34b`, Gaming Room `35c17cb` e Reading Room `353e527`. A [primeira auditoria](../../reviews/2026-11-19-integracao.md) já verificou os casos básicos. Esta rodada amplia a cobertura.

| Ordem | Responsável | Trabalho e evidência esperada |
|---|---|---|
| 1 | Coordenação Codex, planejamento | Conferir branches, documentação atual, recursos disponíveis e escopo de cada worker. |
| 2 | Codex, diagnóstico e regressão, um worker por sala | Confrontar o produtor do resumo, pendências e recursos de IA com os guias. Exercitar um caso adicional com dados sintéticos e corrigir divergências comprovadas. |
| 2 | Codex, diagnóstico e regressão, importação | Conferir quando uma categoria é sugerida e quando é gravada. Avaliar Luna com exemplos sintéticos, incluindo casos ambíguos. |
| 2 | Opus 5.5 via CLI Claude, design de interface | Examinar termos, validação e recuperação de erros em fluxos relacionados. A coordenação reproduz os achados e verifica as correções no navegador. |
| 3 | Coordenação Codex, integração e verificação | Exercitar consumidor e produtores, executar as verificações, revisar os guias e links dos três repositórios, registrar lacunas e integrar os commits locais. |

Usar bases de teste e a configuração local de cada projeto. Guardar temporários de cada execução no X:. Usar a chave apenas nas chamadas autorizadas que precisem dela.

Os três workers Codex usaram o modelo herdado da sessão. O Opus 5.5 fez duas leituras da interface e o `gpt-6-luna` foi usado nos experimentos de dados sintéticos. O [relatório da execução](../../reviews/2026-11-19-revalidacao.md) reúne resultados e pendências.

### Modelos e atribuições confirmados

| Tarefa | Modelo | Conferência |
|---|---|---|
| Coordenação, correções da Semana e integração final | `gpt-6.2-astra` | Metadados da sessão Codex `01a1f21a-ec0e-70d1-a9b1-03e09b39378d` |
| Gate e diagnóstico do Gaming Room | `gpt-6.2-astra` | Worker `gaming`, sessão `01a1f21c-1698-7a21-8280-f013be11c5d1` |
| Backend, testes e integração do Reading Room | `gpt-6.2-astra` | Worker `reading`, sessão `01a1f21c-327d-7f22-b39a-61ce9328f006` |
| Importação, fila móvel e catálogo offline do Gaming Room | `gpt-6.2-astra` | Worker `importacao`, sessão `01a1f21c-51ab-7b32-bf29-cfeeef4b0edb` |
| Interfaces de Metas e clippings, revisão de navegação e de apresentação do catálogo | `claude-opus-5-5` | CLI Claude com o modelo explícito. Na conferência final de Semana e Metas, o provedor registrou esse identificador em `modelUsage`, sessão `92bae152-c5db-45fb-8c86-802e9bede0be`. |

## Continuação após a auditoria

| Ordem | Estado | Entrega |
|---|---|---|
| 1 | Concluída | Confirmar o ponto de partida nas três branches locais e distribuir os trabalhos. |
| 2 | Concluída | Codex corrigiu a fila de hábitos e a revisão semanal. Opus 5.5 revisou as interações e implementou o desfazer do prazo em Metas. Um worker Codex corrigiu a prévia de clippings no Reading Room. Outro iniciou o gate integral do Gaming Room. |
| 3 | Concluída | Por escolha do usuário, as duas salas receberam entregas de produto. No Reading Room, Codex e Opus 5.5 implementaram a importação de trechos por leitor e edição e a correção de um vínculo errado. No Gaming Room, Codex incorporou a busca em um catálogo distribuído com o programa e o comando para atualizá-lo. |
| 4 | Verificação executada | Conferidos os patches, guias e resultados dos três repositórios. O gate do hub e as verificações do Reading Room passaram. O item 7 registra a correção que permitiu concluir o gate do Gaming Room. |
| 5 | Concluída | O Gaming Room agora identifica a falha de carregamento e oferece recarregar a página. O texto foi revisado por `claude-opus-5-5`, confirmado em `modelUsage` na sessão `043ac2ca-8479-4d8b-931f-4d00cad4bb7e`. A coordenação `gpt-6.2-astra` confirmou no Chromium que o botão recupera a tela de busca. |
| 6 | Concluída | Entregas integradas nas branches principais locais. Cada repositório tem um único worktree. A limpeza e a exceção de uma pasta vazia estão no relatório. |
| 7 | Concluída | O worker `claude-opus-5-5` (modelo confirmado nos metadados da sessão) corrigiu a configuração de conexões do servidor de testes. Em duas execuções consecutivas do gate, os 374 cenários passaram. Commit local `95f6878`. |
| 8 | Concluída | O Claude Opus 5.5 corrigiu a perda do foco escolhido durante o carregamento da Sala. Os testes cobrem teclado, controle, entrada sem interação e troca de rota. Duas execuções integrais aprovaram os 377 cenários de navegador. Commit local `409a0c8`. |
