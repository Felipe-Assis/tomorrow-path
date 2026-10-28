# Revisão de fix-importacao-coerencia

**Parecer: aprovado, com observação não bloqueante.**

Revisão somente leitura do código em `git diff main...HEAD`, HEAD `6c3f136`, em 28/10/2026. Nenhum arquivo de implementação ou teste foi alterado nesta revisão.

## Código e texto

- Dinheiro > Importar usa `currentMonth(new Date())` tanto no link do OFX quanto na aba Importação. O estado vazio de Lançamentos e o Revisar do Meu Pluggy usam o mesmo helper.
- `frontend/src/app/month.ts:12` usa explicitamente `America/Sao_Paulo` em `Intl.DateTimeFormat`. Portanto os destinos seguem o mês atual nesse fuso, inclusive quando o mês filtrado em Lançamentos é outro. O helper já tem casos de virada de mês e ano em `frontend/tests/theme-month.test.ts:36`; esses testes unitários foram inspecionados, não executados nesta revisão.
- Os destinos são `/mes/<mês atual>/importacao`, rota existente. Os componentes de ação geram links de navegação.
- Os textos novos seguem `docs/brand/02-voz-e-tom.md` §6: frases concretas, sem termos internos proibidos, e ação com verbo e objeto. “O OFX do banco entra por Mês > Importação.” informa onde importar; “Importar o OFX do mês” identifica a ação.
- A opção de banco mantém “CSV e PDF dos bancos ainda não estão disponíveis.” Nenhum texto novo promete esses formatos como prontos. Os CSVs da OKX continuam descritos separadamente dos arquivos dos bancos.
- A aba Importação deixa de apontar para a própria tela de Dinheiro e passa a abrir a importação do mês, conforme o escopo.

## Observação não bloqueante

`frontend/e2e/dinheiro.spec.ts:432` e `frontend/e2e/dinheiro.spec.ts:546`: as duas ações “Importar o OFX do mês” são verificadas por uma expressão regular que aceita qualquer ano e mês. Os testes passariam com um destino fixo incorreto, enquanto a aba Importação e o Revisar do Pluggy já exigem outubro de 2026. Recomendo exigir `/mes/2026-10/importacao` também nessas duas ações e acrescentar um caso com relógio em `2026-11-01T02:59:00Z` (outubro em São Paulo), idealmente com um mês filtrado diferente em Lançamentos. Isso reforça a prova do requisito de mês atual; o código inspecionado já atende ao requisito. Os casos atuais verificam o href, sem clicar e comprovar a tela de destino.

## Validação executada

Na pasta `frontend`, com `TOMORROW_PATH_E2E_PORT=8804`:

```text
npx playwright test e2e/dinheiro.spec.ts e2e/pluggy.spec.ts -g 'design: importação usa navegação do mês|importar: bancos|lançamentos vazio: o OFX|Revisar leva'
8 passed (10.1s)
```

Foram executados quatro casos em cada projeto, desktop e celular, usando o build existente. Nenhum build, teste unitário ou gate completo foi executado nesta revisão. Os testes utilizaram o servidor local e seu diretório descartável; não foi usado Docker. A árvore Git permaneceu limpa após a execução.

Não há correção bloqueante pendente.
