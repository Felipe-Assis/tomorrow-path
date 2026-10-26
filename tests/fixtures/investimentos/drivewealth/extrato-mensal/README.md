# drivewealth/extrato-mensal

Origem: `docs/research/fixtures-extratos/drivewealth-extrato-mensal.sintetico.txt`, amostra sintética descrita em `docs/research/15-extratos-do-dono.md` §8 e, para DriveWealth, §10.7.

Data da cópia: 2026-10-26. Cópia integral, sem troca de bytes, nomes, valores ou identificadores. Todos os valores, códigos, IDs, nomes e contas já eram inventados na fonte; nenhum arquivo real foi aberto.

`esperado.json` registra contagens e somas escritas a partir desta amostra. Valores monetários são centavos inteiros na moeda indicada; quantidades são texto decimal. `null` indica ausência, nunca zero. Linhas são numeradas a partir de 1 no arquivo original.

- A fonte sintética não fecha: preservar a divergência entre resumo e posições.
- Custo zero de posição transferida significa custo desconhecido, não lucro integral.
- DIVNRA negativo entre parênteses é imposto ligado a DIV do mesmo dia e símbolo.
- BUY em Sweep Activity é movimento interno, não compra de ação nem novo gasto.
- A descrição do sweep continua em BY SIPC) na linha seguinte.
- Preservar símbolo com ponto, oito casas na quantidade e milhar com vírgula.
- A data usa mm/dd/aaaa; descartar conta e titular dos quatro cabeçalhos.
- XRIT está em Equity; sua classificação como REIT depende de etiqueta manual.
