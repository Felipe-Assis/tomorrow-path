**Resultado: não aprovado** · HEAD revisado `23735a7` (branch `wp/C-3-colar-lista`) · alto 0 · médio 1 · baixo 8

# Revisão do WP C-3 — colar várias tarefas na captura (código e tela)

Revisor: Claude Opus 5.5 (Orca `task_ccc7b3b22415`). Li o spec, o relatório, o diff (`git diff main...HEAD`, 8 arquivos,
todos dentro do "pode tocar"), `MASTER.md` e `02-voz-e-tom.md`. Rodei vitest, os e2e `tasks.spec` e `offline.spec`
nos dois projetos e um roteiro manual (Playwright, fora do repo) para os caminhos que a suíte não cobre.

A parte difícil está certa. A idempotência fecha em todos os caminhos que testei: o `client_id` nasce em `toItems`
ao montar a lista e não muda depois; durante o envio a lista inteira fica desabilitada (não dá para tirar nem editar
linha); depois de falha de rede a lista e os campos comuns ficam travados (`locked`), então não existe "editar a linha
cujo POST pode ter chegado" — o que seria perda silenciosa, já que o backend devolve a existente pelo `client_id` sem
sobrescrever (`app/services/time/tasks.py:90-97`); fechar e reabrir mantém a lista travada e os campos (inclusive
"Amanhã"), e o reenvio repete o mesmo id. No celular, `store.add` com `keyPath: client_id` impede duplicar na fila.
O único médio é a limpeza de marcadores comer um número que é conteúdo.

## Achados

### Médio

**M1. A segunda passada da limpeza tira um número que é conteúdo depois de um marcador.**
`frontend/src/components/QuickCapture/lines.ts:6` aplica `MARKER` duas vezes para cobrir `- [ ]`, mas a segunda
passada aceita qualquer marcador, inclusive o numérico. Cenários reais (rodados contra o build de `lines.ts`):

| colado | vira |
|---|---|
| `- 2. via do boleto` | `via do boleto` |
| `1. 2. via do RG` | `via do RG` |
| `- 12. dezembro: IPVA` | `dezembro: IPVA` |

A pessoa cola uma lista com hífen e perde o "2." de "2. via" sem perceber (a lista mostra o texto limpo, mas numa
lista de 12 itens ninguém confere caractere por caractere). O despacho pediu explicitamente que a limpeza não coma
conteúdo real. Correção: a segunda passada só tira `[ ]` (ex.: `text.replace(MARKER, "").trim().replace(/^\[ \][ \t]*/, "")`),
com casos no vitest para `- 2. via do boleto` → `2. via do boleto` e `- [ ] caixa` → `caixa`. Os demais casos
pedidos passam: `1.5 kg de arroz`, `- 1.5 kg de arroz` → `1.5 kg de arroz`, `- 30 min de leitura` → `30 min de leitura`
(o hífen é o marcador; "30 min" fica), `-5 graus`, `*importante*`, `2026. ano` ficam como estão.

### Baixo

**B1. Foco cai no `body` depois do envio que falha** (`QuickCapture/index.tsx:246`, igual no celular `Capture.tsx:91`).
O botão "Guardar N tarefas" fica `disabled` durante o envio e o foco que estava nele sai para o `body`
(medido: `document.activeElement` = BODY depois da falha de rede). O alerta é lido, mas quem usa teclado perde o
lugar. A captura de uma tarefa só já se comporta assim, então não é regressão. Sugestão: depois de parar, mandar o
foco para o primeiro item da lista (falha com recusa) ou para o botão de reenviar (falha de rede).

**B2. Dica "Esc volta para uma tarefa só." aparece quando Esc faz outra coisa** (`PastedList.tsx:36`). Com a lista
travada depois de falha de rede, Esc fecha a folha (conferido) e a dica continua visível (captura
`c3-travada-1280.png`). No `/m` não há tecla Esc. Sugestão: esconder a dica quando `locked` e no celular, ou trocar
por algo sem tecla.

**B3. Celular com conexão: parte das linhas espera 15 s para ir ao PC.** Colando 5 com o celular online, os envios
foram `[3, 2]` e as 5 só chegaram ao servidor depois de 15,2 s: o `save` chama `refresh()` a cada item, o primeiro
`refresh` está em andamento e os seguintes saem pela guarda `busy` (`Mobile/index.tsx:62`, `:98`); as que entraram
na fila depois esperam o próximo ciclo. Nada duplica nem se perde. O autor registrou isso (decisão 4) e a correção
pede tocar `Mobile/index.tsx` (fora do "pode tocar"): um `refresh` pendente que roda de novo ao terminar, ou um
`save` sem `refresh` por item e um só no fim do lote.

**B4. Celular: item gravado na fila mas com erro depois trava o reenvio.** `save` faz `enqueue` e depois
`readQueue` (`Mobile/index.tsx:95-99`). Se a gravação confirmar e a leitura falhar, a linha fica na lista e o reenvio
com o mesmo `client_id` dá `ConstraintError` no `store.add` para sempre ("Não foi possível guardar neste celular"),
bloqueando as linhas seguintes até a pessoa tirar aquela. Não duplica (é o lado bom do id fixo). Raro; sugestão:
tratar `ConstraintError` do mesmo `client_id` como "já está na fila".

