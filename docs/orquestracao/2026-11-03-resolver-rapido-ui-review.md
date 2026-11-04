# Revisão da UI: Resolver rápido e campos da fatura

Revisor: Opus/high (task `task_7415d96cdd7c`, dispatch `ctx_7036067246f3`). Escopo: diff do frontend desde `319cf98` em Lançamentos/ResolverRapido, quickModel, `components/FormInput`, Mês › Importação, edição da Fatura, testes alterados e `DESIGN.md`. Backend já aprovado pela Astra e fora desta revisão. Leitura de fontes e das capturas sintéticas desktop/390 px em `X:/dev-tmp/tomorrow-path/quick-resolution/frontend/playwright`; nenhum servidor, instalação ou banco foi usado.

Fontes revisadas: rascunho no checkout compartilhado e versão final `546631b`. O coordenador anunciou `1d4d8aa`, que foi substituído por `546631b`. A única diferença no frontend é remover de `invalidRule` uma condição redundante, sem mudança de comportamento.

## Parecer

**Aprovado sem bloqueios em `546631b`.** Os quatro achados abaixo foram enviados ao coordenador antes do commit e estão corrigidos na versão final. Restam apenas sugestões de polish opcionais.

O que atende ao plano: nada vem selecionado; categoria por grupo e "Aplicar categoria aos selecionados" só alcançam itens selecionados; transferências, estornos/IOF vinculados, anulados e revisados ficam fora do lote; a regra futura é opcional, limitada à conta e ao texto exibido e só aparece quando o grupo tem uma única categoria; o limite de 500 e o aviso de página parcial aparecem; erro preserva escolhas e recarrega antes de reenviar; o filtro de conta/categoria agora chega à fila individual. O agrupamento remove `(PARCELA nn DE nn)` do PDF Inter (`core/imports/pdf/inter.py:22`) e `PARC n/N`, e só tira `n/N` solto quando há `installment_id`. Competência não aceita data completa, datas validam calendário e bissexto, o envio usa ISO e fechamento > vencimento é barrado antes do PATCH. Sem overflow horizontal a 390 px nas capturas.

## Achados

### M1 — Médio (corrigido): o grupo fechado não mostra a categoria que será enviada

`frontend/src/views/Dinheiro/Lancamentos/ResolverRapido.tsx:90` e `:98`. O cabeçalho do grupo mostra conta, tipo, contagem e total, mas não a categoria atual dos itens. Com o seletor em "Manter categoria de cada item", ou depois de "Aplicar categoria aos selecionados" (que grava por item e não muda o seletor do grupo), a categoria só aparece ao abrir "Ver N itens". Quando um selecionado fica sem categoria, o botão principal desabilita e a mensagem de `:111` não diz qual grupo resolver.

Cenário: fatura com ~60 grupos; o dono clica "Selecionar grupo" em vários, alguns sem categoria. O botão "Categorizar e revisar" fica desabilitado e é preciso abrir grupo por grupo para achar o problema, que é o esforço que a tela devia evitar. Nas capturas, o grupo OUTRA LOJA fechado não indica que o item já é "Mercado".

Correção mínima: acrescentar à linha `money-note` do grupo um resumo dos selecionados, por exemplo "2 selecionados · Mercado", "categorias diferentes" ou "1 sem categoria", usando o mesmo `categoryFor`. Opcionalmente, citar na mensagem de `:111` a quantidade de grupos com pendência.

### M2 — Médio-baixo (corrigido): a entrada "Resolver rápido" não parece clicável

`ResolverRapido.tsx:62`. `.fold > summary` esconde o marcador nativo (`src/views/Metas/Kit.css:373`), e os outros `fold` colocam `<Icon name="i-chevron" />` no summary (`Mes/Fechamento/index.tsx:239`, `Mes/Importacao/Manual.tsx:53`). Aqui o summary é só o texto, em `--step--1`. Quem chega sem `?resolver=rapido` vê uma legenda pequena sem indicação de que abre. Nas capturas, "Resolver rápido" aparece como texto solto acima do parágrafo.

Correção mínima: `<summary><Icon name="i-chevron" />Resolver rápido</summary>`, seguindo os outros `fold`.

### B1 — Baixo (corrigido): o erro enviado pelo pai continua visível depois da correção

