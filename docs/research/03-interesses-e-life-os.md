# 03 — Interesses (mídia e hobbies), painéis de vida e apps "tudo em um"

Pesquisa R3 da fase de ideação do Tomorrow Path. Acesso a todas as fontes em **2026-10-24**.

## 1. Resumo

1. Os rastreadores de mídia são bons justamente por serem especializados. Os que valem copiar unem quatro coisas: um modelo de status simples, um diário datado, progresso numa unidade que faz sentido para aquela mídia e um "ano em revisão".
2. As APIs dos grandes estão fechando: Goodreads (sem chaves novas desde 2020), Letterboxd (só sob pedido, e não para projetos pessoais), Trakt (criar app virou VIP em 2026) e StoryGraph (nunca teve). O TV Time **saiu do ar em 15/07/2026**. Para um app pessoal, a via que funciona é **importar um arquivo exportado** (CSV ou ZIP), e não sincronizar por API.
3. Os painéis de vida dão insight quando há muitos dados automáticos e uma pergunta concreta. As correlações precisam de 2 a 3 semanas de dados e mesmo assim geram muito ruído. O que as pessoas usam de fato é o registro rápido (Daylio, em "dois passos") e a retrospectiva visual (Year in Pixels).
4. Os "Life OS" falham por quatro motivos: configuração demais, manutenção que vira o próprio trabalho, coleta sem uso e dados presos ou perdidos quando o serviço fecha (Pocket, Omnivore, TV Time). Os que se sustentam têm uma ação diária curta, puxam dados de outros apps e guardam dados exportáveis.
5. Uma meta de interesse funciona quando: tem unidade honesta (horas ou páginas, e não "nº de livros"); usa lista finita com % para coisas como "os filmes do Kurosawa"; tem ritmo com folga ("2 por semana", com descanso); permite abandonar sem punição; e dá mais peso à retrospectiva do que à cobrança.
6. **Recomendação:** o Tomorrow Path é um **hub**, não uma suíte. Livros e jogos ficam nos apps irmãos, e o Tomorrow Path só lê o resumo deles. Nativos no MVP: **listas finitas com progresso** (filmes, séries, cursos), **hobbies como hábitos com sessões** e **metas de interesse com folga**. Last.fm e importação de Letterboxd/Trakt ficam para depois. Ficam de fora: recursos sociais, motor de correlações, saúde/fitness e gamificação com moedas.

**Legenda de verificação:** **V** = li na fonte. **V\*** = o texto da página oficial apareceu citado num resultado de busca, mas a página não abriu para mim. **I** = inferido por mim ou visto só em fonte secundária. Os códigos entre colchetes (ex.: [M14]) apontam para a seção 9.

## 2. Rastreadores de mídia

### 2.1 Livros

| Produto | O que acompanha | API pública e condições | Importação / exportação | Social | Ano em revisão | O que vale copiar |
|---|---|---|---|---|---|---|
| **Goodreads** | Estantes quero ler / lendo / lido; progresso por página ou % (V\* [M2]) | Fechada: não emite chaves novas desde 08/12/2020 (V [M1]); chaves sem uso por 30 dias foram desativadas, e os termos proíbem guardar os dados (V [M6]) | CSV pelo desktop, não pelo app (V\* [M3]); esse CSV virou o formato de fato de importação para StoryGraph, Fable e Hardcover (I) | Reviews, grupos, amigos (I) | "Year in Books" e Reading Challenge anual (V\* [M4]) | Meta anual que se atualiza sozinha ao marcar "lido". Também é exemplo do que **não** fazer: contar livros (ver §6) |
| **The StoryGraph** | Livros, diário de leitura, DNF com páginas lidas (V\* [M7]) | **Não tem**: o item "An API" está no roadmap desde 03/2021, como "Long-term" (V\* [M8]) | Importa o CSV do Goodreads, o que pode levar até 24 h (V\* [M9]); não confirmei exportação (I) | Buddy reads com comentários travados até o leitor chegar ao trecho; desafios (V\* [M7]) | Estatísticas com gráficos de humor e ritmo (V\* [M7]) | Tags de **humor e ritmo** como filtro e estatística; metas em livros, **páginas ou horas**, várias ao mesmo tempo (V [F20]). Plus custa US$ 4,99/mês (V\* [M10]) |
| **Literal** | Estantes, progresso (páginas/%/minutos), destaques, metas (I [M11]) | GraphQL; login por e-mail e senha devolve um token válido por 6 meses (V\* [M12]) | Importa de outras plataformas; exportação não confirmada (I [M13]) | Clubes, destaques compartilhados (I [M13]) | Não verificado | API pessoal que inclui **destaques** (trechos marcados) |
| **Hardcover** | Quero ler / lendo / lido / DNF; edição exata; nota em meia estrela (I [M11]) | GraphQL com token pessoal; 60 req/min, timeout de 30 s, token vale 1 ano, só para uso no backend (V\* [M14]) | Importa do Goodreads (I [M16]); exportação não confirmada | Seguir leitores, reviews (I [M11]) | Metas anuais por nº de livros, páginas ou formato (I [M15]) | A API aberta mais usável hoje para livros; metas em **unidades diferentes** |
| **Fable** | Livros e TV; listas, streaks, meta anual (I [M17]) | Não encontrei | Importa CSV e listas do Goodreads (V [M18]); sem exportação oficial (I [M19]) | Clubes com marcos e salas por capítulo sem spoiler (V [M18]) | "Reading Wraps" mensais e anuais (I [M17]) | **Streak editável** depois do fato ("How do I edit a past streak?") (V [M18]) |

### 2.2 Jogos

| Produto | O que acompanha | API pública e condições | Importação / exportação | Social | Ano em revisão | O que vale copiar |
|---|---|---|---|---|---|---|
| **Backloggd** | Played / Playing / Backlog / Wishlist; cada playthrough é um log com nota, review, plataforma e diário (V [M20]); "Played" se divide em Completed / Retired / Shelved / Abandoned (V\* [M21]) | Não tem API própria (I); os dados vêm do IGDB (V [M20]) | Sem importação Steam e sem exportação oficial (V\* [M22]) | Seguir, comentários, listas (V [M20]) | Não encontrei (I) | **Um log por playthrough** sob um único status. Patreon de US$ 3/mês (V [M20]) |
| **Grouvee** | Estantes, linha do tempo (I [M23]) | Não encontrei | Importação Steam, exportação CSV (I [M23]); o site deu 403 | Reviews, amigos (I) | Não verificado | Visão de **linha do tempo** da coleção (I) |
| **HowLongToBeat** | Tempos médios: Main / Main+Extras / Completionist; listas de status e tempo próprio (V\* [M24], [M22]) | Sem API oficial; acesso licenciado via TollBit, sob pedido (V\* [M25]) | Importação Steam (V\* [M22]) | Pouco | Não verificado | **Medir o backlog em horas.** Jogos obscuros podem ter só 4 ou 5 envios (V\* [M24]) |
| **Infinite Backlog** | Coleção, estatísticas, conquistas (V\* [M22]) | Não confirmada (I) | Sincroniza Steam/PS/Xbox/GOG, mas descrito como "finicky" (instável) (V\* [M22]); CSV (I [M23]) | Pouco | Estatísticas (V\* [M22]) | Importação automática de várias lojas. O Gaming Room já registra que a falta de triagem pós-importação é motivo de abandono desse tipo de app |

