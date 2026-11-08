# Revisão da rodada de UI — 08/11/2026

Nota do coordenador: as observações P3 restantes foram concluídas no complemento `34a7d21`, com [entrega e testes](2026-11-08-ui-p3.md) e [revisão independente](2026-11-08-integracao-final.md). O parecer original abaixo foi preservado como registro da primeira etapa.

Revisão independente e só de leitura do pacote de UI do dispatch `ctx_91ef5610ba0a` (R3 da revisão de produto), ainda não commitado no `main`. Nenhum arquivo de código ou teste foi alterado por esta revisão; o único arquivo escrito é este.

**Veredito: aprovado.** Não há bloqueio. Os quatro achados enviados durante a revisão foram corrigidos pelo autor e conferidos de novo. Das quatro observações P3, uma foi corrigida (3), uma ficou em parte (1, a escala some mas a camada continua) e duas ficam para depois, sem risco.

## Escopo e base

- Arquivos revisados: `app/AppShell/index.tsx`, `components/FormInput/index.tsx` (prop `optional`, autorizada pelo coordenador), `views/Ano/Dias.tsx`, `views/Metas/{Detail,GoalForm,Sheet}.tsx` e `Metas.css`, `views/Salas/{ListDetail,Lists}.tsx` e `importText.ts`, `views/Tempo/Habitos/HabitDialog.tsx`, `views/Tempo/Tarefas/index.tsx`, os e2e `ano`, `habitos`, `metas`, `salas-importar-falhas`, `shell`, `tasks` e os testes `areas` e `salas-importar`.
- Fora do escopo: I-2b (`api/ai.ts`, `Ajustes/Ia`, `Mes/Importacao/Mapeamento`) e B-1. `views/Ajustes/index.tsx` e `docs/guia-do-usuario.md` também aparecem modificados no working copy, mas não fazem parte deste pacote e não foram revisados.
- Estado final revisado: manifesto `X:/dev-tmp/tomorrow-path/rodada-1108/ui/snapshot-manifest.txt` (snapshot sobre `1b0957f`; `HEAD` do `main` em `f3265cb` na conferência), com a última mensagem do autor ("não mexo mais até seu parecer"). Os 20 hashes do manifesto batem com o working copy do `main` na conferência final.
- Referências: `docs/reviews/2026-11-08-revisao-produto-pendencias.md` (achados 5, 6, 8, 9, 12, 13 e 14), decisões 45 e 47 em `docs/plan/06-decisoes-pendentes.md`, `DESIGN.md` e `design-system/tomorrow-path/MASTER.md`, e a skill `frontend-design` (erro diz o que houve e o que fazer; vazio convida a agir).

## Achados enviados durante a revisão (todos corrigidos)

| # | Prio | Achado | Correção conferida |
|---|---|---|---|
| A | P2 | No Chromium, um segundo Esc seguido chega com `cancel` não cancelável e fecha a folha mesmo com `busy` (regra anti-abuso do CloseWatcher). Repro em HTML puro, Chromium 156: `Esc Esc` fecha, `Esc Tab Esc` não. Com a folha fechada, Progresso, Nova lista e Remover item não tinham sessão; o `reset()` no fechamento deixava a folha reaberta livre para reenviar, e a resposta atrasada fechava a folha reaberta. No GoalForm, o `setDraft` depois do POST da área também ignorava a sessão | `closedby="none"` enquanto grava, em `Sheet` e `HabitDialog`, mais o `onCancel`. Sessão nas cinco folhas, inclusive no `setDraft` da área. O `reset()` só roda fora do pending (a folha reaberta continua ocupada). O e2e passou a cobrir Esc duplo, `dialog.close()` forçado, reabrir e resposta atrasada. Conferi no Chromium 156 que `closedby="none"`, posto com a folha já aberta, segura três Esc (`ui-review/closedby.log`) |
| B | P2 | Desfazer recusado com 409 `item_linked` (resultado certo e com ação clara, `list_import.py:101`) aparecia como incerto: "Não foi possível confirmar se a importação foi desfeita" | Texto próprio para `item_linked`. Fora dele, 4xx vira "recusou" e rede ou 5xx viram "incerto". Coberto em Vitest e e2e |
| C | P3 | A importação é uma transação só (`write_tx`), mas o texto dizia "Alguns itens podem já ter entrado" e o comentário falava em "parte do lote" | "Ela pode já ter entrado, confira a lista." O comentário passou a dizer que a importação é atômica |
| D | P3 | Run 1: dois botões "Limpar filtros" na mesma tela (barra e estado vazio), e o spec de Tarefas fora de sincronia com o código | O botão do vazio virou "Ver todas as tarefas", e o código e o spec batem |

