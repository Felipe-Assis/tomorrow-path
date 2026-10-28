# V-9 — Revisão de tela (design e acessibilidade)

- **Revisor:** Claude Opus 5.5 (crítico de tela), skills `design:design-critique` e `design:accessibility-review`.
- **Escopo:** `git diff 81b1dec..HEAD` em `wp/V-9-cotacoes` (HEAD `7c44864`), só a parte de tela:
  `Ajustes/Cotacoes/index.tsx`, o cartão `quotes` em `Ajustes/Integracoes/index.tsx`, o link no sumário
  e o bloco `Investimentos/Exchange.tsx`.
- **Fontes conferidas:** spec V-9, Task 6 e Review Focus do plano 2026-10-28, linha V-9 do `05` §3,
  relatório V-9, `MASTER.md` (invariante 5 e a tabela de componentes), `docs/brand/02-voz-e-tom.md` §6,
  `docs/design/dados-do-dia.md` ("Investimentos (D6)", "Integrações de investimentos em Ajustes") e os
  drafts `ajustes.html` (`#int-cotacoes`) e `investimentos.html` (seção dos EUA).

## Veredito

**Não aprovado como está.** Nenhum achado alto. Quatro médios voltam ao autor (passo 6 do plano). Os
baixos vão para `execucao.md`.

## Como as capturas foram feitas

1. Os e2e do WP em `frontend/` com `TOMORROW_PATH_E2E_PORT=8803`:
   `npx playwright test e2e/ajustes.spec.ts e2e/investimentos.spec.ts --grep "Cotações abre|evolução separa|Ajustes tem fontes"`
   → **8 passed** (desktop e celular). Capturas via `testInfo.outputPath`. Esses testes só capturam o
   tema Dia nos dois fluxos novos.
2. Para Noite e para os estados que os testes não mostram, subi o `tests.e2e_server` da worktree em
   127.0.0.1:8803 (pasta descartável `tmp/e2e-review-v9-design`, removida no fim) e rodei um script
   Playwright no scratchpad com as mesmas rotas simuladas dos testes. Ele cobre Dia e Noite, 1440 px e
   390 px, e estes estados: Cotações misto (Tiingo atrasada, PTAX ok, Alpha Vantage com erro e reserva
   ligada), Cotações sem chave, erro de leitura, foco por teclado, o cartão em Integrações e Investimentos
   com dados, sem dado e com erro.
3. axe (WCAG 2.x A/AA do `@axe-core/playwright`) sobre `#cotacoes` e sobre Investimentos: **0
   violações** nos 4 cortes (Dia e Noite × desktop e 390). Os alvos de toque em 390 passam no teste
   existente de Ajustes; nas capturas, campos e botões têm 44 px.
4. Contraste medido no navegador: texto `muted` Dia 5,2:1 e Noite 8,55:1; texto normal Dia 9,74:1 e
   Noite 14,82:1. Tudo acima de 4,5:1.

Worktree intacta (`git status` limpo), porta 8803 sem processo escutando ao fim.

## Achados

### Alto

Nenhum.

### Médio

**M1 — O cartão "Cotações" em Integrações esconde o estado da fonte.**
- *Tela:* Ajustes › Integrações, cartão `#integration-quotes` (`Integracoes/index.tsx:33`).
- *Cenário:* `quotes` com `status: "atrasada"` (Tiingo fora). O cartão mostra só "Última leitura em
  23/10 às 08:38" e o botão "Ver as cotações". Os outros cartões têm a linha `.ajustes__state` com
  ícone e texto ("Leitura concluída", "Leitura atrasada"). Quem olha a lista de integrações não vê que
  as cotações pararam. O `DD` ("Integrações de investimentos em Ajustes") e o draft `#int-cotacoes` dão
  estado e data a cada fonte, e a Review Focus 5 quer a fonte parada visível em Ajustes.
- *Correção:* reusar a mesma linha `<p className="ajustes__state"><Icon …/>{status}</p>` dos outros
  cartões, com o mesmo mapeamento de estado. Exemplo: "Leitura atrasada" com `i-erro`, ou "Sem
  atualização desde 23/10". Acrescentar um caso no e2e com `quotes` atrasada.

