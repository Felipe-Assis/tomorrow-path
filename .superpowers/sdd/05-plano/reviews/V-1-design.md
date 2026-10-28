# V-1 — Revisão de tela (design e acessibilidade)

Revisor: Claude Opus 5.5 (skills `design:design-critique` e `design:accessibility-review`). Data: 28/10/2026.
Alvo: `wp/V-1-pluggy` em `cad764e`, diff `f5ca9f7..HEAD`, só a parte de tela: `frontend/src/views/Ajustes/Pluggy/`,
o ramo `pluggy` de `Ajustes/Integracoes/index.tsx`, a linha nova de `Ajustes/index.tsx` e o caso de `e2e/ajustes.spec.ts`.

**Veredito: não aprovado.** Nenhum achado alto. Há 6 médios, e pelo Global Constraints achado médio volta ao autor.

## Como as telas foram vistas

- `npx playwright test e2e/ajustes.spec.ts --grep "Meu Pluggy"` com `TOMORROW_PATH_E2E_PORT=8809`: 2 passed (desktop e
  celular). Capturas `wp-desktop.png` e `wp-celular.png`, que mostram só o estado depois de salvar as credenciais, sem bancos.
- Para os estados que o e2e não cobre, subi `tests.e2e_server` da worktree em 127.0.0.1:8809 e simulei `/api/pluggy` e
  `/api/money/accounts` com dados fictícios: Banco do Brasil `precisa_entrar`, Nubank `ok` com duas contas sem ligação e
  consentimento vencendo, Inter removido, 4 lançamentos para revisar e um lançamento que sumiu do banco. Capturas em
  Dia e Noite, a 1440 px e a 390 px (`rico-*.png`), mais a confirmação de remoção (`confirm-remover-390.png`) e o
  cartão em Integrações (`integracoes-desktop.png`).
- Todas as capturas estão em `.superpowers/sdd/05-plano/reviews/V-1-design-capturas/`.
- Referências: `design-system/tomorrow-path/MASTER.md` (invariantes 5, 9, 16 e 17, §5.6 e §9), o bloco Meu Pluggy de
  `docs/design/drafts/ajustes.html` (linhas 548–567), `docs/brand/02-voz-e-tom.md` §6 (e a tabela 6.4 de Ajustes) e
  `docs/plan/04-integracoes.md` §2.
- Medido: sem rolagem horizontal a 390 px, nos dois temas. Nenhum elemento passa da borda da seção. O caso do WP
  confere axe e alvos de 44 px no celular, e os dois passam.

## Primeira impressão

A seção funciona, os textos certos estão lá e nada quebra a 390 px. Mas ela foi montada como um formulário único,
sem os blocos de Ajustes que o draft e o kit já têm (`.notice`, `.status-pill`/`.state`, `.sub-list`, `.facts`).
Credenciais, cadastro, cada banco, as ações gerais e a revisão vêm todos no mesmo peso, um embaixo do outro. A
1440 px, a seção com três bancos passa de 2.000 px de altura, e o que importa (o Banco do Brasil parado e a ação
de reconectar) aparece só no meio dela.

## Achados altos

Nenhum.

## Achados médios

