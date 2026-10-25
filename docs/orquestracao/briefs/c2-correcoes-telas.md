# Brief C2 — Correções das telas (casca única e revisão B3b)

A revisão `docs/brand/04-revisao-de-marca-telas.md` (B3b) aprovou as telas com ressalvas: 2
críticos, 7 importantes e 20 menores, todos com antes/depois. Antes dela, a revisão da identidade
(B3a) foi corrigida pela C1 (vocabulário fixado no `docs/brand/02-voz-e-tom.md`, ícones novos em
`assets/icons/`, regras novas no MASTER).

Leia antes: `docs/orquestracao/contexto-comum.md`, as duas revisões
(`04-revisao-de-marca-identidade.md` e `04-revisao-de-marca-telas.md`), a seção "Vocabulário
fixado" do `02-voz-e-tom.md`, o MASTER e o `ui-kit.html` atualizados, e o apêndice de dados do
brief de produto. Planejamento: só mockups estáticos. Sem commits.

## Decisões do coordenador (valem para todas as partes)

1. **Navegação**: a do kit. Celular: `.bottom-nav` com **Hoje, Semana, Mês, Ano** e a faixa de
   áreas (`.area-strip`: Dinheiro, Tempo, Metas, Salas) no topo de toda tela de celular. Desktop:
   uma barra lateral (`.app-nav`) com títulos "Rituais" e "Áreas", link "Pular para o conteúdo",
   Ajustes no pé e o botão de tema `<button aria-pressed>` "Noite" no pé. Rótulos: "Navegação
   principal" (desktop) e "Rituais" (celular). Link para tela que não existe:
   `aria-disabled="true"`, nunca `href="#"`.
2. **Frase de marca**: "Um caminho que cabe." em todo lugar (inclusive a capa do Ano).
3. **Dados**: um só dia (sábado, 24/10/2026, 08:40) para todas as telas, conforme o apêndice do
   brief; o Gaming Room está **fechado** nesse momento (última consulta ontem às 22:10) em todas as
   telas; Reading Room aberto.
4. **Celular não abre `127.0.0.1`**: link de sala no celular diz que a sala abre no PC.

## Partes

| Parte | Quando | O que faz | Arquivos |
|---|---|---|---|
| **C2-kit** | primeiro | cria `.app-nav` e `.area-strip` no ui-kit (a partir das melhores partes das três cascas, conforme B3b C1), documenta no MASTER, refaz as capturas do kit | `design-system/tomorrow-path/*` |
| **C2a** | depois do C2-kit | corrige as telas D1a (`hoje*`) | `docs/design/drafts/hoje*`, `critica-d1a.md` |
| **C2b** | depois do C2-kit | corrige as telas D1b (`mes-*`, `importacao-*`, `semana*`) | os arquivos D1b, `critica-d1b.md` |
| **C2c** | depois do C2-kit | corrige as telas D1c (`metas*`, `ano*`, `salas*`) | os arquivos D1c, `critica-d1c.md` |

Cada parte de tela: troca a casca pela do kit (copie a marcação do `ui-kit.html`, não recrie),
aplica os achados da B3b e da B3a que caem nas suas telas, usa o vocabulário fixado e os ícones de
`assets/icons/`, refaz os PNG (Dia e Noite, desktop e celular) e registra numa seção "Correções
das revisões" na sua `critica-*.md` (achado, o que mudou).

## Aceite observável

- Todas as telas com a mesma casca e a mesma barra inferior; nenhum `href="#"`.
- Nenhuma ocorrência de "Planos que cabem." nas telas.
- PNGs refeitos; HTML sem erro no console e sem requisição externa.
