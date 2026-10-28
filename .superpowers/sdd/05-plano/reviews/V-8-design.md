# V-8 — Crítica de tela (design e acessibilidade)

Revisor: Claude Opus 5.5, somente leitura. Diff `f5ca9f7..HEAD` (commit `3fc4d8f`, sem merges).
Telas: prévia do extrato da DriveWealth em `/dinheiro/importar` (`frontend/src/views/Dinheiro/Importar/DriveWealth.tsx`)
e custo inicial em `/dinheiro/investimentos` (`frontend/src/views/Investimentos/InitialCost.tsx`, `index.tsx`).
Referências: `design-system/tomorrow-path/MASTER.md`, `ui-kit`, `docs/brand/02-voz-e-tom.md` §6,
`docs/design/dados-do-dia.md` (Investimentos), brief V-8, Task 9, linha V-8 do `05` §3, relatório V-8.

**Veredito: não aprovado.** Nenhum achado alto. Três médios voltam ao autor; os baixos viram pendência.

## Como as capturas foram feitas

- `npx playwright test drivewealth.spec.ts` (e2e do WP), porta 8801, `--output` no scratchpad: **10 passed**
  nos projetos desktop (1440) e celular (390).
- Um spec de crítica próprio, fora da worktree, com as mesmas rotas simuladas e o mesmo servidor e2e,
  cobriu estados que o WP não fotografa: formulário vazio, erro sem arquivo, prévia com dois ativos novos
  (um com ponto, `BRK.B`), erro de etiqueta REIT, erro da diferença, concluído, sem conta, seção da
  conta internacional, diálogo vazio, diálogo com erros e resposta 409. Dia e Noite, 1440 e 390.
- Nos 32 estados medidos: axe sem violação (qualquer impacto), sem rolagem horizontal, alvos ≥ 44 px no
  celular. Foco: vai para o título da prévia, para o primeiro campo com erro e para "Extrato importado.".
- Nada ficou na worktree: `git status` limpo; o diretório `tmp/e2e-*` foi removido pelo teardown.

## Altos

Nenhum.

## Médios

### M1 — Erro da etiqueta REIT e da diferença longe do campo e sem `aria-invalid`

- **Tela:** prévia da DriveWealth, 390 px e 1440, Dia e Noite.
- **Cenário:** com XRIT e BRK.B sem tipo, "Importar o extrato" leva o foco ao `select` de XRIT, mas a
  mensagem "Informe o tipo de cada investimento novo, incluindo os REITs." aparece só no fim do cartão,
  depois dos botões. No celular ela fica cerca de 700 px abaixo do campo focado, fora da tela
  (`04-previa-erro-reit-celular-dark.png`). O `select` não recebe `aria-invalid` nem `aria-describedby`
  (medido: `null`/`null`), então o leitor de tela anuncia só "Tipo de XRIT, Escolha o tipo". O mesmo
  vale para a caixa "Conferi a diferença…". MASTER §`.field`: "erro com ícone, texto e `aria-invalid`";
  WCAG 3.3.1. A tela de custo inicial faz certo (erro sob cada campo, `aria-invalid`, descrito).
- **Correção:** guardar o erro por campo (como `InitialCost`): `aria-invalid` e `aria-describedby` no
  `select` sem tipo e na caixa da diferença, com `p.field__error` logo abaixo de cada um. O
  `role="alert"` do fim do cartão fica só para erro da API. Teste: e2e confere `aria-invalid="true"` e
  o texto visível junto do campo.

### M2 — "Importar extrato mensal" abre a importação com a B3 marcada

- **Tela:** Investimentos (próximo passo e seção "Conta internacional do Inter") → `/dinheiro/importar`.
- **Cenário:** os dois botões novos dizem "Importar extrato mensal" e levam a `/dinheiro/importar`, que
  abre com `useState<Source>("b3")` (`Importar/index.tsx:47`). A pessoa chega no formulário da B3 e
  precisa achar e marcar "Extrato mensal da DriveWealth" de novo. O botão promete um destino e entrega
  outro. Além disso, os dois botões iguais ficam na mesma página (no celular, o próximo passo é o
  primeiro bloco).
- **Correção:** levar a origem na URL (`/dinheiro/importar?origem=drivewealth`) e iniciar `source` por
  ela. Deixar um só botão de importar na seção da conta internacional (ou só no próximo passo) e manter
  "Informar custo inicial" ao lado. Teste: e2e clica o botão em Investimentos e vê o rádio da
  DriveWealth marcado.

### M3 — Manchete vira rótulo e repete o título do cartão (voz §6.2)

