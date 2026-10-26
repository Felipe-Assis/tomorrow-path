# okx/funding-history

Origem: `docs/research/fixtures-extratos/okx-funding-history.sintetico.csv`, amostra sintética descrita em `docs/research/15-extratos-do-dono.md` §8 e, para DriveWealth, §10.7.

Data da cópia: 2026-10-26. Cópia integral, sem troca de bytes, nomes, valores ou identificadores. Todos os valores, códigos, IDs, nomes e contas já eram inventados na fonte; nenhum arquivo real foi aberto.

`esperado.json` registra contagens e somas escritas a partir desta amostra. Valores monetários são centavos inteiros na moeda indicada; quantidades são texto decimal. `null` indica ausência, nunca zero. Linhas são numeradas a partir de 1 no arquivo original.

- Preservar BOM inicial, os dois BOM internos da linha 1 e o BOM do cabeçalho.
- O rendimento ETH e a transferência interna são um par; não anular rendimento.
- Amount-BRL vazio é desconhecido; Received com zero é zero conhecido.
- Não somar quantidades de moedas diferentes.
- As três linhas de staking não alteram o guardado; o CSV não informa a posição em staking.
