# b3/movimentacao

Origem: `docs/research/fixtures-extratos/b3-movimentacao.sintetico.xlsx`, amostra sintética descrita em `docs/research/15-extratos-do-dono.md` §8 e, para DriveWealth, §10.7.

Data da cópia: 2026-10-26. Cópia integral, sem troca de bytes, nomes, valores ou identificadores. Todos os valores, códigos, IDs, nomes e contas já eram inventados na fonte; nenhum arquivo real foi aberto.

`esperado.json` registra contagens e somas escritas a partir desta amostra. Valores monetários são centavos inteiros na moeda indicada; quantidades são texto decimal. `null` indica ausência, nunca zero. Linhas são numeradas a partir de 1 no arquivo original.

- Hífen representa ausência, não zero.
- O JCP usa o valor informado 306, não quantidade vezes preço (360).
- Empréstimo não é compra; liquidação não duplica Negociação do mesmo ano.
- Os valores brutos são positivos; o sentido está em Entrada/Saída.
