# Iteração 7 — consolidação do plano até o fim (quatro partes em paralelo, depois revisão de linguagem)

O dono aprovou em 26/10/2026: consolidar o plano **completo** (MVP, V1 inteira e o que vem depois),
começar a execução logo em seguida e seguir para a V1 assim que o MVP for usado, ajustando os
documentos durante a execução.

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/plan/06-decisoes-pendentes.md` (todos os
itens, inclusive 21 a 42), e a sua parte abaixo. Escreva em pt-BR simples (`docs/brand/02-voz-e-tom.md`
§6): frases curtas, sem jargão, sem manchete de efeito. Nada de valores reais nem segredos. Sem commits.

## Corte decidido (vale para todas as partes)

IDs novos, já reservados (use exatamente estes):

| ID | Requisito | Fase |
|---|---|---|
| F-50 | Importar o Relatório Consolidado mensal da B3 (posição por ativo, Tesouro, CDB; linha de patrimônio mês a mês; aba Empréstimos) | MVP 1 |
| F-51 | Importar os CSVs da OKX (Funding History e Trading History); rendimento de staking separado | MVP 1 |
| F-52 | Tela Investimentos: carteira por tipo, linha de patrimônio, meta ligada (reserva de emergência), de onde vem cada número e a data | MVP 1 |
| F-53 | Céu vivo do Hoje com nascer e pôr do sol (SunCalc, Rio de Janeiro) e clima do Open-Meteo, com MET Norway de reserva | MVP 2 |
| F-54 | Ajustes: integrações com estado, posição da barra lateral, tema, janela de sono manual (F-25), exportação | MVP 1 (base) e cresce em cada fase |
| F-55 | Calendário do mês do dia 1 ao fim, com o ciclo da fatura marcado (Nubank fecha 24, vence 1) e a camada opcional Vencimentos | MVP 1 |
| F-60 | OKX por API só leitura: sincronização diária, trading + On-chain Earn, segredo no cofre do Windows | V1 |
| F-61 | Extrato mensal da DriveWealth (PDF, conta internacional do Inter) e relatório de IR para o custo; etiqueta REIT manual; DIVNRA | V1 |
| F-62 | Cotações dos EUA pelo Tiingo e câmbio pela PTAX; evolução da carteira em reais e em dólar | V1 |
| F-63 | Sono da Xiaomi Smart Band 8 pelo Gadgetbridge + Syncthing (janela de sono real, meta de sono) | V1 |
| F-46 | Revisão agendada pelo Claude (`claude -p`, Agendador com início perdido e logon) | V1 (junto com F-44 MCP) |

Fica como está: F-40 (Pluggy) e F-43 (almanaque do Ano) na V1/depois conforme o brief atual.
Fase -1: os testes T-1 a T-4 continuam, mas **0.1 (esqueleto) e 0.3 (design system no código) podem
começar antes** dela; só os leitores de arquivo bancário (F-11 a F-13) esperam os arquivos do dono.

## Política de modelos (vale para o plano e para as regras dos workers)

| Tarefa | Modelo |
|---|---|
| Keystones: regra de dinheiro, deduplicação, contratos consumidos por outros | Claude Fable 5.1 xhigh (revisão Fable high) |
| Telas, composição visual, texto da interface | Claude Opus 5.5 high |
| Leitores com fixture, CRUD, cliente HTTP com spec fechado, verificação | Codex gpt-6-astra high |
| Escrever documentação (README, guias, notas de versão, ajuste de docs durante a execução) | Claude Sonnet 5.5 |
| Revisar linguagem e formatação de docs contra a §6 da voz | Claude Haiku 5.5 (só linguagem; conteúdo técnico é revisado por modelo maior) |
| Mecânico: renomear, changelog, formatar | Claude Haiku 5.5 |

## C1 — Brief (`docs/plan/01-product-brief.md`)

Acrescente F-50 a F-63 nas fases certas, mova F-46 para a V1, troque a menção que confunde
investimento com "recomendação de investimento" em Fora do escopo (o app **acompanha** a carteira; não
recomenda nem calcula IR), atualize Fontes de dados (B3, OKX, DriveWealth, Tiingo, PTAX, Open-Meteo,
Gadgetbridge) e Critérios de sucesso, e responda as perguntas para o dono que já foram respondidas em
`06`. Releia `docs/research/12-investimentos.md`, `14-okx-api.md`, `15-extratos-do-dono.md`,
`10-ceu-vivo.md`, `11-sono-e-smart-band.md` e `docs/plan/07-mcp-e-automacao.md`. Edite só o 01.

## C2 — Plano completo (`docs/plan/05-plano-de-implementacao.md`)

Reescreva o plano para ir **até o fim**: MVP (fases 0 a 3), V1 inteira e "Depois", cada uma com
pacotes de trabalho na mesma tabela (ID, WP, F-xx, depende, pode tocar, aceite literal, tamanho,
agente), DAG e ondas. Inclua WPs para F-50 a F-63 e F-46 conforme o corte acima, a página de Ajustes,
a camada Vencimentos e o céu vivo; aplique a política de modelos acima na §2; deixe 0.1 e 0.3 livres
da Fase -1; acrescente em cada fase um WP de documentação (Sonnet escreve, Haiku revisa a linguagem)
que atualiza os docs com o que mudou. Preserve o que já está bom (princípios, DoD, riscos). Leia
também `docs/plan/03-arquitetura.md`, `04-integracoes.md`, os ADRs e as pesquisas citadas em C1. Se
precisar de um ADR novo (ex.: investimentos e moeda do ativo), escreva em `docs/adr/11-*.md` e cite.
Edite só o 05, `docs/adr/11-*.md` e `docs/adr/README.md`.

## C3 — Regras dos workers

Crie `.superpowers/sdd/05-plano/codex-contract.md` e `global-constraints.md`, adaptados (sem copiar
cegamente) de `C:/Users/Felipe/Documents/GitHub/gaming-room/.superpowers/sdd/05-orchestration-plan/`
(somente leitura): porta 8792, privacidade dos dados reais, segredos só no cofre/.env, TDD com RED e
GREEN no relatório, arquivos permitidos por WP, sem push, política de modelos acima. Escreva também
`docs/plan/08-gate-e-verificacao.md`: o que o `scripts/check.ps1` vai rodar (lint, tipos, testes de
backend e frontend, e2e em desktop e 390 px, teste de privacidade das fixtures, varredura de
segredos) e como o verificador cola a saída. Não crie o script (é do WP 0.1). Edite só esses arquivos.

## C4 — Fase -1 para o dono

Escreva `docs/plan/09-fase-menos-1.md`, curto e prático: (1) roteiro de uma página para o fechamento
manual cronometrado da fatura do Nubank que fechou em 24/10 (o que abrir, o que anotar, onde dói);
(2) a lista exata de arquivos que faltam por banco (Inter, Banco do Brasil, Nubank: extrato e fatura,
formatos a preferir, quantos meses, onde salvar fora do repo: `C:/Users/Felipe/Documents/Extratos`) e
como baixar cada um no app ou site do banco, com fonte oficial quando houver; (3) o teste do Hoje
estático por uma semana; (4) as perguntas que ainda faltam (agendas do Google além da principal, os
2 ou 3 dados das salas no Hoje). Não abra os extratos reais. Edite só esse arquivo.

## H — Revisão de linguagem (depois de C1 a C4)

Haiku passa nos arquivos alterados pela iteração: frases longas, jargão, termos da lista de voz,
formatação de tabelas e títulos. Não muda conteúdo técnico nem decisões; dúvida vira nota no relatório.

## Decisões do coordenador depois de C1 e C3 (valem para C2)

1. F-52 na fase 1 mostra a reserva como valor alvo simples configurado em Ajustes; a ligação com Metas
   entra com a F-30 na fase 3.
2. A conta dos EUA aparece no MVP com saldo informado à mão (com data), até F-61/F-62 na V1.
3. Prefixo de variáveis `TOMORROW_PATH_`; serviço no cofre `tomorrowpath`; teste de privacidade das
   fixtures já na 0.1; axe e contraste no Playwright. Alinhe a tabela do gate e o "pode tocar" da 0.1
   com `docs/plan/08-gate-e-verificacao.md` §10. `.superpowers/sdd/` passa a ser versionado.
4. **Pedido do dono: a execução se apoia em toda a documentação já feita, sem desviar.** Inclua na §1
   um princípio de rastreabilidade: todo WP lista as **fontes obrigatórias** (seções exatas do brief,
   arquitetura, integrações, ADRs, pesquisas, MASTER, drafts aprovados e `dados-do-dia.md`); cada
   critério de aceite cita a fonte; o revisor confere o diff contra essas fontes e reprova desvio não
   registrado; um desvio necessário vira ADR ou item em `06` antes do merge; o WP de docs de cada fase
   atualiza os documentos afetados. Acrescente a tabela **"Mapa de fontes por área"** (Dinheiro,
   Investimentos, Tempo, Céu, Sono, Metas, Salas, Ajustes, MCP, celular) com documentos e seções.