### 2.3 Filmes e séries

| Produto | O que acompanha | API pública e condições | Importação / exportação | Social | Ano em revisão | O que vale copiar |
|---|---|---|---|---|---|---|
| **Letterboxd** | Filmes como **diário**: data assistida, flag de revisão, tags, review (V [M26]) | Só sob pedido e sem garantia de resposta. Hoje **não** concede para análise de dados, visualização, recomendação, uso com LLM nem projeto pessoal (V\* [M27]) | Importa CSV Letterboxd/IMDb; exporta tudo pelas configurações (V [M26]) | Reviews, listas, seguir (I) | Estatísticas anuais e totais, no Pro (~US$ 19/ano) (I [M28]) | **Diário com data e flag de revisão**, separado do conjunto "já vi" |
| **Trakt** | Filmes e séries até o episódio; scrobble via Plex/Kodi (I [M47]) | Criar app de API virou **recurso VIP em meados de 2026**; apps de contas grátis foram removidos e chaves antigas seguem valendo (V [M29]) | Importador de TV Time (V\* [M32]); CSV do IMDb (I) | Listas, comentários | Year in Review / Month in Review **só VIP** (V\* [M31]) | **Scrobble**: o player registra o progresso sozinho. Conta grátis limitada a 2 listas de 100 itens desde 02/2025 (V\* [M30]) |
| **Serializd** | Séries e revisões, como diário de TV (V [M33]) | Não encontrei | Importa de TV Time e Trakt (V [M33]) | Reviews, notas, listas (V [M33]) | Não menciona (V [M33]) | O "Letterboxd de séries", grátis (V [M33]) |
| **TV Time** | — | — | — | — | — | **Saiu das lojas em 15/07/2026**: a Whip Media trocou o foco para IA. Antes disso houve uma ferramenta de exportação GDPR, e o sucessor "Bingers" aceita essa exportação (V [M34]). Lição: exportação controlada pelo usuário é o que salva os dados |
| **Simkl** | Séries, anime, filmes; scrobble de Netflix/Crunchyroll/Plex/Jellyfin (I [M35]) | Existe (docs na Apiary), mas não consegui ler os termos (I) | Importa Trakt/IMDb/MAL/TV Time (I [M35]); exporta CSV/JSON, talvez pago (I [M36]) | Listas | Não verificado | Rastreio passivo por extensão de navegador |

### 2.4 Multimídia e self-hosted

| Produto | O que acompanha | API pública e condições | Importação / exportação | Social | Ano em revisão | O que vale copiar |
|---|---|---|---|---|---|---|
| **Ryot** | Filmes, séries, anime, mangá, livros, audiolivros, podcasts, música, jogos **e fitness** (treinos, medidas) (V [M37]) | GraphQL (V [M37]) | Importa Goodreads, Trakt, MAL, Audiobookshelf; integra Jellyfin/Plex/Kodi (V [M37]) | Compartilhamento de perfil no Pro (V [M37]) | Não verificado | O caso mais próximo de um "modelo único de vida". GPL-3.0 com edição Pro |
| **Yamtrack** | Filmes, séries, anime, mangá, jogos, livros, quadrinhos, jogos de tabuleiro, itens custom; campos nota / status / progresso / repetições / início e fim / notas (V [M38]) | Não descrita (V [M38]) | Importa Trakt, Simkl, MAL, AniList, CSV; exporta CSV reimportável (V [M38]) | Não | Não verificado | **Contador de repetições + datas de início e fim** em todo item; feed **.ics** de lançamentos (V [M38]) |
| **MediaTracker** | Filmes, séries, jogos, livros, audiolivros; watchlist, calendário (V [M39]) | REST documentada (V [M39]) | Importa Trakt e Goodreads (V [M39]) | Multiusuário | Não verificado | Calendário de lançamentos ligado à watchlist. MIT |
| **Sequel** (iOS) | Séries, filmes, livros, jogos, audiolivros; fila "Watch Next" (V [M40]) | Não tem (I) | Importa TV Time, Letterboxd, IMDb, Simkl, Goodreads; exporta desde a 2.9 (V [M40]) | Não | Não menciona (V [M40]) | **Uma busca para adicionar qualquer mídia** + fila do próximo. Só em inglês (V [M40]); Sequel+ US$ 19,99/ano (V\* [M41]) |

### 2.5 Música

| Produto | O que acompanha | API pública e condições | Importação / exportação | Social | Ano em revisão | O que vale copiar |
|---|---|---|---|---|---|---|
| **Last.fm** | Execuções ("scrobbles") vindas de vários players, inclusive Spotify (V [M42]) | **Aberta**: "available to anyone" com conta de API; uso comercial ou de pesquisa pede contato (V [M42]) | Sem exportação oficial completa; há exportadores da comunidade (I [M50]) | Perfis, amigos | **Playback** anual com imagem compartilhável (V\* [M43]) | Registro passivo de eventos alimentando estatísticas de longo prazo |
| **stats.fm** | Escutas do Spotify (e do Apple Music, via importação) (V\* [M44]) | Sem docs públicas (I) | Importa o histórico estendido do Spotify (JSON GDPR) no Plus; o Spotify pode levar até 30 dias para entregar (I [M45]) | Perfis | "Wrapped o ano todo" (I [M45]) | **Recuperar anos de histórico importando o pacote GDPR** da plataforma |

**Leitura da seção (I):** hoje só Hardcover, Literal, Last.fm e os self-hosted têm API utilizável para um app pessoal. Para o resto, o caminho estável é importar o arquivo exportado: CSV do Goodreads, CSV do Letterboxd/IMDb ou ZIP GDPR.

