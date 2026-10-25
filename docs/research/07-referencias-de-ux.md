# 07 — Referências de UX e de interface por ritual

Worker R5, 2026-10-24. Acervo de telas, fluxos e padrões de interação de outros produtos, para
quem vai desenhar e construir o TomorrowPath. Nenhuma imagem foi copiada: cada referência é
descrita e linkada.

## Resumo

1. **Mês:** Monarch, Actual, Copilot, YNAB e Lunch Money resolvem o fechamento (revisar só exceções, regras visíveis que aprendem, prévia, saldo bate, mês trancado), mas todos usam cor como status.
2. **Parcelas futuras comprometidas: ninguém faz bem.** É espaço aberto para o TomorrowPath.
3. **Hoje:** capacidade como "término previsto × hora de encerrar" (Sunsama); nunca IA que reagenda (Motion).
4. **Metas e hábitos:** força do Loop com "pular", linha de ritmo com folga (Strides sem verde/vermelho), pausa nomeada (Apple).
5. **Ano:** um fato por cartão, momentos antes de totais, editável até 31/12, sem ranking.
6. **Volta:** recomeço sem vergonha e sem perda (YNAB, "Get Me To Zero" do Superhuman); contraexemplo: Duolingo.
7. **Não copiar:** status só por cor, streak que zera, nota do dia, painel de KPI, conexão bancária obrigatória.

## Como ler

- **75 referências numeradas** por tema (1.1, 2.1…): 70 com link próprio e 5 que remetem a
  uma entrada anterior (mesma fonte, outra tela). São 76 links distintos no documento, contando
  as reclamações. Por tema, com link próprio: Hoje 10, Mês 15, Metas 11, Semana e Ano 10,
  Celular 8, Vazios e volta 7, Gráficos 9. Data de acesso de todas: **2026-10-24**.
- **V** = verificado: a página foi lida e o fato está lá. **I** = inferido: a página bloqueou a
  leitura (403) ou o fato veio de resumo de busca; trate como pista, não como fato.
- Conferência final: 34 links principais responderam HTTP 200 nesta data, e seis fatos
  foram relidos na fonte (limite de carga do Sunsama, 7 dias do Nubank, 30
  lançamentos do Copilot, 10 dias do YNAB, 80% do Loop, "Disable learning" do Actual).
- **Tela do TomorrowPath** usa os nomes dos rituais do brief de produto: Hoje · plano, Hoje ·
  encerramento, Mês · importação / revisão / regras / fatura / fechado, Dinheiro · limites /
  fluxo / parcelas futuras, Metas · detalhe / lista, Hábitos, Semana, Ano, Celular · captura /
  hábito / revisão / PWA, Vazio e Volta.

---

