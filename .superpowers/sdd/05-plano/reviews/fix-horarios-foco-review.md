# Revisão de fix-horarios-foco

Parecer: **não aprovado**, por um achado P2 que contraria a preservação do foco fora da tentativa solicitada.

Revisado: `git diff main...HEAD`, HEAD `8adafea`, e relatório do autor. Nenhum arquivo de aplicação ou teste foi alterado na revisão.

## Achado

### P2 — A intenção de foco sobrevive a uma tentativa fracassada

Local: `frontend/src/views/Tempo/Sono/index.tsx:51–58`.

`retry()` marca `refocus=true`, mas o efeito só limpa essa marca quando existe `today.data`. Se a carga inicial e o clique em “Tentar de novo” falham, a marca fica pendente. O usuário pode continuar nos outros campos de Horários; quando o TanStack Query recupera os dados automaticamente ao voltar à aba ou reconectar, o efeito tira o foco do campo atual e o leva para “Salvar noite”, sem nova ação de recuperação.

Reprodução confirmada com Chromium/Playwright, bundle existente em `frontend/dist`, servidor HTTP temporário na porta 8801 e as mesmas respostas de settings/today/sleep do e2e:

1. Responder 503 à carga inicial de today e ao clique em “Tentar de novo”.
2. Focar o campo “Margem do dia” (`#sleep-margin`).
3. Permitir sucesso no próximo today e disparar `visibilitychange`, que aciona a recuperação automática da query.
4. Observado: foco em `sleep-margin` com 2 requisições; depois foco em “Salvar noite” com 3 requisições.

O servidor e o navegador dessa reprodução foram encerrados em `finally`. Não foram criados arquivos de teste temporários nem usados recursos Docker.

Solicitação: limitar a intenção de foco à recuperação explícita bem-sucedida e limpá-la quando essa tentativa falhar. Acrescentar cobertura que preserve o foco em “Margem do dia” após falha da tentativa e sucesso de uma atualização automática posterior. A marca também não deve sobreviver a um abandono deliberado da tentativa pelo usuário.

## Pontos conferidos

- O efeito roda após o commit do React, quando o ref do botão montado está disponível; isso resolve a causa descrita da corrida com requestAnimationFrame.
- Não há laço: após focar, `setRefocus(false)` causa uma renderização adicional e a condição deixa de executar.
- Montagem normal e atualizações de today sem retry anterior não acionam esse novo foco, pois `refocus` começa falso.
- O teste original ficou intacto. O novo teste força execução antecipada do callback e mantém `toBeFocused`, sem aumentar timeout ou reduzir a exigência. Ele cobre a independência do quadro, mas não a recuperação automática após uma nova falha.
- O handler continua compartilhado com “Atualizar registro”; nesse caminho com dados existentes o efeito pode focar antes de o refetch terminar, enquanto a versão anterior esperava as promessas. O achado bloqueador acima independe desse comportamento.

## Verificação executada

- `TOMORROW_PATH_E2E_PORT=8801 npx playwright test horarios-falhas.spec.ts`, em `frontend`: **6 passed (9.4s)**, desktop e celular, zero retries.
- `git diff --check main...HEAD`: sem erros.
- Reprodução adicional descrita acima: confirmou o deslocamento indevido do foco.
- Gate completo não foi repetido nesta revisão; os resultados do relatório do autor não são apresentados como execução própria.

A ferramenta TodoWrite não está disponível nesta sessão; as etapas foram acompanhadas durante a inspeção, validação e emissão deste parecer.
