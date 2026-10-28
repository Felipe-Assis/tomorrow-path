# X-13 — Crítica de tela (design e acessibilidade)

Revisor: Claude Opus 5.5 (crítico de tela), somente leitura. Diff: `git diff 911cfb3..HEAD` (HEAD `c0e9e97`).
Skills: design:design-critique e design:accessibility-review. Referências: `design-system/tomorrow-path/MASTER.md`
(§3 invariantes, tabela de componentes, checklist), `docs/brand/02-voz-e-tom.md` §6, brief, Task 13, linha X-13 (`R12` §4.2, §5.3)
e o relatório `reports/X-13.md`.

**Veredito: não aprovado.** Há 1 item alto e 7 médios. Nenhum é bug de dinheiro. O rateio está correto na API e nos e2e.
Os problemas estão em onde o editor aparece, no que a tela diz sobre a fração e em um anúncio de salvamento enganoso.

## Evidência

- `npx playwright test e2e/goal-portfolio.spec.ts` com `TOMORROW_PATH_E2E_PORT=8807`, um projeto por vez:
  desktop `10 passed (23.5s)` e celular `10 passed (20.6s)`. Os casos rodam com axe, sem rolagem horizontal e com alvos de 44 px.
- As capturas do WP (editor e pós-salvar, Dia e Noite, 1440 e 390 px) não mostram a lista do seletor depois da divisão nem a tela da meta.
  Por isso fiz uma captura extra, fora da worktree: uma spec no scratchpad, servidor de e2e do projeto com banco descartável em `tmp/e2e-critica-*`
  (já removido), três pares B3, reserva ligada ao Tesouro, divisão 60/40 com "Curso" e uma meta BRL manual "Viagem".
  Nas quatro combinações (Dia/Noite × desktop/390), o axe deu `[]` na tela da meta com o editor aberto.
  A ordem do Tab no editor foi checkbox das metas → Salvar → Fechar seleção, igual à ordem visual.
- Capturas no scratchpad desta sessão (não versionadas): `out-desktop/`, `out-celular/`, `cap/results-desktop/`, `cap/results-celular/`.

## Alto

### A1. Toda meta em reais passa a listar a carteira inteira em "De onde vem"
- **Tela:** detalhe da meta (`Metas/Detail.tsx:298`, `GoalAllocation.tsx:238-253`).
- **Cenário:** meta BRL manual "Viagem", com Contagem "Você registra" e nenhum investimento ligado. Logo abaixo de "Começou 01/01" aparecem
  todos os pares conta–ativo da pessoa, cada um com um botão "Dividir entre metas" (captura `meta-viagem-*`).
  Com três pares, já são três linhas e três botões. Com a carteira real (B3, OKX, Inter: 10 a 20 pares), "De onde vem" vira uma lista de investimentos
  sem título, sem frase de abertura e contradizendo a linha "Contagem: Você registra". Isso fere a hierarquia de `narrativa-e-hierarquia.md`
  (o apoio não pode competir com o próximo passo) e a regra do MASTER de "ação nomeada pelo verbo e pelo objeto": "Dividir entre metas"
  não diz que, nessa meta, o efeito é ligá-la ao investimento.
- **Correção sugerida:** em "De onde vem", mostrar só os pares já ligados a esta meta, cada um com a parte dela ("Tesouro Selic · B3 · 40% desta meta")
  e o botão "Mudar a divisão". Para meta sem par ligado, colocar um único botão secundário "Ligar a um investimento", que abre o editor com a
  lista de pares (`.sheet`/`.choice-list` no celular, como manda o MASTER). Também dá para limitar o bloco a metas com `progress_source === "carteira"`
  e deixar a ligação inicial só em Investimentos. A primeira opção mantém o requisito do brief ("a tela da meta ganha o campo de fração").

## Médio

### M1. Salvar a divisão fecha o seletor da reserva e anuncia "Investimentos da reserva salvos." mesmo com marcações pendentes perdidas
- **Tela:** Investimentos › Reserva › "Escolher os investimentos da reserva" (`PortfolioGoal.tsx:304-306`).
- **Cenário:** a pessoa marca o CDB na lista da reserva, sem salvar, e depois abre "Dividir entre metas" no Tesouro e salva 60/40.
  `close(true)` fecha o `Selection` inteiro e o status diz "Investimentos da reserva salvos.", mas a marcação do CDB nunca foi enviada.
