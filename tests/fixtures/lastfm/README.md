# Last.fm

Respostas sintéticas escritas à mão em 28/10/2026 pela documentação pública
https://www.last.fm/api (métodos `user.getWeeklyArtistChart`, `user.getWeeklyTrackChart` e
`user.getRecentTracks`, com `format=json`). O usuário `usuario-teste`, os artistas, as faixas e as
contagens são inventados; nenhuma chave ou conta real foi usada.
- `artists.json`: dois artistas, com `playcount` em texto, como a API devolve.
- `tracks.json`: duas faixas, com o artista em `#text`.
- `recent.json`: `limit=1` no período; só o `@attr.total` importa.
- `invalid_key.json`: erro 10 (chave inválida), que a API devolve com status 200.
Nenhuma chamada de teste usa rede.
