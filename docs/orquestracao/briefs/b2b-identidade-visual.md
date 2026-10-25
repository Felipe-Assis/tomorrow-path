# Brief B2b — Identidade visual, design system e logo

Roda em paralelo com a B2a (identidade verbal: `docs/brand/01-plataforma-de-marca.md` e
`02-voz-e-tom.md`). Não escreva esses dois arquivos. Para textos de exemplo no ui-kit, siga a
seção 9 da decisão de direção e o apêndice de dados do brief de produto; se os arquivos da B2a já
existirem quando você for escrever a copy, leia-os.

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/brand/01-decisao-de-direcao.md` (a direção escolhida pelo coordenador: nome, território,
   o que manter e o que corrigir da exploração). **Esta decisão manda.**
3. `docs/brand/00-exploracao.md` e as imagens citadas nele (`docs/brand/assets/exploracao/`).
4. `docs/brainstorm/00-sessao.md` e, se já existirem, `docs/plan/01-product-brief.md` e os
   arquivos de `docs/research/`.
5. Os MASTER dos irmãos (somente leitura), para manter o parentesco:
   `C:/Users/Felipe/Documents/GitHub/stacks/librarian/webapp/design-system/stacks-library/MASTER.md`
   e `C:/Users/Felipe/Documents/GitHub/gaming-room/design-system/gaming-room/MASTER.md`, mais os
   `frontend/src/styles/tokens.css` de cada um.
6. `docs/brand/referencias/ui-ux-pro-max-sugestao.md` (sugestão automática, para avaliar).

Skills que você deve carregar e seguir: `ui-ux-pro-max:brand`, `ui-ux-pro-max:design-system`,
`frontend-design:frontend-design`, `design:design-system` e `dataviz` (para a paleta de gráficos
de finanças). Use os scripts de busca do `ui-ux-pro-max` quando ajudarem; não use os scripts que
exigem `GEMINI_API_KEY`.

## Saídas (só estes caminhos)

| Arquivo | Conteúdo |
|---|---|
| `docs/brand/03-identidade-visual.md` | logo (as três variações do símbolo pedidas na decisão §4, testadas a 16/32/512 px, e a escolhida com o motivo; construção, área de proteção, tamanho mínimo, versões, usos proibidos); elementos-assinatura por ritual (decisão §7) com um esboço de cada no ui-kit; cor (neutros, acento, cores das áreas e das salas com regra de uso, cores de dados para gráficos, temas claro e escuro, contraste medido); tipografia (famílias OFL, escala, pesos, usos); iconografia; ilustração e imagem; movimento; gráficos; aplicações (ícone do app, favicon, banner do README, tela de abertura); avaliação da sugestão automática do ui-ux-pro-max |
| `design-system/tomorrow-path/MASTER.md` | contrato de reuso no mesmo formato dos irmãos (regra zero, invariantes, onde está cada coisa), adaptado a um projeto que ainda não tem código |
| `design-system/tomorrow-path/tokens.css` | tokens em camadas (primitivos → semânticos → por área), tema claro e escuro, `data-area`/`data-room` para as cores de área; nomes semânticos compatíveis com os irmãos (`--bg`, `--surface`, `--fg`, `--fg-muted`, `--accent` etc.) |
| `design-system/tomorrow-path/ui-kit.html` (+ `ui-kit.css` se quiser) | espécime visual autocontido: logo, cores com contraste, tipografia, botões, campos, pílulas de status, a linha do horizonte do dia, um lançamento de fatura (parcela, estorno, valor em dólar), uma meta com percurso e ritmo, a porta de uma sala, um gráfico de fluxo de caixa simples, estados vazio/erro, nos dois temas (padrão claro "Dia"; `?theme=dark` para "Noite") |
| `design-system/tomorrow-path/fonts/` | arquivos `.woff2` das fontes escolhidas (licença OFL) e o `LICENSE`/`OFL.txt` de cada família. Baixar os arquivos é permitido; carregar fonte de CDN em tempo de execução não é |
| `assets/brand/` | logo final em SVG: símbolo, logotipo, assinatura horizontal e vertical, versões monocromática e invertida; ícone do app (`app-icon.svg`); `favicon.svg`. Geometria limpa, sem texto convertido de forma ilegível, `viewBox` correto |
| `.superdesign/design-system.md` | resumo da direção visual em inglês, curto e prescritivo, para o Superdesign usar como restrição |

## Regras

- A decisão de direção (`docs/brand/01-decisao-de-direcao.md`) manda: nome Mirante, tema claro
  padrão, Newsreader + Inter, um acento verde, dinheiro sem verde/vermelho, cores das salas só
  como identificador pequeno.
- O parentesco com os irmãos é obrigatório: mesma regra-mãe (lugar, não painel; o conteúdo dá a
  cor; chrome quieto; um acento de UI; status nunca só por cor), mesmos nomes semânticos de token
  onde fizer sentido. O hub tem personalidade própria, mas parece da família.
- Cores das áreas e das salas são identificadores (borda, ícone, marcador), nunca um segundo
  acento de UI e nunca a cor do texto.
- Dinheiro: entrada e saída não podem depender só de verde/vermelho (sinal, ícone e texto).
- Contraste medido: ≥ 4,5:1 texto normal, ≥ 3:1 texto grande e elementos não textuais, nos dois
  temas. Coloque a tabela de contraste no `03-identidade-visual.md` com os valores calculados.
- Sem Tailwind, sem CSS-in-JS, sem fontes ou CSS remotos. CSS puro.
- Movimento só em `prefers-reduced-motion: no-preference`.
- Escreva em pt-BR (exceto `.superdesign/design-system.md`, em inglês).
- Não altere nada fora das saídas acima.

## Aceite observável

- Todos os arquivos da tabela existem.
- `ui-kit.html` abre no navegador direto do disco ou por `python -m http.server`, sem erro no
  console e sem requisição externa; os dois temas funcionam. Faça uma captura de cada tema com o
  Playwright (MCP) e salve em `design-system/tomorrow-path/specimen-dark.png` e
  `specimen-light.png`.
- Os SVGs de `assets/brand/` abrem no navegador e funcionam em 16, 32 e 512 px (o ícone do app
  e o favicon).
- A tabela de contraste mostra todos os pares de texto e não texto usados no ui-kit.