- **Correção:** depois de salvar a divisão, voltar para a lista do seletor (como já acontece ao fechar sem salvar), com o status "Divisão salva."
  e os dados recarregados. Outra saída é desabilitar "Dividir entre metas" quando houver marcação pendente e explicar o motivo em uma linha.

### M2. O checkbox do par dividido fica marcado e desabilitado sem explicação
- **Tela:** seletor da reserva (`PortfolioGoal.tsx:320`); captura `inv-selecao-regiao-*`.
- **Cenário:** Tesouro dividido em 60/40. O checkbox aparece cinza, marcado e travado, e não há texto dizendo por quê nem como tirar o par da reserva.
  O MASTER permite o desabilitado só por `--opacity-disabled`, mas a pessoa não descobre que o caminho é o editor. Leitor de tela anuncia só "esmaecido".
- **Correção:** trocar o sufixo do rótulo por um fato, como já se faz com "· já ligado a outra meta". Exemplo: "· dividido entre 2 metas, mude pela divisão".
  Ou ligar uma descrição com `aria-describedby`.

### M3. "Percentual (%) · 60" é rótulo de formulário usado como frase
- **Telas:** seletor da reserva (`PortfolioGoal.tsx:323`) e detalhe da meta (`GoalAllocation.tsx:247`, "… · 40%").
- **Cenário:** abaixo do par aparece "Percentual (%) · 60". Lido em voz alta, não diz de quem são os 60 (voz e tom §6.1, "rótulo telegráfico").
  As duas telas escrevem o mesmo dado de formas diferentes ("Percentual (%) · 60" e "· 40%").
- **Correção:** um só formato nas duas telas, por exemplo "60% para esta meta" ou "60% para a reserva · 40% para Curso",
  gerado pela mesma função.

### M4. O card da reserva não mostra que o guardado é só uma parte do investimento
- **Tela:** Investimentos › Reserva de emergência (`PortfolioGoal.tsx`, linha `investments__source`).
- **Cenário:** depois do 60/40, o card mostra "R$ 23.040,00 guardados de R$ 60.000,00" e a fonte "Tesouro Selic · B3", sem os 60%.
  Quem vê o Tesouro com R$ 38.400 em "Onde está o dinheiro" não entende de onde vem o número. Isso contraria F-52/1.16 ("cada número mostra de onde vem")
  e `R12` §4.2 (o progresso usa a fração).
- **Correção:** na linha da fonte, "Tesouro Selic · B3 · 60%" quando a fração for diferente de 1.

### M5. Não há soma ao vivo, então a pessoa só descobre o erro depois de clicar em Salvar
- **Tela:** editor de divisão (`GoalAllocation.tsx:206-235`).
- **Cenário:** 60 + 30. A pessoa precisa fazer a conta de cabeça. Ao salvar, aparece "A soma precisa dar 100%." sem dizer quanto está dando
  nem quanto falta. Com três ou mais metas e decimais (7,5%), a chance de errar sobe.
- **Correção:** uma linha `aria-live="polite"` abaixo dos campos, como "Soma 90%. Faltam 10%." ou "Soma 100%.". A mensagem de erro pode repetir o valor
  ("A soma está em 90%. Precisa dar 100%."). O cálculo em milionésimos já existe (`fractionUnits`).

### M6. Na tela da meta, o editor abre longe do botão e não marca a própria meta
- **Tela:** detalhe da meta (`GoalAllocation.tsx:251`); captura `meta-viagem-editor-light` (390 px).
- **Cenário:** o editor sempre aparece depois do último par. Se a pessoa clica no primeiro de vários, o formulário surge mais abaixo, fora da vista no celular.
  O foco vai para a legenda, mas não há rolagem visível nem ligação visual com a linha clicada. Além disso, abrindo pela meta "Viagem", o checkbox "Viagem"
  vem desmarcado no meio das outras metas, e a pessoa precisa achar a própria meta na lista.
