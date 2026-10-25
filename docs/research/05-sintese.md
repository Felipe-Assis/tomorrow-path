# 05 — Síntese da pesquisa: o que levar para o produto

Junta as conclusões de `01-financas.md` (R1), `02-rotina-e-agenda.md` (R2),
`03-interesses-e-life-os.md` (R3) e `04-reuso-dos-apps-irmaos.md` (A1). Escrita pelo coordenador
em 2026-10-24. As fontes de cada afirmação estão nos documentos de origem.

## 1. Resumo

1. **Hub, não suíte.** As três pesquisas convergem: os apps "tudo em um" morrem de configuração
   e manutenção; os que duram têm uma ação diária curta, puxam dados de outros lugares e deixam
   exportar (R3 §5). Livros e jogos continuam nas salas; o hub é dono de dinheiro, tempo e metas.
2. **Dinheiro começa por arquivo.** OFX da conta sai de quase todo banco; a fatura do cartão quase
   só existe em PDF. O primeiro corte é importar OFX/CSV e ler o PDF da fatura dos cartões que o
   usuário tem (R1 §3.1).
3. **A sincronização legal e gratuita existe, mas fica para depois.** Pessoa física não acessa o
   Open Finance direto; o Meu Pluggy expõe os próprios dados por API, de graça, até 5 conexões.
   Tem riscos (trial que trava configuração, IDs instáveis, regra do BC em aberto) (R1 §3.3).
4. **Tempo vem do Google Calendar, só leitura.** OAuth "desktop" com loopback e `syncToken` por
   polling. Gmail fica fora: escopos restritos e token de 7 dias em modo de teste (R2 §4).
5. **Rituais, não telas soltas.** Plano do dia com capacidade, encerramento, revisão semanal em 3
   fases e versão curta quando atrasar (R2 §3).
6. **Sem streak que zera.** Hábitos com "força" (fórmula do Loop), "não falhe duas vezes",
   pausa sem perder histórico (R2 §3, R3 §6).
7. **Metas com unidade honesta e folga.** Horas ou páginas em vez de "nº de livros"; listas finitas
   com %; sem prazo por padrão; abandonar não é fracasso (R3 §6).
8. **As salas continuam independentes.** Sem submódulos, sem monorepo, sem pacote de UI, sem iframe,
   sem ler o SQLite delas. Copiar padrões do Gaming Room com registro de origem; um contrato de
   resumo por HTTP no loopback quando houver uso concreto (A1 §6–7).

## 2. O que integrar, de onde vem e quando

Fase: **M** = MVP, **V1** = logo depois do MVP, **D** = depois, quando houver uso.

### Dinheiro

| Padrão | De onde vem | Como entra no produto | Fase |
|---|---|---|---|
| Confirmar lançamento importado antes de contar no saldo | Mobills | Tela de revisão do fechamento do mês: importado → revisado | M |
| Regras que aprendem com a correção do usuário | Actual Budget | Corrigir a categoria oferece "sempre que a descrição tiver…" | M |
| Perfil de importação por banco | hledger (`.rules`) | Um perfil de CSV/PDF por banco, testado com arquivos reais | M |
| Pagamento da fatura é transferência, não gasto | erro comum dos apps BR | Modelo com fatura, parcela e transferência explícitos | M |
| Desfazer importação e exportar tudo | Guiabolso (lição), Tiller | Cada importação é um lote reversível; exportação CSV/XLSX | M |
| Limite por categoria com aviso perto do teto | Itaú, Organizze | Limites mensais leves, aviso em texto e ícone | M |
| Alertas pontuais ("cobrança duplicada", "assinatura subiu") | Pierre | Avisos no fechamento, não um painel | V1 |
| Sincronização por Meu Pluggy | Actual Budget | Conector opcional, segredo no cofre do Windows | V1 |
| Excel de posição da B3 | Kinvo (como ideia) | Só patrimônio total, sem rentabilidade | D |

### Tempo

| Padrão | De onde vem | Como entra no produto | Fase |
|---|---|---|---|
| Plano do dia contra a capacidade | Sunsama | Horas livres = agenda − folga de 30%; barra "planejado × livre" | M |
| Encerramento do dia | Sunsama, Newport | Cada pendência: amanhã, outro dia ou largar; linha de diário opcional | M |
| Revisão semanal guiada, com versão curta | GTD | 3 fases, tempo estimado visível; atrasou, oferece 5 min | M |
| Força do hábito em vez de streak | Loop Habit Tracker | Fórmula do Loop; "não falhe duas vezes"; pausa | M |
| Agenda só leitura | Google Calendar API | `calendar.events.readonly`, polling + `syncToken` | M |
| Blocos de tempo numa agenda própria | Reclaim (sem a IA) | Escrever só numa agenda "TomorrowPath" criada pelo app | V1 |
| Captura e hábitos no celular | — | PWA servida por Tailscale Serve, fila offline | V1 |
| Importar Google Tasks (inclui e-mail → tarefa) | Google Tasks | Leitura periódica | D |

