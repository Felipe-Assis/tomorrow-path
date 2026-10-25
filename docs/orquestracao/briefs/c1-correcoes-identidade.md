# Brief C1 — Correções da revisão de identidade (duas partes em paralelo)

A revisão `docs/brand/04-revisao-de-marca-identidade.md` (B3a) aprovou a identidade com
ressalvas: 10 achados importantes (I1–I10) e 15 menores, todos com antes/depois. Dois workers
aplicam as correções ao mesmo tempo; o spec do Dispatch diz qual é a sua parte.

Leia antes: `docs/orquestracao/contexto-comum.md` e a revisão inteira. Estamos em planejamento:
só documentos, design system e assets; nada de código de produto. Sem commits.

## C1a — verbal e produto

Achados: **I1, I2, I3 (definições e números), I4**, a seção 5 (terminologia), a seção 6
(promessas) e os menores que tocam texto.

Arquivos que você pode editar: `docs/brand/01-plataforma-de-marca.md`, `docs/brand/02-voz-e-tom.md`,
`docs/brand/01-decisao-de-direcao.md`, `docs/plan/01-product-brief.md`.

Regras:
- Escolha **um** vocabulário para o fechamento do mês (os nomes dos passos e da ação final) e
  **uma** definição para Livre / Planejado / Sobra do dia, coerentes com
  `docs/plan/03-arquitetura.md` §5.1. Registre as escolhas numa seção curta "Vocabulário fixado"
  no `02-voz-e-tom.md`, porque os workers de telas vão usá-la.
- Não prometa o que o MVP não faz; mantenha "Um caminho que cabe." como frase de marca.

## C1b — visual, ícones e design system

Achados: **I3 (números no kit), I5, I6, I7, I8, I9, I10** e os menores visuais.

Arquivos que você pode editar: `assets/icons/*` (inclusive `catalogo.html` e `catalogo.png`),
`docs/brand/07-iconografia.md`, `docs/brand/03-identidade-visual.md`,
`design-system/tomorrow-path/*` (MASTER, tokens, ui-kit, capturas).

Regras:
- Redesenhe os ícones de Metas e de Desistir para não lerem como "S"; resolva os dois vocabulários
  de ícones (os do kit passam a ser os de `assets/icons/`) e o conflito Ano × Reading Room.
- Acrescente ao MASTER a regra de retorno de foco das folhas e diálogos.
- Corrija o horizonte do kit que transborda e o equivalente em texto do celular.
- Decida a regra do estado vazio (símbolo ou ilustração) e escreva no MASTER.
- Para o vocabulário do fechamento e do dia, use a seção "Vocabulário fixado" do `02-voz-e-tom.md`
  quando ela existir (a C1a está escrevendo agora); se ainda não existir, siga o "depois" sugerido
  na revisão e confira no fim.
- Refaça as capturas que mudarem (`specimen-*.png`, `catalogo.png`).

## Fim

Registre no fim do arquivo principal da sua parte (C1a: `02-voz-e-tom.md`; C1b:
`03-identidade-visual.md`) uma tabela "Correções da revisão B3a": achado, o que mudou, onde.
Temporários: se a política bloquear a remoção recursiva, peça ao coordenador pelo `ask`.

## Aceite observável

- Cada achado da sua parte marcado como corrigido (ou com o motivo de não corrigir) na tabela.
- Nenhum arquivo fora da sua lista alterado.