## Conferência pedida

- **Retry da área sem duplicar** (achado 5): a área criada vai para `created` e para o rascunho (`area` = id, `newArea` vazio) só se a sessão ainda for a mesma, e a lista de áreas é invalidada. A nova tentativa usa o id. O e2e confere um POST de área e `area_id` 41 nas duas tentativas de meta.
- **Salvamento pendente: Cancelar, Esc e reabrir** (achado 6): o botão primário e Cancelar usam `aria-disabled`. O `Button` só repassa props e não bloqueia clique, então a proteção fica em quem trata o evento: `Sheet` ignora `submit` com `busy`, `closeSheet` sai cedo com `aria-disabled="true"`, e `HabitDialog` confere `busy` em `submit` e `cancel`. Enter num campo `readOnly` dispara o submit implícito, que é barrado do mesmo jeito. As respostas atrasadas conferem a sessão nas cinco folhas. A pedido do coordenador, conferi o StrictMode: as sessões só aumentam (no efeito de abrir ou no fechamento), nenhum cleanup zera um ref e o submit lê o valor na hora. O ciclo setup/cleanup/setup do dev não quebra a guarda.
- **Limites de número e data contra a API** (achado 9): `Number` com `max_digits=24, decimal_places=6` dá até 18 dígitos inteiros e 6 casas, e é isso que o `parseNumber` usa. Reais e contagens vão até 2^53 − 1; as horas são conferidas depois de virar minutos. Na edição, a API recusa prazo antes de `start_date`, e o formulário também recusa. Na criação, `start_date` é hoje e o formulário pede prazo de hoje em diante. Cada campo recebe `aria-invalid` e a descrição do erro, e o resumo recebe o foco. Mostrar o decimal da API como texto evita perder dígitos ao reabrir; o Vitest cobre isso.
- **Decisão 45**: nada mudou no ritmo. Meta sem prazo continua comparando por semana; o formulário só passou a ler o prazo pelo `FormInput`.
- **Retorno por operação na importação e no desfazer** (achado 8): preview, importar e desfazer têm textos próprios, e "Nada foi gravado" só aparece quando é verdade. A lista é relida depois de cada importação ou desfazer, com ou sem erro (`onSettled`). "Importar de novo não repete o que já veio do mesmo site" bate com o backend (`origin` + `external_key`).
- **Vazio filtrado** (achado 12): título e corpo dizem que o vazio vem do filtro, a ação limpa os filtros e o foco volta para Estado. Os nomes acessíveis não se repetem mais.
- **Ano › Agenda** (achado 13): o texto agora é verdadeiro ("ainda não entra na visão do ano… mesmo com o Google Agenda conectado"). Veja a observação 1.
- **`aria-keyshortcuts`** (achado 14): segue `keyboard_shortcuts` das preferências. `[` só é anunciado a partir de 720 px, o mesmo limite do handler. Abaixo de 720 px a barra inferior não anuncia os atalhos 1–4, que ainda funcionam com teclado físico. Isso deixa de anunciar algo que funciona, mas nunca anuncia algo que não funciona, e é aceitável.

## Observações P3 (não bloqueiam)

