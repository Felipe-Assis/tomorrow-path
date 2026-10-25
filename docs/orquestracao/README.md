# Orquestração da ideação

Registro de como a ideação foi dividida entre agentes pelo Orca. O coordenador é a sessão
principal do Claude Code; os workers recebem `contexto-comum.md` e um brief em `briefs/`.

- Run do Orca: `run_142811f253da` (criada em 2026-10-24).
- Repositório: `C:/Users/Felipe/Documents/GitHub/tomorrow-path`, sem worktrees separadas: cada
  worker escreve só nos próprios arquivos.

## Onda 1: pesquisa e exploração (em paralelo)

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| R1 finanças | Claude Opus 5.5, high | `briefs/r1-financas.md` | `docs/research/01-financas.md` |
| R2 rotina e agenda | Claude Opus 5.5, high | `briefs/r2-rotina-agenda.md` | `docs/research/02-rotina-e-agenda.md` |
| R3 interesses e life OS | Claude Opus 5.5, high | `briefs/r3-interesses-life-os.md` | `docs/research/03-interesses-e-life-os.md` |
| A1 reuso dos irmãos | Codex `gpt-6-astra`, high | `briefs/a1-reuso-irmaos.md` | `docs/research/04-reuso-dos-apps-irmaos.md` |
| B1 exploração de marca | Codex `gpt-6-astra`, high, geração de imagens | `briefs/b1-exploracao-de-marca.md` | `docs/brand/00-exploracao.md` + `docs/brand/assets/exploracao/` |

Enquanto a onda 1 roda, o coordenador escreve a sessão de brainstorm
(`docs/brainstorm/00-sessao.md`).

Resultado: os 5 terminaram com sucesso. O B1 pediu ao coordenador para apagar a pasta temporária
dele (perfil descartável do Edge), que a revisão automática do Codex bloqueou; o coordenador
conferiu e apagou. Todos os terminais foram liberados.

Entre as ondas, o coordenador escreveu: síntese da pesquisa (`docs/research/05-sintese.md`),
brief de produto (`docs/plan/01-product-brief.md`), integração com as salas
(`docs/plan/02-integracao-com-as-salas.md`) e a decisão de direção de marca
(`docs/brand/01-decisao-de-direcao.md`).

## Onda 2: identidade (em paralelo)

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| B2a identidade verbal | Claude Opus 5.5, high | `briefs/b2a-identidade-verbal.md` | `docs/brand/01-plataforma-de-marca.md`, `02-voz-e-tom.md` |
| B2b identidade visual | Claude Opus 5.5, high | `briefs/b2b-identidade-visual.md` | `docs/brand/03-identidade-visual.md`, `design-system/tomorrow-path/`, `assets/brand/`, `.superdesign/design-system.md` |

B2a terminou primeiro e recomendou a frase de marca "Planos que cabem." em vez de "Hoje cabe
aqui." (que afirma que o dia sempre cabe, e o produto existe para dizer quando não cabe).

## Onda 2b: frentes independentes da identidade visual (em paralelo com a B2b)

A pedido do dono ("veja o que pode ser feito com múltiplos workers em paralelo"), o coordenador
abriu tudo o que não depende do logo e dos tokens finais:

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| A2 arquitetura e modelo de dados | Codex `gpt-6-astra`, high | `briefs/a2-arquitetura.md` | `docs/plan/03-arquitetura.md`, `docs/adr/` |
| A3 integrações por API | Claude Opus 5.5, high | `briefs/a3-integracoes.md` | `docs/plan/04-integracoes.md` |
| R4 arquivos bancários | Claude Opus 5.5, high | `briefs/r4-arquivos-bancarios.md` | `docs/research/06-arquivos-bancarios.md` |
| B1b ilustrações | Codex `gpt-6-astra`, high, geração de imagens | `briefs/b1b-ilustracoes-e-icones.md` | `assets/brand/ilustracoes/`, `docs/brand/05-ilustracoes.md` |
| D0 exploração do Hoje em 3 modelos | Claude Opus 5.5, high, Superdesign | `briefs/d0-exploracao-superdesign.md` | `docs/design/exploracao/` |

Pico de 6 workers ao mesmo tempo, cada um dono de arquivos diferentes na mesma pasta.

## Mudanças do dono no meio da orquestração

