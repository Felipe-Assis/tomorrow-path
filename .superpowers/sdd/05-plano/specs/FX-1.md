# WP FX-1 — Pendências de tela da rodada (baixos que mudam o uso)

- **Modelo:** Claude Opus 5.5, effort medium. Motivo: ajustes em telas existentes.
- **Worktree:** `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/FX-1-telas`, branch `wp/FX-1-telas`.
- **Porta do e2e:** 8825.
- **Leia antes:** `_rodada-1102-comum.md`; as revisões citadas abaixo em `.superpowers/sdd/05-plano/reviews/`;
  `docs/orquestracao/execucao.md` (linhas de follow-up de 02/11). Revisão depois: Opus medium (outra sessão).

## O que fazer (cada item com teste)

1. **Começar** (`reviews/R-2-review.md`): B4, o passo "Trazer o histórico" conta como feito quando há qualquer
   lançamento anterior ao mês atual (não só no mês anterior); B3, "Ir para o fechamento" no começo do mês leva ao
   fechamento do mês anterior quando o atual ainda não tem nada; B2, a manchete muda com o avanço (próximo passo).
2. **Fatura** (`reviews/F-1-tela.md` e a linha da F-1 em `execucao.md`): B2, "Ligar à compra" fica em destaque só
   quando a descrição sugere IOF ou a conta tem compra em moeda estrangeira no período; nos outros casos, um link
   discreto. "Restante" sozinho a 1280 px.
3. **LoadState** (`frontend/src/views/Dinheiro/shared.tsx`): consulta dependente desligada não conta como pendente
   (a tela não pode ficar em "Carregando" para sempre quando a consulta principal falha). Teste nas telas de
   Dinheiro que usam o componente.
4. **Áreas** (`reviews/G-1-review.md`): nome vazio ao renomear mantém o foco e o Esc cancela; em Metas, o grupo de
   área arquivada diz "(arquivada)"; o campo de renomear não ocupa a largura toda no desktop; aviso de erro com
   ícone.
5. **Captura colada** (`reviews/C-3-review.md`): B1 foco depois de falha no envio vai para a mensagem de erro; B2 a
   dica de Esc só aparece quando o Esc volta ao campo único; B6 com lista longa o botão Guardar fica visível
   (folha com rolagem só na lista) e as contagens batem; B7 texto do celular depois de falha.

## Pode tocar

As telas e testes dos itens acima (`frontend/src/views/Comecar/`, `frontend/src/views/Dinheiro/Fatura/`,
`frontend/src/views/Dinheiro/Lancamentos/Ligar.tsx`, `frontend/src/views/Dinheiro/shared.tsx`,
`frontend/src/views/Metas/`, `frontend/src/components/QuickCapture/`, `frontend/src/views/Mobile/Capture.tsx`,
`frontend/tests/`, `frontend/e2e/`). Backend: nada; se faltar dado, pergunte.

## Aceite

Cada item com teste que falha antes; gate completo verde; capturas 390 e 1280 dos itens 1, 2 e 4 no relatório.
