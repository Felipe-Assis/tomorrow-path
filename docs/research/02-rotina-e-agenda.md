# 02 — Rotina, tarefas, agenda, hábitos e metas

Pesquisa R2 da fase de ideação do Tomorrow Path. Acesso a todas as fontes em 2026-10-24.
Legenda: **(v)** = verificado, li na fonte; **(i)** = inferido, veio de snippet, fonte secundária ou dedução minha.

## 1. Resumo

- O que funciona nos apps de mercado são rituais curtos e guiados: planejar o dia comparando o plano com a capacidade (Sunsama), encerrar o dia e fazer a revisão semanal em fases (GTD). A IA que reagenda tudo sozinha (Motion, Reclaim) gera reclamações de perda de controle e de cobrança.
- Hábitos: não use uma sequência (streak) que zera. Estudos mostram que uma quebra derruba o engajamento e que faltar um dia não atrapalha a formação do hábito. Copie a "força do hábito" do Loop e a regra "nunca falhe duas vezes".
- Metas: hierarquia área → meta → marco → hábitos/tarefas (Griply), linha de ritmo "estou adiantado ou atrasado?" (Strides) e check-in semanal (OKR pessoal).
- Google Calendar é viável e barato: OAuth "desktop" com redirect em `127.0.0.1`, sync incremental por `syncToken` e polling. Webhook não serve para o app, porque exige HTTPS público.
- Gmail é a integração mais cara: quase todo escopo útil é **restrito**. No modo "Testing", o token vence em 7 dias. Publicar como "In production" sem verificação é aceito pelo Google para uso pessoal (menos de 100 usuários), com a tela de "app não verificado". Deixe o Gmail fora do MVP.
- Celular: recomendo PWA servida por **Tailscale Serve**, que dá HTTPS válido sem expor nada à internet e é grátis. A tela mobile só marca hábito e captura tarefa, com fila offline.
- MVP: Hoje (plano + encerramento), tarefas locais, leitura do Google Calendar, hábitos com força, metas com marcos, revisão semanal e PWA mobile.

## 2. Panorama de apps

Preços em USD (os apps não publicam em BRL). "anual" = valor mensal no plano anual.

### 2.1 Planejamento diário e time blocking

