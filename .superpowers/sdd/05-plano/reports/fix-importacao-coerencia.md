# fix-importacao-coerencia

## 1. O que foi feito
- Commit anterior (437ed07): Dinheiro > Importar aponta o OFX para Mês > Importação; Revisar do Pluggy leva ao mês atual.
- Resíduo 1: o vazio de Dinheiro > Lançamentos dizia que a leitura dos bancos não está disponível. Agora diz "O OFX do banco entra por Mês > Importação." e a ação é o link "Importar o OFX do mês" para `/mes/<mês atual>/importacao`.
- Resíduo 2: a aba "Importação" da navegação do mês em Dinheiro > Importar apontava para a própria tela. Agora vai para `/mes/<mês atual>/importacao`. Escolhi trocar o destino em vez de remover a aba: é uma linha, mantém a navegação do mês igual à das outras telas e não deixa só "Calendário" sozinho. Efeito: nessa tela a aba não fica mais marcada como atual.
- Arquivos: `frontend/src/views/Dinheiro/Lancamentos/index.tsx`, `frontend/src/views/Dinheiro/Importar/index.tsx`, `frontend/e2e/dinheiro.spec.ts`.

## 2. TDD
- RED: novo teste "lançamentos vazio: o OFX entra por Mês > Importação" e o teste "design: importação usa navegação do mês" (agora espera o href do mês). Os dois falharam: texto antigo "ainda não está disponível" e href `/dinheiro/importar`.
- GREEN: após a mudança e `npm run build`, os dois passaram (as e2e usam o build).

## 3. Gate (`scripts/check.ps1`, porta 8804, VITEST_MAX_WORKERS=2)
Tudo ok (pytest 1791 passed, vitest ok, e2e desktop 337 passed). e2e celular falhou uma vez em `ajustes.spec.ts:232` (preferências com localStorage bloqueado), arquivo que não toquei. Isolado passou 5/5 e o e2e celular inteiro, rodado de novo, deu 326 passed, 11 skipped.
