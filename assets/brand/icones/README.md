# Ícones do TomorrowPath

Exportações locais de 24/10/2026. O ícone do app conserva o SVG final; o favicon usa o desenho próprio para tamanhos pequenos. O arquivo maskable tem fundo quadrado opaco e conserva posição, escala e desenho do símbolo. Nenhum SVG original foi alterado.

| Arquivo | Dimensão | Uso proposto |
|---|---|---|
| `app-icon-16.png` | 16 × 16 | comparação da redução literal; preferir o favicon nesta escala |
| `app-icon-32.png` | 32 × 32 | ícone pequeno do app |
| `app-icon-48.png` | 48 × 48 | listas e atalhos |
| `app-icon-180.png` | 180 × 180 | exportação intermediária para aplicação futura |
| `app-icon-192.png` | 192 × 192 | entrada `any` do manifesto proposto |
| `app-icon-512.png` | 512 × 512 | entrada `any` do manifesto e apresentação em tamanho grande |
| `app-icon-maskable-512.png` | 512 × 512 | entrada `maskable`; fundo floresta até os quatro cantos |
| `favicon-16.png` | 16 × 16 | desenho de aba, na grade original |
| `favicon-32.png` | 32 × 32 | mesmo desenho em 2× |
| `favicon-48.png` | 48 × 48 | mesmo desenho em 3× |
| `favicon.ico` | 16 / 32 / 48 | contêiner com os três PNGs de favicon, sem nova redução |

## Origem e leitura

- `app-icon-*.png`: rasterização direta de [`../app-icon.svg`](../app-icon.svg) com PyMuPDF, em cada tamanho; não são reduções sucessivas de PNG.
- `favicon-*.png`: rasterização direta de [`../favicon.svg`](../favicon.svg). O ICO foi montado com Pillow e os três quadros foram comparados pixel a pixel aos PNGs correspondentes.
- A 16 px, a redução do app conserva a janela, mas perde definição do caminho e do sol. O favicon amplia a marca na placa e mantém o entalhe mais visível. Recomendo o desenho próprio para abas, seguindo a identidade visual; não recomendo ampliar os detalhes do SVG principal para resolver esse caso.
- Esta é uma inspeção visual local, não um teste de reconhecimento com pessoas.

## Zona segura

**Verificado na fonte, acesso em 24/10/2026:** o [Web Application Manifest, seção 2.3](https://www.w3.org/TR/2026/WD-appmanifest-20261016/#icon-masks) define a zona segura como um círculo central de raio igual a 40% do menor lado. Em 512 px, o raio é 204,8 px. Trata-se de um Working Draft.

**Verificado nos arquivos:** o pixel do símbolo mais distante do centro está a 188,16 px, incluindo a suavização. A folga radial é de 16,64 px. A exportação maskable é RGB opaca: a placa foi estendida aos cantos, substituindo `rx="112"` por `rx="0"` somente numa cópia em memória. O símbolo não mudou. O círculo desenhado na [prancha](../aplicacoes/conferencia.png) é guia de revisão e não está no PNG de uso.

## Trecho proposto de manifest.webmanifest

Exemplo documental para quando houver implementação; não foi criado manifesto de produto. Os caminhos assumem manifesto na raiz e os arquivos publicados nas mesmas pastas deste repositório. Conferir as URLs no empacotamento futuro.

```json
{
  "name": "TomorrowPath",
  "short_name": "TomorrowPath",
  "lang": "pt-BR",
  "background_color": "#E8EEEA",
  "theme_color": "#213F38",
  "icons": [
    {
      "src": "assets/brand/icones/app-icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "assets/brand/icones/app-icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "assets/brand/icones/app-icon-maskable-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```

O `favicon.ico` fica associado ao documento, fora desse conjunto de ícones:

```html
<link rel="icon" href="assets/brand/icones/favicon.ico" sizes="16x16 32x32 48x48">
```

A distinção entre os propósitos e o exemplo de `link` foram conferidos nas [seções 1.1.2 e 2.1 do W3C](https://www.w3.org/TR/2026/WD-appmanifest-20261016/), acesso em 24/10/2026. A seleção real pelo navegador e a instalação ficam para os testes do produto.

As aplicações, fontes, imagens de origem e verificações estão em [06 — Aplicações](../../../docs/brand/06-aplicacoes.md).