| # | Tela e cenário | Problema | Correção sugerida |
|---|---|---|---|
| M1 | Ajustes › Meu Pluggy, desktop e 390 px. Confirmar "Remover conexão" ou "Apagar" e depois escolher "Manter", "Manter lançamento", ou confirmar a remoção | O bloco de confirmação some e leva junto o botão focado, então o foco cai no `<body>` (medido: `document.activeElement` = BODY nos dois casos). Isso viola a invariante 17 do MASTER e o WCAG 2.4.3. Quem usa teclado ou leitor de tela volta ao topo da página. | Guardar a referência do botão que abriu a confirmação e devolver o foco a ele no "Manter". Quando o item sai da lista (remover ou apagar), mandar o foco para o próximo item, ou para o título da seção se a lista ficou vazia. Um teste e2e com `keyboard.press("Enter")` resolve a regressão. |
| M2 | Ajustes › Meu Pluggy. Qualquer erro: campo vazio em "Adicionar banco" ou "Salvar credenciais", ou erro da API | A mensagem (`role="alert"`) fica no fim da seção. Medido a 1440 px com três bancos: o campo focado está em y≈287 e o alerta em y≈2074, fora da tela. O campo não recebe `aria-invalid` nem `aria-describedby` (WCAG 3.3.1 e 1.3.1; MASTER §9: "erro com o que houve e o que fazer"). O mesmo vale para o "Credenciais salvas.", que quem enxerga não vê. | Mostrar o erro de validação junto do formulário que falhou: `.field__error` ligado ao input por `aria-describedby`, com `aria-invalid="true"`. Mostrar o erro ou o sucesso de cada ação junto do grupo que a disparou (credenciais, cadastro, banco ou lançamento), não num rodapé comum. |
| M3 | Ajustes › Meu Pluggy, um clique em "Desligar Meu Pluggy" | O botão apaga o Client Secret do cofre e desliga a fonte sem confirmação e sem desfazer. Fica ao lado de "Atualizar pelo Meu Pluggy", com o mesmo peso visual. Remover conexão e apagar lançamento pedem confirmação, mas a ação mais ampla não (MASTER §9: "ação que tira algo da tela tem aviso com desfazer"). | Usar a mesma confirmação em linha das outras ações: "Desligar o Meu Pluggy? O Client Secret sai do cofre. Os lançamentos continuam aqui." Pôr o botão longe de "Atualizar" (no fim, ou separado das credenciais). |
| M4 | Ajustes › Meu Pluggy, banco com `precisa_entrar` ou `erro`, nos dois temas | O estado não segue a invariante 5 nem o draft. "Meu Pluggy ligado" e "Leitura concluída" usam o ícone `i-ajustes` (sliders), que não é ícone de status. Os problemas usam `i-erro` sem cor nem borda. Não há `.notice--attention`. O fato e o próximo passo vêm partidos em três linhas soltas ("Entre de novo para atualizar", "Última leitura em 20/10…", "Banco do Brasil: última atualização no Meu Pluggy em 20/10."). A terceira tem o rótulo com dois-pontos que a §6.1 manda reescrever. | Seguir o draft: a pílula ou o `.state` com `i-concluido` ou `i-atencao` e o texto ("Atualizado hoje às 06:10" ou "Sem atualizar desde 20/10"). Para o banco parado, um `.notice--attention` com "O Banco do Brasil parou de atualizar em 20/10. Abra o Meu Pluggy e entre de novo no banco. Os lançamentos até 20/10 continuam aqui." Na Noite, "Leitura concluída" e "Entre de novo…" hoje só se distinguem pelo ícone. |
| M5 | Ajustes › Integrações (mapa "Neste PC / Na internet" e cartão), desktop e 390 px | O Meu Pluggy não entra no mapa "Na internet" (o `ids` de `Integracoes/index.tsx:27` não inclui `pluggy`), então a única fonte bancária pela internet fica fora do resumo. O cartão (`PluggyCard`) traz só o título e um link, sem estado, ao contrário dos vizinhos e do draft, onde a pílula do Meu Pluggy é o próximo passo de Ajustes (tabela 6.4: "Reconectar o Banco do Brasil no Meu Pluggy"). Ele também não tem `aria-labelledby`, que os outros cartões têm. | Pôr `pluggy` na lista "Na internet". Mostrar no cartão o estado resumido: "Desligado", "Banco do Brasil sem atualizar desde 20/10" ou "Nubank e Inter atualizados hoje". Ligar o `<h3>` por id. Isso mexe numa linha fora do ramo autorizado pelo brief, então o coordenador precisa autorizar ou deixar para o integrador. |
| M6 | Ajustes › Meu Pluggy, depois de salvar as credenciais | O campo Client Secret volta vazio e nada diz que existe um segredo guardado. A pessoa não sabe se precisa digitar de novo, e para trocar só o Client ID precisa colar o segredo outra vez. O draft resolve com `.facts`: "Client Secret: no cofre do Windows, neste PC" e "Conexões: 3 de 5". O limite de 5 também só aparece como aviso solto ("Configure até 5 bancos…"). O botão "Adicionar banco" fica desabilitado no quinto sem dizer por quê. | Pôr um `.facts` com "Client Secret: no cofre do Windows, neste PC" (só quando `enabled`) e "Conexões: N de 5". No campo vazio, um texto de ajuda: "Deixe em branco para manter o que está no cofre", se a API aceitar. Senão: "Para trocar o Client ID, cole o Client Secret de novo". Com 5 conexões, escrever o motivo ao lado do botão. |

## Achados baixos