| Quando | Mudança | O que o coordenador fez |
|---|---|---|
| durante a onda 2b | **Nome: TomorrowPath** (uma palavra), não Mirante | atualizou a decisão de direção e os documentos próprios; mandou mensagem a todos os workers ativos; despachou B2b-2 no mesmo terminal da B2b (com o contexto dela) e B2a-2 para refazer as identidades visual e verbal |
| durante a onda 2b | **Superdesign sem créditos**: usar Artifacts | telas passam a ser HTML escrito pelos workers com os tokens do design system, publicado como galeria privada no claude.ai; a D0 comparou 3 modelos Claude (Opus 5.5, Sonnet 5.5, Fable 5.1) e importou os HTML no canvas do Superdesign, que é gratuito |
| durante a onda 3 | **Celular no MVP** | princípio 8 e F-02 a F-05 no brief; ADR-10 substituída; versões de celular obrigatórias em toda tela; design system responsivo |

## Onda 3: identidade revista e telas (em paralelo)

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| B2b-2 rebrand visual | mesmo terminal da B2b (Claude Opus 5.5) | `briefs/b2b2-rebrand-tomorrowpath.md` | símbolo com caminho, logotipo TomorrowPath, assets renomeados |
| B2a-2 rebrand verbal | Claude Opus 5.5, high | `briefs/b2a2-verbal-tomorrowpath.md` | frase de marca "Um caminho que cabe." |
| D1a Hoje e Encerramento | Claude Fable 5.1, high | `briefs/d1-telas-html.md` | `docs/design/drafts/hoje*`, `encerramento*` |
| D1b Mês, Importação, Semana | Codex `gpt-6-astra`, high | `briefs/d1-telas-html.md` | `docs/design/drafts/mes*`, `importacao*`, `semana*` |
| D1c Metas, Ano, Salas | Claude Opus 5.5, high | `briefs/d1-telas-html.md` | `docs/design/drafts/metas*`, `ano*`, `salas*` |

Concluídos na onda 2b: A2 (arquitetura e 10 ADRs), R4 (arquivos bancários), B1b (7 ilustrações),
D0 (exploração do Hoje em 3 modelos; venceu a composição do Fable). A3 ainda rodando.

## Onda 3b: mais insumo para o planejamento (em paralelo com a onda 3)

A pedido do dono ("quanto mais insumo no planejamento, referências, ideias, melhor"):

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| A4 plano de implementação | Claude Opus 5.5, high | `briefs/a4-roadmap.md` | `docs/plan/05-plano-de-implementacao.md` |
| R5 referências de UX por ritual | Claude Opus 5.5, high | `briefs/r5-referencias-de-ux.md` | `docs/research/07-referencias-de-ux.md` |
| R6 banco de ideias | Claude Fable 5.1, high | `briefs/r6-banco-de-ideias.md` | `docs/brainstorm/01-banco-de-ideias.md` |
| R7 finanças no Brasil e comportamento | Claude Opus 5.5, high | `briefs/r7-financas-no-brasil-e-comportamento.md` | `docs/research/08-financas-no-brasil-e-comportamento.md` |
| R8 IA e privacidade | Claude Opus 5.5, high | `briefs/r8-ia-e-privacidade.md` | `docs/research/09-ia-e-privacidade.md` |
| I1 iconografia | Codex `gpt-6-astra`, high | `briefs/i1-iconografia.md` | `assets/icons/`, `docs/brand/07-iconografia.md` |

Pico de 10 workers ao mesmo tempo (onda 3 + onda 3b).

## Onda 3c: revisão e correções da primeira rodada

| Worker | Agente | Resultado |
|---|---|---|
| B3a revisão da identidade | Claude Opus 5.5 | aprovado com ressalvas: 0 críticos, 10 importantes, 15 menores |
| B3b revisão das telas | Claude Opus 5.5 | aprovado com ressalvas: 2 críticos (três cascas, frase antiga no Ano), 7 importantes, 20 menores |
| C1a correções verbais | Claude Opus 5.5 | vocabulário fixado (Importado → Revisado → Fechado; Livre, Planejado, Sobra) |
| C1b correções visuais | Claude Opus 5.5 | ícones de Metas e Desistir refeitos, MASTER com foco e estado vazio |
| C2-kit casca única | terminal da C1b | `.app-nav`, `.area-strip` e `.bottom-nav` no ui-kit |

A galeria v1 foi publicada em <https://claude.ai/artifact/NS8XKQSp5YYufKZAQN8NG1>.

## Iteração 2 (feedback do dono sobre a v1)

Pedidos: calendário do mês, brainstorm de visualizações (anuais e situacionais), paleta menos
monocromática com cor por categoria e iconografia melhor, responsivo em vários tamanhos, mais
imagem e menos texto, e uma UI que conte uma narrativa. Decisões em
`docs/brand/01-decisao-de-direcao.md` §10. As correções de tela planejadas na C2 foram absorvidas
pela onda 5.