## 3. Painéis de vida e quantified self

| Produto | O que mostra | De onde vêm os dados | Insight útil | Ruído / limites |
|---|---|---|---|---|
| **Exist.io** | Saúde, atividade, produtividade, humor, clima; insights diários, médias, correlações, e-mail semanal (V [Q1]) | Integrações (Apple Health, Health Connect, Garmin, Oura, Strava, Todoist, Toggl, RescueTime, GitHub, Calendar, Last.fm, Trakt, Spotify…) + registro manual (V [Q1]) | Correlação com **força e confiança (1–5 estrelas)**; avisa que correlação não é causa (V [Q3]); **metas que se ajustam à média recente** por dia da semana (V [Q6]) | Exige **≥ 3 semanas** de dados por atributo e só recalcula às segundas (V [Q2]); o método estatístico não é publicado (V [Q3]). API e exportação JSON/CSV/PDF (V [Q4], [Q5]); US$ 6,99/mês (V [Q1]) |
| **Gyroscope** | Seis métricas (sono, coração, passos, comida, treinos, gordura), nota semanal, coach de IA, foto de comida (V [Q7]) | Wearables, balanças, sensores de glicose, app de Mac para tempo de tela (V [Q7]) | Visual bonito, consolidação | Virou produto de coaching pago; preços por plano não publicados no site (V [Q9]); "cerca de US$ 1 por dia" na App Store (V [Q8]); não achei exportação nem API (I) |
| **Daylio** | Humor + atividades → estatísticas, correlações, **Year in Pixels** (V [Q10]) | Manual (I) | Entrada "em dois passos", sem digitar (V [Q11]) | Usuários dizem que "agir sobre as correlações é a parte difícil" (I [Q25]). Exporta PDF/CSV, sem API (V [Q10]) |
| **Bearable** | Humor, sintomas, remédios, sono, energia, fatores custom (V [Q13]) | Manual + Apple Health / Google Fit / Fitbit (V [Q13]) | Compara dias com e sem o fator e avisa sobre causa reversa e confusão (V [Q14]) | Precisa de ≥ 3 dias de cada lado e recomenda 7+7 (V [Q14]); relatórios de correlação só no pago, US$ 34,99 (V [Q13]); depende do Google Fit, que será desligado (I) |
| **Year in Pixels** | Grade 12 × 31, uma cor por dia (I [Q15]) | Manual | Retrospectiva instantânea sem estatística; o app Pixels tem "subpixels" para dias mistos (V [Q16]) | Reduz o dia a uma cor, só isso |
| **Health Connect / Google Fit** | Repositório de saúde no Android (passos, sono, exercício) (V [Q17]) | Apps e wearables no celular | Dados no aparelho, permissões do Android (V [Q17]) | Fit APIs com suporte só **até o fim de 2026** e sem cadastros novos desde 01/05/2024 (V [Q18], [Q19]). Health Connect é do celular: um app web no Windows não lê direto (I) |
| **Strava** | Atividades esportivas | Relógios e celular | — | Os termos de 2026 dizem que os dados de um usuário "só podem ser exibidos a esse usuário" e proíbem "replicar funcionalidades do Strava" (V [Q21]); em 2024 vetaram uso em treino de IA (V [Q20]) |

**Insight × ruído (síntese com fontes):**
- Rastrear coisas demais leva a parar de vez ("tracking fatigue"); quem rastreia menos dura mais (V [Q23]).
- O motivo mais comum de abandono de rastreadores é o **custo de coletar e integrar** dados; parar também pode ser sinal de que a pessoa "já aprendeu o bastante" (V [F9]).
- Os próprios fornecedores dizem que janelas curtas são ruidosas (Exist: 3 semanas; Bearable: 7+7 dias) (V [Q2], [Q14]).
- **Conclusão (I):** para o Tomorrow Path, o que vale é a retrospectiva visual (pixels, heatmap, "ano em X") e os totais honestos. Correlação automática entre áreas da vida é ruído até haver meses de dados. Não é coisa de MVP.

## 4. "Life OS" e apps tudo em um

| Produto | Como modela áreas, metas e interesses | Local ou nuvem / exportação | Lição |
|---|---|---|---|
| **Notion — Ultimate Brain** (Thomas Frank) | Bancos Tasks, Projects, Notes, Tags (Áreas e Recursos do PARA), People, My Day; **sem banco de metas ou hábitos** (V [L1]); US$ 129 (V [L1]) | Nuvem. Exporta Markdown/CSV/HTML/PDF, mas o CSV de banco sai só da view atual (V [L4]) | Template pago existe porque montar do zero é difícil (V [F5]) |
| **Notion — PPV** (August Bradley) | Pillars (áreas), Pipelines (ação → meta), Vaults (I [L25]); site oficial fala em metas, alinhamento, hábitos e ciclos de revisão, com curso fechado no momento (V [L2]) | Nuvem | Sistema completo, mas exige curso para usar |
| **Second Brain / PARA** (Tiago Forte) | Projects (com meta e prazo), Areas (atenção contínua), Resources (interesses), Archives (V [L5]) | Agnóstico de ferramenta (V [L5]) | **Áreas ≠ projetos ≠ interesses**, uma distinção útil para o Tomorrow Path |
| **Obsidian** + Dataview + Periodic Notes | Notas Markdown com campos YAML ou inline; consultas LIST/TABLE/TASK/CALENDAR (V [L7]); notas diárias, semanais e mensais com template (V [L8]) | **Local** e grátis (V [L6]); arquivo puro | Durável, mas tudo é configuração manual; o Periodic Notes tem 157 issues abertas (V [L8]) |
| **Capacities** | "Tudo vira objeto" (pessoa, livro, projeto), com tipos próprios e propriedades; nota diária como caixa de entrada (V [L9]) | Nuvem (UE), offline; exporta Markdown/CSV (V [L10]) | O "livro" como objeto com propriedades é parecido com o modelo de interesse da §7 |
| **Tana** | **Supertags** com campos, herança e buscas salvas (V [L11]) | Nuvem; exporta Markdown ou JSON (V [L13]), mas o JSON ainda não reimporta (I); Pro US$ 20–30/mês, focado em IA de reuniões (V [L12]) | Poderoso, caro e com curva de aprendizado alta (I) |
| **Anytype** | Cada objeto tem um tipo, com propriedades, views e templates (V [L15]) | **Local-first, P2P, E2E**, licença source-available (V [L14]); exporta Markdown/JSON/PDF (V [L16]) | Bom modelo de dados, mas o usuário tem de desenhar o sistema |
| **Amplenote** | Notas + tarefas + agenda; **Task Score** que cresce com os dias e com urgência e importância (V [L17]) | Nuvem; exporta ZIP Markdown (I) | Prioridade calculada pelo app em vez de configurada pelo usuário |
| **LifeUp** (Android) | Tarefas dão EXP e moedas; atributos e skills custom; loja de recompensas definida pelo usuário (V [L18]) | **Local**, sync opcional via Drive/WebDAV; pagamento único (V [L18]) | Gamificação forte; funciona para quem gosta de jogo, cansa quem não gosta (I) |
| **Griply** | Visão > Áreas da vida > Metas > Submetas > Projetos > Tarefas e Hábitos (V [L19]); hábitos por frequência ("3× por semana") ligados a metas (V [L21]) | Nuvem; o site não fala de exportação (V [L19]); US$ 49,99/ano (V [L20]) | **A hierarquia opinativa mais próxima do Tomorrow Path**, pronta sem configurar |
| **Monica** (CRM pessoal) | Contatos, relações, atividades, lembretes, diário (V [L22]) | Self-host grátis, AGPL (V [L22]); exportação completa como "direito, não premium" (V [L23]) | Pessoas como área da vida; boa frase de princípio sobre dados |