## 1. Hoje: plano e encerramento

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 1.1 | Sunsama — planejamento diário e carga prevista. [help.sunsama.com/docs/daily-planning](https://help.sunsama.com/docs/daily-planning) (V) | 5 passos: refletir sobre ontem, adicionar tarefas, checar a carga prevista, finalizar e compartilhar. "Soma o tempo planejado e compara com o seu limite de carga"; acima dele aparece um aviso. A linha do tempo mostra o término previsto contra a hora de encerrar. A ajuda não dá um valor padrão de horas | O sinal de capacidade como **ponto no horizonte**: "término previsto 19:10 · encerrar 18:00". Duas saídas de uma tecla para o excesso: outro dia ou largar | Aviso só por cor. Sempre número + texto ("1 h 25 planejadas · sobra 3 h 18") | Hoje · plano |
| 1.2 | Sunsama — rolagem de tarefas. [help.sunsama.com/docs/task-rollover…](https://help.sunsama.com/docs/task-rollover-and-recurring-tasks-the-basics) (V) | "Todas as tarefas rolam automaticamente para o dia seguinte" se ficarem abertas à meia-noite. Tarefa que rola vários dias seguidos é arquivada, com limite ajustável | Arquivar em silêncio o que volta sempre, com desfazer, perguntando "isso ainda importa?" | Rolagem automática à meia-noite: tira a escolha explícita amanhã / outro dia / largar do encerramento | Hoje · encerramento |
| 1.3 | Sunsama — encerramento pulado. Mesma página de 1.1 (V) | Se o encerramento de ontem não foi feito, o plano começa por ele: "marque o que ficou como feito ou edite antes de seguir". A hora de encerrar vira evento na agenda | Encerramento pulado vira **cartão opcional de 30 s** no topo do plano seguinte | Bloquear o plano até fechar o dia anterior | Hoje · plano, Volta |
| 1.4 | Akiflow — rituais de plano e encerramento. [akiflow.featurebase.app/…/rituals](https://akiflow.featurebase.app/en/help/articles/0805246-rituals) (V) | Plano: resumo de ontem, triagem, adiar o não urgente, encerramento como tarefa na agenda. Encerramento: revisar o feito, "Rate your day", planejar amanhã "se quiser" | Planejar amanhã é opcional no encerramento. O encerramento aparece como bloco no horizonte | "Avalie seu dia": nota diária vira placar. Uma linha de diário basta | Hoje · encerramento |
| 1.5 | Structured — linha do tempo e caixa de entrada. [help.structured.app/en/articles/380546](https://help.structured.app/en/articles/380546) (V) | O app abre na linha do tempo do dia, com duas âncoras padrão ("Rise and Shine" e "Wind Down"). A caixa de entrada guarda tarefas sem hora; arrasta-se para um horário livre | Âncoras de acordar e encerrar como bordas do horizonte, com o céu livre entre elas. Arrastar da lista para uma lacuna | Lista vertical do dia inteiro no desktop; o horizonte horizontal lê mais rápido | Hoje · plano |
| 1.6 | Tiimo — linha do tempo visual. [tiimoapp.com/product](https://www.tiimoapp.com/product) (V, página de marketing) | "Uma linha do tempo visual que dá para seguir"; timer que torna o tempo visível e ajuda nas transições; widgets e Live Activities; "mais de 3.000 cores e ícones" | Ícone + rótulo em cada bloco; o tempo restante como forma, não só número | Milhares de cores: contraria "status nunca só por cor" e o acento único | Hoje · plano, Celular · Hoje |
| 1.7 | Things 3 — Today e This Evening. [culturedcode.com/things/features](https://culturedcode.com/things/features/) (V) | Today é "o lugar para tudo do dia". This Evening separa o que fica para depois "numa lista própria". Eventos da agenda aparecem agrupados no topo do Today | Seção **"À noite"** no Hoje: divide o dia sem fatiar em horas, o que serve bem à vida pessoal | — | Hoje · plano |
| 1.8 | Amie — tarefas na agenda. [amie.so/documentation/features/tasks](https://amie.so/documentation/features/tasks) (V) | Arrasta a tarefa para um horário e redimensiona. "AI Scheduling" encontra lacunas; "30 min review" agenda melhor que "review" | Ler a duração do título ("30 min") como estimativa | A IA posicionar tarefas sozinha; no máximo sugerir, com confirmação | Hoje · plano |
| 1.9 | Notion Calendar (ex-Cron) — lançamento. [notion.com/blog/introducing-notion-calendar](https://www.notion.com/blog/introducing-notion-calendar) (V) | O dia inteiro num lugar; compartilhar disponibilidade; agenda na barra de menu para entrar em reuniões | Um "próximo compromisso" compacto junto do marcador de agora | O peso de recursos de agendamento em equipe | Hoje · plano |
| 1.10 | Fantastical — Openings e Proposals. [flexibits.com/blog/…3-6…](https://flexibits.com/blog/2022/02/fantastical-scheduling-arrives-with-version-3-6-openings-proposals-and-quarters/) (V) | Openings é um link de agendamento que envia só ocupado/livre, sem detalhes dos eventos | A ideia de privacidade: compartilhar só ocupado/livre, se um dia houver compartilhamento | Tratar como vista de tempo livre; não é. Relevância baixa | Hoje · plano |
| 1.11 | Motion — auto-agendamento (contraexemplo). [usemotion.com/help/…](https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/how-auto-scheduling-works-behind-the-scenes) (V) | "O Motion reagenda as tarefas automaticamente… o que pode fazer algumas mudarem várias vezes". Tarefa atrasada vai para o próximo horário livre | Nada | O modelo inteiro. É a evidência, na fonte oficial, para "a IA não reagenda o dia" | Hoje (princípio) |

**Leitura:** Sunsama + Structured + Things cobrem o Hoje. O horizonte do TomorrowPath junta as
âncoras do Structured, o "término previsto × encerrar" do Sunsama e o "À noite" do Things.

---

## 2. Fechamento do mês e importação

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 2.1 | Copilot Money — fila "To Review". [help.copilot.money/…/6045480](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (V) | Mostra "todas as transações importadas que você ainda não marcou como revisadas". "MARK AS REVIEWED" em lote; toca numa para editar | Uma fila "para revisar desde a importação" com contador que vai a zero, dentro do Mês | A fila no painel inicial: no TomorrowPath ela mora no ritual do Mês | Mês · revisão |
| 2.2 | Copilot Money — revisão na web. [help.copilot.money/…/11780342](https://help.copilot.money/en/articles/11780342-copilot-money-for-web) (V) | Indicador de não revisado em toda lista; marcar em lote; setas + "R" para revisar; filtro por estado de revisão | Revisão pelo teclado no PC (setas ou j/k, R, seleção em lote) | O indicador azul como único sinal | Mês · revisão |
| 2.3 | Copilot Money — categorias aprendidas. [help.copilot.money/…/8182433](https://help.copilot.money/en/articles/8182433-copilot-intelligence-for-spending) (V) | Só liga depois de 30 transações revisadas. Aplica a categoria só quando confiante, com selo; quando erra, as "duas melhores apostas" vão para o início da lista | Selo "sugerido pela regra"; as 2 categorias mais prováveis primeiro no seletor; deixar vazio em vez de chutar | Modelo opaco por usuário. No TomorrowPath as regras são legíveis e editáveis | Mês · revisão, Mês · regras |
| 2.4 | Copilot Money — prévia de regra. [copilot.money/dispatch/transaction-category-rules](https://www.copilot.money/dispatch/transaction-category-rules) (V) | "Mostramos todas as transações relacionadas e você confirma", para evitar mudar muitas por engano | "Isso também muda 14 lançamentos" com a lista, antes de aplicar ao passado | Aplicar regra ao passado em silêncio | Mês · regras |
| 2.5 | Monarch — revisão de transações. [monarch.com/blog/transaction-review](https://www.monarch.com/blog/transaction-review) (V) | Estados "needs review" e "reviewed". Regras do tipo se-então podem marcar para revisão (valor acima de X, loja que pede divisão). Sugere notificar só o que as regras não processaram | O princípio do fechamento: **revisar só o que as regras não resolveram**, e regras que forçam revisão ("Mercado Livre sempre revisar", "acima de R$ 500") | Notificação por e-mail ou push | Mês · revisão, Mês · regras |
| 2.6 | Monarch — revisão mais rápida (jun/2024). [monarch.com/blog/quicker-and-easier…](https://www.monarch.com/blog/quicker-and-easier-transaction-review-and-more) (V) | Botões de revisar e ocultar no topo do detalhe; filtro por origem da sincronização; revisão por gesto anunciada para depois | Filtro por **origem** (qual OFX, qual PDF de fatura) para revisar ou desfazer um lote; gesto de revisar no celular | — | Mês · importação, Celular · revisão |
| 2.7 | YNAB — aprovar e casar importados. [support.ynab.com/…approving-and-matching…](https://support.ynab.com/en_us/approving-and-matching-transactions-a-guide-ByYNZaQ1i.md) (V) | Faixa "[n] novas transações para aprovar". No celular, modo cartão: direita aprova, esquerda pula, depois "Revisit Skipped". Casamento automático com mesmo valor e datas a até 10 dias, com opção de desfazer | Modo cartão com "pular" e "revisitar pulados" no celular. Casar lançamento digitado com o importado, com desfazer | — | Mês · revisão, Celular · revisão |
| 2.8 | YNAB — conciliar. [support.ynab.com/…reconciling-accounts…](https://support.ynab.com/en_us/reconciling-accounts-a-guide-BJFE3fHys.md) (V) | Compara o saldo compensado com o saldo do banco: "Looks Good" / "Let's Fix It"; "Create Adjustment & Finish". O conciliado ganha cadeado; da próxima vez só se concilia o que não tem cadeado | Último passo do fechamento: **"O saldo do extrato bate com R$ X?"** Sim / Corrigir. Cadeado no mês fechado | Cadeado verde e cadeado irreversível. Usar ícone neutro e permitir reabrir com registro | Mês · fechado |
| 2.9 | YNAB — importar arquivo. [support.ynab.com/…file-based-import…](https://support.ynab.com/en_us/file-based-import-a-guide-Bkj4Sszyo.md) (V) | Janela de prévia; mapeamento de colunas no CSV; inverter entradas e saídas no OFX; duplicatas puladas; transações importadas e apagadas não podem ser importadas de novo | Prévia antes de gravar | Apagar bloquear a reimportação. "Desfazer importação" no TomorrowPath remove o lote e permite importar de novo | Mês · importação |
| 2.10 | Actual Budget — diálogo de importação. [actualbudget.org/docs/transactions/importing](https://actualbudget.org/docs/transactions/importing) (V) | CSV, QIF, OFX, QFX, CAMT. Na prévia do CSV, a data em destaque é como o Actual a interpretou. Inverter sinal, separar entrada e saída. Deduplicação pelo id do OFX e depois por data/valor/favorecido. Opção "Reimport deleted transactions" | **Data interpretada ao lado do texto bruto** (dd/mm × mm/dd nos CSV brasileiros). Escolha explícita sobre reimportar apagados | Verde como "interpretado certo"; usar ícone + texto | Mês · importação |
| 2.11 | Actual Budget — regras que aprendem. [actualbudget.org/docs/budgeting/rules](https://actualbudget.org/docs/budgeting/rules/) (V) | Categorizar um favorecido cria ou atualiza uma regra. "Disable learning" por favorecido ou geral. Etapas pre/default/post. O editor lista o que casa e oferece aplicar aos existentes. Regras rodam na importação | O modelo mais próximo de "regras que aprendem com a correção": aprendizado visível, editável e desligável. O editor da regra serve de prévia | — | Mês · regras |
| 2.12 | Lunch Money — estado da transação. [support.lunchmoney.app/…/transaction-status](https://support.lunchmoney.app/finances/transactions/transaction-status) (V) | Sincronizado entra "unreviewed"; manual entra "reviewed". Um aviso lateral abre a lista filtrada. "Auto-review on update": editar data, valor, categoria ou favorecido marca como revisado | **Editar conta como revisar.** Aviso "8 para revisar" que filtra a lista | — | Mês · revisão |
| 2.13 | Nubank — fatura aberta e fechada. [blog.nubank.com.br/data-de-vencimento…](https://blog.nubank.com.br/data-de-vencimento-data-fechamento-cartao-de-credito/) (V) | "Fatura aberta (em azul) ou fechada (em vermelho)". "A data de fechamento é sempre 7 dias corridos antes do vencimento". Compra depois do fechamento vai para a fatura seguinte | Ciclo explícito aberta → fechada → paga e a frase "compras depois de 28/10 entram na próxima fatura" | Vermelho para fatura fechada; usar palavra + ícone | Mês · fatura |
| 2.14 | Nubank — antecipar parcelas. [blog.nubank.com.br/antecipar-compras-parceladas…](https://blog.nubank.com.br/antecipar-compras-parceladas-no-cartao-nubank/) (V) | Compra → "Antecipar Parcelas" → quantidade → confirmar desconto. As parcelas são puxadas para a fatura atual; não dá para cancelar | Detalhe da compra parcelada listando **todas as parcelas n/N** nas faturas futuras. É o modelo do agrupamento "3/10" | — | Dinheiro · parcelas futuras |
| 2.15 | Banco Inter — antecipação de parcelas. [blog.inter.co/antecipacao-de-parcelas…](https://blog.inter.co/antecipacao-de-parcelas-cartao-de-credito) (V) | Pedir antes do fechamento, com cerca de 3 dias úteis, para cair na fatura atual. "Uma vez concluído, o pedido… não poderá ser revertido" | Quando a antecipação aparecer no PDF importado, marcar "antecipação" para não parecer compra nova | — | Mês · fatura |

**Não verificado:** "efetivar/confirmar lançamento" do Mobills e do Organizze. As centrais de
ajuda devolveram 403 e a busca não achou página oficial. A síntese (05) cita o Mobills como
origem do "confirmar antes de contar"; isso continua sem fonte primária.

---

## 3. Metas

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 3.1 | Griply — meta e métricas. [griply.app/help/features/goals](https://griply.app/help/features/goals) (V) | A meta "contribui para" uma área ou meta maior; início e prazo opcional; 11 métricas de sucesso. Aviso deles: contar tarefas "mede esforço, não resultado; é o sinal mais fraco" | "Contribui para" obrigatório, para toda meta mostrar por que importa. Marcos com progresso próprio. Métrica de resultado antes de contagem de tarefas | Seletor com 11 métricas na criação; oferecer 3 e esconder o resto | Metas · detalhe |
| 3.2 | Griply — hierarquia. [griply.app/help/get-started/griply-s-hierarchy](https://griply.app/help/get-started/griply-s-hierarchy) (V) | Área → Visão → Meta → Submeta → Tarefa/Hábito; vista "Goal Roadmap" em Gantt | Confirma a hierarquia do TomorrowPath (área → meta → marco → hábito/tarefa) | Gantt para metas pessoais: lê como cronograma de trabalho | Metas · lista |
| 3.3 | Strides — rastreador de alvo com linha de ritmo. [App Store](https://apps.apple.com/us/app/strides-habit-tracker-goals/id672401817) (V); a linha de ritmo (I) | Quatro tipos (hábito, alvo, média, marco). "Quer chegar a um valor numa data? Use o Target". O site descreve "linha de ritmo", mas recusou a conexão | Linha reta de ritmo ideal do início ao alvo, a linha real contra ela e **uma faixa de tolerância**, que o Strides não parece ter | Verde/vermelho como único sinal de adiantado ou atrasado; usar texto ("2 semanas à frente") + posição | Metas · detalhe |
| 3.4 | Duolingo — por que existe o streak. [blog.duolingo.com/how-duolingo-streak-builds-habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit/) (V) | Admitem usar "aversão à perda". Admitem que perder o streak "pode desmotivar" e que o medo de perder afasta quem nem começou. O Streak Freeze vem de pesquisa sobre "folga": 2 congelamentos aumentaram +0,38% os ativos diários | A pesquisa da folga embutida, que sustenta "não falhe duas vezes" e a pausa como estado normal | Aversão à perda como motor, contador que zera, congelamento comprado | Hábitos |
| 3.5 | Duolingo — reparo pago do streak (crítica). [deceptive.design/…duolingo…](https://deceptive.design/articles/when-a-user-uses-duolingo-on-a-series-of-consecutive-days-this-is-called-a-streak-if-users-miss-a-day-they-can-pay-to-repair-it/) (V) | No "hall of shame" de padrões enganosos. Usuário: "não sabia que dava para pagar para continuar o streak quebrado" | Nada | Vender alívio para a ansiedade que o próprio app criou | Hábitos, Volta |
| 3.6 | Apple — anéis de atividade, pausa e metas por dia. [support.apple.com/…apd29b30023c](https://support.apple.com/guide/watch/adjust-your-activity-ring-goals-apd29b30023c/watchos) (V) | "Pause os anéis por até 90 dias sem quebrar a sequência"; metas diferentes por dia da semana | Pausa como ação com nome e duração predefinida; alvo diferente por dia da semana | **Contraexemplo de pressão:** três anéis como veredito diário. A pausa protege a sequência em vez de acabar com ela | Hábitos, Metas · detalhe |
| 3.7 | BGR — crítica aos anéis. [bgr.com/…pausing-my-activity-rings…](https://www.bgr.com/tech/with-watchos-11-pausing-my-activity-rings-wont-make-me-feel-bad-about-myself-anymore/) (V) | "Os anéis, em vez de motivar, te puniam por ficar doente" | — | Evidência de que a pressão do placar diário afasta | Hábitos |
| 3.8 | 9to5Mac — "tudo bem se não fechar". [9to5mac.com/2024/07/16/…](https://9to5mac.com/2024/07/16/close-your-ringsbut-in-watchos-11-its-okay-if-you-dont/) (V) | Antes do watchOS 11, um dia perdido apagava a sequência; a Apple chama a correção de "rest days" | "Dia de descanso" como nome possível para a pausa | — | Hábitos |
| 3.9 | Exist — metas a partir da própria média. [kb.exist.io/article/39…](https://kb.exist.io/article/39-how-does-exist-calculate-goals) (V) | Metas "baseadas na média recente para este dia da semana"; ajustam conforme a vida muda | Alvo comparado consigo mesmo e com o mesmo dia da semana, nunca uma barra absoluta | Uma barra diária para cada atributo: vira parede de barras pela metade | Metas · detalhe, Hábitos |
| 3.10 | Exist — correlações e tom. [exist.io](https://exist.io/) (V) | "As correlações são a parte mais poderosa"; pergunta "o que me deixa mais feliz?"; resumo semanal por e-mail; tom leve ("não podemos te ajudar a largar o emprego") | Achados em linguagem simples e com leveza, dentro da Semana e do Ano | Sugerir causa a partir de correlação sem dizer que é correlação | Semana, Ano |
| 3.11 | Loop Habit Tracker — força e "pular". [github.com/iSoron/uhabits/discussions/689](https://github.com/iSoron/uhabits/discussions/689) (V, FAQ oficial) | Força por suavização exponencial: poucas repetições sobem a nota rápido, e uma pausa curta depois de muito tempo bom é fácil de recuperar. Hábito diário perfeito: 80% em 1 mês, 96% em 2, 99% em 3. Dia pulado ("-") não muda a nota | Força em vez de streak, e **"pular" como estado próprio**, separado de feito e de falha. Na volta, mostrar quão rápido a força se recupera | — | Hábitos, Volta |

**Percurso e ritmo:** nenhum produto mostra o "caminho com marcos" do TomorrowPath. O mais
próximo é o Griply (marcos com gráfico próprio) somado à linha de ritmo do Strides. A faixa de
folga é contribuição nossa, apoiada na pesquisa de folga do Duolingo (3.4).

---

## 4. Semana e Ano

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 4.1 | Todoist — guia da revisão semanal. [todoist.com/productivity-methods/weekly-review](https://www.todoist.com/productivity-methods/weekly-review) (V) | Três fases do GTD: Get Clear / Get Current / Get Creative. Recomenda "pelo menos uma hora" e diz: "o dia não importa; a constância sim" | As três fases com nome e perguntas de reflexão ("o que fiz × o que planejei?") | Uma hora como padrão e tarefas de "zerar a caixa". Os 15–25 min com versão de 5 do TomorrowPath são melhores | Semana |
| 4.2 | Sunsama — Weekly Review 2.0. [roadmap.sunsama.com/changelog/weekly-review-20](https://roadmap.sunsama.com/changelog/weekly-review-20) (V) | Ritual guiado em 3 passos: objetivos (tempo em objetivos × o resto), "body of work" dia a dia, diário ("grandes vitórias, o que roubou seu tempo, o que aprendeu") | A sequência rever → evidência → diário curto. O "feito, dia a dia" como registro, não nota | — | Semana |
| 4.3 | Sunsama — planejamento e revisões guiadas. [sunsama.com/features/guided-planning-and-reviews](https://www.sunsama.com/features/guided-planning-and-reviews) (V) | No fim da semana: revisar → **levar o que ficou** → definir objetivos → "Get back to your life". Descrito como "simples e calmo" | Passo explícito de levar pendências sem punição, e uma saída que manda voltar para a vida | — | Semana, Semana curta |
| 4.4 | Spotify Wrapped 2025 — experiência. [newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/) (V) | Mínimo de 30 músicas de 5 artistas. Cartões clássicos (minutos, top 5, gêneros) e novos (idade de escuta, quiz). Controles de velocidade e de voltar a um momento; cartão para compartilhar | Um fato por cartão, sequência narrativa, controle de ritmo e voltar | Leaderboard de fãs, "quem ouviu mais" na festa, total de minutos como número herói: viram placar | Ano |
| 4.5 | Spotify — como o Wrapped é feito. [newsroom.spotify.com/2025-12-03/how-your-wrapped-is-made](https://newsroom.spotify.com/2025-12-03/how-your-wrapped-is-made/) (V) | Cobre de janeiro a meados de novembro; sessões privadas "merecem ficar com você"; ruído branco é filtrado | Página "como calculamos" e excluir itens da retrospectiva | — | Ano |
| 4.6 | Letterboxd — Year in Review. [letterboxd.com/journal/2024-year-in-review-faq](https://letterboxd.com/journal/2024-year-in-review-faq/) (V) | Duas partes: resumo pessoal e balanço da comunidade. Mínimo de 10 filmes registrados. Explica como preencher datas antes do ano fechar | Aviso antes de dezembro: "prepare o almanaque" (completar livros e jogos), com mínimo de dados. Moldura editorial | O balanço da comunidade (não há comunidade) | Ano |
| 4.7 | Goodreads — Year in Books 2025. [goodreads.com/blog/show/3064…](https://www.goodreads.com/blog/show/3064-get-ready-for-year-in-books-2025) (V) | Mínimo de 3 livros; os números "seguem atualizando até 31 de dezembro"; livros privados ficam de fora | Almanaque vivo e editável até o ano fechar; respeitar o que é privado | — | Ano |
| 4.8 | Strava — Year in Sport. [support.strava.com/…/15402051](https://support.strava.com/en-us/articles/15402051-year-in-sport) (V) e [press.strava.com/…2025](https://press.strava.com/articles/strava-releases-12th-annual-year-in-sport-trend-report-2025) (V) | O resumo pessoal é sazonal e ficou indisponível a partir de 23/01/2026. O comunicado só tem dados agregados. O conteúdo do resumo pessoal é I (página 403) | — | **Retrospectiva que some.** O almanaque fica guardado para sempre | Ano |
| 4.9 | Apple Fotos — Memórias. [support.apple.com/…iphd4f70e68f](https://support.apple.com/guide/iphone/view-your-memories-iphd4f70e68f/ios) e [personalizar](https://support.apple.com/guide/iphone/personalize-your-memory-movies-iph1a5832438/ios) (V) | Memórias giram em torno de "pessoa, animal, lugar, atividade ou evento". Título, duração e fotos editáveis; ocultar pessoas, memórias e datas | **Momentos antes de totais.** Título editável, remover itens, esconder datas difíceis | — | Ano |
| 4.10 | Stylist — ansiedade do Wrapped. [stylist.co.uk/…spotify-wrapped-anxiety/735697](https://www.stylist.co.uk/health/mental-health/spotify-wrapped-anxiety/735697) (V) | "Pressão para compartilhar"; um app "resumir o tom da sua vida"; "sensação de perder o controle" | — | Evidência contra a retrospectiva feita para compartilhar e comparar | Ano |

**O que torna uma retrospectiva memorável sem virar placar** (síntese das fontes acima):

| Faz | Exemplo | Não faz | Exemplo |
|---|---|---|---|
| Momentos e pessoas antes de totais | Apple Memórias | Ranking contra outras pessoas | Wrapped (leaderboard, festa) |
| Um fato por cartão, em ordem de história | Wrapped | Total como número herói | Wrapped (minutos) |
| Moldura editorial | Letterboxd Journal | Desaparecer depois de janeiro | Strava |
| Editável até fechar, com exclusões privadas | Goodreads, Spotify | Empurrar para compartilhar | crítica da Stylist |
| "Como calculamos" | Spotify | Correlação vendida como causa | cuidado com o Exist |

Para o almanaque do TomorrowPath: números grandes em Newsreader só onde contam uma história
("o mês em que mais li"), nunca como placar; o dinheiro aparece como mudança de hábito, não
como nota.

---

## 5. Celular

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 5.1 | Todoist — Quick Add com datas em linguagem natural. [todoist.com/help/…introduction-to-dates-and-time](https://www.todoist.com/help/articles/introduction-to-dates-and-time-q7VobO) (V) | "Reconhece a data, destaca e adiciona ao salvar". Se reconheceu errado, "toque na palavra para tirar o destaque"; dá para desligar | Data e duração **destacadas no texto e desfeitas com um toque**. Frases em pt-BR: "amanhã 9h", "sex", "em 5 dias", "20 min" | Interpretar sem mostrar o que entendeu | Celular · captura |
| 5.2 | Things — Quick Entry com Autofill (Mac). [culturedcode.com/things/support/articles/2249437](https://culturedcode.com/things/support/articles/2249437/) (V) | Atalho global ligado por padrão; Autofill puxa o link da página ou do arquivo aberto para as notas | No PC, atalho global de captura. No celular, o Web Share Target da PWA traz um link ou texto compartilhado para a captura (I: ideia nossa) | — | Celular · captura, Hoje |
| 5.3 | Loop Habit Tracker — widgets e força. [github.com/iSoron/uhabits](https://github.com/iSoron/uhabits) (V) | Widgets para marcar sem abrir o app; horários flexíveis (3×/semana); força em vez de streak; sem conta nem internet | Força que decai em vez de zerar; local-first como o TomorrowPath | Grades coloridas que dependem só do tom | Celular · hábito |
| 5.4 | Streaks — widgets (resenha). [macstories.net/reviews/streaks-6…](https://www.macstories.net/reviews/streaks-6-brings-habit-tracking-to-your-home-screen-with-extensively-customizable-widgets/) (V, resenha de terceiro) | Na época os widgets do iOS não aceitavam toque para marcar; abrem o app. Até 4 tarefas por widget | O anel de progresso para olhar rápido | A moldura de streak. PWA não tem widget: **marcar hábito precisa ser a primeira tela** ao abrir | Celular · hábito |
| 5.5 | Copilot Money — "To Review" no celular e início rápido. [help.copilot.money/…/6045480](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) e [quick start](https://help.copilot.money/en/articles/11157550-quick-start-guide) (V) | Confere e toca "MARK AS REVIEWED" para o lote; toca numa para editar. Sugestões só depois de 30 revisadas | Confirmar o lote e corrigir só as exceções, na rua | — | Celular · revisão |
| 5.6 | Copilot Money — cores dos pontos. [help.copilot.money/…/9834380](https://help.copilot.money/en/articles/9834380-transaction-dot-color-guide) (V) | Cinza = dica; azul = precisa revisar; vermelho = divisão não fecha | — | **Antipadrão:** estado por cor de ponto. Usar ícone + rótulo | Celular · revisão |
| 5.7 | YNAB — modo cartão. Ver 2.7 (V) | Direita aprova, esquerda pula, "revisitar pulados" no fim | Revisão de lançamentos com polegar, com "pular" sem culpa | Gesto como única forma; manter botões de 44 px | Celular · revisão |
| 5.8 | Twitter Lite — PWA. [web.dev/case-studies/twitter](https://web.dev/case-studies/twitter) (V) | +65% de páginas por sessão, +75% de Tweets, −20% de rejeição; 600 KB contra 23,5 MB do app Android; offline em etapas (página offline → arquivos → app shell) | **Offline em etapas**, app shell primeiro, e um modo "economia de dados" | — | Celular · PWA |
| 5.9 | web.dev — design de PWA. [web.dev/learn/pwa/app-design](https://web.dev/learn/pwa/app-design) (V) | Em modo standalone não há botão voltar do navegador: detectar `display-mode` e pôr um voltar próprio. `viewport-fit=cover` com `env(safe-area-inset-*)`; `overscroll-behavior-y: contain`; `<title>` por rota | Tudo, como checklist da PWA de 390 px | — | Celular · PWA |

**Sem fonte oficial encontrada:** estudo de caso da PWA da Starbucks e do Squoosh. A Things
Quick Entry documentada é só do Mac.

---

## 6. Estados vazios, primeiro uso e volta após ausência

| # | Referência (fonte, status) | Bom ou ruim | O que a fonte mostra | Copiar ou evitar | Tela |
|---|---|---|---|---|---|
| 6.1 | NN/g — estados vazios (Kate Kaplan, 2021). [nngroup.com/articles/empty-state-interface-design](https://www.nngroup.com/articles/empty-state-interface-design/) (V) | Bom (regra) | Estados vazios devem informar o estado do sistema, ensinar e dar caminho direto. Dica no contexto funciona melhor que tutorial forçado. Mostrar "nenhum registro" enquanto carrega é "particularmente nocivo" | Copiar: toda tela vazia tem **uma frase do porquê + uma ação**. Nunca "vazio" enquanto o banco local ainda carrega | Vazio (todas) |
| 6.2 | Things 3 — listas Today, Upcoming e Someday. [culturedcode.com/things/support/articles/4001304](https://culturedcode.com/things/support/articles/4001304/) (V) | Bom | Today "funciona melhor com só o que você vai fazer hoje"; Upcoming é "um empurrão gentil de compromisso"; Someday é "sem plano ainda" | Copiar o tom calmo e uma lista "algum dia" sem culpa. O texto do Today vazio não está documentado em página pública | Hoje, Vazio |
| 6.3 | YNAB — Plan Reset e Fresh Start. [support.ynab.com/…plan-resets-and-fresh-starts](https://support.ynab.com/en_us/plan-resets-and-fresh-starts-HkXYR_c0q) (V) | Bom | Abre com "Se você ficou longe do YNAB ou está sobrecarregado…". Três níveis: reiniciar o plano mantendo o histórico, recomeçar arquivando o histórico (que dá para consultar sempre) e plano novo | Copiar: **volta graduada em que nada se perde** | Volta |
| 6.4 | YNAB — "Get back on track". [ynab.com/blog/get-back-on-track](https://www.ynab.com/blog/get-back-on-track) (V) | Bom | "Ficar para trás acontece com os melhores… Não há vergonha nisso." O plano antigo é arquivado com a data de hoje: "literalmente nada a perder" | Copiar o tom quase literal, em pt-BR | Volta |
| 6.5 | Superhuman — onboarding (First Round). [review.firstround.com/superhuman-onboarding-playbook](https://review.firstround.com/superhuman-onboarding-playbook/) (V) | Misto | Onboarding "opinativo, interruptivo e interativo"; etapas obrigatórias levaram a conclusão de 30% para mais de 98%. "Get Me To Zero": escolher uma data e dar como feito tudo antes dela; 57% aceitam | Copiar um primeiro caminho opinativo e o **"arquivar tudo antes de dd/mm e começar de hoje"** para a volta. Evitar etapas obrigatórias que bloqueiam | Primeiro uso, Volta |
| 6.6 | Monarch — guia de primeiros passos. [help.monarch.com/…/360048393272](https://help.monarch.com/hc/en-us/articles/360048393272-Getting-Started-Guide) (I, 403) | Misto | Checklist que dá para seguir ou pular; conectar contas antes de categorizar | Copiar o checklist pulável. Evitar exigir conexão bancária antes de mostrar valor: no TomorrowPath o primeiro passo é soltar um arquivo | Primeiro uso |
| 6.7 | Duolingo — "esses lembretes não estão funcionando" (crítica). [debugger.medium.com/duolingo-needs-to-chill…](https://debugger.medium.com/duolingo-needs-to-chill-8f1832745ca0) (I, 403; citação do resumo de busca) | Ruim | O autor chama a última notificação de passivo-agressiva e diz que ela causou culpa | Evitar mascote que culpa e lembrete que escala. Na volta, nada sobre "quanto tempo você sumiu" além de fatos neutros | Volta |
| 6.8 | Loop — dia pulado e recuperação. Ver 3.11 (V) | Bom | Pulado não muda a força; a força volta rápido | Copiar na volta: "sua caminhada está em 64%; duas semanas a recuperam" | Volta, Hábitos |
| 6.9 | Sunsama — encerramento pulado. Ver 1.3 (V) | Bom | O dia anterior aberto vira o primeiro passo do plano | Copiar como cartão opcional, nunca como bloqueio | Volta, Hoje |
| 6.10 | Duolingo — reparo pago. Ver 3.5 (V) | Ruim | Pagar para recuperar a sequência | Evitar: a volta nunca cobra nada | Volta |

**Primeiro uso proposto, a partir destas fontes:** abrir no Hoje com o horizonte vazio e uma
frase ("Conecte a agenda ou anote a primeira tarefa"); o Mês vazio pede um arquivo (OFX, CSV ou
PDF da fatura) e mostra a prévia antes de gravar; nenhuma conexão obrigatória.

**Volta proposta:** depois de 3 dias ou mais sem abrir, o Hoje mostra um cartão "Quer começar de
hoje?" com três saídas: revisar o que ficou (lista curta), arquivar tudo antes de hoje (no
estilo do Get Me To Zero, sem perder nada) ou só seguir. Os hábitos mostram a força e quanto
falta para recuperá-la, nunca os dias perdidos.

---

## 7. Dados e gráficos de finanças pessoais

| # | Referência (fonte, status) | O que a fonte mostra | Copiar | Evitar | Tela |
|---|---|---|---|---|---|
| 7.1 | Copilot — gráfico de ritmo do mês. [help.copilot.money/…/6045480](https://help.copilot.money/en/articles/6045480-dashboard-tab-overview) (V) | Linha pontilhada do "ritmo ideal para ficar dentro do orçamento" contra a linha do gasto real. Recorrências esperadas no mês não entram | Linha de ritmo ideal × gasto acumulado, **dentro da folha do Mês** | O "Free to Spend" como manchete de painel | Dinheiro · limites, Mês |
| 7.2 | Copilot — barras de categoria. [help.copilot.money/…/9504513](https://help.copilot.money/en/articles/9504513-categories-tab-overview) (V) | Verde no ritmo, amarelo a laranja tendendo a passar, vermelho passou. **Barras contornadas** mostram o gasto esperado de recorrências. Meses passados mostram só dentro ou acima | Segmento contornado ou hachurado para o **comprometido** (parcelas + recorrentes) dentro de cada limite | A escala verde → vermelho; usar marca de ritmo + texto ("no ritmo", "acima do ritmo") | Dinheiro · limites |
| 7.3 | Copilot — fluxo de caixa. [help.copilot.money/…/9682232](https://help.copilot.money/en/articles/9682232-cash-flow-tab-overview) (V) | Entradas, saídas e líquido; saídas empilhadas por categoria; linha pontilhada do período anterior; "só olha o que aconteceu até hoje" | O período anterior como linha fantasma pontilhada | Mais de 6 categorias empilhadas: ilegível em 390 px | Dinheiro · fluxo |
| 7.4 | Monarch — Sankey do fluxo (set/2023). [monarch.com/blog/visualize-your-cash-flow…](https://www.monarch.com/blog/visualize-your-cash-flow-like-never-before) (V) | Diagrama interativo de entradas → saídas no mês; compartilhável com os valores escondidos | Sankey do mês no desktop, no resumo do mês fechado, com "esconder valores" | Sankey no celular; lá, lista ordenada | Mês · fechado, Dinheiro · fluxo |
| 7.5 | Monarch — calendário de recorrências. [monarch.com/blog/track-recurring-bills-and-subscriptions](https://www.monarch.com/blog/track-recurring-bills-and-subscriptions) (V) | Calendário do mês com os próximos recorrentes e lista agrupada; pago ganha check verde; aviso 3 dias antes | **Calendário de vencimentos** (contas recorrentes + vencimento da fatura) | Check verde; usar ✓ + "pago" | Dinheiro · parcelas futuras, Hoje (próximo vencimento) |
| 7.6 | Lunch Money — calendário. [lunchmoney.app/features/calendar](https://lunchmoney.app/features/calendar/) (I, 403) | Vista de mês ou de duas semanas; liga e desliga pendentes e recorrentes; clicar no dia abre a tabela daquele dia | Dia → lista: o "calendário de gastos" útil é o detalhe por dia, não só células coloridas | Calor por cor sem número | Dinheiro · fluxo |
| 7.7 | YNAB — Reflect / Spending Breakdown. [ynab.com/blog/reflect-on-your-spending](https://www.ynab.com/blog/reflect-on-your-spending) e [support.ynab.com/…reflect-in-ynab](https://support.ynab.com/en_us/reflect-in-ynab-B1GJsrWkj.md) (V) | "Visão ordenada das principais categorias" com % do total; tendências; entradas × saídas de 6 meses no celular | **Lista ordenada com %** como vista padrão de categorias: funciona em 390 px e dispensa pizza | — | Mês · fechado |
| 7.8 | YNAB — cores das metas. [support.ynab.com/…colors-and-icons…](https://support.ynab.com/en_us/colors-and-icons-in-your-plan-HJQv_XHko.md) (I, resultado de busca) | Amarelo falta, verde em dia, cinza zerado | — | Outro esquema de estado só por cor | Dinheiro · limites |
| 7.9 | Actual — relatórios. [actualbudget.org/docs/tour/reports](https://actualbudget.org/docs/tour/reports) (I, resultado de busca) | Fluxo de caixa das contas do orçamento; relatórios personalizados em gráfico ou tabela, com média de 6 meses | "Média de 6 meses" como linha de referência nas barras de categoria | — | Dinheiro · limites |

**Quem faz bem o quê:** ritmo dentro do mês, Copilot (7.1, 7.2); fluxo do mês num desenho só,
Monarch Sankey (7.4); categorias legíveis no celular, YNAB Reflect (7.7); calendário com
detalhe por dia, Lunch Money (7.6) e Monarch (7.5). **Parcelas futuras: ninguém.** O Copilot
deixa o futuro fora do fluxo de caixa (7.3), e pedidos de previsão aparecem no quadro de
sugestões dele ([feedback.copilot.money/…cash-flow-graph](https://feedback.copilot.money/feature-requests/p/income-vs-expenses-cash-flow-graph), I). Proposta para o TomorrowPath: barras das
próximas faturas até março, cada uma dividida em "parcelas já compromissadas" (R$ 2.940,00 no
exemplo) e "o resto", com o detalhe n/N de cada compra (modelo do Nubank, 2.14).

---

## Reclamações de usuários que reforçam as escolhas

| Tema | Evidência | Status |
|---|---|---|
| Revisar tudo cansa | Monarch no Trustpilot: "gastando mais tempo no Monarch em vez de ele me POUPAR tempo" ([checkthat.ai/brands/monarch/reviews](https://checkthat.ai/brands/monarch/reviews), agregador) | I (anedótico) |
| Sincronização quebra | Monarch: "perde a conexão várias vezes por dia" (mesma fonte) | I |
| Revisão difícil de achar no celular | Lunch Money: pedido de "botão rápido para ver os não revisados", entregue na v1.1.1 em abr/2025 ([feedback.lunchmoney.app/…unreviewed-transactions](https://feedback.lunchmoney.app/mobile-app/p/mobile-app-quick-access-to-unreviewed-transactions)) | V |
| IA que reagenda | Motion admite que as tarefas "mudam várias vezes" (1.11) | V |
| Rolagem rígida no Sunsama | Pedidos no roadmap para escolher o que rola e quando ([roadmap.sunsama.com/…rollover](https://roadmap.sunsama.com/improvements/p/allow-user-to-choose-if-partially-completed-recurring-tasks-rollover)) | I (não aberto) |
| Pressão dos anéis | BGR (3.7) e 9to5Mac (3.8) | V |
| Ansiedade do streak | Duolingo admite (3.4); deceptive.design (3.5) | V |
| Wrapped como placar | Stylist (4.10) | V |

---

## Top 15 padrões a adotar

Prioridade: **Alta** = entra nas telas do MVP desde a primeira versão; **Média** = MVP, mas
pode vir depois do básico; **V1** = depois do MVP. Entre parênteses, o item do brief de
produto.

| # | Padrão | De onde vem | Tela do TomorrowPath | Prioridade |
|---|---|---|---|---|
| 1 | Revisar só o que as regras não resolveram; regra pode forçar revisão; editar conta como revisar | Monarch (2.5), Lunch Money (2.12) | Mês · revisão | Alta (F-17) |
| 2 | Corrigir a categoria cria uma regra visível, desligável por favorecido, com prévia "isso também muda N lançamentos" | Actual (2.11), Copilot (2.4) | Mês · regras | Alta (F-16) |
| 3 | Prévia da importação com a data interpretada ao lado do texto bruto; desfazer o lote permite reimportar | Actual (2.10); YNAB (2.9) como contraexemplo | Mês · importação | Alta (F-11 a F-13, F-19) |
| 4 | Fila de revisão: confirmar em lote e corrigir exceções; teclado no PC (setas, R), cartões com "pular" e "revisitar pulados" no celular | Copilot web (2.2), YNAB (2.7) | Mês · revisão, Celular · revisão | Alta (F-17, F-04) |
| 5 | Conferência final "o saldo do extrato bate?" e cadeado neutro no mês fechado, reabrível com registro | YNAB (2.8) | Mês · fechado | Alta (F-17) |
| 6 | Ciclo da fatura aberta → fechada → paga, "compras depois de dd/mm vão para a próxima", e o detalhe com todas as parcelas n/N | Nubank (2.13, 2.14), Inter (2.15) | Mês · fatura, Dinheiro · parcelas futuras | Alta (F-14, F-18) |
| 7 | Barra de limite com a parte comprometida contornada e marca de ritmo com texto | Copilot (7.1, 7.2) | Dinheiro · limites | Média (F-18) |
| 8 | Capacidade como "término previsto × hora de encerrar" no horizonte, com duas saídas para o excesso | Sunsama (1.1) | Hoje · plano | Alta (F-22) |
| 9 | Âncoras de acordar e encerrar como bordas do horizonte; arrastar tarefa para uma lacuna; seção "À noite" | Structured (1.5), Things (1.7) | Hoje · plano | Média (F-22) |
| 10 | Captura com data e duração em linguagem natural, destacadas e desfeitas com um toque | Todoist (5.1), Amie (1.8) | Celular · captura, atalho no PC | Alta (F-21, F-04) |
| 11 | Força do hábito, "pular" como estado próprio e pausa com nome e duração | Loop (3.11), Apple (3.6) | Hábitos, Celular · hábito | Alta (F-23) |
| 12 | Linha de ritmo ideal com faixa de tolerância e texto ("2 semanas à frente"), alvo relativo ao próprio histórico | Strides (3.3), Exist (3.9) | Metas · detalhe | Alta (F-32) |
| 13 | Semana em 3 fases com passo de "levar o que ficou" e saída "volte para a vida" | Sunsama (4.2, 4.3), Todoist/GTD (4.1) | Semana, Semana curta | Alta (F-24) |
| 14 | Volta sem dívida: encerramento pulado vira cartão opcional; depois de dias fora, "começar de hoje" arquivando sem perder | Sunsama (1.3), YNAB (6.3, 6.4), Superhuman (6.5) | Hoje · plano, Volta | Alta (F-22) |
| 15 | Almanaque: um fato por cartão, momentos antes de totais, editável até 31/12, "como calculamos", guardado para sempre | Wrapped (4.4, 4.5), Apple Memórias (4.9), Goodreads (4.7) | Ano | V1 (F-43) |

**Também vale, fora do top 15:** estado vazio com motivo + ação (NN/g, 6.1), que é regra para
toda tela e não um padrão de uma tela só; checklist de PWA do web.dev (5.9) e offline em etapas
(5.8); Sankey com "esconder valores" no mês fechado (7.4, V1); lista ordenada com % de
categorias (7.7); calendário de vencimentos (7.5); aviso "prepare o almanaque" em novembro
(4.6); selo "sugerido pela regra" e as 2 categorias mais prováveis primeiro (2.3); filtro por
origem do lote (2.6).

## Não copiar

| O quê | De onde | Por quê |
|---|---|---|
| IA que reagenda o dia ou posiciona tarefas sozinha | Motion (1.11), Amie AI Scheduling (1.8) | Fora do escopo do produto; a própria Motion admite que as tarefas mudam várias vezes |
| Rolagem silenciosa à meia-noite e contador de dias rolados | Sunsama (1.2) | Tira a escolha explícita do encerramento; o contador vira culpa |
| Nota do dia ("Rate your day") | Akiflow (1.4) | Nota diária é placar; uma linha de diário opcional basta |
| Estado só por cor (pontos, barras verde → vermelho, fatura vermelha, check verde, data verde) | Copilot (5.6, 7.2), YNAB (7.8), Nubank (2.13), Monarch (7.5), Actual (2.10) | Regra da família: status sempre com texto e ícone; verde e vermelho não falam de dinheiro |
| Streak que zera, congelamento ou reparo pago | Duolingo (3.4, 3.5) | Aversão à perda como motor; listado como padrão enganoso |
| Anéis como veredito diário | Apple (3.6–3.8) | Pressão documentada ("punia por ficar doente") |
| Notificação que culpa ou escala | Duolingo (6.7) | Contraria "sem culpa"; a volta é gentil |
| Ranking, "quem ouviu mais", total como herói | Spotify Wrapped (4.4), Stylist (4.10) | Transforma memória em placar e em pressão para compartilhar |
| Retrospectiva que some | Strava (4.8) | O almanaque é memória; fica guardado |
| Painel com manchete de KPI ("Free to Spend") | Copilot (7.1) | Regra-mãe: um lugar, não um painel |
| Apagar uma importação bloquear a reimportação | YNAB (2.9) | Desfazer importação precisa ser de verdade (F-19) |
| Conexão bancária obrigatória antes de qualquer valor | Monarch (6.6) | Local-first; o primeiro passo é um arquivo |
| Seletor com 11 métricas e Gantt de metas | Griply (3.1, 3.2) | Configuração demais é a causa nº 1 de abandono (síntese 05) |
| Milhares de cores | Tiimo (1.6) | Um acento só; ícone + rótulo identificam |
| Sankey e pilhas com muitas categorias no celular | Monarch (7.4), Copilot (7.3) | Ilegível em 390 px; usar lista ordenada |
| Etapas obrigatórias que bloqueiam o onboarding | Superhuman (6.5) | O app é pessoal e calmo; o caminho é sugerido, não imposto |
| Categorização por modelo opaco | Copilot Intelligence (2.3) | Regras do TomorrowPath são legíveis, editáveis e desligáveis |
| Uma hora de revisão semanal como padrão | Todoist/GTD (4.1) | O alvo é 15–25 min, com versão de 5 |

## Lacunas e o que ficou sem verificar

- **Mobills e Organizze** ("efetivar/confirmar lançamento"): centrais de ajuda bloqueadas; sem
  fonte primária. Vale abrir os apps à mão antes de citar.
- **Strides**: o site recusou todas as conexões; a linha de ritmo vem de resumo de busca.
- **Things 3**: o texto e a ilustração do Today vazio não estão em página pública.
- **Duolingo Weekend Amulet**: sem página oficial.
- **Starbucks PWA e Squoosh**: sem estudo de caso oficial encontrado.
- **Sunsama**: o artigo do blog sobre o ritual de encerramento devolve 404; usei a ajuda do
  planejamento diário.
- **Monarch (central de ajuda), Lunch Money (calendário) e Actual (relatórios)**: 403 ou só
  resumo de busca; marcados como I.
- **Não pesquisados por tempo:** a volta no Headspace e no Calm e o onboarding do Copilot.