### Onda 4 (6 em paralelo)

| Worker | Agente | Brief | Saída |
|---|---|---|---|
| C3 cor v2 (Aurora e paleta categórica) | terminal da C2-kit (Claude Opus 5.5) | `briefs/c3-cor-v2.md` | tokens, MASTER, ui-kit, 03 §cor |
| V1a visualizações do mês e calendário | Claude Opus 5.5 | `briefs/v1a-visualizacoes-mes.md` | `docs/brainstorm/02a-*`, `docs/design/visualizacoes/mes-*`, `semana-*` |
| V1b visualizações anuais e modos | Claude Fable 5.1 | `briefs/v1b-visualizacoes-ano.md` | `docs/brainstorm/02b-*`, `docs/design/visualizacoes/ano-*`, `modo-*` |
| N1 narrativa, hierarquia e responsivo | Claude Opus 5.5 | `briefs/n1-narrativa-e-responsivo.md` | `docs/design/narrativa-e-hierarquia.md`, `docs/design/wireframes/` |
| I2 ícones de categorias e calendário | Codex `gpt-6-astra` | `briefs/i2-icones-categorias.md` | `assets/icons/`, `docs/brand/07-iconografia.md` |
| B4 ilustrações v2 com Aurora | Codex `gpt-6-astra`, geração de imagens | `briefs/b4-ilustracoes-v2.md` | `assets/brand/ilustracoes/v2/` |

### Onda 4b e 5 (iteração 2, em paralelo conforme as dependências ficavam prontas)

| Worker | Agente | O que fez |
|---|---|---|
| B4b céu sem astro | Codex | 9 variantes do céu do Hoje sem sol nem lua (o "agora" é o sol da tela) |
| C3b, C3c ajustes de cor | Claude Opus 5.5 (C3c no mesmo terminal) | escala de calor mais leve, "nunca texto sobre o calor", pontos por camada, trilho de 84 px, tokens de céu por estação |
| I2b, I2c ícones | Codex | conta fixa, feriado, compactos de 12–14 px; filme, livro terminado, exportar, visões do Ano |
| D2a Hoje | Claude Fable 5.1 | manchete, céu protagonista, próximo passo, classes com cor |
| D2b Mês | Codex | calendário do mês (novo), fechamento, importação; D2b-fix aplicou as regras da C3b |
| D2c Semana e Metas | Claude Opus 5.5 | sete janelas com classes, metas com caminho |
| D2d Ano, Salas, Volta | Claude Fable 5.1 | almanaque v2 com o caminho do ano, Prateleira como modo, Salas, modo Volta |
| K2 blocos de narrativa | Claude Opus 5.5 | `.page`, `.headline`, `.stage`, `.next-step`, `.room-cover`, `.heat-grid` no kit |
| B5a, B5b revisão v2 | Claude Opus 5.5 | 2 críticos, 24 importantes; dados contraditórios entre telas → tabela única `docs/design/dados-do-dia.md` |
| F1a–F1d correções v2 | Fable, Codex, Opus, Fable | telas migradas para os blocos do kit e achados aplicados |

Galeria v2 publicada no mesmo link (versão 3).

## Iteração 3 (feedback do dono sobre a v2)

Pedidos: céu do Hoje pela hora e pelo clima; portais da Semana com números, animação, % do dia e
paisagem pintada em pastel; página de Ajustes; barra lateral recolhível e à direita; mais interação;
metas de sono e pulseira; API gratuita de clima. Decisões em `docs/brand/01-decisao-de-direcao.md` §11.

| Worker | Agente | Saída |
|---|---|---|
| W1 céu vivo e clima | Claude Opus 5.5 | `docs/research/10-ceu-vivo.md`, `docs/design/ceu-vivo/` (SunCalc local; Open-Meteo sem chave) |
| X1 interações | Claude Fable 5.1 | `docs/brainstorm/03-interacoes.md`, `docs/design/interacoes/` (42 ideias, 12 escolhidas, padrão) |
| R9 sono e smart band | Claude Opus 5.5 | `docs/research/11-sono-e-smart-band.md` (janela de sono manual no MVP, F-25) |
| K3 kit v3 | Claude Opus 5.5 | barra lateral (3 estados, 2 lados, atalho), pastel, blocos de interação, céu vivo |
| S1 Ajustes | Claude Opus 5.5 | `docs/design/drafts/ajustes.html` |
| H1a–H1d telas v3 | Fable, Codex, Opus, Fable | Hoje com céu vivo, Mês com detalhes, Semana com portais v3, Ano com marcos interativos |

