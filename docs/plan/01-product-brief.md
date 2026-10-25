# 01 — Brief de produto: TomorrowPath

Nome do produto: **TomorrowPath** (decisão do dono; ver `docs/brand/01-decisao-de-direcao.md`). Repositório:
`tomorrow-path`. Base: brainstorm (`docs/brainstorm/00-sessao.md`), síntese da pesquisa
(`docs/research/05-sintese.md`) e integração com as salas (`02-integracao-com-as-salas.md`).

## Visão

O caminho que liga tudo ao amanhã. O dinheiro que entra e sai, o tempo que sobra, as metas em
andamento e o que está acontecendo nas salas (o que estou lendo, o que estou jogando) aparecem
num lugar só, no dia, no mês e no ano. O TomorrowPath não substitui as salas nem o Google
Calendar: ele junta o que importa para decidir o próximo passo e mostra se o plano cabe na vida
real.

Uma frase: **ver o caminho até o amanhã e decidir o próximo passo.** Frase de marca: **"Trace your path."** (escolha do dono, 25/10/2026; em inglês, como o nome, e só junto do logotipo; ver `docs/brand/01-plataforma-de-marca.md` §5)

## Para quem e para quê

Uma pessoa, no Brasil, que já organiza livros e jogos em apps próprios e quer o mesmo cuidado com
dinheiro e tempo. Trabalha no PC; a agenda de trabalho vive no Google; paga quase tudo no cartão.

| Quando… | quero… | para… |
|---|---|---|
| a fatura fecha | revisar o mês em até 10 minutos depois que as regras aprendem (15 no primeiro mês): o que é parcela antiga, o que é novo, onde passei do limite | o mês não ser surpresa |
| começo o dia | ver reuniões, tarefas e quanto tempo livre sobra de verdade | não prometer mais do que cabe |
| termino o dia | fechar o que ficou aberto e marcar hábitos | dormir sem lista na cabeça |
| chega domingo | revisar a semana em 15 minutos (ou 5, se a semana apertou) | ajustar cedo |
| defino uma meta | saber quanto ela custa em horas e em reais | fazer planos que cabem |
| chega dezembro | ver o ano inteiro num almanaque | ter memória e orgulho do ano |

Trabalhos emocionais: controle sem ansiedade, permissão para o hobby (sobra tempo e dinheiro),
memória.

## Princípios

1. **Rituais, não módulos.** Toda tela pertence a um momento: Hoje, Semana, Mês, Ano. Dinheiro,
   Tempo, Metas e Salas são as áreas que alimentam os rituais.
2. **Importar > digitar.** Extratos e faturas entram por arquivo, agenda e salas são lidas
   sozinhas; digitar é exceção.
3. **Os dados são do usuário.** SQLite local, exportação completa, nenhuma nuvem obrigatória.
   No MVP, integrações externas só leem, com o mínimo de escopo (a F-42, na V1, escreve numa
   agenda própria do TomorrowPath).
4. **Sem culpa.** Nada de streak que zera, placar vermelho ou cobrança. Folga embutida, pausar e
   desistir são estados válidos, e a volta depois de dias sem abrir é gentil.
5. **Uma meta tem custo.** Toda meta pode dizer quantas horas e quantos reais pede, e o TomorrowPath
   mostra se cabe.
6. **Hub, não suíte.** O que tem dono fica com o dono (salas, Google). O TomorrowPath é dono do que
   ninguém guarda bem: transações, metas, hábitos, revisões.
7. **Da família das salas.** Mesma regra-mãe: um lugar, não um painel; chrome quieto; um acento;
   status nunca só por cor.
8. **Funciona no celular.** Toda tela do MVP tem versão de celular (390 px), com alvos de toque de
   44 px. No celular os rituais são os mesmos, com o que faz sentido fazer na rua: consultar o
   Hoje, capturar tarefa, marcar hábito, fazer o encerramento, enviar o PDF da fatura e revisar
   lançamentos. Requisito do dono (2026-10-24).

## Rituais e telas