**Dois grupos (I):** (a) **genéricos** (Notion, Obsidian, Capacities, Tana, Anytype): área e meta são tipos que o usuário inventa; (b) **opinativos** (Griply, LifeUp, Amplenote): a estrutura vem pronta. O primeiro grupo é onde a configuração vira trabalho (§5). O Tomorrow Path deve ficar no segundo.

## 5. Por que o tudo em um falha ou funciona

### 5.1 Evidências de falha

| # | Motivo | Evidência | Fonte |
|---|---|---|---|
| 1 | Configuração demais | No HN, sobre quem planeja a vida no Notion: "I ended up spending most of my time configuring systems and formatting than actually inputting information"; "the Notion document becomes the goal" | V [F1] (artigo original: [F2]) |
| 2 | Configuração demais | "Used it for two days. Now it's a graveyard of abandoned databases." O autor acabou num `.txt` (1402 pontos no HN) | V [F3], [F4] |
| 3 | Manutenção vira trabalho | "Notion is a tool for feeling productive while accomplishing nothing"; o mercado de templates pagos existe porque montar do zero é difícil | V [F5] |
| 4 | Manutenção vira trabalho | Belle Beth Cooper (cofundadora do Exist): copiar o sistema dos outros "is also a huge time waster" | V [F6] |
| 5 | Coleta sem uso | "The Collector's Fallacy": "'to know about something' isn't the same as 'knowing something'" | V [F7] |
| 6 | Coleta sem uso | Joan Westenberg apagou ~10 mil notas: "Instead of accelerating my thinking, it began to replace it" | V [F8] (original em 404) |
| 7 | Custo da entrada manual | Estudo CHI 2016 (193 respondentes): "cost of collecting and integrating" é o motivo mais comum de abandono de rastreadores de atividade e finanças | V [F9] |
| 8 | Fadiga | "Tracking too many things often led individuals to stop tracking entirely" | V [Q23] |
| 9 | Dados presos | O guia oficial do Obsidian **recomenda não usar** a exportação Markdown do Notion porque "omits important data" | V [F10], [F11] |
| 10 | Serviço fecha | Pocket encerrado em 08/07/2025 (V [F12]); Omnivore, com prazo de 15/11/2024 e dados apagados depois (V [F13]); TV Time em 15/07/2026 (V [M34]) | — |
| 11 | API fecha | Goodreads (2020) quebrou apps de terceiros (V [M6]); Google Fit: "There is no alternative to the Fit REST API" (V [Q19]); Trakt API para VIP (V [M29]) | — |
| 12 | Falta de ação diária | Inferido do conjunto: Ultimate Brain não tem metas nem hábitos (V [L1]), e os sistemas genéricos não pedem nada ao usuário todo dia; os que duram pedem (ver 5.2) | I |

### 5.2 O que funciona

| Padrão | Evidência |
|---|---|
| **Hub que puxa de apps especializados** | O Exist combina "manual tracking with automatic syncing from other services" com dezenas de integrações (V [Q1]); o Gyroscope agrega wearables (V [Q7]) |
| **Uma ação diária de segundos** | Daylio: "create your first entry in two steps", sem digitar (V [Q11]) |
| **Folga embutida** | Duolingo: quem chega a 7 dias tem 3,6× mais chance de terminar o curso; liberar até 2 *streak freezes* aumentou os usuários ativos diários (V [F16]). No Loop, "a few missed days after a long streak… will not completely destroy your progress" (V [F15]) |
| **Arquivo acima do app** | "Apps are ephemeral, but your files have a chance to last" (V [F14]); o Loop exporta CSV e SQLite e não exige conta (V [F15]); a Monica trata exportação como direito (V [L23]) |
| **Estrutura opinativa** | Griply entrega a hierarquia pronta (V [L19]); o Amplenote calcula a prioridade sozinho (V [L17]) |

### 5.3 Hub × suíte

| Critério | Hub que conecta apps especializados | Suíte que faz tudo |
|---|---|---|
| Profundidade por domínio | Alta (cada app é o melhor no que faz) | Rasa em quase tudo (I) |
| Configuração inicial | Conectar e importar | Desenhar o sistema inteiro (V [F1], [F3]) |
| Risco de dados presos | Distribuído; cada fonte exporta | Concentrado num fornecedor (V [F10]) |
| Risco de integração quebrar | **Alto**: APIs fecham (V [M1], [M29], [Q19]) | Baixo |
| Visão cruzada (agenda × interesses × dinheiro) | Precisa de um modelo comum mínimo | Natural |
| Para o Tomorrow Path | **Recomendado**: os irmãos já são os apps especializados, e são locais, então a integração não depende de terceiros (I) | Só para o que não tem dono (filmes, cursos, hobbies), e mesmo assim de forma leve |

O risco principal de um hub, a API de terceiro fechar, quase some quando as fontes são os apps irmãos locais e arquivos exportados. Isso é o que torna o hub a escolha certa aqui (I).

## 6. Interesses como metas

### 6.1 O que dá errado

