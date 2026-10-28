# X-3 — Crítica de tela (design e acessibilidade)

Revisor: Opus 5.5 (crítico de tela). Data: 28/10/2026. Diff: `b3da01a..HEAD` (`4f35751`), branch `wp/X-3-passos-fc`.
Skills: design:design-critique e design:accessibility-review. Somente leitura: a worktree ficou limpa (`git status` vazio).

**Veredito: não aprovado.** Nenhum achado alto, 2 médios e 6 baixos. A11y está boa: axe sem violação nos
20 cenários, sem rolagem horizontal, interruptor com nome, estado, foco visível e 44 px no celular. Os médios
são de leitura do número (média que esconde quantos dias tem medida) e de padrão visual na Semana.

## Como as capturas foram feitas

Um spec só de captura no scratchpad da sessão (fora da worktree), com config própria apontando para o
`tests.e2e_server` da worktree na porta 8801 (diretório de dados `tmp/e2e-x3-design-critic`, apagado no fim).
Mesmos mocks dos e2e do WP (`WEEK` de `semana.spec.ts`, `ANO` de `ano-data.ts`, `bandMock` de `ajustes.spec.ts`).
Projetos `desktop` (1440) e `celular` (390), temas Dia (`light`) e Noite (`dark`), capturas em `testInfo.outputPath`.
10 testes, 10 passaram. Cenários:

| Tela | Cenário | axe (sérios/críticos e demais) | Rolagem horizontal |
|---|---|---|---|
| Semana | semana atual, passos 7.900 (5 dias) e FC 58 (4 dias) | 0 / 0 | não |
| Semana | semana passada (`?inicio=2026-10-12`), só passos, 1 dia com medida | 0 / 0 | não |
| Ano | bloco `passos_fc` (8.400 passos em 120 dias, 59 bpm em 100 dias) | 0 / 0 | não |
| Ajustes › Pulseira | interruptor desligado e ligado | 0 / 0 | não |

Interruptor (Pulseira): nome acessível "Passos e frequência cardíaca de repouso | Ligado/Desligado"; Espaço
alterna `aria-pressed`; foco `solid 2px rgb(125,187,166)`; caixa 139 × 32 no desktop e 140 × 44 no celular.

