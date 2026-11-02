# WP FX-2 — Pendências de código da rodada: teste instável e fila do celular

- **Modelo:** Claude Sonnet 5.5, effort medium. Motivo: especificação fechada.
- **Worktree:** `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/FX-2-codigo`, branch `wp/FX-2-codigo`.
- **Porta do e2e:** 8826.
- **Leia antes:** `_rodada-1102-comum.md`; `reviews/C-3-review.md` (B3, B4, B8); `docs/orquestracao/execucao.md`
  (follow-ups de 02/11). Revisão depois: Terra high.

## O que fazer (cada item com teste que falha antes)

1. `tests/test_daily_metrics.py::test_log_da_leitura_nao_traz_valores` dá falso positivo quando um campo de tempo
   do registro de log (`relativeCreated`, `msecs`, `created`) contém o número procurado. Confira só a mensagem
   formatada e os argumentos do registro, não os campos de tempo. Procure o mesmo padrão em outros testes de log
   (`grep -rn "__dict__" tests/`) e corrija igual.
2. Celular, captura colada (C-3 B3): com o celular online, enviar as linhas logo depois de enfileirar, sem esperar
   o ciclo de 15 s.
3. Celular (C-3 B4): item gravado na fila que recebe erro depois não trava o reenvio dos outros; o erro fica no
   item, os demais seguem.
4. C-3 B8: e2e de fechar e reabrir a captura com a lista travada depois de falha de rede, e reenvio sem duplicata.

## Pode tocar

`tests/` (os testes de log), `frontend/src/offline/`, `frontend/src/views/Mobile/Capture.tsx` (só o envio),
`frontend/src/components/QuickCapture/` (só se o item 4 pedir), `frontend/tests/`, `frontend/e2e/`. Nada de backend
de produto.

## Aceite

Item 1: o teste passa 50 vezes seguidas (`pytest --count` ou laço) e falha se o log trouxer o valor. Itens 2 a 4
com e2e no projeto celular. Gate completo verde.