- O Goodreads Reading Challenge (mais de 7 milhões de participantes) sugere **livros com menos de 200 páginas** a quem está atrasado (V [F17]). O usuário passa a escolher livro curto para bater a meta: "I read the shortest books I could find… single short stories count as whole books"; "I even finished reading a book I wasn't enjoying because it would be faster" (V [F18]).
- "Reading is made a matter of meeting a self-imposed quota" (V [F19]).
- Streaks longas viram medo de perder: há relato de quem quebrou de propósito um streak de 650 dias no Duolingo para se livrar da pressão (I [F25]). Revisões do Streaks dizem que a frequência flexível só "suaviza" a lógica binária (I [F24]).

### 6.2 O que funciona

| Princípio | Exemplo real |
|---|---|
| Unidade honesta | StoryGraph aceita metas em livros, **páginas ou horas**, várias ao mesmo tempo, e o e-mail de progresso é opcional (V [F20]); Hardcover, por formato (I [M15]) |
| Lista finita com % | Letterboxd mostra progresso em listas próprias marcadas com "liststats" (estatísticas no Pro) (I [F21]) |
| Ritmo com folga | Loop "3 times per week" + pontuação de força (V [F15]); Griply com hábitos por frequência ligados a metas (V [L21]); Duolingo com freeze (V [F16]) |
| Meta que se adapta à pessoa | O Exist cria a meta a partir da média recente por dia da semana (V [Q6]) |
| Desafio sem punição | O "r/Backloggd Challenge 2026" é feito com listas comuns, "no signup nor any consequences if you decide to stop" (I [F22]) |
| Backlog medido em horas | Tempos do HLTB usados para somar o backlog (I [F23]); o Gaming Room planeja F-29 ("cabe num fim de semana") e F-33 ("o que jogar hoje") |
| Abandonar é um status válido | DNF do StoryGraph conta as páginas lidas (V\* [M7]); Backloggd tem "Retired/Shelved/Abandoned" (V\* [M21]); o Gaming Room tem "abandonado" |
| Retrospectiva acima de cobrança | Letterboxd Year in Review, Last.fm Playback (V\* [M43]); o Reading Room escolheu de propósito **não ter streaks nem metas na v1** e mostrar só o que já existe nos dados |

### 6.3 Os três exemplos do brief, como eu modelaria (I)

| Desejo | Meta acompanhável | Por que não vira obrigação |
|---|---|---|
| "Quero ler 24 livros" | Ritmo de **~2 por mês** ou **horas de leitura por semana**, alimentado pelos `finished_at` do Reading Room; o painel mostra o ano como prateleira, não como placar | Unidade em horas não premia livro curto; um mês abaixo do ritmo não "zera" nada; a meta pode ser pausada |
| "Zerar o backlog de RPG" | Coleção inteligente no Gaming Room (gênero RPG + status backlog) e meta de **reduzir as horas estimadas** (HLTB) restantes | "Abandonado" também reduz o backlog: decidir não jogar é progresso |
| "Assistir os clássicos do Kurosawa" | **Lista finita** (ex.: 10 filmes) com % e sem prazo por padrão; sugestão "próximo da lista" quando a agenda mostrar uma noite livre | Sem prazo, sem streak; a ligação com a agenda é o valor que só um app de vida dá |

**Regra para o Tomorrow Path (opinião):**
- Toda meta de interesse nasce **sem prazo e sem streak**, e o usuário liga isso se quiser.
- Ritmo sempre com tolerância.
- "Pausar" e "desistir" ficam visíveis e não contam como fracasso.
- O fim do ano mostra o que aconteceu, não o que faltou.

## 7. Modelo genérico de interesse

### 7.1 O que os irmãos já fazem (lido nos repositórios, somente leitura)

| Conceito | Reading Room (livros) | Gaming Room (jogos) |
|---|---|---|
| Item | Livro do Calibre (fonte da verdade, só leitura) + estado próprio do app | Jogo canônico; plataformas são **cópias** |
| Status | Estado de leitura (manual ou via Kindle; o manual sempre vence) | backlog / jogando / pausado / concluído / platinado / abandonado / desejo |
| Progresso | % (manual, Kindle ou Calibre, com precedência definida) | Horas, conquistas %, HLTB como referência |
| Sessão | Não tem | Sessões reais por processo, heatmap anual (planejado F-11) |
| Histórico | Carimbos `started_at` / `finished_at` que nunca são apagados | `status_event` datado para toda mudança (F-32); várias playthroughs (F-17) |
| Coleção | Estantes manuais e inteligentes (regra AND, v1) | Coleções manuais e inteligentes AND/OR/NOT |
| Nota / review | Nota pessoal separada da nota externa (Open Library) | Nota 0–10, review curta ao concluir, diário |
| Metas | **Nenhuma na v1, por decisão** | Prioridade 1–5, "o que jogar hoje" |
| Ano em revisão | Estatísticas (lidos por mês, gêneros) | "Ano em jogos" compartilhável (F-16) |

### 7.2 Modelo comum proposto (I)

| Entidade | Campos essenciais | Observação |
|---|---|---|
| **Domínio** | livro, jogo, filme, série, curso, hobby, outro | Define unidade de progresso e vocabulário de status |
| **Item** | título, domínio, capa, fonte externa (`origem` + `id_externo`), status, nota, datas de início e fim | Para livros e jogos, o item **pertence ao app irmão**, e o Tomorrow Path guarda só a referência |
| **Status normalizado** | quero / em andamento / pausado / concluído / abandonado | Cada domínio mapeia o próprio vocabulário (platinado → concluído; DNF → abandonado) |
| **Progresso** | valor, total, unidade (páginas, %, episódios, horas, aulas, nenhuma) | A unidade é por domínio, nunca uma só para tudo |
| **Sessão** | início, duração, item, nota opcional | Base de heatmap e de "horas por semana" |
| **Lista** | itens ordenados, finita ou aberta, regra opcional | "Kurosawa" = lista finita; "backlog de RPG" = regra |
| **Entrada / review** | texto, data, item, revisão nº | Diário e review usam a mesma tabela |
| **Evento de status** | item, de, para, data | Histórico imutável, como `status_event` e os carimbos do Reading Room |
| **Meta** | alvo (lista, regra ou domínio), unidade, ritmo, tolerância, prazo opcional, estado (ativa/pausada/encerrada) | Ligada à área da vida |

### 7.3 Onde o modelo quebra