1. **Agenda continua como camada sem dado em Ano › Dias (corrigida em parte).** O texto está certo e, na versão final, a legenda "pouco … muito" some nessa camada (o e2e `ano` confere). O botão "Agenda" ainda abre uma grade só de pontos. A decisão 47 diz que a camada "fica de fora até existirem os dados", e a revisão de produto recomendou tirá-la. Fica como escolha de produto: tirar a camada ou deixar como está.
2. **O Prazo da meta destoa dos outros erros do formulário.** O erro do `FormInput` sai sem o ícone ⚠ e na cor do texto, enquanto os campos vizinhos usam ícone e cor de erro (`capturas/metas-erros-*`). O exemplo aparece duas vezes (dica e erro). O `role="alert"` próprio soma um segundo anúncio ao resumo, e sobra um vão de 3 linhas sob o campo quando não há erro (o autor já tinha apontado). Também é o único campo `disabled` durante a gravação (os outros usam `readOnly`): se o foco estiver nele no Enter, ele vai para o `body`. Tudo isso é comportamento do componente compartilhado. Ajustar no `FormInput` mexeria na Fatura, então fica para quando os campos de data forem migrados (achado 17).
3. **Progresso não dizia que estava gravando (corrigida).** O botão mantinha "Registrar" enquanto gravava. Na versão final mostra "Registrando…", como as outras folhas (`capturas/metas-progresso-gravando-*`).
4. **Vazio só com `offset`.** `queryString` inclui `offset`. Uma página além do fim, sem filtro de estado ou data, mostraria "Nenhuma tarefa com esses filtros". É raro e a ação resolve; anotar só.

## Revisão visual

Vi as capturas sintéticas finais em `X:/dev-tmp/tomorrow-path/rodada-1108/ui/capturas/` (32 arquivos, Dia/Noite × 1440/390): Metas com erros e gravando, Progresso gravando, Hábitos gravando, Salas com importação incerta e desfazer recusado, Tarefas com filtro vazio e Ano › Agenda. Uma primária por folha. O estado ocupado aparece no botão (texto e cor), e os textos de erro são legíveis nos dois temas, sem rolagem lateral. Pontos vistos: as observações 1 a 3; nas capturas finais, a 3 já aparece corrigida e a 1 já sem a escala. Dois detalhes são da captura e não da tela: em Salas, a lista simulada vem vazia ("Nenhum filme ainda") ao lado de "2 filmes importados", e a 390 px o alerta fica parte abaixo da barra inferior porque a captura não rola até ele. Vi as versões anteriores com o Prazo nativo em mm/dd/aaaa; o coordenador pediu a troca, que foi feita e conferida na captura final.

## Evidências

- Repro do Esc duplo (antes da correção): `X:/dev-tmp/tomorrow-path/rodada-1108/ui-review/esc-twice.cjs` e `esc-twice.log`.
- Conferência da correção: `ui-review/closedby.cjs` e `closedby.log`.
- Vitest focado no working copy do `main` (`tests/areas.test.ts`, `tests/salas-importar.test.ts`, `tests/metas.test.ts`): 3 arquivos, 24 testes passaram (`ui-review/vitest-focused.log`).
- Execuções do autor, lidas nos logs em `X:/dev-tmp/tomorrow-path/rodada-1108/ui/`: run 6 (metas, areas, fatura) com 82 ok; run 7 (habitos, tasks, salas, salas-importar-falhas, ano, shell) com 164 ok e 2 skipped; run 8 (ano e metas focados, depois das notas 1 e 3) com 18 ok; capturas com 24 ok. Os nomes dos testes novos (Esc duplo, `item_linked`, filtro vazio, atalho desligado) aparecem como ok. A run 1 tinha 8 falhas, corrigidas nas runs seguintes.

## Limitações

- Não rodei a suíte e2e (para não repetir a do autor). Usei a probe isolada no Chromium e o Vitest focado.
- A pasta `snap/frontend` tem os `e2e/` e `tests/` na versão base, não nos hashes do manifesto. Os logs mostram que as runs 6 e 7 executaram os specs novos, então o autor provavelmente rodou os specs do `main` contra o `dist` do snapshot. Não confirmei o comando exato.
- A probe do `closedby` usa o Chromium do Playwright (156). O desktop usa o Electron 45, cujo Chromium também suporta `closedby`, mas não testei no app empacotado.
