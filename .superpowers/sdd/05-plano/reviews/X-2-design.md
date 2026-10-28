# X-2 — Crítica de tela (design e acessibilidade)

Revisor: Claude Opus 5.5 (crítico de tela), 28/10/2026. Somente leitura.
Diff: `994f81d..b368823` (`wp/X-2-cdi-inflacao`). Telas: folha "Comparado com o CDI e a inflação"
em Dinheiro › Investimentos e bloco "CDI e inflação" em Ajustes › Cotações.

**Veredito: não aprovado.** Nenhum achado alto; três médios voltam ao autor (GC do plano de 28/10).
A acessibilidade básica está boa. Os médios são de hierarquia e de texto: a tela não diz se rendeu
bem, o estado sem dado se contradiz e a folha usa termos internos.

## Como as capturas foram feitas

- `npx playwright test e2e/benchmarks.spec.ts` em `frontend/`, porta 8810, `--output` no scratchpad:
  **8 passed** (desktop 1440 e celular 390, Dia e Noite, axe, rolagem, 44 px, foco).
- Mais uma spec só de captura, fora da worktree, com os mesmos mocks do WP e três variantes
  (completo, sem dado + desatualizado, sem percentual). Ela captura a página antes de abrir, a folha,
  o fim da folha e o bloco de Ajustes, em Dia e Noite, desktop e 390: **16 passed**. Também mede
  estilos calculados, a caixa do botão e o foco ao abrir.
- O servidor de e2e criou e apagou o próprio `tmp/e2e-*`, que o git ignora. A worktree, o índice e
  a branch não mudaram.
- Capturas: `C:/Users/Felipe/AppData/Local/Temp/claude/C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-X-2-cdi-inflacao/f2124c14-67b1-4325-8725-0276fd650e70/scratchpad/rev-out/`
  e `.../scratchpad/out/` (as do próprio WP).

Referências: `MASTER.md` (invariantes 2, 11, 16, 17; §5.3 folha), `ui-kit`, voz §6 e §6.3,
`docs/design/drafts/investimentos.html` (seção `compara-t`), `dados-do-dia.md` D6, `R12` §3.1 e §3.2.

## O que está bom

- Números conferem com o D6: R$ 89.951,79 no CDI, R$ 81.103,54 corrigido, R$ 88.684,72 hoje.
- O percentual aparece só na folha, com o nome escrito ("Percentual ponderado pelo tempo"),
  "aproximado" e "Sem anualizar". As fotos usadas e o período aparecem, como pede `R12` §3.2, item 4.
- Ausência vira "sem dado", nunca R$ 0,00. A data de cada fonte aparece (CDI até 23/10, IPCA até
  setembro de 2026).
- A folha reaproveita o `Detail` de Investimentos: `<dialog>` nativo, foco no título ao abrir, Esc e
  "Fechar" devolvem o foco ao botão. No celular sobe de baixo, com alça; no desktop fica central, 440 px.
- `tabular-nums` nos `dl`. Contraste medido: texto de apoio 12,8 px `#53665F` sobre `#FFFFFF` dá
  cerca de 6,1:1 no Dia; `#A7B7B0` sobre `#18221F` dá cerca de 7,8:1 na Noite. Texto principal acima de 12:1.
- axe sem violações nos dois temas, sem rolagem horizontal a 390 px, botão de 44 px no celular.
- Ajustes: o estado da fonte usa o mesmo padrão do Tiingo e da PTAX (ícone, texto e última leitura).
  O CDI mostra "Sem atualização desde 23/10", como pede a Review Focus 5.

## Achados

### Alto

Nenhum.

### Médio

