# Documentação do TomorrowPath

Fase de **planejamento** (outubro de 2026). Nada aqui é código de produto: são pesquisa,
decisões, identidade visual e mockups estáticos com dados de exemplo.

Por onde começar: o [brief de produto](plan/01-product-brief.md), as
[decisões pendentes](plan/06-decisoes-pendentes.md), a [síntese da pesquisa](research/05-sintese.md)
e a galeria de telas (link no `README.md` da raiz).

## Brainstorm

| Arquivo | O que tem |
|---|---|
| [00-sessao.md](brainstorm/00-sessao.md) | Enquadramento, trabalhos do usuário, 9 formas possíveis do produto, provocações, convergência; iteração 2 com o que a pesquisa mudou |
| [01-banco-de-ideias.md](brainstorm/01-banco-de-ideias.md) | 177 ideias por ritual e área, com impacto, esforço e fase; as 15 melhores e as 5 mais ousadas |
| [02a-visualizacoes-mes-e-semana.md](brainstorm/02a-visualizacoes-mes-e-semana.md) | 16 ideias, 4 calendários e 2 semanas prototipados; recomendação |
| [02b-visualizacoes-ano-e-situacionais.md](brainstorm/02b-visualizacoes-ano-e-situacionais.md) | 24 ideias para o Ano, 5 protótipos, 9 modos situacionais |
| [03-interacoes.md](brainstorm/03-interacoes.md) | inventário de 41 elementos, 42 ideias de interação, 12 escolhidas, padrão acessível |

## Pesquisa

| Arquivo | O que tem |
|---|---|
| [01-financas.md](research/01-financas.md) | 24 apps de finanças (BR, global, self-hosted), importação no Brasil, Open Finance e Meu Pluggy |
| [02-rotina-e-agenda.md](research/02-rotina-e-agenda.md) | 27 apps de rotina, hábitos e metas; rituais com evidência; Google Calendar e Gmail; o problema do celular |
| [03-interesses-e-life-os.md](research/03-interesses-e-life-os.md) | Rastreadores de mídia, painéis de vida, "Life OS"; por que o tudo-em-um falha |
| [04-reuso-dos-apps-irmaos.md](research/04-reuso-dos-apps-irmaos.md) | Auditoria do Reading Room e do Gaming Room: componentes, tokens, dados, 7 formas de integrar |
| [05-sintese.md](research/05-sintese.md) | O que levar para o produto, de onde vem e em que fase |
| [06-arquivos-bancarios.md](research/06-arquivos-bancarios.md) | OFX, CSV, XLSX e PDF de fatura de 11 bancos; bibliotecas e projetos abertos |
| [07-referencias-de-ux.md](research/07-referencias-de-ux.md) | 75 referências de interface por ritual; top 15 padrões; o que não copiar |
| [08-financas-no-brasil-e-comportamento.md](research/08-financas-no-brasil-e-comportamento.md) | Calendário financeiro do ano, hábitos de pagamento, métodos de orçamento, 25 estudos de comportamento |
| [09-ia-e-privacidade.md](research/09-ia-e-privacidade.md) | Onde IA ajuda, opções locais e remotas, LGPD, segurança local, guardrails |
| [10-ceu-vivo.md](research/10-ceu-vivo.md) | Sol calculado localmente, escala de cor do céu, APIs gratuitas de clima (Open-Meteo recomendada) |
| [11-sono-e-smart-band.md](research/11-sono-e-smart-band.md) | Metas de sono com evidência; 14 integrações de pulseira; recomendação |

## Desenvolvimento

| Arquivo | O que tem |
|---|---|
| [dev/rodar-e-verificar.md](dev/rodar-e-verificar.md) | Como instalar, rodar, passar o gate (`check.ps1`), portas, variáveis e onde ficam os relatórios |
| [dev/automacao.md](dev/automacao.md) | Agendador do Windows e Claude: a tarefa, a trava, o comando do `claude -p`, o que o app confere e o que falta conferir |

## Plano