- **Correção:** renderizar o editor logo abaixo do par clicado (como no seletor da reserva, que substitui a lista) e
  marcar a meta atual (ou deixá-la em primeiro) quando o par ainda não está ligado a ela.

### M7. O conflito na tela da meta manda "atualizar", mas a tela não tem como atualizar
- **Tela:** detalhe da meta, editor com 409 (`GoalAllocation.tsx:230`).
- **Cenário:** "A meta ou os investimentos mudaram. Feche a seleção e atualize antes de tentar de novo." Na tela da meta não existe botão de atualizar.
  "Fechar seleção" sem salvar não invalida `goal-portfolio`, então reabrir traz as mesmas revisões e o mesmo conflito. A pessoa só sai disso
  recarregando a página.
- **Correção:** ao fechar depois de um conflito, invalidar `["goal-portfolio"]` e `["goals"]`, ou incluir no alerta um botão "Recarregar a divisão" que faça isso.
  O texto passa a dizer o que acontece ("Recarregue a divisão e confira os percentuais.").

## Baixo

- **B1. "Salvar" sem objeto** (`GoalAllocation.tsx:232`). O MASTER pede verbo e objeto, e o seletor vizinho usa "Salvar investimentos da reserva".
  Sugestão: "Salvar a divisão". O e2e seleciona por `name: "Salvar", exact: true`, então o teste precisa mudar junto.
- **B2. Rótulo do campo repete o nome da meta logo abaixo do checkbox com o mesmo nome** ("Curso" / "Percentual (%) · Curso").
  Visualmente pesa. Sugestão: deixar "Percentual (%)" visível e o nome da meta em `visually-hidden`, mantendo o nome acessível. Ou pôr o campo na mesma
  linha do checkbox no desktop, com o sufixo "%" ao lado.
- **B3. Legenda longa no celular** ("Dividir entre metas · B3 … · CDB …") quebra em três linhas fora da borda do fieldset (captura 390 px).
  Sugestão: legenda curta "Dividir entre metas" e o par em um `<p>` logo abaixo.
- **B4. Botão "Dividir entre metas" com variantes diferentes**: `ghost` no seletor da reserva e padrão/secundário no detalhe da meta.
  Escolher uma variante só.
- **B5. O editor lista todas as metas BRL, inclusive concluídas** (Curso aparece como "Meta concluída." nos dados de teste). Conferir se metas arquivadas
  ou concluídas devem aparecer na divisão. Se não, filtrar por estado.
- **B6. `fieldset disabled` enquanto `goals.isFetching`**: um refetch por foco da janela trava e destrava os campos durante a digitação.
  Sugestão: desabilitar só durante `isPending` da primeira carga.
- **B7. "Contagem: Ver os investimentos"** na meta da reserva perdeu o "Investimentos da reserva ·". A linha passou a ser só um link, sem dizer de onde vem.
  Sugestão: "Investimentos · Ver os investimentos" ou o nome dos pares.
- **B8. Status "Salvo."** no detalhe da meta é mais seco que o resto do app. Sugestão: "Divisão salva.".

## O que está bom

- Os tokens são os do projeto (`--target-min`, `--focus-width`, `--surface`, `--border`), e o campo segue o padrão visual dos inputs existentes.
  Não houve novo sistema visual.
- O foco está certo: abre na legenda, volta ao botão que abriu, e o erro de soma leva o foco ao primeiro campo com `aria-invalid` e `aria-describedby`.
- O conflito preserva os valores digitados, e o editor é usável por teclado e no celular com alvos ≥ 44 px. O axe está limpo nos dois temas.
- A precisão decimal (7% não vira 7,000000000000001) foi tratada com aritmética inteira.

## Contraste

O axe não acusou violações nos quatro cenários. Na inspeção visual não encontrei texto novo em cor fraca: o editor usa `--fg` sobre `--surface`.
O checkbox desabilitado (M2) segue `--opacity-disabled`, que fica fora da exigência de 1.4.3 por ser controle inativo.