**M1. A comparação ficou escondida e não diz se rendeu bem.**
- Tela: Investimentos (página e folha), Dia e Noite, desktop e 390.
- Cenário: a página só tem um botão "Comparar investimentos" (`index.tsx:70`). No desktop ele ocupa
  a largura toda (1116 × 32 px), sem título, entre a linha de fontes e o gráfico. Fora do padrão dos
  outros botões da tela, ele parece uma faixa vazia atrás da folha. Dentro da folha, o CDI é uma frase solta
  ("No CDI, seria R$ 89.951,79."), enquanto o corrigido pela inflação é uma linha do `dl`. Nenhuma das
  duas diz a diferença nem o veredito. O draft aprovado (`investimentos.html`, seção `compara-t`)
  traz uma seção na página com "Se tivesse ficado no CDI … R$ 1.267,07 a mais do que vale hoje." e
  "Hoje vale R$ 7.581,18 a mais, acima da inflação.". O subtítulo traz "R$ 1.267,07 abaixo do CDI em 12 meses".
  `R12` §3.1 responde "Rendeu bem?" com o valor no CDI e com "acima / abaixo da inflação". Só o
  percentual vai para o detalhe (§3.2, item 4). Hoje a pessoa abre uma folha e faz a subtração de cabeça.
- Correção sugerida: seguir o draft. Pôr a seção "Comparado com o CDI e a inflação" na página, com
  `section-head`, um `dl` de duas linhas ("Se tivesse ficado no CDI" e "Guardado, corrigido pela
  inflação"), cada uma com a nota da diferença e o veredito acima/abaixo, e a nota de rodapé com as
  datas. A folha fica só para o percentual, aberta por um botão com objeto claro ("Ver o percentual
  ponderado pelo tempo") e largura do conteúdo. Se o coordenador mantiver tudo na folha, ao menos:
  CDI como linha do mesmo `dl`, nota de diferença e veredito nas duas linhas, botão sem largura cheia
  no desktop. Teste: e2e com "R$ 1.267,07" e "acima da inflação" no texto.

**M2. O estado sem dado se contradiz.**
- Tela: folha, variante `cdi_cents = ipca_cents = time_weighted_pct = null` com `estimated = true`
  (Dia e Noite, 390 e desktop).
- Cenário: a folha diz "A comparação ainda está sem dado." e logo abaixo "Leitura desatualizada.
  Mostrando os últimos dados, com as datas." Mas não há dado nenhum. A nota "Banco Central. CDI até
  23/10. IPCA até setembro de 2026" continua lá, como se esses números estivessem na tela. Também
  "O mesmo dinheiro, entrando e saindo nas mesmas datas." descreve uma conta que não aparece
  (`Investimentos/Benchmarks.tsx:18-25`).
- Correção sugerida: com CDI e IPCA nulos, mostrar só a frase de ausência, o motivo quando houver
  (`reason`) e o link para Ajustes. Esconder a nota de método e as datas das séries. "Mostrando os
  últimos dados" só quando há valor. Sem valor e com fonte atrasada: "O CDI parou de atualizar em
  23/10." (voz §6.3: o que aconteceu, sem adjetivo de aviso). Teste: e2e da variante vazia sem
  "Mostrando os últimos dados" e sem "CDI até".

**M3. Termos internos e notas demais na folha.**
- Tela: folha, todas as variantes.
- Cenário: "Usa a última foto anterior a cada entrada ou retirada, com até sete dias.", "Fotos usadas:
  24/10/2025, 30/06, 24/10." e "sem interpolação diária". "Foto" é o nome interno do snapshot de
  posição. "Interpolação" é jargão: não passa no teste da voz alta (§6.1) e cai na regra 7 de §6.2.
  São cinco parágrafos de rodapé seguidos, em 12,8 px, com duas notas de método. A leitura fica de
  relatório, e o draft tem uma nota só.
- Correção sugerida: juntar em no máximo duas notas, em palavras comuns. Por exemplo: "O mesmo
  dinheiro, entrando e saindo nas mesmas datas, desde 01/01/2021. CDI do Banco Central até 23/10 e
  IPCA até setembro de 2026." Para o percentual: "De 24/10/2025 a 24/10/2026, sem anualizar. Conta
  com a posição registrada antes de cada entrada ou retirada (24/10/2025, 30/06 e 24/10)." Passar o
  texto final pela voz §6.

### Baixo

| # | Tela · cenário | Achado | Correção sugerida |
|---|---|---|---|
| B1 | Folha, 390, Dia e Noite | "Guardado, corrigido pela inflação" quebra e o valor cai para a linha de baixo, alinhado à esquerda, enquanto "Vale hoje" fica à direita. A coluna de números se desfaz. | No `dl` da folha, rótulo e valor em grade (`1fr auto`), com o valor sempre à direita, ou rótulo mais curto no celular. |
| B2 | Folha, estado desatualizado | O ícone `i-erro` encosta no texto ("⚠Leitura desatualizada"), sem o espaçamento de `.ajustes__state`. | Reusar a classe de estado com ícone (gap) ou `.state--attention` do kit. |
| B3 | Folha, período | "De 24/10/2025 a 24/10." mistura formatos e o fim parece incompleto. | Com início em outro ano, mostrar o ano nos dois lados: "De 24/10/2025 a 24/10/2026". |
| B4 | Ajustes › Cotações, CDI atrasado | "Sem atualização desde 23/10" e logo abaixo "Última leitura em 23/10 às 08:38" repetem a data. | Manter as duas só se a hora importa. Senão, seguir o próprio Cotações, que esconde `lastRead` quando ele repete o estado. |
| B5 | Ajustes › Cotações | "Consulta diária, sem chave, depois de ligar a fonte." soa truncado. O bloco começa colado no Tiingo, sem o respiro entre as outras fontes. | "Banco Central, sem chave. Depois de ligada, a fonte é lida uma vez por dia." e o mesmo espaçamento de seção. |
| B6 | Ajustes, ligar/desligar | O botão troca de rótulo ("Desligar…"/"Ligar…"). Funciona, mas o reserva do Alpha Vantage, no mesmo bloco, usa `aria-pressed` com texto de estado. Os dois padrões convivem. | Escolher um padrão para Cotações. Este é aceitável; registrar a escolha. |
| B7 | e2e do WP | As capturas cobrem só a folha completa. O estado vazio e o bloco de Ajustes não têm captura nem axe, e o axe roda só com a folha aberta. | Acrescentar `screenshot` + axe na variante vazia e em Ajustes, nos dois temas. |
| B8 | Folha, ao abrir (anterior ao X-2) | O título recebe anel de foco visível ao abrir pelo clique. MASTER §5.3 pede foco no título "sem anel". O componente é o `Detail` da 1.13, fora do diff. | Pendência para `Detail.tsx` (`:focus:not(:focus-visible)` ou `outline: none` no título com `tabindex=-1`), fora deste WP. |

## Acessibilidade (WCAG 2.1 AA), resumo

| Critério | Resultado |
|---|---|
| 1.4.3 contraste | passa nos dois temas (medido acima) |
| 1.3.1 estrutura | `dl`/`dt`/`dd`; título `h2` na folha; `section` + `h3`/`h4` em Ajustes |
| 2.1.1 / 2.4.3 teclado e foco | abre com Enter, foco no título, Esc fecha e volta ao botão (e2e) |
| 2.5.5 alvo | 44 px no celular; no desktop 32 px de altura (passa no 2.5.8) |
| 4.1.2 nome e papel | botões com verbo e objeto; `role="status"`/`alert` nos estados de Ajustes |
| 1.4.10 reflow | sem rolagem horizontal a 390 px |

## Para o coordenador

Aprovado: **não**. Altos: nenhum. Médios: M1 (comparação escondida, sem diferença nem veredito,
contra o draft e o `R12` §3.1), M2 (estado sem dado contraditório) e M3 (termos internos e excesso
de notas na folha). Baixos: 8, para `docs/orquestracao/execucao.md`. O B8 é anterior ao WP.