**B5. Marcadores comuns que não saem:** `– ` (travessão do Word/Docs), `☐ ` (Keep/Notion), `[x]`/`- [x]`,
`+ `, e hífen/número seguido de espaço não separável (`-\u00a0item`, comum ao copiar de apps de notas). Ficam no
título. Sugestão: incluir `–`, `☐`, `\[[xX ]\]` e `\u00a0` no `MARKER`, com casos no vitest.

**B6. Lista longa empurra "Guardar" para baixo e as contagens divergem.** A 1280×800, com 5 linhas o botão já sai da
área visível da folha (precisa rolar dentro dela); com 12+ é bem abaixo. O título conta todas as linhas ("5 tarefas")
e o botão só as válidas ("Guardar 4 tarefas"); com todas inválidas o botão vira "Guardar 0 tarefas" (desabilitado).
Sugestão: limitar a altura da `ol` com rolagem própria e, havendo inválidas, dizer "5 tarefas, 1 fica de fora".

**B7. Texto do celular depois de falha: "2 tarefas entraram."** (`Capture.tsx:52`). No `/m`, "entrou/entraram" já
quer dizer "chegou ao PC" ("5 itens do celular entraram."). Aqui quer dizer "entrou na fila deste celular". Sugestão:
"2 tarefas ficaram guardadas neste celular. Não foi possível guardar as outras. Tente de novo."

**B8. Testes que faltam** (o comportamento está certo, conferido à mão): fechar e reabrir com a lista travada e
reenviar sem duplicar; Esc no `/m`; vitest para `- 30 min` e para o caso do M1.

## Textos novos (conferidos com `02-voz-e-tom.md`)

Todos na voz da marca (frases curtas, reticências de um caractere, plural correto, "Tirar" como em "Tirar o prazo"):
"N tarefas"/"1 tarefa"; "Cada linha vira uma tarefa. Esc volta para uma tarefa só." (ver B2); "Tarefa 1…"; "Tirar"
(nome acessível "Tirar tarefa 3 da lista"); "Passa de 500 caracteres e não vai ser guardada."; "Sem texto, não vai
ser guardada."; "Guardar N tarefas"; "Guardando 3 de 12 tarefas…"; "N tarefas guardadas."; "N tarefas entraram. "
(ver B7 no celular); "Não foi possível confirmar se a próxima foi guardada. Tente guardar de novo."; "Descartar estas
tarefas"; "As tarefas ficam guardadas neste celular e vão para o PC quando a conexão voltar."

## Tela

Capturas em `X:/dev-tmp/tomorrow-path/C-3-rev/shots/` e saídas da suíte em `X:/dev-tmp/tomorrow-path/C-3-rev/pw/`.
1280 e 390, Dia e Noite, PC (`/hoje`) e celular (`/m`): tokens do MASTER, sem rolagem lateral, alvos ≥ 44 px a 390
(teste), erro da linha com texto + borda + `aria-invalid`/`aria-describedby` (não só cor), foco visível no primeiro
item ao colar. axe sem serious/critical nos dois temas (suíte). Esc volta ao campo único com foco nele (1280 e 390,
Dia e Noite; e no `/m`).

## Evidências

- vitest: `npx vitest run tests/capture-lines.test.ts` → 6 passed.
- Sonda da limpeza: `lines.ts` compilado com esbuild em `X:/dev-tmp/tomorrow-path/C-3-rev/` e 21 casos (tabela do M1
  e B5).
- e2e (porta 8824, `--output=X:/dev-tmp/tomorrow-path/C-3-rev/pw`, build de `dist` mais novo que os fontes e com os
  textos novos): `npx playwright test e2e/tasks.spec.ts e2e/offline.spec.ts` → **57 passed, 3 skipped (3,2 min)**.
  Os 15 testes C-3 passaram nos dois projetos (o da fila é só celular). Log: `X:/dev-tmp/tomorrow-path/C-3-rev/e2e.log`.
- Roteiro manual (`X:/dev-tmp/tomorrow-path/C-3-rev/manual.cjs`, servidor de e2e na 8824):
  - falha de rede na 2ª de 4 → "1 tarefa entrou. Não foi possível confirmar…"; Esc fecha (lista travada); reabrir
    por N mostra 3 itens travados, "Amanhã" mantido, foco em "Guardar 3 tarefas"; servidor antes: T1, T2 (a 2ª chegou);
    reenvio → T1–T4 sem duplicata, ids `[a, b, b, c, d]` (o da 2ª repetido);
  - celular online, 5 linhas → 5 no servidor em 15,2 s, syncs `[3, 2]` (B3);
  - foco depois da falha: BODY (B1).
- Limpeza: servidor parado, `tmp/e2e-c3rev` removido, `git status` da worktree limpo. Temporários em
  `X:/dev-tmp/tomorrow-path/C-3-rev/` ficam para conferência e podem ser apagados.
