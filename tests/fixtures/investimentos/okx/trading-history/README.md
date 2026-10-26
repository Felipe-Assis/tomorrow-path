# okx/trading-history

Origem: `docs/research/fixtures-extratos/okx-trading-history.sintetico.csv`, amostra sintética descrita em `docs/research/15-extratos-do-dono.md` §8 e, para DriveWealth, §10.7.

Data da cópia: 2026-10-26. Cópia integral, sem troca de bytes, nomes, valores ou identificadores. Todos os valores, códigos, IDs, nomes e contas já eram inventados na fonte; nenhum arquivo real foi aberto.

`esperado.json` registra contagens e somas escritas a partir desta amostra. Valores monetários são centavos inteiros na moeda indicada; quantidades são texto decimal. `null` indica ausência, nunca zero. Linhas são numeradas a partir de 1 no arquivo original.

- IDs de ordem e linha são texto; não converter para float.
- Quatro pernas representam duas ordens, não quatro compras.
- CONVERT não tem Action; obter direção pelo sinal de Balance Change.
- A taxa negativa está na moeda recebida; preservar sua unidade.