| Caso | Problema | Saída |
|---|---|---|
| **Hobby** (violão, corrida, cozinha) | Não tem "item" nem "concluído": é prática contínua | Modelar como **hábito com sessões** (frequência por semana) e não como item com status |
| **Série** | Hierarquia série > temporada > episódio; progresso é por episódio | Item-pai + contagem de episódios; não modelar episódio por episódio no MVP |
| **Jogo sem fim** (multiplayer, roguelike) | "Concluído" não existe; horas não medem progresso | Status "em andamento" permanente; vale a sessão, não o %; isso fica no Gaming Room |
| **Revisões e rejogadas** | Um item tem várias passagens | Contador de repetições + entradas por passagem (como Yamtrack e Backloggd) |
| **Cópias e edições** | Mesmo jogo em duas lojas; livro em duas edições | Problema dos irmãos; o Tomorrow Path vê um item só |
| **Curso** | Progresso por aula, mas também com prazos e certificado | Lista finita de aulas ou só progresso numérico; prazos vão para a agenda (R2) |
| **Metadados** | Cada domínio tem sua fonte (Open Library, IGDB, TMDB) | Só buscar metadados para filme/série depois do MVP; no MVP, título e capa manuais |

**Conclusão (opinião):** um modelo comum serve como **camada de resumo** (item, status normalizado, progresso com unidade, evento, meta), suficiente para painel, metas e retrospectiva. Ele não deve substituir os modelos ricos dos irmãos. Tentar unificar tudo num tracker genérico refaz o Notion e herda os problemas da §5.

## 8. Recomendação

| Interesse | Como tratar | Quando | Por quê |
|---|---|---|---|
| **Livros** | Via **Reading Room**: o Tomorrow Path lê lendo agora, lidos por período e progresso pela API local (porta 8788) | **MVP** (só leitura) | O app irmão já é o especialista; metas de leitura usam os carimbos dele. Endpoints exatos a definir com o worker A1 (I) |
| **Jogos** | Via **Gaming Room**: jogando agora, backlog em horas, concluídos (porta 8790) | **MVP** (só leitura) | Idem; "o que jogar hoje" continua lá, e o Tomorrow Path só mostra e linka |
| **Filmes e séries** | **Nativo leve**: listas finitas com %, status normalizado, diário curto | **MVP** | Não há app irmão; as APIs externas estão fechadas (Letterboxd, Trakt VIP) e o TV Time acabou |
| Importar CSV Letterboxd/IMDb/Trakt; metadados TMDB | Integração por arquivo | **Depois** | Arquivo exportado é o caminho estável (§2) |
| **Cursos** | Nativo: lista de aulas ou progresso numérico + prazos na agenda | **MVP** (simples) | Encaixa no mesmo modelo de lista; prazos são rotina |
| **Hobbies** | Nativo como **hábito com sessões** e ritmo com folga | **MVP** | É onde interesse vira rotina; daí a ação diária curta |
| **Música** | Last.fm (API aberta) só como estatística passiva no painel e no "ano em revisão" | **Depois**, opcional | Custo baixo, mas não move metas |
| **Check-in diário de 1 toque** (humor/energia, estilo Daylio + Year in Pixels) | Nativo | **Depois** (combinar com R2) | Dá a ação diária que os Life OS não têm; correlações só com meses de dados |
| **"Ano em revisão" cruzado** (livros + jogos + filmes + hobbies + dinheiro) | Nativo, lendo os irmãos | **Depois** (v1) | É o momento de valor que nenhum app especializado consegue dar sozinho |
| **Saúde/fitness** (Health Connect, Strava, Google Fit) | Ignorar | **Nunca** (por ora) | Celular Android ou API restrita; o Fit some no fim de 2026; fora do foco |
| **Recursos sociais** (seguir, clubes, reviews públicas) | Ignorar | **Nunca** | App pessoal de uma pessoa; os irmãos também excluem |
| **Motor de correlações automáticas** | Ignorar | **Nunca no MVP** | Ruído com pouco dado (§3); retrospectiva visual dá o mesmo valor |
| **Gamificação com moedas e loja** (LifeUp) | Ignorar | **Nunca** | Vira obrigação e contradiz "um lugar, não um dashboard" |
| **Tipos de objeto definidos pelo usuário** (estilo Notion/Tana) | Ignorar | **Nunca** | É a causa nº 1 de abandono (§5) |

**Princípios que eu levaria para o brief de produto:**
1. **Hub, não suíte.** Os irmãos são donos dos seus domínios; o Tomorrow Path resume e cruza.
2. **Importar arquivo > depender de API de terceiro.**
3. **Meta nasce sem prazo e sem streak**, com unidade honesta e tolerância; pausar e desistir são estados normais.
4. **Uma ação diária de segundos** (check-in ou marcar sessão), e nenhuma configuração obrigatória antes de usar.
5. **Exportação completa desde o dia 1**, como a Monica e os irmãos.

## 9. Fontes

Todas acessadas em 2026-10-24. Quando a página não abriu, isso está indicado.

