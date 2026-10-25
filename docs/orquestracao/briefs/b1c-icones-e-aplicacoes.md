# Brief B1c — Ícones do app e peças com o logo

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/brand/01-decisao-de-direcao.md` e `docs/brand/03-identidade-visual.md` (logo final,
   área de proteção, tamanhos mínimos, paleta, tipografia)
3. `assets/brand/*.svg`, `design-system/tomorrow-path/tokens.css` e `fonts/`
4. `docs/brand/01-plataforma-de-marca.md` (frase de marca) e `docs/brand/05-ilustracoes.md`
   (ilustrações já geradas pela B1b, se existir)

## Saídas (só estes caminhos)

- `assets/brand/icones/`: ícone do app rasterizado de `assets/brand/app-icon.svg` (16, 32, 48,
  180, 192, 512 px), `favicon.ico` (16/32/48), versão "maskable" 512 px com zona segura para PWA e
  `README.md` explicando cada arquivo e o trecho de `manifest.webmanifest` correspondente.
- `assets/brand/aplicacoes/`: banner do README (1280×400), capa do almanaque do ano (1200×1600,
  com o título composto em Newsreader), tela de abertura (1440×900), cada uma nos temas claro e
  escuro quando fizer sentido.
- `docs/brand/06-aplicacoes.md`: cada peça com a imagem, como foi feita, prompt (se houver imagem
  gerada) e onde é usada.

## Como fazer

- Rasterize os ícones com ferramenta local (Pillow, Edge headless, Inkscape ou similar) a partir
  do SVG; confira a legibilidade a 16 px. Se o SVG não funcionar a 16 px, registre o problema e
  proponha o ajuste, mas não altere `assets/brand/*.svg` (é da B2b): peça ao coordenador pelo
  `ask`.
- Nas aplicações, a imagem de fundo pode vir da geração de imagens do Codex ou das ilustrações da
  B1b; **o logo e os textos são compostos depois** a partir do SVG e das fontes reais, nunca
  desenhados pelo gerador.
- Temporários em `assets/brand/tmp-aplicacoes/`, apagados no fim (se a política bloquear,
  pergunte ao coordenador pelo `ask`).

## Restrições

Sem fotografia, sem rostos, sem paisagem turística reconhecível. Só a paleta. Sem commits. Não
altere nada fora das saídas.

## Aceite observável

- Conjunto de ícones completo e `assets/brand/aplicacoes/conferencia.png` mostrando o ícone a 16,
  32 e 512 px sobre os dois fundos e as três aplicações reduzidas.
- `docs/brand/06-aplicacoes.md` cobre cada peça.
