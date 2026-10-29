# Revisão de tela X-5 — Rascunho por fatura importada

Revisor: Claude Opus 5.5 (crítico de tela), skills `design:design-critique` e `design:accessibility-review`.
Diff: `dbe65c5..HEAD` (`66d01d0`, `39175e4`; merge de main ignorado). Tela afetada: Mês › Fechamento
(`frontend/src/views/Mes/Fechamento/index.tsx:202`) e o componente `frontend/src/views/Semana/Rascunho.tsx`.

**Veredito: não aprovado.** 2 altos, 3 médios, 4 baixos.

## Como as capturas foram geradas

- e2e do WP sem alteração: `npx playwright test e2e/mes.spec.ts -g "rascunho da fatura"`, porta 8805,
  desktop e celular, `2 passed`. Ele só captura o cartão no Dia, com a revisão do mês ausente.
- Para cobrir Noite e os estados que o e2e não monta, rodei uma spec descartável fora da worktree
  (config e spec no scratchpad, importando `e2e/fixtures.ts`, `dinheiro-data.ts` e os mesmos
  `octoberView`/`mockMoney` do `mes.spec.ts`), com o mesmo servidor de e2e na 8805, `12 passed`.
  Cenários × Dia/Noite × desktop 1440/celular 390: **um** (rascunho do mês pronto + 1 fatura pronta),
  **dois-prontos** (mês + 2 faturas prontas), **dois-pendentes** (mês + 2 faturas a preparar).
  A Noite foi forçada com `data-theme="dark"` depois da carga (as preferências vêm do banco do e2e).
- Nada foi alterado na worktree, no índice ou em branches; a pasta `tmp/e2e-*` foi limpa pelo teardown.

Medições (axe completo da página, não só `.rascunho`): `landmark-unique` falha em **todos os 12
cenários**. Contraste ok nos dois temas (Dia: texto `#213F38` sobre `#FFFFFF`; Noite: `#E3ECE7` sobre
`#18221F`; o "Descartar" fantasma `#35695B`/`#7DBBA6`, ambos acima de 4,5:1). Alvos: 44 px no celular,
32 px no desktop (padrão do `Button`, não muda neste WP). Sem rolagem lateral em 390 px.

## Altos

### A1 — Avisos de fatura "a preparar" e "descartado" não dizem qual cartão e repetem o mesmo marco
- **Tela/cenário:** Fechamento, celular e desktop, Dia e Noite, mês e 2 faturas sem revisão
  (cenário dois-pendentes). Aparecem três caixas "Revisão do Claude" seguidas:
  "A revisão do mês ainda não foi preparada.", e duas vezes "A revisão da fatura ainda não foi
  preparada.", cada uma com o seu "Preparar agora".
- **Por quê:** o `label` só é renderizado quando `card` é verdadeiro (`Rascunho.tsx:89`), então no
  estado de aviso não há como saber de qual cartão é cada caixa. Para leitor de tela são três
  regiões com o mesmo nome "Revisão do Claude" (`aria-label`, `Rascunho.tsx:86`; axe
  `landmark-unique`, WCAG 1.3.1/2.4.6) e três botões "Preparar agora" idênticos. E os três chamam o
  mesmo `POST /api/reviews/prepare` global (`Rascunho.tsx:38`), ou seja, três controles para uma ação
  só. Fere a regra 5 de `02-voz-e-tom.md` §6.2 (o nome da coisa, não a categoria). O mesmo vale para
  o aviso "Rascunho descartado." depois de descartar uma fatura.