Capturas: `C:\Users\Felipe\AppData\Local\Temp\claude\C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-X-3-passos-fc\4239d1c8-451b-426e-b2fd-8b814a51fea8\scratchpad\cap\out\`
(uma pasta por teste e projeto, com `*-page.png`, `*-bloco.png` e `*-report.json`).

## Achados

### Alto

Nenhum.

### Médio

**M1. A média não diz em quantos dias se apoia (Semana e Ano).**
- Tela: Semana › Em números (`frontend/src/views/Semana/Support.tsx:52-55`) e Ano › bloco
  (`frontend/src/views/Ano/PassosFc.tsx:13-14`).
- Cenário: semana passada com um único dia medido mostra "Média de 12.034 passos por dia na semana."; o Ano
  com 120 dias de passos em 297 mostra "Média de 8.400 passos por dia em 2026.". A API já manda
  `steps_days` e `resting_hr_days`, mas a tela ignora. Quem lê entende uma média da semana ou do ano inteiro.
  Fere a regra do MASTER §5.3 ("todo número agregado tem detalhe no hover e no foco; toque abre a folha") e a
  honestidade de dado parcial que o app pratica em outros pontos ("0 de 13 tarefas feitas", "estimadas").
- Correção: quando os dias medidos forem menos que os dias do período, dizer na frase:
  "Média de 12.034 passos por dia, em 1 dia com medida." / "… em 2026, em 120 dias com medida.". Ou
  pôr o número num `.num-trigger` com a dica "média de 5 dias com medida (19 a 23/10)". Teste de texto
  (vitest ou e2e) com `steps_days` menor que o período.

**M2. Na Semana, os números novos fogem do padrão de "Em números".**
- Tela: Semana › Em números, Dia e Noite, desktop e 390 px (`semana-atual-*-bloco.png`).
- Cenário: as quatro linhas da seção são `.semana-rows` (ícone, rótulo, valor em 16 px/600 tabular,
  filete). Passos e FC entram abaixo como `.support__line` em 12,8 px, cor `--fg-muted`, sem ícone e sem
  valor alinhado, e a linha da FC quebra em duas já no desktop. Lê como nota de rodapé de outra seção, e o
  número (o dado, segundo R11 §6.4 "só como número") é a parte menos visível. O `.support__line` vem do
  `Semana.css` para frases de estado vazio, não para números.
- Correção: duas linhas a mais no mesmo `<ul className="semana-rows">`, sem cor e sem meta, por exemplo
  "Passos por dia, em média · 7.900" e "Frequência de repouso, em média · 58 bpm", com o valor em
  `.semana-rows__val` (já tabular). Se faltar ícone adequado no kit, usar a coluna de ícone vazia como nas
  linhas sem ícone do kit, ou trazer o "nos dias medidos" do M1 como segunda linha do rótulo (como "0 de 13
  tarefas feitas"). Ajustar o e2e `semana.spec.ts` para o texto novo.

### Baixo

**B1. Dois-pontos com revelação na frase da FC.** "Frequência cardíaca de repouso: média de 58 bpm nesta
semana." usa o padrão listado em `02-voz-e-tom.md` §6.1 ("dois-pontos com revelação"). Sugestão: "Frequência
cardíaca de repouso média de 58 bpm nesta semana." ou, com M2, rótulo e valor. Vale para o Ano.

**B2. Nomes diferentes para a mesma coisa.** Ajustes diz "Passos e frequência cardíaca de repouso"; o título
do bloco do Ano diz "Passos e frequência de repouso" (`PassosFc.tsx:11`). Usar o mesmo nome nos dois, de
preferência o completo.

**B3. A explicação do interruptor fica depois do filete, junto do "Salvar".** Em Pulseira
(`Pulseira/index.tsx:53-57`) o `<p className="muted">` está fora do `.ajustes__setting`, depois da borda de
baixo; em Horários e MCP o texto fica dentro do ajuste, antes do interruptor. Visualmente a frase parece
pertencer ao botão "Salvar pulseira". Mover o parágrafo para dentro do `.ajustes__setting`, entre o `h3` e o
botão, e ligar com `aria-describedby` no interruptor (hoje `null`).

**B4. Texto do ajuste com o que o interruptor já diz.** "Desligado por padrão." aparece também com o
interruptor ligado e repete o estado. Sugestão: "Um número por dia, só na Semana e no Ano, sem meta nem
alerta. Ao desligar e salvar, os números guardados são apagados." O "e salvar" deixa claro que o apagamento
só acontece no Salvar.

**B5. Bloco do Ano no fim da página, em largura cheia, com duas frases pequenas.** No desktop o bloco cai
depois de Metas e Hábitos, ocupando a largura toda, com o título grande e duas linhas de 12,8 px; a coluna de
Hábitos tem espaço vazio ao lado. É o ponto de extensão da V-3 (`YearBlocks`) e o WP não pode mexer no layout
do Ano, então fica como pendência da V-3: decidir onde os blocos registrados entram (coluna livre ao lado de
Hábitos, ou faixa de fatos como "O ano em números"). Com M2 resolvido no Ano por um `.facts` ou `.ano-fact`,
o bloco ganha o mesmo peso dos outros números.

**B6. Texto do MCP desatualizado.** Ajustes › MCP diz "Sono, chaves e senhas ficam de fora."; agora passos
e frequência também ficam (Review Focus 4). Arquivo fora do "pode tocar" do X-3: pendência para
`docs/orquestracao/execucao.md`.

## O que funciona

- Nada de meta, cor, alerta ou comparação: cumpre R11 §6.4 e `01` Depois.
- Bloco some quando não há dado (Semana e Ano) e o backend devolve `None` quando os dois tipos estão vazios,
  então não existe título sem conteúdo.
- Interruptor segue o invariante 9 do MASTER (botão com `aria-pressed`, texto repete o estado) e o padrão de
  Horários (muda no rascunho, grava no Salvar).
- Números com separador pt-BR (`7.900`), Dia e Noite com o mesmo contraste que o axe aprova.