**M2 — As fontes em Cotações não têm ícone de estado, e a fonte com erro some atrás de texto repetido.**
- *Tela:* Ajustes › Cotações, artigos das fontes (`Cotacoes/index.tsx:43-48`).
- *Cenário 1:* o estado é só uma linha de texto. A invariante 5 do `MASTER.md` pede ícone, texto e cor,
  e a seção vizinha (B3) já usa `.ajustes__state` com ícone. Na mesma tela, as integrações têm ícone e
  as cotações não.
- *Cenário 2:* Alpha Vantage com `status: "erro"` e sem nenhuma leitura com sucesso (reserva ligada,
  primeira tentativa falhou). A tela mostra "Nenhuma leitura registrada" duas vezes seguidas, na linha
  de estado e na linha `muted` de `lastRead`, e não diz que houve falha (captura
  `desk-Noite-cotacoes-misto.png`).
- *Correção:* usar a linha `.ajustes__state` com `Icon` (`i-erro` para erro e atrasada, `i-ajustes`
  para ok), como em Integrações. Para erro sem sucesso anterior, escrever "Não foi possível atualizar" e
  não repetir `lastRead` quando ele diz o mesmo. Para Tiingo "desligada" sem chave, preferir o fato
  "Sem chave" (ver M4).

**M3 — Falha ao salvar a chave mostra uma mensagem de outra ação.**
- *Tela:* Ajustes › Cotações, formulário "Chave do Alpha Vantage" e "Chave do Tiingo"
  (`Cotacoes/index.tsx:59`).
- *Cenário:* o PUT da chave falha. O alerta diz "Não foi possível atualizar as cotações. Tente de
  novo.", mas a pessoa tentou salvar uma chave, não atualizar cotações. A mesma frase aparece para
  remover chave, ligar a reserva e "Atualizar cotações". WCAG 3.3.1 pede que o erro seja identificado
  e descrito. O alerta também fica no fim da seção, longe do formulário (em 390 px, abaixo de dois
  botões de largura cheia).
- *Correção:* guardar qual ação falhou e escrever o objeto: "Não foi possível salvar a chave do Alpha
  Vantage. Tente de novo.", "Não foi possível remover a chave do Tiingo.", "Não foi possível ligar a
  fonte de reserva.". Para chave, mostrar o alerta dentro do próprio `<form>`, ligado ao campo por
  `aria-describedby`. O teste do e2e precisa trocar o texto esperado.

**M4 — A chave fica longe da fonte que ela liga, e "Desligada" não diz por quê.**
- *Tela:* Ajustes › Cotações, desktop e 390 px.
- *Cenário:* sem chave do Tiingo (`cotacoes-vazio`), o cartão Tiingo diz "Desligada · Nenhuma leitura
  registrada". O campo "Chave do Tiingo" só aparece depois dos três cartões, das linhas separadoras e
  do cartão do Alpha Vantage. Em 390 px fica mais de uma tela abaixo. Quem lê "Desligada" não sabe que
  falta colar a chave nem onde colar. O draft põe tudo da fonte no mesmo item: nome, o que lê, "chave
  gratuita só de cotação" e estado.
- *Correção:* pôr o formulário da chave dentro do `<article>` da fonte (Tiingo e Alpha Vantage). O PTAX
  fica sem formulário e com "sem chave" no texto, como no draft. Trocar "Desligada" por "Sem chave"
  quando `*_configured` for falso. O toggle da reserva fica no cartão do Alpha Vantage. Isso reaproveita
  só o CSS que já existe (`.ajustes__integration`, `.ajustes__form`).

### Baixo

- **B1 — Botões em largura cheia.** "Fonte de reserva…" e "Atualizar cotações" são filhos diretos de
  `.ajustes__section` (grade sem `justify-items: start`) e esticam até 890 px no desktop. Os outros
  botões da seção têm a largura do texto. *Correção:* envolver os dois num contêiner com
  `justify-items: start`, ou levar o toggle para o cartão do Alpha Vantage (M4).
- **B2 — O nome do toggle muda com o estado.** `aria-pressed` mais "(ligada)/(desligada)" no nome faz
  o leitor de tela anunciar o estado duas vezes, e o nome acessível muda a cada clique.
  *Correção:* nome fixo "Usar o Alpha Vantage como reserva" com `aria-pressed`, e o estado em texto
  visível ao lado (`MASTER` "Seleção é `<button aria-pressed>`").
