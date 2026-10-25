# Brief K4 — Consolidação final do kit e das telas

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/brand/01-decisao-de-direcao.md` §11, o
MASTER e o ui-kit v3, e as críticas v3 (`docs/design/drafts/critica-*-v3.md`), em especial as
pendências de kit que cada uma deixou para o coordenador. Planejamento: só design system, ícones e
mockups estáticos. Sem commits.

## O que fazer

1. **Promover ao kit** os blocos que as telas v3 criaram e que se repetem ou vão se repetir
   (`.switch`, `.notice`, `.facts`, `.setting` da tela de Ajustes, e os que as outras críticas v3
   listarem), documentar no MASTER e trocar nas telas o CSS local pelo do kit.
2. **Tema pelo sistema**: o bloco `prefers-color-scheme` no `tokens.css` (o tema segue o sistema
   quando o usuário não escolheu), sem quebrar o `?theme=dark`/`data-theme` das telas.
3. **Ícones** novos que as telas v3 desenharam inline ou pediram (a crítica da S1 lista 9): passe
   para `assets/icons/` no padrão de `docs/brand/07-iconografia.md` e atualize o catálogo.
4. **Link de Ajustes** funcionando em todas as telas (barra lateral e celular), apontando para
   `ajustes.html`, e qualquer link quebrado entre telas.
5. **Recaptura** de todas as telas de `docs/design/drafts/` (6 variantes cada, mais `-detalhe` onde
   existir) e dos espécimes, depois das mudanças.
6. **Chão do céu de dia**: a decisão §11 pede o chão das colinas claro de dia e escuro no
   crepúsculo e à noite. No Hoje v3 o chão fica escuro também de manhã. Ajuste no bloco `.live-sky`
   (mantendo o contraste da faixa da linha do dia, hoje 5,67:1 no pior caso) ou registre no MASTER
   por que o chão escuro é melhor para os blocos em pastel.
7. Corrija o defeito do `ui-kit.js` relatado pela H1a (a dica fecha ao mover o foco com as setas) e
   as pendências de kit das seções §5/§8 das críticas `critica-h1*-v3.md`.
8. Liste no fim do MASTER o que ficou pendente de propósito.

Arquivos que você pode editar: `design-system/tomorrow-path/*`, `assets/icons/*`,
`docs/brand/07-iconografia.md`, os HTML e PNG de `docs/design/drafts/` (só o necessário para os
itens acima) e uma seção "Consolidação K4" no fim do MASTER.

Aceite: nenhum CSS local duplicando bloco do kit; tema pelo sistema funcionando; Ajustes ligado em
todas as telas; capturas novas; zero erro de console, requisição externa ou rolagem horizontal.