### Rastreadores de mídia (M)
- [M1] Goodreads, fórum "API deprecation" — https://www.goodreads.com/topic/show/21788520-api-deprecation
- [M2] Goodreads, fórum sobre progresso — https://www.goodreads.com/topic/show/21023722-did-they-remove-the-feature
- [M3] Pickup Reader, exportar Goodreads — https://pickupreader.com/blog/how-to-export-goodreads-library-2026
- [M4] Goodreads blog, Reading Challenge — https://www.goodreads.com/blog/show/1471-want-to-read-more-books-in-2019-take-the-goodreads-reading-challenge
- [M5] Slashdot, aposentadoria da API do Goodreads — https://developers.slashdot.org/story/20/12/17/1522242/goodreads-is-retiring-its-current-api-and-book-loving-developers-arent-happy
- [M6] Stephanie Wilkinson, "Yonderbook and Goodreads" — https://stephanieawilkinson.com/2020/12/10/yonderbook-and-goodreads/
- [M7] StoryGraph, App Store — https://apps.apple.com/app/1570489264
- [M8] StoryGraph roadmap, "An API" — https://roadmap.thestorygraph.com/features/posts/an-api (403; via busca)
- [M9] Book Riot, review do StoryGraph — https://bookriot.com/storygraph-review/
- [M10] StoryGraph, App Store (preços) — https://apps.apple.com/py/app/storygraph-reading-tracker/id1570489264?l=en-GB
- [M11] Book Riot, novos apps de leitura — https://bookriot.com/new-reading-tracker-apps-to-try
- [M12] Literal API (Notion) — https://literalclub.notion.site/Literal-API-36fa7f0fdaf64a129698d410e0fabfa1 (não renderizou; via busca)
- [M13] BestWriting, alternativas ao Goodreads — https://bestwriting.com/goodreads-alternatives
- [M14] Hardcover API docs — https://docs.hardcover.app/api/getting-started (403; via busca)
- [M15] Indie Hackers, Hardcover — https://www.indiehackers.com/product/hardcover
- [M16] AlternativeTo, Hardcover — https://www.alternativeto.net/software/hardcover/about/
- [M17] Fable, App Store — https://apps.apple.com/app/id1488170618
- [M18] Fable Help Center — https://help.fable.co/collection/1-fable-features
- [M19] Pickup Reader, exportar Fable — https://pickupreader.com/blog/how-to-export-fable-library
- [M20] Backloggd, About — https://backloggd.com/about/
- [M21] Backloggd, listas de usuário — https://backloggd.com/u/Galesha/lists/
- [M22] Two Average Gamers, alternativas ao Letterboxd para jogos (2026) — https://www.twoaveragegamers.com/best-letterboxd-alternatives-for-gamers-who-track-everything-2026/
- [M23] iTechGuides, rastreadores de backlog — https://www.itechguides.com/best/game-backlog-trackers/
- [M24] Two Average Gamers, review do HLTB — https://www.twoaveragegamers.com/howlongtobeat-review-still-the-best-free-answer-to-how-long-is-this-game/
- [M25] TollBit, HowLongToBeat — https://tollbit.com/marketplace/how-long-to-beat/
- [M26] Letterboxd, importar dados — https://letterboxd.com/about/importing-data/
- [M27] Letterboxd API beta — https://letterboxd.com/api-beta/ (403; via busca)
- [M28] A Little Bit Human, Letterboxd Pro — https://www.alittlebithuman.com/is-letterboxd-pro-or-patron-worth-it/
- [M29] Plugin Traktivity (WordPress), changelog e FAQ de 02/09/2026 — https://wordpress.org/plugins/traktivity/
- [M30] AlternativeTo, limites do Trakt grátis (2025) — https://alternativeto.net/news/2025/2/trakt-tv-has-set-stricter-limits-for-free-users-and-raised-vip-subscription-prices-by-100-/
- [M31] Trakt, App Store — https://apps.apple.com/us/app/-/id1514873602
- [M32] AlternativeTo, importador TV Time do Trakt — https://alternativeto.net/news/2024/11/trakt-presents-new-tv-time-data-importer
- [M33] Serializd — https://www.serializd.com/
- [M34] TechCrunch, fim do TV Time e Bingers (04/08/2026) — https://techcrunch.com/2026/08/04/tv-time-co-founder-launches-bingers-to-revive-the-beloved-tv-tracking-app/
- [M35] Simkl, Chrome Web Store — https://chrome.google.com/webstore/detail/simkl-lists-tv-anime-movi/efaenoibdddpeghadhjgeblidofnhmem
- [M36] AlternativeTo, Simkl — https://alternativeto.net/software/simkl-tv-tracker/about
- [M37] Ryot (GitHub) — https://github.com/IgnisDa/ryot
- [M38] Yamtrack (GitHub) — https://github.com/FuzzyGrim/Yamtrack
- [M39] MediaTracker (GitHub) — https://github.com/bonukai/MediaTracker
- [M40] Sequel, App Store — https://apps.apple.com/us/app/sequel-media-tracker/id1630746993
- [M41] MacStories, Sequel 2.0 — https://www.macstories.net/reviews/sequel-2-0-an-iphone-and-ipad-media-tracker-that-strikes-an-elegant-balance-between-form-and-function/
- [M42] Last.fm API — https://www.last.fm/api
- [M43] Trovster, sobre Wrapped e Last.fm Playback — https://www.trovster.com/blog/2025/12/spotify-wrapped
- [M44] stats.fm, App Store — https://apps.apple.com/us/app/-/id6746327242
- [M45] FreeYourMusic, estatísticas do Spotify — https://freeyourmusic.com/blog/how-to-see-spotify-listening-stats
- [M46] stats.fm, App Store (preços) — https://apps.apple.com/cl/app/stats-fm-for-spotify-music-app/id1526912392?l=en-GB
- [M47] Moviebase, Trakt vs Simkl — https://moviebase.app/resources/trakt-vs-simkl
- [M48] APIs.guru, Trakt (limites antigos) — https://apis.guru/apis/trakt.tv
- [M49] Letterboxd API docs — https://api-docs.letterboxd.com
- [M50] MetaCPAN, LastFM::Export — https://metacpan.org/pod/LastFM::Export

### Painéis de vida e quantified self (Q)
- [Q1] Exist — https://exist.io/
- [Q2] Exist KB, tempo para correlações — https://kb.exist.io/article/18-how-long-does-it-take-to-find-correlations
- [Q3] Exist KB, o que são correlações — https://kb.exist.io/article/37-what-are-correlations
- [Q4] Exist API — https://developer.exist.io/
- [Q5] Exist blog, exportação PDF — https://exist.io/blog/pdf-export/
- [Q6] Exist KB, como calcula metas — https://kb.exist.io/article/39-how-does-exist-calculate-goals
- [Q7] Gyroscope — https://gyrosco.pe/
- [Q8] Gyroscope, App Store — https://apps.apple.com/us/app/gyroscope/id1104085053
- [Q9] Gyroscope, planos — https://gyrosco.pe/membership/
- [Q10] Daylio — https://daylio.net/
- [Q11] Daylio, App Store — https://apps.apple.com/us/app/daylio-journal-mood-tracker/id1194023242
- [Q12] Headway, review do Daylio — https://makeheadway.com/blog/daylio-review/
- [Q13] Bearable — https://bearable.app/
- [Q14] Bearable, correlações — https://bearable.app/support/troubleshooting/my-correlations-are-wrong-dont-make-sense/
- [Q15] Bullet Journal, Year in Pixels — https://bulletjournal.com/blogs/bulletjournalist/deep-dive-year-in-pixels
- [Q16] Pixels app — https://teovogel.me/pixels/
- [Q17] Health Connect, guia de migração — https://developer.android.com/health-and-fitness/guides/health-connect/migrate/migration-guide
- [Q18] Google Fit — https://developers.google.com/fit
- [Q19] Health Connect, FAQ de migração — https://developer.android.com/health-and-fitness/guides/health-connect/migrate/migration-faq
- [Q20] DC Rainmaker, mudanças na API do Strava (2024) — https://www.dcrainmaker.com/2024/11/stravas-changes-to-kill-off-apps.html
- [Q21] Strava, API Agreement — https://www.strava.com/legal/api
- [Q22] TechRepublic, Strava 2026 — https://techrepublic.com/article/news-strava-api-scraping-crackdown (403; via busca, I)
- [Q23] Penn State, tracking fatigue — https://www.psu.edu/news/research/story/new-year-new-you-ist-researcher-offers-three-health-tracking-tips
- [Q24] Exist blog, "ramifications" — https://exist.io/blog/ramifications/ (via busca, I)
- [Q25] r/Daylio (espelho) — https://redlib.ssps.io/r/Daylio/comments/1jgg9bu/any_tips_for_beginners/mj1t5sp/?context=3 (I)