| Ritual | Frequência e tempo-alvo | O que acontece |
|---|---|---|
| **Hoje** (plano) | diário, 3–5 min | agenda do Google + tarefas; Livre (tempo sem compromisso já sem a folga de 30%), Planejado e Sobra do dia, com os termos de `docs/brand/02-voz-e-tom.md`, "Vocabulário fixado"; o que estou lendo e jogando; próximo vencimento |
| **Hoje** (encerramento) | diário, 2 min | cada pendência vai para amanhã, outro dia ou é deixada de lado; hábitos do dia; uma linha de diário opcional |
| **Semana** | domingo, 15–25 min (versão curta de 5) | o que foi feito; tempo por área; gastos da semana; metas no ritmo; o que vem |
| **Mês** (fechamento) | quando a fatura fecha; ≤ 15 min no 1º mês, ≤ 10 min a partir do 3º | importar extrato e fatura; revisar só o que as regras não resolveram; parcelas antigas separadas das compras novas; limites por categoria; fechar o mês (passos Importado → Revisado → Fechado; botão "Fechar outubro") |
| **Ano** (almanaque) | dezembro e janeiro | retrospectiva de dinheiro, livros, jogos, metas e hábitos; plano do ano seguinte |

Áreas (navegação secundária): **Dinheiro** (contas, lançamentos, faturas, categorias, regras,
limites), **Tempo** (agenda, tarefas, hábitos), **Metas** (áreas da vida, metas, marcos),
**Salas** (Reading Room, Gaming Room e Listas: filmes, séries e cursos).

## Escopo por fase

### Fase 0 — fundação (sem valor visível)

| ID | Item |
|---|---|
| F-00 | Esqueleto copiado do Gaming Room com registro de origem: settings, migrações, erros, segurança de loopback, OpenAPI, testes, `check.ps1`, `run_dev.ps1` |
| F-01 | Design system no código: `tokens.css` a partir de `design-system/tomorrow-path/`, fontes locais, primitivos copiados sob demanda |

### MVP — fase 1: Dinheiro

| ID | Item |
|---|---|
| F-10 | Contas (corrente, cartão, carteira) e categorias com um conjunto inicial em pt-BR |
| F-11 | Importar OFX com deduplicação por FITID + chave de conteúdo |
| F-12 | Importar CSV com perfil por banco (mapeamento salvo e testado) |
| F-13 | Ler o PDF da fatura dos cartões que o usuário tem hoje, com pré-visualização antes de gravar |
| F-14 | Fatura, parcela ("3/10") e pagamento de fatura como transferência; estorno; IOF; compra em dólar |
| F-15 | Transferências entre contas próprias sugeridas e confirmadas |
| F-16 | Regras de categoria que aprendem com a correção |
| F-17 | Ritual do fechamento do mês: importado → revisado → fechado |
| F-18 | Limites por categoria; fluxo do mês; parcelas futuras comprometidas |
| F-19 | Desfazer importação; exportar tudo (CSV/XLSX) |

### MVP — transversal: celular

Requisito do dono: o suporte a celular faz parte do MVP, não da V1.

| ID | Item |
|---|---|
| F-02 | Layout responsivo em toda tela do MVP (desktop 1440 px, tablet, celular 390 px), alvos de toque de 44 px, navegação inferior no celular |
| F-03 | PWA instalável servida por Tailscale Serve (HTTPS na tailnet, app continua preso ao loopback), com identidade do Serve validada; entra no fim da fase 1 para o envio de arquivos e se completa na fase 2 |
| F-04 | No celular: consultar o Hoje, capturar tarefa, marcar hábito, encerramento, enviar PDF/CSV/OFX da fatura ou extrato, revisar lançamentos do fechamento |
| F-05 | Fila offline (IndexedDB) só para captura de tarefa e marcação de hábito, sincronizada quando o PC responder; o resto mostra "sem conexão com o PC" |

### MVP — fase 2: Tempo

