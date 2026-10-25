# C3 — Sistema de cor v2: Aurora e paleta categórica

Leia `docs/orquestracao/briefs/it2-comum.md`. Skills: `dataviz` (rode o validador de paleta),
`ui-ux-pro-max:design-system`, `design:accessibility-review`.

Arquivos que você pode editar: `design-system/tomorrow-path/*` (tokens, MASTER, ui-kit, capturas)
e a seção de cor de `docs/brand/03-identidade-visual.md`.

1. **Publique os tokens cedo** (primeiro passo, mesmo provisórios): outros workers vão ler `--cat-*`
   e `--aurora-*` assim que existirem. Depois refine.
2. **Aurora**: escala completa a partir de `#E59A5C` para Dia e Noite; regras (sol, marcador de
   agora, destaques editoriais, ilustração; nunca controle; contraste medido quando for texto).
3. **Paleta categórica** de 10 cores terrosas que convivem com o verde e a Aurora, em Dia e Noite,
   validadas para daltonismo e contraste não textual (3:1), com versões "wash" para fundo de chip.
   Mapeie para as **categorias de gasto** do apêndice (Moradia, Mercado, Restaurantes, Transporte,
   Assinaturas, Lazer, Saúde, Casa e manutenção, Educação, Presentes) e para **classes de tarefa /
   áreas da vida** (trabalho, casa, pessoal, saúde, estudo, dinheiro, hobbies, família). Tokens:
   `--cat-1..10`, aliases `--cat-moradia` etc., `--cat-*-wash`.
4. Intensidade para calendários e mapas de calor: escala sequencial verde e uma da Aurora, 5 passos,
   Dia e Noite.
5. Atualize o MASTER (cor categórica sempre com ícone e nome; nunca segunda cor de UI) e o ui-kit
   (seção de cor, chips de categoria, legenda de calendário, escala de intensidade); refaça as
   capturas; registre a tabela de contraste nova no 03.

Aceite: tokens novos, validação registrada, ui-kit e capturas atualizados.