- **Correção sugerida:** no aviso, nomear o cartão ("A revisão da fatura do Cartão Nubank ainda não
  foi preparada.") e dar à região um nome único (`aria-label={label ?? "Revisão do Claude"}` ou
  "Revisão do Claude · Fatura do Cartão Nubank"). Melhor ainda: como o preparo é global, a fatura
  não mostra "Preparar agora" próprio; um único aviso do Fechamento junta as pendências ("As revisões
  do mês e de 2 faturas ainda não foram preparadas." + um botão). e2e com mês + 2 faturas pendentes.

### A2 — Dois cartões "Rascunho do Claude" com o mesmo nome acessível; o axe da página falha
- **Tela/cenário:** Fechamento com o rascunho do mês e o de uma fatura prontos (o caso normal no
  início do mês, quando a revisão do mês e a da fatura fechada saem juntas). Desktop e 390 px, Dia e
  Noite.
- **Por quê:** os dois `section` são nomeados pelo `h2` "Rascunho do Claude" (`Rascunho.tsx:86-87`);
  o "Fatura do Cartão Nubank" é um `<p>` solto abaixo do título, fora do nome. Resultado: regiões
  duplicadas (axe `landmark-unique` na página inteira), dois `h2` iguais no índice de títulos e o
  leitor de tela anuncia "Rascunho do Claude, região" duas vezes sem distinguir mês e fatura. O e2e
  do WP não pega isso porque roda o axe só em `.rascunho` e sem o rascunho do mês (a rota do mês cai
  no servidor real, que devolve ausente) e localiza a região por `name: "Rascunho do Claude"`, que
  deixa de ser único no estado real.
- **Correção sugerida:** levar o rótulo para o título ou o nome: `h2` "Rascunho do Claude · Fatura do
  Cartão Nubank" (separador "·", como os rótulos da §6.2), ou `aria-labelledby` apontando para o `h2`
  e para o rótulo. Ajustar o e2e para montar mês + fatura juntos e rodar o axe na página inteira.

## Médios

### M1 — O rótulo da fatura tem o peso do corpo e a hierarquia não separa mês e fatura
- **Tela/cenário:** dois-prontos, desktop. Os três cartões têm a mesma cara; a única diferença é a
  linha "Fatura do Cartão Nubank" em 16 px/400, igual ao texto do Claude logo abaixo. O olho não
  separa "de que é este rascunho" de "o que o Claude disse".
- **Correção sugerida:** resolvida junto com A2 se o rótulo subir para o título; senão, usar o
  padrão de rótulo do kit (o `__kicker` do `.next-step`/`.headline`, pequeno e em `--fg-muted`)
  acima do `h2`.

### M2 — N cartões empilhados empurram o apoio e põem o comentário antes do fato
- **Tela/cenário:** dois-prontos, desktop 1440: três cartões de largura total com `margin-block:
  var(--space-6)` cada, somando ~800 px entre o protagonista e a linha "Limites e fatura". No celular
  são ~1.000 px. A linha de apoio que diz "Fatura do Cartão Nubank R$ 1.234,50 · Fechou 24/10 · vence
  01/11" vem **depois** do rascunho que comenta essa fatura (`Fechamento/index.tsx:202-203`). Pela
  ordem das camadas (`docs/design/narrativa-e-hierarquia.md`, regra do item 2 e linha 123: manchete,
  protagonista, próximo passo e apoio "sem caixa, menor"), o rascunho de fatura é apoio e não deveria
  pesar como três cartões de primeira linha.
- **Correção sugerida:** agrupar os rascunhos de fatura num só bloco (uma `section` "Rascunhos das
  faturas" com um item por cartão, cada um com título do cartão e o seu "Descartar"), ou colocá-los
  logo abaixo do item da fatura na linha de apoio. Pelo menos reduzir o espaçamento entre cartões
  consecutivos.

### M3 — O e2e do WP não cobre os estados em que a tela quebra
- **Cenário:** o único teste de tela monta só 1 fatura pronta, sem o rascunho do mês, só no Dia, e
  usa `account_id: 2`, que no `dinheiro-data.ts` é a "Conta Nubank" corrente (o rótulo sai "Fatura do
  Conta Nubank"). Não há captura de Noite nem dos estados "a preparar" e "descartado" com rótulo.
- **Correção sugerida:** acrescentar ao `mes.spec.ts` um caso com mês + 2 faturas (prontas e a
  preparar), axe na página inteira, nomes únicos das regiões, capturas Dia/Noite via
  `testInfo.outputPath`, e usar o cartão (`account_id: 1`).

## Baixos

- **B1 — "Descartar" sozinho parece solto.** Sem "Usar como ponto de partida", o botão fantasma fica
  recuado pelo próprio padding e não alinha com o texto (desktop e 390). Alinhar a margem do botão
  fantasma ao texto quando é a única ação, ou usar o botão secundário com borda.
- **B2 — "Fatura do Conta".** Conta não encontrada cai em `accountName` → "Conta" e o rótulo vira
  "Fatura do Conta" (já é o padrão do aviso "sem conciliar" da mesma tela). Preferir "Fatura" sem
  complemento.
- **B3 — Parágrafos colados dentro do cartão.** Data, frases do Claude e rótulo ficam sem espaço
  entre si (herdado do `Rascunho.css`); com o rótulo novo a massa de texto ficou maior. Um
  `gap`/`margin-block` de `--space-2` entre os `p` ajudaria a leitura.
- **B4 — Frase de abertura repetida.** "Rascunho da revisão, preparado pelo Claude … Os números foram
  conferidos." aparece idêntica em cada cartão; com 3 cartões vira ruído. Para fatura, algo como
  "Preparado pelo Claude em 02/11, 08:04. Números conferidos com a fatura." diz o que mudou.

## O que funciona

- Reaproveita o componente e os tokens existentes; sem cor nova, contraste ok nos dois temas.
- O cartão de fatura some quando não há rascunho nem pendência (sem caixa vazia), e o botão "Usar
  como ponto de partida" foi corretamente retirado, porque a fatura não tem texto para guardar.
- Sem rolagem lateral em 390 px; alvos de 44 px no celular; foco volta ao aviso após descartar.
