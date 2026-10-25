# Brief F1 — Correções das telas v2 (quatro workers em paralelo)

Última onda de telas da iteração 2. As revisões independentes estão em
`docs/brand/08-revisao-telas-v2-a.md` (Hoje e Mês) e `docs/brand/08-revisao-telas-v2-b.md` (Semana,
Metas, Ano, Salas, modos). O ui-kit ganhou os blocos canônicos de narrativa (worker K2; ver MASTER).

Leia antes: **`docs/design/dados-do-dia.md`** (fonte única dos dados; resolve as divergências das
revisões), `docs/orquestracao/contexto-comum.md`, `docs/orquestracao/briefs/it2-comum.md`,
`docs/brand/01-decisao-de-direcao.md` §10 e §10.1, a revisão da sua parte, o MASTER (blocos de
narrativa, casca, trilho, regras 17 a 21+), `02-voz-e-tom.md` (vocabulário fixado),
`docs/design/narrativa-e-hierarquia.md` e a crítica v2 do seu grupo. Planejamento: só mockups
estáticos. Sem commits.

| Parte | Telas | Revisão |
|---|---|---|
| **F1a** | `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html` | 08-a |
| **F1b** | `mes-calendario.html`, `mes-fechamento.html`, `mes-importacao.html` | 08-a |
| **F1c** | `semana.html`, `metas.html`, `metas-detalhe.html` | 08-b |
| **F1d** | `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` | 08-b |

## O que fazer

1. **Migre para os blocos do kit** (manchete, palco/protagonista, próximo passo, capa, célula de
   calor e o que mais o MASTER listar): troque as classes locais pelas do kit e apague o CSS local
   que ficou sem uso. Casca, trilho e barra inferior continuam copiados do kit.
2. Aplique **todos os achados críticos e importantes** da revisão que caem nas suas telas, e os
   menores que forem baratos. Para cada um, registre o que mudou.
3. **Dados do mesmo dia**: siga o apêndice do brief e o vocabulário fixado; onde a revisão apontou
   divergência entre telas de grupos diferentes, use a forma que a revisão recomenda (se a correção
   depender de outro grupo, siga a revisão e avise o coordenador pelo `ask` só se houver conflito).
4. **Orçamento de texto** da N1 para texto corrido (dados estruturados não contam): corte o que a
   revisão apontou como excesso.
5. Recapture todos os PNG das suas telas: `<nome>.png` (1440 Dia), `-noite`, `-1920`, `-1024`,
   `-768`, `-390`. Confira sem rolagem horizontal, sem erro no console, sem requisição externa.
6. Acrescente uma seção "Correções da revisão B5" na crítica v2 do seu grupo (achado → o que mudou).

## Regras

Edite só as suas telas, os PNG delas e a sua crítica. Use uma porta livre para o servidor local e
pare-o no fim. Temporários numa pasta própria `docs/design/drafts/tmp-<parte>/`; se a política
bloquear a remoção, peça ao coordenador pelo `ask`.

## Aceite observável

- Nenhuma classe local duplicando um bloco do kit.
- Todos os críticos e importantes da revisão nas suas telas marcados como corrigidos (ou com o
  motivo de não corrigir).
- PNG recapturados nas 6 variantes.
