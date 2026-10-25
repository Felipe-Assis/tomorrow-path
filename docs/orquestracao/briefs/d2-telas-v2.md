# Brief D2 — Telas v2 (quatro workers em paralelo)

Iteração 2 das telas, depois do feedback do dono (`docs/brand/01-decisao-de-direcao.md` §10) e das
revisões B3a/B3b. Quatro workers usam este brief ao mesmo tempo; o spec diz o seu grupo. A v1 está
guardada em `docs/design/v1/` (PNG = retrato fiel).

## Leia antes, nesta ordem

1. `docs/orquestracao/contexto-comum.md` e `docs/orquestracao/briefs/it2-comum.md`
2. `docs/brand/01-decisao-de-direcao.md` §10 (manda), `02-voz-e-tom.md` (seção "Vocabulário
   fixado"), `03-identidade-visual.md` (cor v2: Aurora e paleta categórica)
3. **`docs/design/narrativa-e-hierarquia.md`** (N1): manchete, protagonista, próximo passo, ordem de
   leitura por tela, orçamento de texto, tabela responsiva; e os wireframes em `docs/design/wireframes/`
4. `design-system/tomorrow-path/MASTER.md`, `tokens.css`, `ui-kit.html` (casca única
   `.app-nav`/`.area-strip`/`.bottom-nav`, chips de categoria, escala de intensidade)
5. `assets/icons/catalogo.html` (62 ícones, inclusive categorias, classes, camadas do calendário e
   modos) e `assets/brand/ilustracoes/v2/` + seção v2 de `docs/brand/05-ilustracoes.md`
6. As recomendações de visualização: `docs/brainstorm/02a-visualizacoes-mes-e-semana.md` e
   `02b-visualizacoes-ano-e-situacionais.md`, com os protótipos em `docs/design/visualizacoes/`
7. As revisões `docs/brand/04-revisao-de-marca-telas.md` e `04-revisao-de-marca-identidade.md`, e
   as decisões da C2 (`briefs/c2-correcoes-telas.md`, seção "Decisões do coordenador": navegação do
   kit, frase "Um caminho que cabe.", um só dia de dados com o Gaming Room fechado, celular não abre
   `127.0.0.1`)
8. As telas v1 do seu grupo (HTML e PNG) e o apêndice de dados do brief de produto

Se algum item 3, 5 ou 6 ainda não existir quando você começar, comece pela estrutura e pela casca
e confira de novo antes de compor a tela; se continuar faltando, pergunte ao coordenador pelo `ask`.

## Grupos

| Grupo | Telas |
|---|---|
| **D2a** | Hoje (plano) com o céu protagonista pelo horário; Encerramento do dia; Captura rápida no celular. Tarefas e hábitos com a cor e o ícone da classe |
| **D2b** | Mês: **Calendário do mês** (tela nova, a partir da recomendação da V1a: grade de 6 semanas com dias vizinhos, camadas, intensidade, marcos com ícone, detalhe do dia); Fechamento do mês com categorias coloridas; Importação |
| **D2c** | Semana (com a recomendação da V1a); Metas: lista por área e detalhe com o caminho como protagonista |
| **D2d** | Ano (a visão padrão recomendada pela V1b e uma alternativa situacional); Salas; um modo situacional à escolha da V1b (por exemplo, a volta depois de dias sem abrir) |

## Regras

- Cada tela começa pela **manchete** e por **um** protagonista visual (ilustração, visualização ou
  capa), seguido de **um** próximo passo; o resto é apoio, mais quieto. Corte texto: siga o orçamento
  da N1.
- Cor categórica sempre com ícone e nome; um só acento de UI (verde); Aurora só como a decisão §10
  permite; dinheiro sem verde/vermelho.
- **Responsivo de verdade**: cada tela funciona em 390, 768, 1024, 1440 e 1920 px, conforme a
  tabela da N1. Um HTML por tela (responsivo), não um arquivo por largura.
- Casca, barra inferior e faixa de áreas **copiadas do ui-kit**, sem recriar.
- Formato: o da seção "Formato" de `briefs/d1-telas-html.md` (doctype, título, CSS relativo, sem
  CDN, `?theme=dark`).

## Saídas

- HTML em `docs/design/drafts/` (substitui o da v1 do seu grupo; nomes estáveis: `hoje.html`,
  `hoje-encerramento.html`, `hoje-captura-celular.html`, `mes-calendario.html`,
  `mes-fechamento.html`, `mes-importacao.html`, `semana.html`, `metas.html`, `metas-detalhe.html`,
  `ano.html`, `ano-<alternativa>.html`, `salas.html`, `modo-<nome>.html`). Arquivos `*-celular.html`
  da v1 que deixaram de ser necessários (porque a tela agora é responsiva) podem ser apagados por
  você se forem do seu grupo.
- PNG por tela: `<nome>.png` (1440 Dia), `<nome>-noite.png` (1440 Noite), `<nome>-1024.png`,
  `<nome>-768.png`, `<nome>-390.png` (Dia).
- `docs/design/drafts/critica-<grupo>-v2.md`: para cada tela, a manchete, o protagonista, o que
  mudou em relação à v1 e por quê (citando o feedback do dono e as revisões), uma iteração
  registrada, contrastes novos.

## Aceite observável

- Todas as telas do grupo nas 5 larguras sem rolagem horizontal, sem erro no console, sem requisição
  externa, nos dois temas.
- Manchete e protagonista visíveis no primeiro quadro em 1440 e em 390.
- Crítica v2 escrita.
