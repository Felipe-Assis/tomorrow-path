# Brief K3 — Design system v3: barra lateral, pastel, interação e céu

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/brand/01-decisao-de-direcao.md` §11,
`docs/brainstorm/03-interacoes.md` e os protótipos em `docs/design/interacoes/` (X1),
`docs/research/10-ceu-vivo.md` e `docs/design/ceu-vivo/` (W1), o MASTER, `tokens.css`, `ui-kit.*`.
Skills: `ui-ux-pro-max:design-system`, `dataviz` (valide as cores novas),
`design:accessibility-review`, `frontend-design:frontend-design`.

Arquivos que você pode editar: `design-system/tomorrow-path/*` e as seções de cor e de
componentes de `docs/brand/03-identidade-visual.md`. Não edite telas.

1. **Barra lateral**: três estados (completa, trilho, oculta) e lado (esquerda ou direita), com
   botão visível, atalho de teclado (proponha e documente; não conflitar com atalhos do navegador),
   `aria-expanded`, foco que não se perde, e a escolha lembrada (no protótipo, `localStorage` com
   `try/catch`). Funciona junto com o trilho automático de 720–1023 e a `.bottom-nav` abaixo de 720.
2. **Pastel**: `--cat-*-pastel` (e as classes de vida) para formas preenchidas, Dia e Noite,
   validados; regra no MASTER: cor cheia só em marcas pequenas.
3. **Padrões de interação** da X1 como blocos do kit: tooltip/popover acessível (hover + foco +
   toque), folha de detalhe, toast com desfazer, contagem animada, destaque cruzado entre legenda e
   gráfico. Regras de tempo, movimento reduzido, teclado e leitor de tela no MASTER.
4. **Céu vivo** da W1: tokens da escala do céu por altura do sol e das camadas de clima, e o bloco
   do horizonte em camadas (céu, colinas, caminho, astro = agora, clima).
5. **Pendências de kit apontadas pelas telas** (F1c): `.page` com `width: 100%` dentro do
   `.app-shell`; no `.next-step` com `__media`, o vão grande entre a capa e o texto a 1440; e
   qualquer outra pendência de kit registrada nas críticas `critica-d2*-v2.md` (seções de correções).
6. Atualize o ui-kit com uma seção para cada item acima (com estados interativos funcionando) e
   recapture os espécimes.

Aceite: os 4 itens no kit e no MASTER, cores validadas, espécimes novos, sem erro de console nem
rolagem horizontal em 390–1920.
