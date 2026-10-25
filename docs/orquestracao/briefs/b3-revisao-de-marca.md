# Brief B3 — Revisão de marca (duas partes em paralelo)

A revisão roda em duas partes, por workers diferentes; o spec do Dispatch diz qual é a sua:

- **B3a — identidade**: plataforma, voz, decisão de direção, identidade visual, MASTER, tokens,
  ui-kit, logos, ícones (`assets/icons/`, `docs/brand/07-iconografia.md`), ilustrações
  (`docs/brand/05-ilustracoes.md`) e aplicações se existirem. Saída:
  `docs/brand/04-revisao-de-marca-identidade.md`.
- **B3b — telas**: todos os HTML e PNG de `docs/design/drafts/` e as críticas `critica-*.md`,
  contra a identidade e a voz; inclui copy, terminologia, acessibilidade e consistência entre
  telas feitas por workers diferentes (D1a, D1b, D1c). Saída:
  `docs/brand/04-revisao-de-marca-telas.md`.

O nome do produto é **TomorrowPath** e a frase de marca é "Um caminho que cabe." Estamos em
planejamento: telas são mockups estáticos.

Leia antes: `docs/orquestracao/contexto-comum.md`.

Você é um revisor independente. **Somente leitura**, exceto o seu arquivo de saída.

Skills que você deve carregar e seguir: `marketing:brand-review` (método principal),
`design:accessibility-review` e `design:design-critique`.

## Saída (único arquivo que você escreve)

O arquivo da sua parte (acima).

## O que revisar

- A "fonte da verdade" da marca: `docs/brand/01-plataforma-de-marca.md` e
  `docs/brand/02-voz-e-tom.md`. Primeiro avalie se elas são boas o bastante para servir de guia
  (claras, sem contradição, aplicáveis).
- Depois, revise contra elas:
  - `docs/brand/03-identidade-visual.md`, `design-system/tomorrow-path/MASTER.md`, `tokens.css`,
    `ui-kit.html` (abra no navegador e capture), `assets/brand/*.svg`;
  - os drafts e a crítica em `docs/design/` (PNG e HTML);
  - `docs/plan/01-product-brief.md` e o `README.md` da raiz, se existirem (copy e terminologia);
  - o parentesco com os irmãos: compare com os MASTER do Reading Room e do Gaming Room
    (caminhos em `contexto-comum.md`, somente leitura).

## Formato

1. Resumo: aprovado, aprovado com ressalvas ou reprovado, e as 3 correções mais importantes.
2. Achados por severidade (crítico, importante, menor), cada um com: onde (arquivo e trecho ou
   tela), o que está errado, por que importa, correção sugerida com antes/depois.
3. Acessibilidade: contraste (recalcule os pares principais), status só por cor, tamanho de
   alvo, foco visível, movimento.
4. Terminologia: termos inconsistentes entre documentos e telas, com a forma recomendada.
5. Afirmações sem sustentação ou promessas que o produto não cumpre (ex.: "sincroniza com seu
   banco" se a pesquisa diz que não dá).
6. O que está bom e deve ser preservado.

## Aceite observável

- O arquivo existe e segue o formato.
- Todo achado crítico ou importante tem correção com antes/depois.
- Nenhum outro arquivo foi alterado.