| ID | Item |
|---|---|
| F-20 | Google Calendar só leitura (OAuth desktop com loopback, `syncToken`, tokens no cofre do Windows) |
| F-21 | Tarefas locais mínimas (título, data, meta, estado) com captura rápida por atalho |
| F-22 | Hoje: plano com capacidade e encerramento |
| F-23 | Hábitos com força (fórmula do Loop), "não falhe duas vezes", pausa, versão mínima |
| F-24 | Semana: revisão guiada em 3 fases, versão curta |
| F-25 | Janela de sono manual (deitar e acordar) que define as pontas da linha do horizonte e a capacidade do dia; meta de **regularidade** do horário como hábito com folga, nunca como nota (pesquisa: `docs/research/11-sono-e-smart-band.md`) |

### MVP — fase 3: Metas e salas

| ID | Item |
|---|---|
| F-30 | Áreas da vida → metas → marcos → hábitos/tarefas, sem tipos definidos pelo usuário |
| F-31 | Meta com custo em horas e em reais; aviso de "não cabe" contra agenda e orçamento |
| F-32 | Linha de ritmo com tolerância; metas sem prazo por padrão; pausar e desistir visíveis |
| F-33 | Listas finitas nativas (filmes, séries, cursos) com % |
| F-34 | Links para as salas com estado aberta/fechada |
| F-35 | Contrato de resumo `GET /api/hub/summary` no Gaming Room e no Reading Room; metas de leitura e jogo alimentadas por ele |

### V1 — logo depois do MVP

| ID | Item |
|---|---|
| F-40 | Sincronização opcional por Meu Pluggy (até 5 conexões) |
| F-41 | ~~Hoje no celular~~ movido para o MVP (F-02 a F-05) |
| F-42 | Blocos de tempo de metas escritos numa agenda própria do TomorrowPath no Google |
| F-43 | Ano: almanaque com retrospectiva cruzada e plano do ano seguinte |
| F-44 | Servidor MCP somente leitura para perguntar ao Claude sobre os próprios dados |
| F-45 | Alertas pontuais no fechamento (cobrança duplicada, assinatura que subiu) |
| F-46 | Revisão agendada pelo Claude Code: o Agendador do Windows roda `claude -p` com a assinatura do dono, só com o servidor MCP do TomorrowPath, e devolve um rascunho da revisão da semana que o dono confere no app (`docs/plan/07-mcp-e-automacao.md`) |

### Depois, se houver uso

Sono vindo de pulseira (Garmin Personal API ou Gadgetbridge; ver pesquisa R9); clima no céu do Hoje (Open-Meteo ou equivalente; ver pesquisa W1); Importar Google Tasks; LLM local para sugerir categoria do que sobrou sem regra; Excel da B3 para
patrimônio total; importar CSV do Letterboxd/IMDb/Trakt; Last.fm; registro de humor de 1 toque;
widget do Windows; bot de mensagem para captura.

### Fora do escopo

Gmail; app nativo de celular (o celular é atendido pela PWA, F-03); IA que reagenda o dia; streak, moedas, pets; tipos de objeto
definidos pelo usuário; dupla entrada contábil; recomendação de investimento e IR; recursos
sociais; saúde e exercício; scraping de banco e senha de banco; agregador pago; LLM remoto por
padrão; multiusuário.

## Fontes de dados

| Fonte | Como entra | Escopo | Fase |
|---|---|---|---|
| Extrato da conta | arquivo OFX/CSV | — | MVP |
| Fatura do cartão | PDF (leitor por banco) ou CSV | — | MVP |
| Planilhas antigas | CSV/XLSX com mapeamento | — | MVP |
| Google Calendar | API, só leitura | `calendar.events.readonly` | MVP |
| Reading Room / Gaming Room | `GET /api/hub/summary` no loopback | resumo | MVP (fase 3) |
| Open Finance | Meu Pluggy (API do titular) | leitura | V1 |

## Critérios de sucesso

| Medida | Alvo |
|---|---|
| Tempo do fechamento do mês | ≤ 15 min no 1º mês; ≤ 10 min a partir do 3º |
| Lançamentos categorizados sem toque | ≥ 80% no 3º mês; ≥ 90% no 6º |
| Pagamento de fatura contado como gasto | zero (teste automatizado) |
| Dias com o Hoje aberto | ≥ 5 por semana durante 4 semanas seguidas |
| Revisões semanais feitas (incluindo a curta) | ≥ 3 de cada 4 semanas |
| Metas com custo em horas ou reais | todas as metas ativas |