| Arquivo | O que tem |
|---|---|
| [01-product-brief.md](plan/01-product-brief.md) | Visão, trabalhos, princípios, rituais, escopo por fase (F-xx), critérios de sucesso, dados de exemplo |
| [02-integracao-com-as-salas.md](plan/02-integracao-com-as-salas.md) | Reuso de componentes, por que não submódulos, contrato de resumo das salas |
| [03-arquitetura.md](plan/03-arquitetura.md) | Componentes, modelo de dados, cálculos (capacidade, força do hábito, ritmo, custo da meta), API, segurança, testes |
| [04-integracoes.md](plan/04-integracoes.md) | Google Calendar, Meu Pluggy, contrato das salas, Tailscale Serve, MCP |
| [05-plano-de-implementacao.md](plan/05-plano-de-implementacao.md) | 34 pacotes de trabalho do MVP, DAG em ondas, papéis Claude × Codex, Fase −1 |
| [06-decisoes-pendentes.md](plan/06-decisoes-pendentes.md) | **O que só o dono decide**, com recomendação |
| [adr/](adr/README.md) | 10 decisões de arquitetura |

## Marca e design

| Arquivo | O que tem |
|---|---|
| [00-exploracao.md](brand/00-exploracao.md) | 6 nomes, 3 territórios, 18 imagens geradas |
| [01-decisao-de-direcao.md](brand/01-decisao-de-direcao.md) | Nome TomorrowPath, território (janela, horizonte e caminho), cor, tipografia, elementos-assinatura |
| [01-plataforma-de-marca.md](brand/01-plataforma-de-marca.md) | Propósito, posicionamento, promessa, frase de marca "Trace your path.", pilares, personalidade |
| [02-voz-e-tom.md](brand/02-voz-e-tom.md) | Voz, tom por situação, glossário, microcopy, exemplos antes/depois |
| [03-identidade-visual.md](brand/03-identidade-visual.md) | Logo, cor, contraste, tipografia, responsivo, aplicações |
| [04-revisao-de-marca-identidade.md](brand/04-revisao-de-marca-identidade.md), [04-…-telas](brand/04-revisao-de-marca-telas.md), [08-revisao-telas-v2-a](brand/08-revisao-telas-v2-a.md), [08-…-b](brand/08-revisao-telas-v2-b.md) | Revisões independentes da identidade e das telas |
| [09-revisao-final-a.md](brand/09-revisao-final-a.md), [09-…-b](brand/09-revisao-final-b.md) | Revisão final das telas v3: 0 críticos; veredito "pronto para referência" |
| [05-ilustracoes.md](brand/05-ilustracoes.md), [06-aplicacoes.md](brand/06-aplicacoes.md), [07-iconografia.md](brand/07-iconografia.md) | Ilustrações, ícone do app e peças, 34 ícones próprios |
| [../design-system/tomorrow-path/MASTER.md](../design-system/tomorrow-path/MASTER.md) | Contrato do design system, tokens, ui-kit |
| [design/drafts/](design/drafts/) | Telas vigentes em HTML responsivo, PNG em 5 larguras e 2 temas, críticas por rodada |
| [design/dados-do-dia.md](design/dados-do-dia.md) | Fonte única dos dados de exemplo usados por todas as telas |
| [design/narrativa-e-hierarquia.md](design/narrativa-e-hierarquia.md) | Manchete, protagonista, próximo passo; ficha por tela; tabela responsiva |
| [design/visualizacoes/](design/visualizacoes/), [design/ceu-vivo/](design/ceu-vivo/), [design/interacoes/](design/interacoes/), [design/wireframes/](design/wireframes/) | Protótipos das explorações |
| [design/v1/](design/v1/README.md) | Telas da primeira rodada, como histórico |
| [design/exploracao/](design/exploracao/README.md) | O Hoje escrito por três modelos |

## Como foi feito

[orquestracao/README.md](orquestracao/README.md): as ondas de agentes no Orca (Claude e Codex), os
briefs de cada worker e as mudanças pedidas pelo dono no meio do caminho.