### Metas e interesses

| Padrão | De onde vem | Como entra no produto | Fase |
|---|---|---|---|
| Hierarquia área → meta → marco → hábito/tarefa | Griply | Estrutura pronta, sem tipos definidos pelo usuário | M |
| Linha de ritmo "adiantado ou atrasado?" | Strides | Linha de ritmo com tolerância, nunca placar vermelho | M |
| Meta com custo em horas e em reais | (nenhum app faz) | Diferencial do hub: a meta mostra se cabe na agenda e no orçamento | M |
| Unidade honesta e várias metas por domínio | StoryGraph | Livros por horas ou páginas, alimentado pelo Reading Room | M |
| Lista finita com % | Letterboxd (listas) | Filmes, séries e cursos nativos, sem prazo por padrão | M |
| Abandonar é status válido | StoryGraph (DNF), Backloggd | "Desisti" reduz o backlog e não conta como falha | M |
| Ano em revisão cruzado | Letterboxd, Last.fm, Gaming Room | O almanaque do ano lendo as salas e o dinheiro | V1 |
| Registro de 1 toque (humor/energia) | Daylio, Year in Pixels | Opcional, junto do encerramento | D |

### Salas (integração com os apps irmãos)

| Padrão | De onde vem | Como entra no produto | Fase |
|---|---|---|---|
| Links para as salas | A1 §7 | Atalhos para `127.0.0.1:8788` e `:8790`, com estado "sala fechada" | M |
| Contrato de resumo `GET /api/hub/summary` | A1 §5 | Pequeno, versionado, somente leitura; Gaming Room primeiro | M (fim) |
| Copiar padrões de infraestrutura do Gaming Room | A1 §4 | Settings, migrações por `user_version`, erros `{code, message}`, proteção de loopback, harness de testes | M (fundação) |
| Copiar componentes simples conforme a tela pedir | A1 §2 | `PageHeader`, `ErrorState`, `Stat`, `Button`, `Field`, `Dialog`, `ChartTable`, `BarList` | M |
| Contrato de nomes de tokens (`room-ui v1`) | A1 §3 | Mesmos nomes semânticos, valores próprios | M |

## 3. Conflitos entre as pesquisas e como ficaram

| Tema | R1 diz | R2 / R3 / A1 diz | Decisão |
|---|---|---|---|
| Gmail | alertas de compra por e-mail "depois" | R2: nunca ler e-mail pela Gmail API | **Gmail fora.** O Meu Pluggy cobre "o gasto antes da fatura" sem escopo restrito |
| Celular no MVP | — | R2: PWA no MVP | **V1.** No MVP os rituais acontecem no PC; hábitos podem ser marcados no encerramento. A PWA entra logo depois, com o modelo já estável |
| Tarefas | brainstorm: não construir tarefas | R2: tarefas locais simples no MVP | **Tarefas locais mínimas** (título, data, meta, estado). Sem projetos, sem subtarefas, sem prioridades elaboradas |
| Salas no MVP | — | R3: ler as salas no MVP; A1: links primeiro, resumo quando houver uso | **Links desde o início; contrato de resumo no fim do MVP**, porque metas de leitura e jogo dependem dele |
| Modelo genérico de interesse | — | R3: camada de resumo, não substituto | Modelo comum só para metas, listas e retrospectiva; salas mantêm os modelos ricos |

## 4. O que não levar

- IA que reagenda o dia sozinha (Motion, Reclaim): é a principal reclamação desses apps.
- Streak que zera, moedas, pets, RPG de hábitos (Habitica, LifeUp, Finch).
- Tipos de objeto definidos pelo usuário (Notion, Tana): causa nº 1 de abandono.
- Dupla entrada contábil completa (Beancount, Firefly): curva de aprendizado alta demais.
- Painel de gráficos e KPIs: contraria a regra-mãe das salas.
- Scraping de banco, senha de banco, agregador pago, LLM remoto por padrão.
- Recursos sociais, saúde/fitness, recomendação de investimento.

## 5. Perguntas que só o uso real responde

1. Quais bancos e cartões o usuário tem hoje, e em que formato cada um exporta? (define os
   leitores de PDF do MVP)
2. Quantas vezes por semana as salas ficam abertas? (define se o resumo precisa de cache)
3. O usuário marca hábitos no PC à noite, ou precisa do celular desde o primeiro dia? (define se a
   PWA sobe para o MVP)
4. Que dois ou três dados das salas ele quer ver todo dia? (define o contrato de resumo)
