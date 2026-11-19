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

## Continuação após a auditoria

| Ordem | Estado | Entrega |
|---|---|---|
| 1 | Concluída | Confirmar o ponto de partida nas três branches locais e distribuir os trabalhos. |
| 2 | Concluída | Codex corrigiu a fila de hábitos e a revisão semanal. Opus 5.5 revisou as interações e implementou o desfazer do prazo em Metas. Um worker Codex corrigiu a prévia de clippings no Reading Room. Outro iniciou o gate integral do Gaming Room. |
| 3 | Concluída | Por escolha do usuário, as duas salas receberam entregas de produto. No Reading Room, Codex e Opus 5.5 implementaram a importação de trechos por leitor e edição e a correção de um vínculo errado. No Gaming Room, Codex incorporou a busca em um catálogo distribuído com o programa e o comando para atualizá-lo. |
| 4 | Em andamento | Conferir os patches e os guias, executar as verificações integrais sobre o código reunido e registrar os resultados. O gate do hub pode rodar em paralelo porque os contratos públicos das salas são independentes das novas telas. |
| 5 | Pendente | Conferir os commits nas branches principais locais e os temporários das execuções. |
