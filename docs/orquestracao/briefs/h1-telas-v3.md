# Brief H1 — Telas v3 (cinco workers em paralelo)

Aplicação da iteração 3 nas telas. Leia antes: `docs/design/dados-do-dia.md` (fonte única dos
dados), `docs/orquestracao/contexto-comum.md`, `docs/brand/01-decisao-de-direcao.md` §11, o MASTER
e o ui-kit v3 (barra lateral em três estados e dois lados, pastel, padrões de interação, céu vivo),
`docs/brainstorm/03-interacoes.md` (as 12 interações escolhidas), `docs/research/10-ceu-vivo.md`,
`docs/research/11-sono-e-smart-band.md`, a crítica do seu grupo e as revisões B5. Planejamento: só
mockups estáticos (o JavaScript mínimo para demonstrar interação é permitido). Sem commits.

| Parte | Telas | O que muda |
|---|---|---|
| **H1a** | `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html` | céu vivo em camadas (gradiente pela hora, astro = agora, clima opcional), com um controle de demonstração de hora e clima escondido num "modo de demonstração"; blocos do horizonte com detalhe no hover/foco e nome completo; metas de sono se a R9 recomendar (pontas da linha = acordar e dormir) |
| **H1b** | `mes-calendario.html`, `mes-fechamento.html`, `mes-importacao.html` | detalhe do dia no hover/foco das células; destaque cruzado legenda × grade; toast com desfazer ao revisar e ao concluir; pastel nas formas preenchidas |
| **H1c** | `semana.html`, `metas.html`, `metas-detalhe.html` | **portais v3**: entrada que enche (só sem movimento reduzido), números visíveis, hover/foco com a % do dia e as horas por classe, por dentro uma paisagem pintada em pastel com as classes do que foi feito; Metas com detalhe nos marcos e nas barras |
| **H1d** | `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` | detalhe nos marcos do caminho do ano (sem rótulos sobrepostos: rótulo curto + detalhe no hover/foco), contagem animada nos números grandes, pastel nas áreas |
| **S1** | `ajustes.html` (tela nova) | Aparência (tema, barra lateral: estado e lado, densidade), Rituais (janela do dia, folga, dia da revisão, janela de sono se a R9 recomendar), Integrações (Google Agenda, Meu Pluggy, salas, celular pela tailnet, Claude/MCP, clima, sono/pulseira), Categorias e regras, Dados e backup, Privacidade, Sobre. Estados: conectado, não conectado, erro, sincronizando. Use a voz e o vocabulário fixados e as especificações de `docs/plan/04-integracoes.md` |

Todas as partes: barra lateral nova do kit (três estados, dois lados), copiada sem recriar; manchete,
palco e próximo passo continuam; responsivo 390–1920; Dia e Noite; recapture `<nome>.png`,
`-noite`, `-1920`, `-1024`, `-768`, `-390` e, quando houver interação, uma captura do estado de hover
ou de folha aberta (`-detalhe.png`). Registre numa crítica `critica-<parte>-v3.md`. Temporários em
`docs/design/drafts/tmp-<parte>/`; se a política bloquear a remoção, peça ao coordenador.

Aceite: as telas da sua parte com as mudanças da tabela, interações funcionando com mouse, teclado e
toque, sem erro de console, sem requisição externa, sem rolagem horizontal; crítica v3.