- **B3 — Falta a nota do fim de semana.** O draft tem "Sábado e domingo não têm pregão nem PTAX. Vale
  o último dia útil, sempre com a data." A data já aparece ("Cotação de 23/10"), mas a nota explica por
  que a cotação de sábado é de sexta (`R12` §8.3).
- **B4 — Remover chave sem confirmação nem desfazer.** Um toque apaga a chave do cofre. É recuperável
  colando de novo, mas o `MASTER` prevê `.toast` com desfazer como retorno de ação. *Correção:* toast
  "Chave do Tiingo removida" com Desfazer, ou deixar como está e registrar a decisão.
- **B5 — A frase de evolução repete o número.** "O ativo subiu 2,96%." e logo depois "Em dólar,
  +2,96%." dizem a mesma coisa. Ou se tira a segunda linha, ou ela vira a resposta em dólar do
  conjunto. Também "O ativo" no singular soa estranho com cinco ativos (`DD`: "5 ativos"). A frase foi
  confirmada pelo coordenador. Fica como nota para a voz (6.2, regra 5, "o nome da coisa"): "As ações
  dos EUA subiram 3%."
- **B6 — O título "Em reais e em dólar" (h3, 13 px) é menor que a frase abaixo (16 px).** Segue o
  padrão de "Saldo em dólar" na mesma seção, então é consistente. Ainda assim, o rótulo pequeno sobre a
  frase grande deixa a frase sem título visual. Rever junto com o estilo do h3 de Investimentos, não
  neste WP.
- **B7 — Estado sem dado vago e erro sem "Tentar de novo".** "A evolução ainda está sem dado." não diz
  o que falta (por exemplo, "Falta o fechamento de 01/10."). No erro, Investimentos mostra só o alerta,
  sem o botão que Ajustes › Cotações oferece.
- **B8 — Nota de fonte com pontuação misturada.** "Tiingo · fechamento de 01/10 a 23/10. PTAX de venda
  de 01/10 a 23/10 · estimado." mistura "·" e ponto. O draft escreve "preço de fechamento de 23/10 e
  dólar PTAX de 23/10". Sugestão: "Fechamento do Tiingo e PTAX de venda de 01/10 e de 23/10 · estimado."
  As duas pontas são datas, não um intervalo.
- **B9 — Dois "US$" diferentes na mesma seção.** "Saldo em dólar" (informado à mão em 09/09) e "Hoje
  em dólar" (quantidade × fechamento) podem divergir na mesma seção da conta internacional. Com dado
  real isso confunde. Conferir quando a V-8 integrar e, se divergirem, dizer a origem de cada um.

## O que funciona

- O link "Cotações" no sumário abre a seção pelo fragmento. O link "Ver as cotações" tem 44 px em
  390 px. Não há rolagem horizontal.
- O foco por teclado é visível nos dois temas (anel duplo no botão), e a ordem segue a leitura.
- A chave é `type="password"` com `autoComplete="off"`. O valor some depois de salvar e continua no
  campo se a gravação falhar.
- Carregando, erro e vazio existem nas duas telas, com `role="status"` e `role="alert"`.
- A frase de Investimentos segue a voz (6.2, regra 3: frases curtas, sem ponto e vírgula). Cada número
  tem fonte, data e "estimado". Sem dado aparece como "sem dado", nunca zero.
- O axe não acha violação, e o contraste passa com folga em Dia e Noite.

## Capturas

Em `C:\Users\Felipe\AppData\Local\Temp\claude\C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-V-9-cotacoes\845b971c-81e0-4aee-a269-d95083b097f3\scratchpad\shots\`
(temporário da sessão): `{desk,390}-{Dia,Noite}-cotacoes-{misto,vazio,erro,foco}.png`,
`…-integracao-cartao.png`, `…-evolucao-{dados,semdado,erro,contexto}.png`, mais as dos e2e do WP
(`{desk,390}-cotacoes.png`, `…-evolucao-cambio.png`, `…-ajustes-{Dia,Noite}.png`).