| App | Tipo | Ritual central | Integrações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|
| **Sunsama** | Planner diário | Planejamento diário guiado com aviso quando o plano passa da carga configurada; shutdown no fim do dia; Weekly Review em 3 passos ([ajuda](https://help.sunsama.com/docs/daily-planning), [changelog](https://roadmap.sunsama.com/changelog/weekly-review-20)) (v) | GCal, Gmail, Outlook, Todoist, Notion, Google Tasks, MS To Do, Jira, Slack… ([preços](https://www.sunsama.com/pricing)) (v) | Sem free, trial de 14 dias. A própria página se contradiz: US$17 anual / US$22 mensal no topo, US$20/US$25 no FAQ ([preços](https://www.sunsama.com/pricing)) (v) | Ritual intencional que segura o excesso de compromisso | Caro, "the most expensive subscription I have" (Reddit citado por [Morgen](https://www.morgen.so/blog-posts/sunsama-pricing), concorrente) (i); mobile fraco e sem offline ([Carly](https://www.usecarly.com/blog/sunsama-review/)) (i) | Plano do dia com barra "planejado × capacidade" e encerramento que rola as pendências |
| **Motion** | Calendário com IA, virou suíte de trabalho | A IA agenda tarefas por prioridade e prazo e replaneja sozinha ([preços](https://www.usemotion.com/pricing)) (v) | Calendários e integrações genéricas (v); detalhe (i) | Pro AI US$19/assento, Business AI US$29; os planos apareciam como "This plan is not available" ([preços](https://www.usemotion.com/pricing)) (v) | Agenda sem montar à mão | Trustpilot 3,7 (578 avaliações, 27% de 1 estrela): renovação inesperada, reembolso negado, IA prioriza errado ([Trustpilot](https://www.trustpilot.com/review/www.usemotion.com)) (v) | Sugerir replanejamento quando algo atrasa, mas mostrar o porquê e pedir confirmação |
| **Akiflow** | Inbox universal + time blocking | Juntar tarefas de várias fontes e arrastá-las para o calendário no "daily planning ritual" ([preços](https://akiflow.com/pricing)) (v) | GCal, Outlook, e-mail → tarefa, Zapier, MCP (v) | US$19 anual / US$34 mensal; trial de 7 dias com cartão (v) | Captura por teclado, caixa de entrada única | Cancelamento confuso e reembolso recusado; sync com ClickUp não é bidirecional ([Trustpilot](https://www.trustpilot.com/review/akiflow.com)) (v) | Atalho global no PC para capturar em 2 segundos |
| **Reclaim.ai** (Dropbox) | Agendador automático | Hábitos e foco em blocos flexíveis que se "defendem" conforme o dia enche ([preços](https://reclaim.ai/pricing)) (v); comprado pela Dropbox em 2024 ([TechCrunch](https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai)) (i) | GCal, Outlook; Google Tasks no free; Todoist, Asana, Jira no pago (v) | Lite grátis; Starter US$10 anual / US$12 mensal; Business US$15/US$18 (v) | Hábito com janela ("almoço entre 12h e 14h, 45 min") | Move eventos que o usuário queria fixos e pede muita configuração ([hackceleration](https://hackceleration.com/labs/review/reclaim)) (i) | Hábito com janela de horário e duração, sem mover nada sem perguntar |
| **Amie** | Calendário + to-do, migrando para notas de reunião com IA | Arrastar to-do para o calendário ([preços](https://amie.so/pricing)) (v) | Google e Apple Calendar (v) | Valores não publicados; a página de billing cita free com 25 créditos ([billing](https://amie.so/documentation/account/billing)) (v); Pro ~US$20–25 ([lifestack](https://lifestack.ai/blog/amie-app-pricing)) (i) | Visual muito cuidado | Críticas depois da troca de foco para IA; sem Android ([nocal](https://nocal.app/alternatives/amie), concorrente; [Product Hunt](https://www.producthunt.com/posts/amie-4)) (i) | Um gesto único: tarefa → bloco no calendário |
| **Morgen** | Calendário + AI Planner | O AI Planner propõe o plano do dia, e o usuário aceita ou edita ([preços](https://www.morgen.so/pricing)) (v) | Google, Outlook, iCloud, Fastmail; Notion, Todoist, Google Tasks, MS To Do (v) | US$15 anual / US$30 mensal; trial de 14 dias (v) | App nativo para Windows e Linux | Trustpilot 4,5 (72): reajuste não honrado, recurso removido, alerta atrasado no Android ([Trustpilot](https://www.trustpilot.com/review/morgen.so)) (v) | Plano sugerido, nunca imposto |
| **Notion Calendar** | Calendário | Sem ritual; mostra prazos do Notion ao lado dos eventos ([produto](https://www.notion.com/product/calendar)) (v) | Google, Outlook, iCloud, Notion, Meet, Zoom (v) | Grátis (v) | Excelente com teclado | Não leva eventos do Google para as bases do Notion; sem app de iPad (v, mesma página) | Prazos de metas e marcos na mesma visão da agenda |
| **Structured** | Timeline visual do dia | Linha do tempo vertical, inbox e "Replan" do que ficou ([App Store](https://apps.apple.com/us/app/structured-daily-planner/id1499198946)) (v) | Apple Calendar e Reminders no Pro (v) | Free; Pro com opções mensal, anual e vitalício de US$99,99 na App Store (v); a página de preços deu 404 | O dia inteiro legível de relance | Pedem reagendamento automático e eventos travados (avaliações na mesma página) (v) | Timeline do dia + botão "replanejar o que ficou" |
| **Tiimo** | Planner visual (TDAH) | Rotina visual; IA quebra a tarefa em passos e estima o tempo; check-in de humor ([preços](https://www.tiimoapp.com/pricing)) (v) | Importa Apple, Google e Outlook Calendar (v) | Free só no mobile; ~US$54/ano ([App Pricing Lab](https://apppricinglab.com/iap/apple/1480220328)) (i) | Reduz a paralisia diante da tarefa | Toda tarefa exige horário fixo; pedem sync bidirecional com o Google ([App Store](https://apps.apple.com/app/tiimo/id1480220328)) (v) | "Quebrar em passos + estimar tempo" |

### 2.2 Tarefas

| App | Tipo | Ritual central | Integrações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|
| **Todoist** | Tarefas | Captura em linguagem natural; Today/Upcoming; filtros ([preços](https://todoist.com/pricing)) (v) | 90+ integrações; API pública (v) | Free (5 projetos); Pro US$5 anual (US$60/ano) ou US$7 mensal ([FAQ](https://www.todoist.com/help/articles/todoist-plans-pricing-and-billing-faq-Vq2z0HWL6)) (v) | Captura rápida muito madura | Reajuste de 40% em dez/2025; 71% de 184 votos disseram que trocariam de app ([Android Authority](https://www.androidauthority.com/best-todoist-alternatives-3615857/)) (v) | Parser de datas em pt-BR ("amanhã 9h", "toda seg") |
| **TickTick** | Tarefas tudo-em-um | Tarefas + calendário + hábitos + matriz de Eisenhower ([upgrade](https://ticktick.com/about/upgrade)) (v) | Calendários (i) | Free (9 listas, 5 hábitos); Premium US$49,99/ano ([App Store](https://apps.apple.com/us/app/ticktick-to-do-list-calendar/id626144601)) (v) | Muito recurso por preço baixo | App de Windows com bugs; atraso de sync e de notificação ([GetApp](https://www.getapp.com/collaboration-software/a/ticktick/reviews/)) (i) | Hábitos e tarefas na mesma tela do dia |
| **Things 3** | Tarefas (só Apple) | Today / This Evening; Áreas e Projetos ([TechRepublic](https://www.techrepublic.com/article/things-3-review/)) (i) | Shortcuts ([site](https://culturedcode.com/things/)) (v) | Compra única: Mac US$49,99, iPhone US$9,99 (i) | Polimento, sem assinatura | Sem Windows nem web ([site](https://culturedcode.com/things/)) (v); updates lentos ([MPU](https://talk.macpowerusers.com/t/predictions-for-things-4/29323?page=2)) (i) | Separar "Hoje" de "Esta noite" |
| **Microsoft To Do** | Tarefas | "Meu Dia", que zera diariamente com sugestões ([suporte](https://support.microsoft.com/en-us/todo/plan-and-connect-with-microsoft-to-do)) (i) | Outlook, Windows; Graph API (seção 4) | Grátis (i) | Nativo no Windows | Básico; recorrências se acumulam ([Capterra](https://www.capterra.com/p/227173/Wunderlist/reviews/?page=71)) (i); tarefa não vira evento na agenda ([MS Q&A](https://learn.microsoft.com/en-us/answers/questions/5642956/my-to-dos-dont-show-in-my-outlook-calendar)) (i) | "Meu Dia" vazio de manhã com sugestões do que ficou |
| **Google Tasks** | Tarefas | Listas simples no painel do Gmail e do Calendar ([produto](https://workspace.google.com/products/tasks/)) (v) | Gmail (e-mail → tarefa), Calendar (v) | Grátis (i) | Leve, já está no celular | Sem tags nem prioridade; 1 nível de subtarefa ([TasksBoard](https://tasksboard.com/blog/google-tasks-review), fornecedor de add-on) (i) | E-mail → tarefa sem integrar o Gmail (seção 4) |

### 2.3 Hábitos

| App | Tipo | Ritual central | Integrações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|
| **Habitica** | Hábitos como RPG | Habits, Dailies e To-dos dão XP e ouro; a party enfrenta chefes ([App Store](https://apps.apple.com/us/app/habitica-gamified-taskmanager/id994882113)) (v) | Nenhuma de saúde (v) | Grátis; assinatura opcional de US$4,99/mês (v) | Pressão social da party | Crashes, gemas "basically only obtainable through money" (v, mesma página); Tavern e guildas fechadas em 2023 ([Wikipedia](https://en.wikipedia.org/wiki/Habitica)) (v) | Recompensa leve; nada de punição pesada |
| **Streaks** | Hábitos (só Apple) | Até 24 hábitos; dias fora da agenda não quebram a sequência ([site](https://streaks.app/)) (v) | Apple Health marca hábito sozinho, Shortcuts, Watch (v) | US$5,99, compra única ([App Store](https://apps.apple.com/us/app/streaks/id963034692)) (v) | Simples; dados de saúde completam o hábito | Shortcut por NFC falha com o app fechado (v, mesma página) | Hábito "N vezes por semana", sem dia fixo |
| **Loop Habit Tracker** | Hábitos (Android, open source) | Força do hábito em vez de streak (ver 3.2) ([Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt)) (v) | Nenhuma ([site](https://loophabits.org/)) (v) | Grátis, GPLv3 (v) | Um deslize não apaga o progresso | Sem sync entre dispositivos; a issue foi fechada como "not planned" em out/2026 ([issue #702](https://github.com/iSoron/uhabits/issues/702)) (v) | **A fórmula da força do hábito** |
| **Finch** | Autocuidado com pet virtual | Check-in de humor de manhã, gratidão à noite; o pet cresce ([App Store](https://apps.apple.com/us/app/finch-self-care-pet/id1528595748)) (v) | Nenhuma encontrada (v) | Free + Plus ~US$69,99/ano ([recurdash](https://recurdash.com/subscription-pricing/finch)) (i) | Motivação afetiva, sem culpa | Cobrança após o trial, perda de dados, suporte sem resposta ([Trustpilot](https://www.trustpilot.com/review/finchcare.com), só 13 avaliações) (v) | Check-in rápido de humor e energia |
| **Atoms** (James Clear) | Hábitos guiados pelo *Atomic Habits* | Identidade + habit stacking; o streak sobrevive a 1 falta se você volta no dia seguinte ([Fortune](https://fortune.com/well/2024/02/14/atomic-habits-james-clear-app-goals-atoms)) (v) | Não cita Apple Health (v) | Pro US$4,99/mês ou US$39,99/ano ([App Store](https://apps.apple.com/us/app/atoms-from-atomic-habits/id6474421906)) (v) | Narrativa de identidade + tolerância | Não dá para registrar um dia que já passou; caro (v, mesma página) | "Nunca falhe duas vezes" visível na interface |
| **Habitify** | Hábitos multiplataforma | Checklist diário; "Off mode" para pausas ([preços](https://www.habitify.me/pricing)) (v) | Apple Health, Google Fit, Fitbit, Strava, calendários, API (v) | Free até 3 hábitos; preços divergentes entre o site e a loja ([App Store](https://apps.apple.com/us/app/habitify-habit-tracker/id1111447047)) (v) | Integrações e API | Update tirou o streak do widget; hábito semanal preso a dias fixos (v, mesma página) | Pausar sem destruir o histórico |
| **Fabulous** | Rotinas com coaching | "Journeys" de passos diários, foco na manhã ([App Store](https://apps.apple.com/us/app/fabulous-daily-routine-planner/id1203637303)) (v) | Apple Watch (v) | Assinatura, anual US$49,99 (v) | Rotina pronta e guiada | Trustpilot 3,2 (4.027 avaliações, 29% de 1 estrela): cobrança após cancelar, cadastro "predatory" ([Trustpilot](https://www.trustpilot.com/review/thefabulous.co)) (v) | Rotina como sequência de passos pequenos |

### 2.4 Metas

| App | Tipo | Ritual central | Integrações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|
| **Griply** | Metas | Áreas da vida → metas → submetas → hábitos e tarefas ([preços](https://griply.app/pricing)) (v) | Google Calendar e Outlook (v) | Free (2 metas, 2 hábitos); US$49,99/ano; vitalício US$149,99 (v) | Hierarquia clara da meta até a ação | Não encontrei reclamações com fonte | Áreas da vida como raiz |
| **Strides** | Metas e hábitos (iOS) | 4 tipos de tracker (hábito, média, alvo com data, projeto com marcos) e linha de ritmo ([App Store](https://apps.apple.com/us/app/strides-habit-tracker/id672401817)) (v) | Apple Health (v) | Free limitado; Plus ~US$39,99/ano (v, citado pelo desenvolvedor) | "Estou no ritmo?" | Free muito limitado; vencidos continuam em "due today" (v, mesma página) | **Linha de ritmo** em metas numéricas |
| **Notion "Life OS"** (ex.: Ultimate Brain) | Template | Tarefas, projetos e metas em P.A.R.A.; painéis My Day/My Week ([Thomas Frank](https://thomasjfrank.com/brain/)) (v) | Ecossistema Notion (v) | US$79, pagamento único (v) | Flexível, tudo junto | "VERY confusing" para iniciantes ([Product Hunt](https://www.producthunt.com/products/ultimate-brain-for-notion/reviews), 2 avaliações) (v); Notion lento com muitas páginas ([Capterra](https://www.capterra.com/p/186596/Notion/reviews/?page=16)) (i) | Painel semanal com metas, projetos e tarefas, sem a complexidade |
| **OKR pessoal** | Método | Ciclo trimestral, 1 objetivo qualitativo, 2–5 KRs, check-in semanal; acertar 60–70% já é bom ([Wodtke](https://eleganthack.com/?p=3839), [Todoist](https://www.todoist.com/productivity-methods/okrs-objectives-key-results)) (v) | — | Grátis | Separa direção de medida | Visto como "Silicon Valley rebrand" ([Todoist](https://www.todoist.com/productivity-methods/okrs-objectives-key-results)) (v); difícil medir metas pessoais ([Weekdone](https://blog.weekdone.com/top-five-common-okr-mistakes/)) (i) | KR de 0 a 1 e check-in semanal |

### 2.5 Revisão e diário

| App | Tipo | Ritual central | Integrações | Preço | Pontos fortes | Reclamações recorrentes (fonte) | O que vale copiar |
|---|---|---|---|---|---|---|---|
| **Day One** | Diário | Entradas, prompts e templates; criptografia ponta a ponta ([preços](https://dayoneapp.com/pricing/)) (v) | App Windows; Zapier, IFTTT no pago (v) | Basic grátis; Silver US$49,99/ano (com sync); Gold US$74,99/ano (v) | Privacidade, anos de histórico | Mudança de plano sem consulta e upsell insistente do Gold ([mjtsai](https://mjtsai.com/blog/2026/07/21/the-enshaittification-of-day-one/)) (v) | Prompts de reflexão ligados à revisão |
| **GTD Weekly Review** | Método | Get Clear → Get Current → Get Creative ([checklist oficial](https://gettingthingsdone.com/wp-content/uploads/2014/10/Weekly_Review_Checklist.pdf)) (v) | — | Grátis | Checklist fechado e repetível | O próprio Allen: quando a revisão atrasa, "you'll just think it's too much to catch up with, and you quit" ([GTD](https://gettingthingsdone.com/2009/05/the-gtd-weekly-review/)) (v) | **O checklist em 3 fases** como fluxo guiado |
| **Sunsama (revisão)** | Planner | O plano diário começa por "refletir sobre ontem"; Weekly Review: objetivos e tempo gasto, o que foi feito, diário curto ([changelog](https://roadmap.sunsama.com/changelog/weekly-review-20)) (v) | Ver 2.1 | Ver 2.1 | Revisão curta e guiada | Usuários pulam o shutdown ([Sweet Setup](https://thesweetsetup.com/how-to-startup-and-shutdown-your-day-with-sunsama/)) (i) | Se o encerramento foi pulado, ele vira o 1º passo do plano de amanhã |

São 27 apps e métodos. O padrão nas reclamações não está na falta de recurso, e sim em **cobrança, renovação e reajuste** (Motion, Akiflow, Fabulous, Finch, Todoist, Morgen, Day One) e em **IA que decide pelo usuário** (Motion, Reclaim). Um app pessoal e local escapa das duas coisas por construção (i).

## 3. Rituais que funcionam e por que as pessoas abandonam

### 3.1 Evidências

| Tema | Achado | Fonte | Status |
|---|---|---|---|
| Tempo para formar hábito | 96 voluntários, 12 semanas. Entre os 39 com dados bem ajustados ao modelo, o tempo até a quase-automaticidade variou de 18 a 254 dias. Os "66 dias" são a mediana só desses 39 | Lally et al. 2010, EJSP, [DOI 10.1002/ejsp.674](https://doi.org/10.1002/ejsp.674); [Behavioral Scientist](https://www.thebehavioralscientist.com/articles/how-long-to-form-a-habit) | (v) resumo; mediana em fonte secundária |
| Faltar um dia | "Missing one opportunity to perform the behaviour did not materially affect the habit formation process" | Lally et al. 2010 | (v) |
| "Se X, então Y" | Meta-análise de 94 testes: efeito médio a grande (d = 0,65) sobre o alcance de metas | Gollwitzer & Sheeran 2006, [KOPS](https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f) | (v) |
| "Nunca falhe duas vezes" | "One mistake is just an outlier. Two mistakes is the beginning of a pattern" | [James Clear](https://jamesclear.com/second-mistake) | (v) |
| Streak quebrado | Em 7 estudos, uma sequência quebrada no registro reduziu o engajamento posterior, qualquer que fosse o comportamento real. O efeito diminui quando a sequência pode ser reparada | Silverman & Barasch 2023, JCR, [DOI 10.1093/jcr/ucac029](https://doi.org/10.1093/jcr/ucac029); [CU Boulder](https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch) | (v) |
| Streak Freeze | No Duolingo, permitir 2 "freezes" aumentou em 0,38% os usuários ativos diários (número da empresa) | [Blog Duolingo](https://blog.duolingo.com/how-duolingo-streak-builds-habit) | (v) |
| Lembrete × gatilho | Lembretes ajudam a repetir mas atrapalham a automaticidade; gatilhos ligados a um evento ("depois do café") ajudam. A maioria dos 115 apps revisados foca em lembrete e autorrastreio | Stawarz, Cox & Blandford, CHI 2015, [UCL](https://discovery.ucl.ac.uk/id/eprint/1468224/) | (i) resumo; o PDF deu 403 |
| Retenção de apps | 93 apps de saúde mental: retenção mediana de 3,3% em 30 dias | Baumel et al. 2019, [JMIR](https://pmc.ncbi.nlm.nih.gov/articles/PMC6785720) | (v) |
| Falácia do planejamento | Alunos estimaram 33,9 dias para a tese e levaram 55,5; cerca de 30% terminaram no prazo previsto | Buehler, Griffin & Ross 1994, via [Wikipedia](https://en.wikipedia.org/wiki/Planning_fallacy) | (v) secundária |
| Capacidade | O Sunsama avisa quando o plano passa da carga configurada e sugere que iniciantes planejem bem abaixo da jornada (~5,5 h num dia 9–17) | [Sunsama](https://help.sunsama.com/docs/daily-planning) | (v) |
| Timeboxing | Defendido na HBR, mas com base em opinião, não em estudo | [HBR 2018](https://hbr.org/2018/12/how-timeboxing-works-and-why-it-will-make-you-more-productive) | (v) |
| Encerramento do dia | Atualizar as listas, olhar a agenda de 2 semanas, revisar o plano e dizer "schedule shutdown, complete" | [Cal Newport](https://calnewport.com/drastically-reduce-stress-with-a-work-shutdown-ritual/) | (v) |
| Plano para pendências | Metas abertas geram pensamentos intrusivos; fazer um plano concreto elimina o efeito | Masicampo & Baumeister 2011, [APA](https://supp.apa.org/psycarticles/supplemental/a0024192/a0024192_supp.html) | (i) resumo |
| Revisão semanal | "The critical success factor" do GTD; 3 fases | [GTD](https://gettingthingsdone.com/2015/07/podcast-07-guided-gtd-weekly-review/) | (v) |

### 3.2 O que isso vira no app

| Ritual | Por que funciona | Por que abandonam | Desenho proposto |
|---|---|---|---|
| **Plano do dia** (manhã, 3–5 min) | Escolher pouco e de propósito reduz a falácia do planejamento | Vira uma lista infinita que nunca termina (i) | O app calcula as horas livres a partir do Google Calendar menos uma folga (padrão 30%). O usuário puxa tarefas até a barra "planejado × livre" encher; acima disso, o app avisa sem bloquear |
| **Encerramento** (noite, 2 min) | Fecha os ciclos abertos (Newport, Masicampo & Baumeister) | É pulado em dia ruim (Sweet Setup, i) | Para cada pendência: amanhã, outro dia ou largar. Uma linha de diário opcional. Se foi pulado, aparece como 1º passo do plano seguinte, como no Sunsama |
| **Revisão semanal** (15–25 min) | É o "fator crítico" do GTD | Acumula e intimida (o próprio Allen) | Fluxo guiado em 3 fases, com tempo estimado visível. Se estiver atrasada, oferecer uma "revisão curta" de 5 min em vez de cobrar a atrasada |
| **Capacidade** | O plano bate com a agenda real | O app de IA decide por você (Motion) | Sugestão, nunca reagendamento automático |
| **Hábitos** | Gatilho por evento + tolerância à falha | Streak que zera desmotiva (Silverman & Barasch) | Sem contador que zera. Mostrar a **força** (fórmula do Loop: `força = anterior × m + hoje × (1 − m)`, com `m = 0,5^(√freq/13)`, meia-vida de 13 dias para hábito diário) ([Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt), v). Aviso gentil "não falhe duas vezes" no dia seguinte a uma falta. Pausar (férias, doença) sem perder histórico. Cada hábito com "depois de…" e uma versão mínima |

## 4. Viabilidade de integração

### 4.1 Tabela por API

| API | Lê | Escreve | Autenticação | Cotas | Restrições |
|---|---|---|---|---|---|
| **Google Calendar** | Eventos de todas as agendas (`calendar.events.readonly`) (v) | Blocos de tempo. Menor privilégio: `calendar.app.created` só gerencia agendas secundárias criadas pelo app (v) ([escopos](https://developers.google.com/workspace/calendar/api/auth)) | OAuth 2.0; os escopos de Calendar são **sensíveis**, não restritos ([Nylas](https://developer.nylas.com/docs/provider-guides/google/google-verification-security-assessment-guide), [Google](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)) (i) | 1.000.000 req/dia por projeto; 10.000/min por projeto; 600/min por usuário ([cotas](https://developers.google.com/workspace/calendar/api/guides/quota)) (v) | **Sync incremental**: guardar o `nextSyncToken` (vem só na última página); um 410 obriga a apagar o cache e refazer o sync completo; a maioria dos filtros não combina com `syncToken` ([sync](https://developers.google.com/workspace/calendar/api/guides/sync)) (v). **Webhook** exige HTTPS com certificado válido e alcançável pelo Google, e o canal expira sem renovação automática ([push](https://developers.google.com/workspace/calendar/api/guides/push)) (v), então **não serve** para `127.0.0.1`: use polling a cada 5–15 min com `syncToken` (i) |
| **Gmail** | Mensagens (`gmail.readonly`), só cabeçalhos e labels (`gmail.metadata`) ou só a lista de labels (`gmail.labels`) | Labels, rascunhos, envio (`gmail.send`) | OAuth 2.0; `gmail.labels` é não sensível, `gmail.send` é sensível, e `readonly`, `metadata`, `modify` e `compose` são **restritos** ([escopos](https://developers.google.com/workspace/gmail/api/auth/scopes)) (v) | 1.200.000 unidades/min por projeto; 6.000/min por usuário; `messages.list` = 5, `messages.get` = 20, `history.list` = 2 ([cotas](https://developers.google.com/workspace/gmail/api/reference/quota)) (v) | Ver 4.2. O push usa Cloud Pub/Sub com assinatura **pull** (dá para usar sem endpoint público), mas o `watch` precisa de renovação a cada 7 dias ([push](https://developers.google.com/workspace/gmail/api/guides/push)) (v) |
| **Google Tasks** | Listas e tarefas | Criar, editar, mover, concluir ([referência](https://developers.google.com/workspace/tasks/reference/rest)) (v) | OAuth 2.0; escopo provavelmente sensível (i) | "Courtesy limit" de 50.000 consultas/dia ([limites](https://developers.google.com/workspace/tasks/limits)) (v) | `due` guarda só a data: "the time portion of the timestamp is discarded"; os `links` (ex.: e-mail de origem) são só leitura ([tasks](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks)) (v). Sem webhook e sem syncToken documentado; filtro por `updatedMin` (i) |
| **Feeds ICS** | Uma agenda inteira, via "endereço secreto no formato iCal" | Nada (somente leitura) | Nenhuma; a URL é o segredo e pode ser redefinida ([ajuda](https://support.google.com/calendar/answer/37648)) (v) | Não documentadas | O Google não documenta a frequência de atualização (v). É o caminho de leitura com custo zero de OAuth, bom para agendas de terceiros (i) |
| **Microsoft Graph** (Outlook / To Do) | Eventos (`Calendars.Read`), listas e tarefas do To Do, com delta query ([To Do](https://learn.microsoft.com/en-us/graph/api/resources/todo-overview?view=graph-rest-1.0)) (v) | Eventos (`Calendars.ReadWrite`), tarefas (`Tasks.ReadWrite`) | OAuth com MSAL; conta pessoal só aceita permissões delegadas ([MS Q&A](https://learn.microsoft.com/en-us/answers/questions/1195189/using-application-permission-on-personal-microsoft)) (i) | Não pesquisei | A Microsoft diz que a API do To Do aceita contas pessoais ([blog](https://devblogs.microsoft.com/microsoft365dev/?p=5211)) (i), mas há relatos de erro `MailboxNotEnabledForRESTAPI` em contas pessoais (READMEs de projetos comunitários) (i). Só vale se o Felipe usar Outlook |
| **Todoist** | Tudo, por `/sync` com `sync_token` incremental ([API v1](https://developer.todoist.com/api/v1/)) (v) | Tudo, com comandos em lote | **Token pessoal** (Bearer) para uso próprio, ou OAuth com refresh token rotativo (v) | ~1.000 req por 15 min por usuário ([rollout](https://rollout.com/integration-guides/todoist/api-essentials)) (i) | O token pessoal elimina o OAuth inteiro. Só vale se ele já usar o Todoist |

### 4.2 Gmail: o que acontece com um app pessoal não verificado

Fatos oficiais do Google (v):

| Situação | O que acontece | Fonte |
|---|---|---|
| Tipo **External** + status **Testing** | No máximo **100 usuários de teste** cadastrados. "Authorizations by a test user will expire seven days from the time of consent", e o refresh token vence junto | [Cloud Help 15549945](https://support.google.com/cloud/answer/15549945) |
| Mesma regra, na doc de OAuth | Um projeto External em Testing recebe "a refresh token expiring in 7 days", **exceto** se pedir só escopos básicos de perfil (nome, e-mail, OpenID) | [OAuth 2.0](https://developers.google.com/identity/protocols/oauth2) |
| Status **In production** sem verificação, uso pessoal | "If the app is for your personal use (fewer than 100 users)", não precisa de verificação; os usuários "will be allowed to click through 'unverified app' warning screens". O teto de 100 usuários vale até verificar | [Cloud Help 13464323](https://support.google.com/cloud/answer/13464323?hl=en) |
| App não verificado com escopo sensível ou restrito | Mostra a tela de "app não verificado" e fica limitado a 100 novos usuários | [Cloud Help 7454865](https://support.google.com/cloud/answer/7454865) |
| Tipo **Internal** | "only used by people in your Google Workspace or Cloud Identity organization"; sem tela de aviso e sem teto. **Uma conta @gmail.com pessoal não tem organização, então não pode usar Internal** | [Cloud Help 13464323](https://support.google.com/cloud/answer/13464323?hl=en) |
| Escopo restrito num app público | Avaliação de segurança anual feita por assessor credenciado pelo Google | [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [Cloud Help 13464321](https://support.google.com/cloud/answer/13464321) |
| Outras causas de token inválido | O token não foi usado por 6 meses; troca de senha quando o token tem escopo Gmail; limite de 100 refresh tokens por conta e por client ID (o mais antigo é invalidado sem aviso) | [OAuth 2.0](https://developers.google.com/identity/protocols/oauth2) |

Conclusões (minhas):
- **Em Testing, o app pede um novo login toda semana.** Isso vale para qualquer escopo que não seja de perfil, inclusive o do Calendar, não só para o Gmail. Para um app pessoal, a saída prática é publicar como **In production** sem verificar, aceitar uma vez a tela de "não verificado" e ficar abaixo de 100 usuários. Nesse status, a regra dos 7 dias deixa de valer (i: a doc só cita o vencimento de 7 dias para Testing).
- **Risco:** há relatos de "Application blocked" em app publicado sem verificação ([Looker community](https://community.looker.com/gc/Cloud-Hub/quot-Application-Blocked-quot-despite-not-needing-verification/td-p/527851/jump-to/first-unread-message)) (i). Precisa ser testado com a conta real antes de depender disso.
- **Escopo mínimo:** não existe escopo "só uma label". O `gmail.labels` (não sensível) lista e edita labels, mas não lê mensagens. Ler qualquer e-mail, mesmo só os cabeçalhos (`gmail.metadata`), já cai em escopo restrito e dá acesso à caixa inteira; filtrar por label é só uma consulta, não uma permissão (i, deduzido da lista oficial de escopos).
- **Alternativa sem Gmail API:** o Gmail já cria tarefa a partir de e-mail ([Google Tasks](https://workspace.google.com/products/tasks/), v), e a tarefa guarda o link do e-mail em `links` (v). O app lê essas tarefas pela Tasks API, que não é restrita (i). Isso cobre "e-mail que vira tarefa" sem tocar na caixa de entrada.

### 4.3 OAuth num app em `127.0.0.1` e onde guardar os tokens

| Ponto | Fato / recomendação |
|---|---|
| Tipo de cliente | "Desktop app" no Google Cloud. A doc diz que desktop apps "are public clients and cannot keep secrets confidential" ([native-app](https://developers.google.com/identity/protocols/oauth2/native-app)) (v) |
| Redirect | Loopback: "start an HTTP listener on a random available port"; é "the recommended mechanism" (v). O próprio FastAPI pode responder em `http://127.0.0.1:<porta>/oauth/callback` (i) |
| PKCE | "Always use PKCE", com S256 (v) |
| O que não funciona mais | O fluxo manual de copiar e colar o código (OOB) "is no longer supported", e esquemas de URI customizados também não (v) |
| Onde guardar o refresh token | No **Windows Credential Manager**, pela lib Python `keyring` (o backend no Windows é o "Windows Credential Locker") ([keyring](https://github.com/jaraco/keyring)) (v). Nunca no SQLite em texto puro nem no repositório. O `client_secret` do cliente desktop pode ficar no arquivo de config local, porque o Google já o trata como não confidencial (i) |
| Microsoft | O mesmo padrão com MSAL como cliente público, sem client secret em fluxo interativo ([MS Q&A](https://learn.microsoft.com/en-us/answers/questions/1186913/microsoft-graph-api-msal-authentication-issue-for)) (i) |

## 5. O problema do celular

Restrições técnicas que decidem a escolha:
- Service worker (offline, instalação, push) só funciona em contexto seguro, isto é, HTTPS ou loopback ([MDN](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts)) (v). Um IP de LAN por `http` não está na lista (i) e não permite instalar a PWA no Chrome ([web.dev](https://web.dev/articles/install-criteria)) (v).
- No iOS, web push só funciona para app adicionado à Tela de Início, desde o iOS 16.4 ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)) (v).
- Não encontrei widget de tela inicial para PWA no Android nem no iOS (i). No Windows 11 existe widget de PWA no Widgets Board ([Microsoft Learn](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/widgets)) (v).

| Opção | Como funciona | Prós | Contras | Custo |
|---|---|---|---|---|
| **A. HTTP pela LAN** | O celular abre `http://192.168.x.x:porta` | Nada a instalar | Sem service worker, sem offline, sem instalação, sem push (i); só funciona em casa; expõe o app sem TLS para a rede | Zero |
| **B. PWA via Tailscale Serve** | `tailscale serve` faz proxy do `127.0.0.1` e publica `https://<máquina>.<tailnet>.ts.net` só dentro da tailnet, com certificado Let's Encrypt ([Serve](https://tailscale.com/kb/1312/serve), [HTTPS](https://tailscale.com/kb/1153/enabling-https)) (v) | HTTPS válido, então PWA instalável, offline e push; funciona fora de casa; o app continua preso ao loopback; o Serve injeta a identidade do usuário em cabeçalho (v) | App Tailscale no celular; o PC precisa estar ligado para sincronizar; o nome da máquina vai para o log público de certificados (v), então use um nome neutro | Grátis no plano Personal (até 6 usuários, uso não comercial) ([preços](https://tailscale.com/pricing)) (v) |
| **C. Tailscale Funnel** | Igual ao B, mas público na internet ([Funnel](https://tailscale.com/kb/1223/funnel)) (v) | Nada a instalar no celular | Expõe dados pessoais; exige construir autenticação | Grátis |
| **D. Bot do Telegram** | O PC faz long polling em `getUpdates`, sem servidor público ([Bot API](https://core.telegram.org/bots/api)) (v) | Captura em 2 toques, notificação nativa | Updates ficam no servidor por no máximo 24 h, então se o PC ficar desligado mais que isso, perde mensagem (v); os dados passam pelo Telegram; ruim para revisar o dia | Grátis |
| **E. Google Calendar/Tasks como superfície** | Captura nos apps nativos do Google; o PC importa pela API | Apps maduros já instalados; funciona com o PC desligado | Tasks não modela hábito nem check-in; os dados ficam no Google; sync por polling | Grátis |
| **F. Widget** | Widget do Windows 11 para a PWA | "Hoje" e marcar hábito no PC | Exige montar um widget em Adaptive Cards; não existe no celular | Grátis |

**Recomendação:** B como base. É a única opção que dá HTTPS de verdade sem abrir porta e sem mexer com certificado. A tela mobile faz só duas coisas, marcar hábito e capturar tarefa ou nota, e grava numa fila local (IndexedDB) que sincroniza quando o PC responde. Assim, PC desligado vira atraso, não perda (i). Use E de forma parcial: o Google Calendar continua sendo onde as reuniões nascem (o app só lê), e o "e-mail → tarefa" do Gmail entra pela Tasks API numa fase posterior. D fica como opção futura se abrir a PWA ainda pesar na captura. A e C ficam descartadas. Widget só no Windows, e mais tarde.

## 6. Modelo de dados mínimo

| Entidade | Campos essenciais | Observações |
|---|---|---|
| **Tarefa** | título, notas, estado (aberta/feita/largada), data planejada, prazo, estimativa (min), meta_id?, origem (local/google_tasks/…), id_externo? | "Data planejada" (quando vou fazer) é diferente de "prazo" (quando vence) |
| **Evento** | id_externo, agenda, título, início, fim, dia inteiro?, atualizado_em | Espelho somente leitura do Google; apagado ou atualizado pelo sync incremental |
| **Bloco de tempo** | início, fim, tarefa_id? ou hábito_id?, id_externo? | Local no MVP; depois espelhado numa agenda secundária criada pelo app |
| **Hábito** | nome, gatilho ("depois de…"), versão mínima, frequência (N por período), alvo numérico?, pausado_até?, meta_id? | Frequência como "N vezes em X dias", igual ao Loop |
| **Registro de hábito** | hábito_id, dia, valor (sim/pular/número), registrado_em, origem (pc/celular) | Força calculada a partir dos registros, nunca guardada como verdade |
| **Meta** | título, área da vida, por quê, tipo (qualitativa/numérica), alvo?, unidade?, início, data-alvo?, estado | A linha de ritmo sai de início, alvo e data-alvo |
| **Marco** | meta_id, título, data-alvo?, feito_em? | Tarefas e hábitos podem apontar para a meta |
| **Revisão** | tipo (dia/semana/trimestre), período, respostas (texto por pergunta), criada_em | O encerramento do dia também é uma revisão do tipo "dia" |
| **Conexão** (apoio) | provedor, escopos, sync_token, último_sync, erro? | O token fica no Credential Manager, nunca aqui |

## 7. Recomendação

| Quando | O quê | Motivo |
|---|---|---|
| **MVP** | Tela **Hoje**: plano do dia com capacidade calculada a partir da agenda, timeline do dia, encerramento | É o ritual com mais evidência e mais copiado (Sunsama, Structured) |
| **MVP** | Tarefas locais com captura rápida (atalho no PC) | Base de tudo; não depende de terceiros |
| **MVP** | **Google Calendar só leitura** (`calendar.events.readonly`), polling + `syncToken`, app publicado em "In production" para uso pessoal | Reuniões já nascem lá; escopo sensível, sem token de 7 dias |
| **MVP** | Hábitos com força (fórmula do Loop), "não falhe duas vezes", pausa, gatilho e versão mínima | Evidência contra streak que pune; diferencial real |
| **MVP** | Metas com área, marcos e linha de ritmo; tarefas e hábitos ligados à meta | Liga o dia ao longo prazo |
| **MVP** | Revisão semanal guiada em 3 fases (GTD), com versão curta | O "fator crítico"; versão curta evita o abandono |
| **MVP** | PWA mobile via Tailscale Serve (marcar hábito, capturar) com fila offline | Resolve o celular sem expor nada |
| **Depois** | Escrever blocos de tempo numa agenda "Tomorrow Path" (`calendar.app.created`) | Os blocos aparecem no celular sem dar escrita na agenda principal |
| **Depois** | Importar Google Tasks (inclui e-mail → tarefa do Gmail) | Cobre o caso do Gmail sem escopo restrito |
| **Depois** | Parser de datas em pt-BR, ICS de outras agendas, widget do Windows, bot do Telegram | Conforto; nada disso bloqueia o uso |
| **Depois, se houver uso** | Todoist (token pessoal) ou Microsoft Graph | Só se ele usar esses serviços; sem isso é custo puro |
| **Nunca** | Ler e-mails pela Gmail API (`readonly`/`metadata`) | Escopo restrito, acesso à caixa inteira, risco de bloqueio e invalidação de token; o ganho cabe na rota pelo Tasks |
| **Nunca** | IA que reagenda o dia sozinha | É a principal reclamação de Motion e Reclaim; tira o controle do dono |
| **Nunca** | Streak que zera, gamificação de RPG ou pet | A evidência mostra queda de engajamento após a quebra; não combina com "um lugar, não um dashboard" |
| **Nunca** | Webhook público ou Tailscale Funnel | Exige expor o PC na internet; polling resolve para um usuário |

## 8. Fontes

Todas acessadas em 2026-10-24.

**Google (oficiais)**
- OAuth 2.0, expiração de refresh token: https://developers.google.com/identity/protocols/oauth2
- OAuth para apps nativos/desktop: https://developers.google.com/identity/protocols/oauth2/native-app
- Publishing status, usuários de teste: https://support.google.com/cloud/answer/15549945
- Quando a verificação não é necessária (uso pessoal, Internal): https://support.google.com/cloud/answer/13464323?hl=en
- Apps não verificados, teto de 100 usuários: https://support.google.com/cloud/answer/7454865
- Verificação de escopos restritos: https://support.google.com/cloud/answer/13464321
- Verificação de escopos sensíveis: https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
- Gmail, escopos: https://developers.google.com/workspace/gmail/api/auth/scopes
- Gmail, cotas: https://developers.google.com/workspace/gmail/api/reference/quota
- Gmail, push: https://developers.google.com/workspace/gmail/api/guides/push
- Calendar, escopos: https://developers.google.com/workspace/calendar/api/auth
- Calendar, cotas: https://developers.google.com/workspace/calendar/api/guides/quota
- Calendar, push: https://developers.google.com/workspace/calendar/api/guides/push
- Calendar, sync incremental: https://developers.google.com/workspace/calendar/api/guides/sync
- Calendar, endereço secreto iCal: https://support.google.com/calendar/answer/37648
- Tasks, referência: https://developers.google.com/workspace/tasks/reference/rest
- Tasks, recurso task: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks
- Tasks, limites: https://developers.google.com/workspace/tasks/limits
- Google Tasks, produto: https://workspace.google.com/products/tasks/

**Outras APIs e infraestrutura**
- Nylas, guia de verificação Google: https://developer.nylas.com/docs/provider-guides/google/google-verification-security-assessment-guide
- Relato de "Application Blocked": https://community.looker.com/gc/Cloud-Hub/quot-Application-Blocked-quot-despite-not-needing-verification/td-p/527851/jump-to/first-unread-message
- Microsoft To Do API: https://learn.microsoft.com/en-us/graph/api/resources/todo-overview?view=graph-rest-1.0
- Microsoft, To Do API em preview pública: https://devblogs.microsoft.com/microsoft365dev/?p=5211
- MS Q&A, conta pessoal e permissões: https://learn.microsoft.com/en-us/answers/questions/1195189/using-application-permission-on-personal-microsoft
- MS Q&A, MSAL sem client secret: https://learn.microsoft.com/en-us/answers/questions/1186913/microsoft-graph-api-msal-authentication-issue-for
- Todoist API v1: https://developer.todoist.com/api/v1/
- Todoist, limites (secundária): https://rollout.com/integration-guides/todoist/api-essentials
- keyring (Python): https://github.com/jaraco/keyring
- MDN, Secure Contexts: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts
- web.dev, critérios de instalação: https://web.dev/articles/install-criteria
- WebKit, web push no iOS 16.4: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Tailscale, preços: https://tailscale.com/pricing
- Tailscale Serve: https://tailscale.com/kb/1312/serve
- Tailscale HTTPS: https://tailscale.com/kb/1153/enabling-https
- Tailscale Funnel: https://tailscale.com/kb/1223/funnel
- Telegram Bot API: https://core.telegram.org/bots/api
- Telegram Bot FAQ: https://core.telegram.org/bots/faq
- Microsoft Edge, widgets de PWA: https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/widgets

**Estudos e métodos**
- Lally et al. 2010: https://doi.org/10.1002/ejsp.674
- Behavioral Scientist sobre Lally: https://www.thebehavioralscientist.com/articles/how-long-to-form-a-habit
- Gollwitzer & Sheeran 2006: https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f
- James Clear, "Avoid the Second Mistake": https://jamesclear.com/second-mistake
- Silverman & Barasch 2023: https://doi.org/10.1093/jcr/ucac029
- CU Boulder sobre streaks: https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch
- Duolingo, streak: https://blog.duolingo.com/how-duolingo-streak-builds-habit
- Stawarz, Cox & Blandford 2015: https://discovery.ucl.ac.uk/id/eprint/1468224/
- Baumel et al. 2019: https://pmc.ncbi.nlm.nih.gov/articles/PMC6785720
- Falácia do planejamento: https://en.wikipedia.org/wiki/Planning_fallacy
- HBR, timeboxing: https://hbr.org/2018/12/how-timeboxing-works-and-why-it-will-make-you-more-productive
- Cal Newport, shutdown: https://calnewport.com/drastically-reduce-stress-with-a-work-shutdown-ritual/
- Masicampo & Baumeister 2011: https://supp.apa.org/psycarticles/supplemental/a0024192/a0024192_supp.html
- GTD Weekly Review (podcast): https://gettingthingsdone.com/2015/07/podcast-07-guided-gtd-weekly-review/
- GTD Weekly Review (checklist): https://gettingthingsdone.com/wp-content/uploads/2014/10/Weekly_Review_Checklist.pdf
- GTD, "The GTD Weekly Review": https://gettingthingsdone.com/2009/05/the-gtd-weekly-review/
- Wodtke, OKR pessoal: https://eleganthack.com/?p=3839
- Todoist, OKRs: https://www.todoist.com/productivity-methods/okrs-objectives-key-results
- Weekdone, erros de OKR: https://blog.weekdone.com/top-five-common-okr-mistakes/

**Apps (preços, produto, reclamações)**
- Sunsama: https://www.sunsama.com/pricing · https://help.sunsama.com/docs/daily-planning · https://roadmap.sunsama.com/changelog/weekly-review-20 · https://www.usecarly.com/blog/sunsama-review/ · https://www.morgen.so/blog-posts/sunsama-pricing · https://thesweetsetup.com/how-to-startup-and-shutdown-your-day-with-sunsama/
- Motion: https://www.usemotion.com/pricing · https://www.trustpilot.com/review/www.usemotion.com
- Akiflow: https://akiflow.com/pricing · https://www.trustpilot.com/review/akiflow.com
- Reclaim: https://reclaim.ai/pricing · https://techcrunch.com/2024/08/22/dropbox-acquires-index-ventures-backed-ai-scheduling-tool-reclaim-ai · https://hackceleration.com/labs/review/reclaim
- Amie: https://amie.so/pricing · https://amie.so/documentation/account/billing · https://lifestack.ai/blog/amie-app-pricing · https://nocal.app/alternatives/amie · https://www.producthunt.com/posts/amie-4
- Morgen: https://www.morgen.so/pricing · https://www.trustpilot.com/review/morgen.so
- Notion Calendar: https://www.notion.com/product/calendar
- Structured: https://apps.apple.com/us/app/structured-daily-planner/id1499198946 (https://structured.app/pricing deu 404)
- Tiimo: https://www.tiimoapp.com/pricing · https://apps.apple.com/app/tiimo/id1480220328 · https://apppricinglab.com/iap/apple/1480220328
- Todoist: https://todoist.com/pricing · https://www.todoist.com/help/articles/todoist-plans-pricing-and-billing-faq-Vq2z0HWL6 · https://www.androidauthority.com/best-todoist-alternatives-3615857/
- TickTick: https://ticktick.com/about/upgrade · https://apps.apple.com/us/app/ticktick-to-do-list-calendar/id626144601 · https://www.getapp.com/collaboration-software/a/ticktick/reviews/
- Things 3: https://culturedcode.com/things/ · https://www.techrepublic.com/article/things-3-review/ · https://talk.macpowerusers.com/t/predictions-for-things-4/29323?page=2
- Microsoft To Do: https://support.microsoft.com/en-us/todo/plan-and-connect-with-microsoft-to-do · https://www.capterra.com/p/227173/Wunderlist/reviews/?page=71 · https://learn.microsoft.com/en-us/answers/questions/5642956/my-to-dos-dont-show-in-my-outlook-calendar
- Google Tasks: https://workspace.google.com/products/tasks/ · https://tasksboard.com/blog/google-tasks-review
- Habitica: https://apps.apple.com/us/app/habitica-gamified-taskmanager/id994882113 · https://en.wikipedia.org/wiki/Habitica
- Streaks: https://streaks.app/ · https://apps.apple.com/us/app/streaks/id963034692
- Loop Habit Tracker: https://loophabits.org/ · https://github.com/iSoron/uhabits/issues/702 · https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt
- Finch: https://apps.apple.com/us/app/finch-self-care-pet/id1528595748 · https://www.trustpilot.com/review/finchcare.com · https://recurdash.com/subscription-pricing/finch
- Atoms: https://apps.apple.com/us/app/atoms-from-atomic-habits/id6474421906 · https://fortune.com/well/2024/02/14/atomic-habits-james-clear-app-goals-atoms
- Habitify: https://www.habitify.me/pricing · https://apps.apple.com/us/app/habitify-habit-tracker/id1111447047
- Fabulous: https://apps.apple.com/us/app/fabulous-daily-routine-planner/id1203637303 · https://www.trustpilot.com/review/thefabulous.co
- Griply: https://griply.app/pricing
- Strides: https://apps.apple.com/us/app/strides-habit-tracker/id672401817 (https://www.stridesapp.com/ falhou)
- Ultimate Brain (Notion): https://thomasjfrank.com/brain/ · https://www.producthunt.com/products/ultimate-brain-for-notion/reviews · https://www.capterra.com/p/186596/Notion/reviews/?page=16
- Day One: https://dayoneapp.com/pricing/ · https://mjtsai.com/blog/2026/07/21/the-enshaittification-of-day-one/

**Limites desta pesquisa:**
- **Reddit:** nenhuma thread apareceu diretamente nas buscas, então as reclamações vêm de lojas, Trustpilot, GitHub e artigos.
- **Preços que não fecham:** Sunsama e Habitify têm valores divergentes até em fontes oficiais.
- **Escopo do Calendar:** a classificação como "sensível" vem de fonte secundária, porque a página oficial de escopos do Calendar não traz a coluna.
- **Microsoft Graph:** não pesquisei cotas nem a experiência com conta pessoal além dos relatos citados.
