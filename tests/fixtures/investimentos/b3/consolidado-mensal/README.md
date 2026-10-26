# b3/consolidado-mensal

Origem: `docs/research/fixtures-extratos/b3-relatorio-consolidado-mensal.sintetico.xlsx`, amostra sintética descrita em `docs/research/15-extratos-do-dono.md` §8 e, para DriveWealth, §10.7.

Data da cópia: 2026-10-26. Cópia integral, sem troca de bytes, nomes, valores ou identificadores. Todos os valores, códigos, IDs, nomes e contas já eram inventados na fonte; nenhum arquivo real foi aberto.

`esperado.json` registra contagens e somas escritas a partir desta amostra. Valores monetários são centavos inteiros na moeda indicada; quantidades são texto decimal. `null` indica ausência, nunca zero. Linhas são numeradas a partir de 1 no arquivo original.

- Excluir as seis linhas Total e as seis linhas vazias.
- Somar empréstimos ao patrimônio; não somar proventos à posição.
- Usar CURVA quando MTM contém hífen.
- Não há mês de referência inequívoco no nome desta amostra; não inferir as_of.
- Conta e Número de Contrato são fictícios e devem ser descartados pelo leitor.

## Limites da amostra

A aba `Posição - Renda Fixa` tem 17 colunas nesta amostra. O formato real documentado em
`docs/research/15-extratos-do-dono.md` §2.1 tem 19: as mesmas 17 nomeadas e duas sem nome.
O leitor deve tolerar essas duas colunas adicionais sem nome; a amostra preserva o XLSX da fonte.
