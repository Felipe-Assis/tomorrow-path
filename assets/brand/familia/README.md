# Família de ícones

Os sete produtos usam a porta do TomorrowPath. O contorno une a família. O desenho dentro da porta identifica o aplicativo mesmo em uma tela em tons de cinza.

| Produto | Dentro da porta | Placa e traço | Arquivos |
|---|---|---|---|
| TomorrowPath | caminho e sol (símbolo original, sem alteração) | `#213F38` · `#E8EEEA` | [`../app-icon.svg`](../app-icon.svg), [`../favicon.svg`](../favicon.svg), [`../tomorrowpath-simbolo.svg`](../tomorrowpath-simbolo.svg) |
| Reading Room | duas lombadas com faixa de douração e um livro inclinado | `#2B2232` · `#D8B66C` | `reading-room-icone.svg`, `reading-room-favicon.svg`, `reading-room-simbolo.svg` |
| Gaming Room | cruz direcional e dois botões | `#11263A` · `#8ED6FF` | `gaming-room-icone.svg`, `gaming-room-favicon.svg`, `gaming-room-simbolo.svg` |
| Watch Room | botão de reprodução | `#1D1B2C` · `#C3ADFF` | [watch.svg](../../../frontend/public/rooms/watch.svg) |
| Social Room | balão de conversa | `#17283D` · `#89BFFF` | [social.svg](../../../frontend/public/rooms/social.svg) |
| Content Room | lápis | `#162C30` · `#74DDD9` | [content.svg](../../../frontend/public/rooms/content.svg) |
| Finance Room | três moedas empilhadas | `#1B3A2F` · `#A9DCC0` | [finance.svg](../../../frontend/public/rooms/finance.svg) |

As cores das placas vêm dos acentos de cada produto: o dourado de encadernação do Reading Room e o azul do Gaming Room. O reconhecimento não depende delas: a [prancha](prancha.png) mostra os três em cor, em cinza e só em silhueta. Uma cruz sozinha dentro do arco parecia uma capela; os dois botões fazem dela um controle.

## Tamanhos pequenos

Como no favicon do hub, Reading e Gaming usam um desenho próprio na grade de 16 para os tamanhos de 16 e 20 px. Nesse tamanho ficam só as duas lombadas e a cruz. De 24 px em diante entra o ícone completo. As outras quatro salas usam o mesmo SVG da grade de 16 em todos os tamanhos.

## Desktop

Os sete arquivos em [desktop/icons](../../../desktop/icons) têm quadros de 16, 20, 24, 32, 40, 48, 64, 128 e 256 px em BMP, rasterizados diretamente dos SVGs. Servem ao executável, aos atalhos do menu Iniciar e às janelas de cada produto.

## Na interface

O símbolo acompanha o nome da sala, inclusive na entrada do hub e nos atalhos fixados. É decorativo quando o nome aparece ao lado. O estado da sala, a origem dos dados e a ação disponível ficam em texto. No modo Sala do Gaming Room a marca fica na barra superior, fora do foco do controle.

[`comparacao-escuro.png`](comparacao-escuro.png) põe lado a lado, no tema escuro e em cinza, Salas vazias no hub, Ajustes › Biblioteca no Reading Room e o Início vazio do Gaming Room, com dados sintéticos dos testes. Sem cor, cada produto continua reconhecível pela marca e pelo nome no mesmo lugar.

## Gerar de novo

```powershell
uv run --no-project --python 3.12 --with pymupdf --with pillow python -I assets/brand/familia/gerar.py X:\dev-tmp\tomorrow-path\icones <clone reading-room> <clone gaming-room>
```

O script regrava os SVGs desta pasta, os três ICOs, a prancha e, com os caminhos dos clones, o `frontend/public/favicon.svg` de cada sala. Os PNGs intermediários ficam na pasta temporária.

Para as outras quatro salas, mantenha a cópia do `frontend/public/favicon.svg` de cada app em [frontend/public/rooms](../../../frontend/public/rooms). Assim o hub e o instalador usam o mesmo desenho mesmo sem os outros repositórios instalados. Gere os quatro ICOs a partir da raiz do TomorrowPath.

```powershell
uv run --no-project --python 3.12 --with pymupdf --with pillow python -I desktop/room_icons.py
```