### Fechamento da iteração 3

| Worker | Agente | Resultado |
|---|---|---|
| K4 consolidação | Claude Opus 5.5 | 12 blocos promovidos ao kit, tema pelo sistema, Ajustes em todas as telas, 25 ícones, 113 PNG recapturados |
| B6a, B6b revisão final | Claude Opus 5.5 | 0 críticos, 14 importantes; veredito "pronto para servir de referência depois das correções" |
| F3a, F3b correções finais | Claude Opus 5.5 | achados aplicados; Regra do tempo nos dados; nada de rolagem de 320 a 1920 |
| P2 acabamento | Claude Opus 5.5 | soma diária do calendário, pastéis no 03, recaptura |

Galeria v3 publicada no mesmo link (versão 4 em diante). Decisões que ficaram para o dono:
`docs/plan/06-decisoes-pendentes.md`.

## Iteração 4 (respostas do dono às decisões)

Bancos reais (Nubank, Inter, BB), OKX, Rio de Janeiro, Android, investimentos, Mi Band, MCP com a
assinatura do Claude Code, frase de marca nova e manchetes sem jargão.

| Worker | Agente | Resultado |
|---|---|---|
| R10 investimentos | Claude Opus 5.5 | OKX por CSV/API só leitura; Excel da B3; cotações sem chave |
| R11 inspiração no Murano-TaxReport | Codex `gpt-6-astra` (somente leitura) | resumo de carteira e rastreabilidade dos leitores; lista levar/adaptar/deixar |
| R12 Mi Band | Claude Opus 5.5 | Gadgetbridge + Syncthing; só o sono entra |
| M1 MCP e automação | Claude Opus 5.5 | `claude -p` no Agendador do Windows, só com o MCP do app (F-46) |
| V2 frase e manchetes | Claude Fable 5.1 | proposta "Você traça o caminho."; regras e tabela de manchetes |
| T1, T2 texto das telas | Opus 5.5, Fable 5.1 | 14 telas reescritas; atalhos 1–4; céu do Rio |
| D4 Investimentos, D5 Dias e Dinheiro | Opus 5.5, Codex | 3 telas novas (D4 caiu por erro de conexão e foi retomada no mesmo terminal) |
| P3 kit, B8 revisão, P4 correções | Opus 5.5 | ícone de clima à noite; 0 erros técnicos; manchetes e números coerentes |

Galeria publicada na versão 6.

## Iteração 5 (carteira real, OKX, "Trace your path")

| Worker | Agente | Resultado |
|---|---|---|
| E1 API da OKX | Claude Opus 5.5 | chave confirmada só leitura; trading + On-chain Earn (staking) fora do saldo; nenhum valor registrado |
| E2 extratos do dono | Claude Opus 5.5 | 112 arquivos mapeados só por estrutura; fixtures sintéticas |
| E3 carteira americana | Claude Opus 5.5 | custódia do Inter nos EUA passou da APEX para a DriveWealth; cotações via Tiingo |
| V3 frase de marca | Claude Opus 5.5 | "Trace your path." em identidade, aplicações, kit e telas |
| M2 agendamento | Claude Opus 5.5 | Agendador com "executar após início perdido" e gatilho no logon; Max x20 |
| R13, D6, P5 | Claude Opus 5.5 | pesquisa consolidada; carteira por tipo nas telas; meta do Japão substituída pela reserva de emergência |

Regras desta iteração: chave da OKX só no `.env` (no `.gitignore`); extratos reais só lidos para
descrever estrutura; telas com valores fictícios. Galeria na versão 7.

## Números da orquestração

- Uma Run do Orca (`run_142811f253da`), **87 dispatches** ao longo de cinco iterações.
- Pico de **10 workers** simultâneos. Agentes: Claude Opus 5.5, Claude Fable 5.1 e Codex
  `gpt-6-astra` (imagens, ícones, telas e auditoria de código).
- Terminais reaproveitados quando o worker tinha contexto útil (B2b → B2b-2; C1b → C2-kit;
  C2-kit → C3; C3b → C3c).
- Os workers do Codex não conseguem apagar pastas temporárias (a revisão automática bloqueia
  remoção recursiva); o coordenador conferiu e apagou cada uma.
- Vários terminais ficaram retidos pelo Orca como "user_takeover" depois que o dono digitou
  "Continue" neles; foram deixados como estão.