`frontend/src/components/FormInput/index.tsx:15`. `message = error || …` dá prioridade à prop `error`, mas `FaturaResumo.tsx` (estado `errors`) e `InvoiceSheet` em `Dinheiro/Fatura/index.tsx` só a limpam no próximo envio. Cenário: o dono digita `24/10/2026` em Competência, envia, vê o erro e corrige para `10/2026`. O campo continua com `aria-invalid` e a mensagem "Não use uma data completa" até o novo envio. Nada inválido é enviado. Na Fatura, o comportamento é igual ao de antes da mudança.

Correção mínima: no `onChange` desses formulários, apagar a chave do campo em `errors`. Outra opção é o `FormInput` ignorar `error` quando o texto mudou desde o último envio.

### B2 — Baixo (corrigido): o foco se perde depois do lote

`ResolverRapido.tsx:53` e `:116`. Depois do sucesso, `selected` fica vazio, o botão que tinha o foco desabilita e o foco vai para o `body`. O status é anunciado, mas quem usa teclado precisa voltar do topo. Correção mínima: depois do sucesso, focar o summary ou o parágrafo de status (com `tabIndex={-1}`).

## Conferência das correções em `546631b`

- M1: cada grupo mostra "N selecionados · categoria", "Categorias diferentes" ou "N sem categoria válida", com base nos selecionados ou, sem seleção, no grupo inteiro (`ResolverRapido.tsx:99-107`). Aparece nas capturas desktop e 390 px.
- M2: o summary tem `<Icon name="i-chevron" />` (`:73`) e aparece como "› Resolver rápido" na captura.
- B1: `FaturaResumo` e `InvoiceSheet` apagam o erro do campo no `onChange`.
- B2: depois do sucesso, o foco vai para o parágrafo `role="status"` (`tabIndex={-1}`, `:26-30` e `:133`).
- Mudança extra conferida: uma regra marcada com categorias diferentes no grupo bloqueia o envio com alerta (`invalidRule`, `:37-42` e `:129`), em vez de ser descartada sem aviso. O comportamento ficou mais seguro.

## Polish opcional

- Plural: "1 lançamentos" (`ResolverRapido.tsx:90`), "1 regras salvas" (`:54`), "Ver 1 itens" (`:103`). O `plural` de `Dinheiro/model` já resolve.
- "Selecionar os que já têm categoria" (`:69`) também seleciona itens que só têm a categoria escolhida no grupo nesta tela. "Selecionar os que têm categoria escolhida" descreve melhor.
- "N lançamentos ficam sem categoria" aparece também com 0 na prévia PDF (`Mes/Importacao/index.tsx`, última `money-note` da prévia). Para 0, pode virar "Todos os lançamentos têm categoria".
- No desktop, o botão principal e o seletor "Categoria para os selecionados" ocupam 1.000 px. Uma largura máxima, como a dos filtros, deixaria a tela mais leve.
- O tipo aparece cru no cabeçalho do grupo (`despesa`, `estorno`). Usar o rótulo já exibido no restante de Dinheiro, se existir.
- `FormInput.css` reserva `3lh` em cada campo para o botão não se mover no blur. Na captura da prévia PDF a 390 px, isso deixa cerca de 3 linhas vazias abaixo de Competência e de Fechamento. Reservar uma linha, ou validar sem mexer no layout, já evitaria o salto.
- Com a regra marcada e nenhum item do grupo selecionado, nenhuma regra é enviada e o checkbox continua marcado. O resultado informa "0 regras salvas", então não há perda silenciosa.
- O `FormInput` não aceita mês ou dia com um dígito (`1/2026`, `5/10/2026`). A mensagem explica o formato, então isso não bloqueia.

## Evidência considerada

Informada pelo coordenador para `546631b` (não executada nesta revisão): tsc, oxlint, build app+SW e 360 testes unitários passaram. Passaram 60 casos de navegador em desktop e 390 px (`quick-resolution`, `quick-resolution-real`, `inter-pdf-ui`, `fatura`) e mais 2 de PDF real, que confirmaram categoria/origem por regra na prévia e no commit. Capturas conferidas: `X:/dev-tmp/tomorrow-path/quick-resolution/frontend/evidence/resolver-390.png`, `resolver-desktop.png` e as da pasta `playwright` (Resolver rápido e prévia PDF Inter a 390 px). Todos os dados são sintéticos.