| # | Tela e cenário | Problema | Correção sugerida |
|---|---|---|---|
| B1 | Banco com `precisa_entrar` | O link externo "Reconectar o Banco do Brasil no Meu Pluggy" abre outra aba sem avisar. O draft usa o ícone `i-externo` e o texto escondido "(abre em outra aba)". Também usa `rel="noreferrer"`, sem `noopener` (implícito hoje, mas o draft escreve os dois). | Copiar a marcação do draft (linha 565). |
| B2 | "Atualizar pelo Meu Pluggy" desabilitado | O botão fica desabilitado sem dizer por quê: falta ligar uma conta ou há lote esperando revisão. | Um texto curto ao lado: "Ligue uma conta para atualizar" ou "Revise os 4 lançamentos antes de buscar de novo". |
| B3 | Lote pendente e "sumiu da origem" | "Revisar", "Manter" e "Apagar" não dizem o objeto (§4 da voz: verbo + objeto). Com vários lançamentos sumidos, o leitor de tela ouve "Manter, Apagar" repetidos sem contexto (WCAG 2.4.6). O título "Não aparece mais no banco" não diz qual banco. | "Revisar os 4 lançamentos", "Manter o lançamento" e "Apagar o lançamento", ou `aria-describedby` apontando a linha do lançamento. Título com o banco: "Sumiu do Nubank". |
| B4 | Conta já ligada | O `<select>` desabilitado mostra a conta em cinza claro, sem como desfazer, e o rótulo "Conta corrente · Conta do TomorrowPath" mistura origem e destino. | Conta ligada em texto ("Conta corrente → BB corrente"), sem controle desabilitado. Select só para as contas sem ligação, com o rótulo "Conta do TomorrowPath para Conta corrente". |
| B5 | Confirmação de remoção | Na confirmação, dois botões "Remover conexão" ficam visíveis ao mesmo tempo, o de abrir e o de confirmar (`confirm-remover-390.png`). | Esconder o botão que abriu enquanto a confirmação está aberta, ou chamar o de confirmar de "Sim, remover". |
| B6 | Texto de abertura | "Fonte opcional. Os arquivos continuam disponíveis." soa telegráfico. O draft diz o que a fonte faz: "Traz lançamentos de conta e cartão sem baixar arquivo. O arquivo (OFX, CSV ou PDF) continua sendo o caminho principal." "Configure até 5 bancos nos primeiros 15 dias." não explica o motivo. Os campos Client ID e Item ID não dizem onde achar o valor. | Usar o texto do draft. Explicar os 15 dias em meia frase. Pôr uma dica embaixo de cada campo: "No Dashboard da Pluggy, na sua aplicação". |
| B7 | Estado "Meu Pluggy ligado" | Ele fica num `role="status"` permanente, que o leitor de tela anuncia a cada mudança. Só o resultado de ação precisa ser região viva. | Tirar o `role="status"` da linha de estado fixa. |
| B8 | Datas | "Última leitura em 28/10 às 03:10" e "última atualização no Meu Pluggy em 28/10" ficam lado a lado e confundem. O draft diz "Atualizado hoje às 06:10". | Juntar numa linha só, com "hoje" e "ontem" como no restante de Ajustes. |

## O que funciona

- Os textos aprovados estão lá, como pedem a tabela 6.4 e o coordenador: "Reconectar o Banco do Brasil no Meu Pluggy",
  "Código da conexão (Item ID)", "Não aparece mais no banco" e "Remover esta conexão? Os lançamentos continuam aqui.".
- Não há rolagem horizontal a 390 px. Os alvos têm 44 px. Cada input tem `<label>`. O axe passa sem violação. O
  Client Secret é `type="password"` com `autoComplete="new-password"` e não fica no armazenamento do navegador.
- Os estados de carregando, erro e desatualizado existem e têm teste. Só se usam `var(--token)` e componentes do kit
  (`Button`, `ButtonLink`), sem CSS cru. A Noite funciona sem nenhum token próprio.
- O botão de perigo só aparece dentro da confirmação, nunca como ação direta.

## Acessibilidade (WCAG 2.1 AA), resumo

| Critério | Resultado |
|---|---|
| 1.4.3 / 1.4.11 contraste | Só tokens do kit, já medidos em `03` §3.8. Nada fora da tabela. Passa. |
| 1.4.10 reflow (390 px) | Passa: `scrollWidth <= innerWidth` nos dois temas. |
| 2.4.3 ordem do foco | **Falha**: M1. |
| 2.4.6 rótulos | Parcial: B3. |
| 2.4.7 foco visível | Passa: o anel do kit aparece em `confirm-remover-390.png`. |
| 2.5.5 alvo | Passa: o e2e mede 44 px no celular. |
| 3.3.1 / 3.3.3 erro | **Falha parcial**: M2, a mensagem fica longe do campo e não está ligada a ele. |
| 4.1.2 nome, papel, valor | Passa. Ressalva B7. |

## Limpeza

Removidos o servidor da porta 8809, `tmp/e2e-v1design` e as pastas `frontend/test-results/` deste teste. A worktree,
o índice e a branch não mudaram (`git status --porcelain` vazio). A pasta `tmp/v1-sec-review-d218` é da revisão de
segurança e ficou como estava. Sem Docker.