## Stack

A mesma das salas, para reaproveitar padrões e o jeito de trabalhar: Python 3.12 com `uv`,
FastAPI, Pydantic v2, SQLite WAL; React 19, Vite, TypeScript estrito, TanStack Query; CSS puro por
componente com tokens; fontes locais. Servidor em `127.0.0.1:8792` (as salas usam 8788 e 8790).
Windows 11, sem Docker obrigatório.

## Perguntas para o dono

1. Quais bancos e cartões entram no primeiro fechamento? (define os leitores de PDF da F-13)
2. Há planilhas antigas que valem importar, e em que formato?
3. Hábitos: marcar no PC à noite resolve no começo, ou o celular é necessário desde o início?
4. Quais dois ou três dados das salas você quer ver todo dia no Hoje?
5. ~~O nome agrada?~~ Respondida: TomorrowPath, numa palavra (2026-10-24).

## Apêndice: dados de exemplo para protótipos

Fictícios, mas plausíveis, para drafts e testes de layout.

- Data: sábado, 24 de outubro de 2026. Fatura do cartão fecha dia 28 e vence dia 5.
- Agenda (janela pessoal 08:00–18:00): 09:00–09:45 caminhada; 11:00–12:00 almoço com a família; 15:00–16:30 conserto do
  carro; 20:00–22:00 jogo do campeonato (TV, fora da janela). Números do dia (termos da tela): 6 h 45 sem compromisso na janela; **Livre 4 h 43** (já sem a folga de 30%); **Planejado 1 h 25** (IPVA 20 min, eletricista 25 min, livros 40 min); **Sobra 3 h 18** (cálculo em `03-arquitetura.md` §5.1, onde se chamam `livre`, `capacidade` e `saldo`). Dia útil de exemplo: 09:30 daily (15 min), 10:00–11:30
  revisão de proposta, 14:00–15:00 reunião com cliente, 16:00 1:1.
- Tarefas: pagar IPVA (vence 30/10); responder orçamento do eletricista; separar livros para doar.
- Dinheiro em outubro: entradas R$ 12.400,00; saídas R$ 9.870,35; fatura atual R$ 4.312,80 (dos
  quais R$ 1.180,00 de parcelas antigas); 3 parcelas futuras comprometidas até março: R$ 2.940,00.
  Categorias: Moradia R$ 3.200,00 (limite 3.200), Mercado R$ 1.480,22 (limite 1.600), Restaurantes
  R$ 812,40 (limite 600, passou), Transporte R$ 640,00, Assinaturas R$ 214,70, Lazer R$ 389,90,
  Saúde R$ 520,00, Casa e manutenção R$ 1.123,13 (conserto do carro incluído), Educação
  R$ 890,00, Presentes R$ 600,00. As categorias somam exatamente as saídas (R$ 9.870,35). Lançamentos para revisar: "PAG*JOSEMARIA" R$ 38,00; "AMAZON MARKETPLACE"
  R$ 157,90 (2/3); "IOF COMPRA INTERNACIONAL" R$ 4,37; "STEAMGAMES.COM" US$ 19,99 → R$ 109,15.
- Lendo (Reading Room): "Grande Sertão: Veredas", 62%; Jogando (Gaming Room): "Hollow Knight:
  Silksong", 18 h, 41% das conquistas.
- Metas: "Ler 24 livros em 2026" (19 de 24, no ritmo; ~4 h/semana); "Viagem ao Japão em
  out/2027" (R$ 7.200 de R$ 24.000; R$ 1.400/mês; 0 h); "Zerar 5 jogos do backlog de RPG" (2 de 5;
  ~60 h restantes estimadas); "Clássicos do Kurosawa" (4 de 10 filmes, sem prazo).
- Hábitos: caminhada (força 72%), leitura antes de dormir (força 58%), violão 3×/semana (pausado).
