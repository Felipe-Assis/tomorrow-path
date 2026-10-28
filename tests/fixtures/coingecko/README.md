# CoinGecko

Respostas sintéticas escritas à mão em 28/10/2026 pelo contrato público
https://docs.coingecko.com/reference/simple-price (`/simple/price` com `symbols`,
`include_tokens=all`, `vs_currencies=brl` e `include_last_updated_at=true`).
O símbolo ZZT, o id `zz-token` e os preços são fictícios; nenhuma chave ou conta real foi usada.
`last_updated_at` é o timestamp Unix da fonte: 1793188800 é 2026-10-28T12:00:00Z e
1761652800 é 2025-10-28T12:00:00Z.
- `price.json`: uma moeda, atualizada em 2026-10-28.
- `ambiguous.json`: dois ids para o mesmo símbolo, como a API devolve com `include_tokens=all`.
- `stale.json`: resposta 200 com preço de um ano antes.
Nenhuma chamada de teste usa rede.