### Life OS e apps tudo em um (L)
- [L1] Thomas Frank, Ultimate Brain — https://thomasjfrank.com/brain/
- [L2] August Bradley, Notion Life Design — https://www.notionlifedesign.com
- [L3] Notion, preços — https://www.notion.com/pricing
- [L4] Notion, exportar conteúdo — https://www.notion.com/help/export-your-content
- [L5] Forte Labs, PARA — https://fortelabs.com/blog/para/
- [L6] Obsidian, preços — https://obsidian.md/pricing
- [L7] Dataview — https://blacksmithgu.github.io/obsidian-dataview/
- [L8] Periodic Notes (GitHub) — https://github.com/liamcain/obsidian-periodic-notes
- [L9] Capacities — https://capacities.io/
- [L10] Capacities, preços — https://capacities.io/pricing
- [L11] Tana, supertags — https://outliner.tana.inc/learn/features/supertags
- [L12] Tana, preços — https://tana.inc/pricing
- [L13] Tana, exportação — https://outliner.tana.inc/blog/export-data-download-copy-options
- [L14] Anytype (GitHub) — https://github.com/anyproto/anytype-ts
- [L15] Anytype docs, tipos — https://doc.anytype.io/anytype-docs/getting-started/types
- [L16] Anytype docs, importar e exportar — https://doc.anytype.io/anytype/data/import-and-export
- [L17] Amplenote, Task Score — https://public.amplenote.com/WfQ3BpBwVEcCR7Y3cvaC6hrF
- [L18] LifeUp (GitHub) — https://github.com/Ayagikei/LifeUp
- [L19] Griply — https://griply.app/
- [L20] Griply, preços — https://griply.app/pricing
- [L21] Griply, hábitos — https://griply.app/help/features/habits
- [L22] Monica (GitHub) — https://github.com/monicahq/monica
- [L23] Monica, preços — https://monicahq.com/en/pricing/
- [L24] Monica — https://www.monicahq.com/
- [L25] ReadMedium, sistema PPV — https://readmedium.com/august-bradleys-notion-life-design-system-here-s-how-to-build-it-for-free-69fb92788cee (I)

### Falhas, sucessos e metas (F)
- [F1] Hacker News, "people using Notion to plan their whole lives" — https://news.ycombinator.com/item?id=35698521
- [F2] MIT Technology Review (25/04/2023) — https://www.technologyreview.com/2023/04/25/1072148/meet-the-people-using-notion-to-plan-their-whole-lives/ (não lido; citado pela thread)
- [F3] al3rez, "I tried every todo app…" — https://www.al3rez.com/todo-txt-journey
- [F4] Hacker News, discussão do post acima — https://news.ycombinator.com/item?id=44864134
- [F5] ilikekillnerds, "Notion Is Where Productivity Goes to Die" — https://ilikekillnerds.com/2026/01/20/notion-is-where-productivity-goes-to-die/
- [F6] Todoist, "Productivity porn" — https://www.todoist.com/inspiration/productivity-addiction
- [F7] zettelkasten.de, "The Collector's Fallacy" — https://zettelkasten.de/posts/collectors-fallacy/
- [F8] Kottke, "I Deleted My Second Brain" — https://kottke.org/25/07/0047083-i-deleted-my-second-brain
- [F9] Epstein et al., CHI 2016 — https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074/
- [F10] Obsidian, importar do Notion — https://obsidian.md/help/import/notion
- [F11] Fórum Obsidian, dados faltando na exportação do Notion — https://forum.obsidian.md/t/missing-notion-database-data-when-exporting-to-markdown-csv-or-html/37931
- [F12] CyberInsider, fim do Pocket — https://cyberinsider.com/mozilla-to-shut-down-pocket-service-in-july-to-allow-exports-until-october/
- [F13] Heise, fim do Omnivore — https://heise.de/-9998733
- [F14] Steph Ango, "File over app" — https://stephango.com/file-over-app
- [F15] Loop Habit Tracker (GitHub) — https://github.com/iSoron/uhabits
- [F16] Duolingo blog, streaks — https://blog.duolingo.com/how-duolingo-streak-builds-habit/
- [F17] Goodreads blog, livros curtos para o desafio — https://www.goodreads.com/blog/show/2683-very-short-books-to-finish-your-reading-challenge-strong
- [F18] Book Riot, "I quit my Goodreads challenge" — https://bookriot.com/i-quit-my-goodreads-challenge/
- [F19] Berkeley Fiction Review (20/11/2025) — https://berkeleyfictionreview.org/2025/11/20/a-literary-race-against-time-why-i-stopped-setting-yearly-reading-goals
- [F20] Popular Science, StoryGraph — https://www.popsci.com/diy/storygraph/
- [F21] Letterboxd no X, "liststats" — https://x.com/letterboxd/status/1640524720058630144 (via busca, I)
- [F22] Backloggd, "r/Backloggd Challenge 2026" — https://backloggd.com/u/Turcobandido/list/the-rbackloggd-challenge-2026/ (bloqueado; via busca, I)
- [F23] Kotaku, como reduzir o backlog — https://kotaku.com/how-to-chip-away-at-a-massive-games-backlog-1845794480 (I)
- [F24] Macaron, review do Streaks 2026 — https://macaron.im/blog/streaks-habit-tracker-app-review-2026 (I)
- [F25] AOL, viciado no Duolingo — https://www.aol.com/m-duolingo-addict-language-app-063000890.html (I)

### Apps irmãos (somente leitura, locais)
- Gaming Room, `docs/plan/01-product-brief.md` e `README.md` em `C:/Users/Felipe/Documents/GitHub/gaming-room`.
- Reading Room, `README.md` em `C:/Users/Felipe/Documents/GitHub/stacks/librarian/webapp`. Esse repositório **não tem** `docs/plan/01-product-brief.md`, então a comparação usou só o README (seções de estantes, estatísticas e progresso de leitura). Nenhum trecho foi copiado; aqui há só o resumo dos conceitos.