- **Tela:** `/dinheiro/importar` com a DriveWealth: formulário, prévia, concluído e sem conta.
- **Cenário:** o `h1` passa a ser "Extrato mensal da DriveWealth", um rótulo sem verbo (§6.2 regra 1),
  e o `h2` do cartão repete o mesmo texto no formulário e no "sem conta" (dois títulos iguais em
  sequência para o leitor de tela). O B3/OKX usa frase ("Relatórios da B3 e arquivos da OKX entram por
  aqui.") e troca a manchete pelo resultado (`importHeadline`) na prévia e no fim; a DriveWealth não:
  depois de importar, o `h1` continua "Extrato mensal da DriveWealth" e o cartão diz só "Extrato
  importado." sem números. O título da prévia usa "09/2026", e o resto do app escreve o mês por extenso
  (`monthLabel`, "setembro de 2026").
- **Correção:** manchete em frase, como as outras origens: "O extrato da DriveWealth entra por aqui." no
  formulário; na prévia e no fim, a mesma forma de `importHeadline` com posições e dividendos ("2
  posições e 2 dividendos de setembro de 2026 importados."). O `h2` do formulário pode sair ou dizer a
  ação ("Escolher o PDF do mês"). Mês por extenso com `monthLabel`. Teste: e2e confere o `h1` em cada
  estado.

## Baixos

| # | Tela e cenário | Correção sugerida |
|---|---|---|
| B1 | Prévia, tabela "Posições em dólar": quantidade e valor alinhados à esquerda; a coluna Valor não usa `.num` (que já existe em `.import-table .num`, `Dinheiro.css:128`). Quantidade "1025,12345678" sem milhar, ao lado de "US$ 2.409,04". | `className="num"` em `th`/`td` de Quantidade e Valor; quantidade com milhar pt-BR (1.025,12345678). |
| B2 | Prévia, lista de dividendos: imposto como "US$ -0,90" (hífen depois da moeda). MASTER `.ledger`: sinal colado antes da moeda, com o sinal de menos (−R$ 38,00). | `dollars` devolver "−US$ 0,90"; ajustar o teste unitário e o e2e da diferença. |
| B3 | Prévia: "Diferença US$ 81,46" não diz para que lado. | "O resumo tem US$ 81,46 a mais que as posições." no aviso, ou sinal explícito. |
| B4 | Prévia: "BUY em 03/09/2026: atividade não reconhecida, não será importada." mostra só o código em inglês e usa dois-pontos (§6.1). "Dividendos líquidos: US$ 2,10, já sem o imposto retido." também usa dois-pontos. | "Compra (BUY) de US$ 40,00 em 03/09/2026 fica fora da importação." e "Os dividendos deram US$ 2,10, já sem o imposto retido." |
| B5 | Importar: com a prévia ou o "Extrato importado." aberto, o grupo "O que você vai importar" continua ativo; trocar de rádio descarta a prévia sem aviso. No B3/OKX o grupo some na prévia. | Esconder ou desabilitar o grupo enquanto houver prévia ou resultado da DriveWealth. |
| B6 | Prévia 1440: `select` de tipo com 1050 px de largura e grande espaço vazio antes e depois de "Dividendos e imposto retido". | Limitar a largura dos campos como no formulário (512 px) e reduzir a margem do `details`. |
| B7 | Investimentos: "Informar custo inicial" aparece sempre, sem dizer quais investimentos já têm custo; a segunda tentativa só descobre pelo 409. A lista "Investimento" mostra só o nome, sem o símbolo. | Mostrar no diálogo "custo informado em dd/mm" e tirar da lista os que já têm; opção "XRIT · Imóveis Exemplo". |
| B8 | Diálogo de custo inicial: título "Custo inicial das posições vindas da Apex" usa o nome antigo da corretora sem explicação. `dados-do-dia.md` chama de "APEX" e diz que o dono conhece assim. | "Custo das posições que vieram da APEX" ou acrescentar "antes de 15/07/2025" no texto de apoio. |
| B9 | Diálogo no desktop (1440×900): os botões "Salvar" e "Fechar" ficam abaixo da dobra do diálogo; é preciso rolar dentro dele. | Reduzir o espaçamento entre campos ou pôr data e PTAX lado a lado no desktop. |

Fora do WP: as datas aparecem como `mm/dd/yyyy` porque o Chromium do Playwright roda em `en-US`; no
navegador do dono, em pt-BR, segue o idioma dele. Não é achado.

## O que funciona

- Prévia antes de gravar, com resumo × soma das posições e aceite explícito da diferença, sem gravar
  nada antes (o e2e conta zero escritas).
- Dia e Noite consistentes, usando só tokens e blocos existentes (`.stage`, `.notice--attention`,
  `.investments__facts`, `.money-check`, `sheet-dialog`). Nenhuma cor nova.
- No celular, sem rolagem horizontal e com todos os alvos ≥ 44 px, inclusive o `summary` dos dividendos.
- Diálogo de custo inicial: erro por campo com `aria-invalid`, foco no primeiro erro, foco devolvido ao
  botão que abriu, aviso "estimado" visível, `role="alert"` na falha da API (409 conferido).
- Sem dado financeiro no `localStorage`.

## Arquivos de evidência

Capturas e saída do axe (fora da worktree):
`C:/Users/Felipe/AppData/Local/Temp/claude/C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-V-8-drivewealth/891d58f1-6b08-4b42-bbf1-8ecc2ac942c5/scratchpad/pw/out/`
e `.../scratchpad/wp-out/` (capturas do e2e do WP).
