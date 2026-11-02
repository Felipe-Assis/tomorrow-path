**Resultado: aprovado** · HEAD revisado `76ab4dc` (`wp/G-1-areas`) · alto 0 · médio 0 · baixo 5

Revisor: Claude Opus 5.5 (tela e código). Worktree só lida; nada foi editado nela.

## O que foi conferido e está certo

- **Criar:** validação de nome vazio com `role="alert"` e foco no campo; Enter no campo cria; o campo limpa e o
  foco fica nele. `position` vai como o tamanho da lista. O `maxLength` 120 é mais curto que o do backend (500).
- **Renomear no lugar:** Enter salva (submit do form), Esc cancela e o foco volta para "Renomear X"; salvar o mesmo
  nome fecha e devolve o foco ao botão. Depois de salvar, o foco vai para a mensagem de status ("X agora se chama
  Y."), nunca para o `<body>` (MASTER regra 17).
- **Arquivar e reativar** com `expected_revision`; a mensagem recebe o foco quando a linha some da lista.
- **409:** no arquivar (e2e do autor, servidor real) e também no **renomear** (conferi em spec própria): aviso
  "Esta área mudou em outra aba…", a lista é relida, o formulário continua aberto com o texto digitado e o rótulo já
  mostra o nome novo ("Novo nome de Lar … B"). O envio seguinte leva a revisão nova.
- **Nome repetido:** aviso sem bloqueio, sem caixa e sem acento, só entre as ativas e sem contar a própria área
  (decisão do `ask`; o backend não tem UNIQUE). Ligado ao campo por `aria-describedby`.
- **Área arquivada some das escolhas:** captura de tarefa (`QuickCapture` filtra `archived`) e folha "Nova meta";
  volta ao reativar. As duas coisas estão no e2e.
- **Correção do GoalForm:** `draftFrom` agora começa na primeira área ativa (o teste em `areas.test.ts:43` falharia
  com o `areas[0]` antigo). Na edição de uma meta que já está numa área arquivada, o select mostra
  "Nome (arquivada)" selecionado (captura `1280-goalform-area-arquivada.png`), como a C-1 fez na tarefa. Sem isso, o
  select exibiria outra área enquanto o estado guardava a arquivada.
- **Estados:** carregando (`role="status"`, sem número), erro sem leitura (`ErrorState` com "Tentar de novo"),
  desatualizado ("Mostrando a última leitura" sobre a lista mantida), vazio (`EmptyState`) e "sem ativas, só
  arquivadas" (frase própria). Todos aparecem no e2e com API simulada; o último eu vi no servidor real.
- **Hierarquia e coerência com Metas:** h1 "Áreas da vida" com o kicker "Metas" (link de volta); h2 "Em uso"; h3 por
  área, com o ícone e a faixa na cor da área (`data-cat`), como os grupos de Metas e o draft `metas.html`. Arquivadas
  ficam num `<details class="done-list">`, o mesmo padrão de "Concluídas e encerradas" em Metas. O link "Ajustar as
  áreas da vida" fica abaixo de "Nova meta" e também no vazio de Metas.
- **390 px, 44 px, axe, Dia e Noite:** sem rolagem lateral, alvos ≥ 44 px (o teste inclui `summary` e `[tabindex]`),
  axe sem violação grave ou crítica nos quatro estados. Olhei as capturas do autor (1440) e as minhas (1280 e 390,
  Dia e Noite, servidor real).
- **Escopo:** arquivos dentro do pode-tocar, mais o `GoalForm.tsx`, autorizado no `ask` e registrado no relatório.
  Backend intocado. Sem segredo, rede externa ou dado real. As capturas usam `testInfo.outputPath`.
- **Voz:** os textos novos seguem o padrão das telas vizinhas: frases curtas, sem jargão, o que acontece em vez de
  "erro". A nota "Arquivar não apaga nada…" usa o texto do spec.

## Achados

### Baixo 1 — Nome vazio ao renomear tira o foco do campo e o Esc deixa de cancelar
`frontend/src/views/Metas/Areas/index.tsx:207`. `submitRename` com nome em branco chama `announce(..., true)`, que
põe a mensagem na região de status do topo e move o foco para ela. O campo fica sem `aria-invalid` e sem erro junto
dele. **Cenário:** apague o nome, Enter. O foco sobe para "Escreva o novo nome da área." no topo da página. Ao
apertar Esc, nada acontece, porque o `onKeyDown` está no `<form>` da linha e o foco já saiu dele (conferido: o form
continua aberto). No celular, a mensagem pode ficar fora da tela, longe do campo.
**Correção:** fazer como no criar: `field__error` com `role="alert"` abaixo do campo, `aria-invalid` e o foco de
volta no input.

### Baixo 2 — e2e não cobre Enter, foco depois de salvar nem 409 no renomear
`frontend/e2e/areas.spec.ts:50-56` salva clicando em "Salvar o nome". O Esc só é testado com API simulada (linha 151),
e o 409 só no arquivar (linha 77). Eu conferi os três à mão (spec da revisão, abaixo) e estão certos, mas uma
regressão neles passaria no gate. **Correção:** no primeiro teste, salvar com `field.press("Enter")` e conferir o foco
na mensagem; no teste de 409, repetir o roteiro com o renomear. A base pronta está em
`reviews/G-1-review-evidence/review.spec.mts.txt`.

### Baixo 3 — Em Metas, o grupo de uma área arquivada não diz que ela está arquivada
`frontend/src/views/Metas/index.tsx:188` (fora do diff; ficou visível agora que arquivar tem tela). Uma meta ativa
numa área arquivada continua listada, o que está certo: "metas continuam com ela". Mas o cabeçalho do grupo mostra
só o nome (captura `1280-noite-metas-link.png`, "Lar … B"). Na folha "Nova meta", essa área não aparece entre as
escolhas, e o dono não tem pista do motivo. **Correção:** acrescentar " (arquivada)" ao h2 do grupo quando
`area.archived`, como no select. É pendência para um WP de Metas.

### Baixo 4 — Renomear ocupa a largura toda no desktop; espaço vazio acima de "Em uso"
`frontend/src/views/Metas/Areas/Areas.css:96`. `.areas-admin__rename` cresce até a borda: o input chega a cerca de
1070 px a 1440 e a 1280, enquanto o campo de criar para em `--measure` (captura `1280-dia-renomear.png`). Sem
mensagem, sobram cerca de 100 px entre o formulário de criar e "Em uso" (`margin-top: var(--space-5)` do título,
somado ao espaço do form). **Correção:** `max-width: var(--measure)` no form de renomear. Rever o respiro do título
quando `.areas-message:empty`.

### Baixo 5 — Aviso de erro na região de status sem ícone
`frontend/src/views/Metas/Areas/index.tsx:252`. O erro (409, falha ao salvar, nome vazio) usa
`notice notice--attention`: só o filete de cor e o texto, sem o ícone de atenção (MASTER regra 5: ícone + texto +
cor). Como o texto já diz o que houve, o impacto é baixo. **Correção:** pôr `<GoalIcon name="atencao" />` antes do
texto quando `message.error`, como no `field__error`.

### Pendência já registrada pelo autor (não é achado)
A contagem mostra só metas. Tarefas abertas por área precisam de filtro ou contagem no backend. Foi decidido no
`ask` e consta no relatório §9.

## Evidências

Ambiente: `TEMP`/`TMP` em `X:/dev-tmp/tomorrow-path/G-1-rev`, porta 8818, `npm run build` antes (o autor tinha apagado
o `dist`).

```
npx playwright test e2e/areas.spec.ts --output X:/dev-tmp/tomorrow-path/G-1-rev/out-areas   (TOMORROW_PATH_E2E_PORT=8818)
  ok 1 [desktop] criar, renomear, arquivar e reativar mudam as escolhas da captura e da meta
  ok 2 [celular] criar, renomear, arquivar e reativar …
  ok 3/4 [desktop|celular] área mudada em outra aba: 409 avisa e a lista é relida
  ok 5-8 [desktop|celular] estados, axe, 390 px e tema Dia|Noite
  8 passed (53.7s)

npx vitest run tests/areas.test.ts tests/shell.test.ts tests/metas.test.ts
  Test Files  3 passed (3) · Tests  37 passed (37)
```

Spec da revisão (fora da worktree, servidor real, projetos `desktop1280` 1280×900 e `celular` 390×844), 6 passed.
Saída do primeiro teste (igual nos dois projetos):

```
após criar com Enter, foco: areas-new-name
após salvar com Enter, foco: <p class="areas-message muted" role="status" tabindex="-1">Casa … agora se chama Lar ….</p>
renomear vazio, mensagem: Escreva o novo nome da área. · foco: notice notice--attention areas-message
Esc com foco na mensagem: form aberto? 1                      ← Baixo 1
409 renomear: form aberto? 1 · rótulo: Novo nome de Lar … B · valor: Lar … C
criar meta: 201 · contagem: 1 meta
GoalForm de meta em área arquivada: selecionada=Lar … B (arquivada) · opções=…, Lar … B (arquivada), Nova área…
```

Esc com o foco no campo de renomear devolveu o foco a "Renomear Lar …" (`toBeFocused` passou). Salvar o mesmo nome
com Enter também.

Capturas em `.superpowers/sdd/05-plano/reviews/G-1-review-evidence/`: `1280-dia-renomear.png`,
`1280-noite-metas-link.png`, `1280-409-renomear.png`, `1280-goalform-area-arquivada.png`, `390-dia-renomear.png` e
`390-noite-areas.png`. As capturas do autor (1440 e 390, Dia e Noite, com API simulada) também foram vistas. Nas
capturas `fullPage` a 390 px, a faixa de áreas fixa aparece no meio da imagem: é artefato da captura de página
inteira, não da tela.
