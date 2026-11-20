# Família de ícones

Os três produtos usam a mesma porta do símbolo TomorrowPath: o arco de traço 12 e o chão de traço 10, na grade de 128. Só muda o que está dentro.

| Produto | Dentro da porta | Placa e traço | Arquivos |
|---|---|---|---|
| TomorrowPath | caminho e sol (símbolo original, sem alteração) | `#213F38` · `#E8EEEA` | [`../app-icon.svg`](../app-icon.svg), [`../favicon.svg`](../favicon.svg), [`../tomorrowpath-simbolo.svg`](../tomorrowpath-simbolo.svg) |
| Reading Room | duas lombadas com faixa de douração e um livro inclinado | `#2B2232` · `#D8B66C` | `reading-room-icone.svg`, `reading-room-favicon.svg`, `reading-room-simbolo.svg` |
| Gaming Room | cruz direcional e dois botões | `#11263A` · `#8ED6FF` | `gaming-room-icone.svg`, `gaming-room-favicon.svg`, `gaming-room-simbolo.svg` |

As cores das placas vêm dos acentos de cada produto: o dourado de encadernação do Reading Room e o azul do Gaming Room. O reconhecimento não depende delas: a [prancha](prancha.png) mostra os três em cor, em cinza e só em silhueta. Uma cruz sozinha dentro do arco parecia uma capela; os dois botões fazem dela um controle.

## Tamanhos pequenos

Como no favicon do hub, 16 e 20 px usam um desenho próprio na grade de 16, alinhado aos pixels. Nesse tamanho ficam só as duas lombadas e a cruz; o livro inclinado e os botões viram ruído. De 24 px em diante entra o ícone completo.

## Desktop

`desktop/icons/{hub,reading,gaming}.ico` têm quadros de 16, 20, 24, 32, 40, 48, 64, 128 e 256 px, em BMP, rasterizados diretamente dos SVGs (nenhum quadro é redução de outro PNG). Servem ao executável, aos atalhos do menu Iniciar e às janelas de cada produto.

## Na interface

O símbolo de cada sala aparece na entrada (barra lateral), em Ajustes e nos cards de Salas do hub, inclusive vazios ou fechados. Nas salas ele herda `currentColor`; o desenho é o mesmo destes arquivos. No modo Sala do Gaming Room a marca fica na barra superior, fora do foco do controle.

[`comparacao-escuro.png`](comparacao-escuro.png) põe lado a lado, no tema escuro e em cinza, Salas vazias no hub, Ajustes › Biblioteca no Reading Room e o Início vazio do Gaming Room, com dados sintéticos dos testes. Sem cor, cada produto continua reconhecível pela marca e pelo nome no mesmo lugar.

## Gerar de novo

```powershell
uv run --no-project --python 3.12 --with pymupdf --with pillow python -I assets/brand/familia/gerar.py X:\dev-tmp\tomorrow-path\icones <clone reading-room> <clone gaming-room>
```

O script regrava os SVGs desta pasta, os três ICOs, a prancha e, com os caminhos dos clones, o `frontend/public/favicon.svg` de cada sala. Os PNGs intermediários ficam na pasta temporária.
