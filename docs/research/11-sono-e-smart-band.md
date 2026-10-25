# R9 — Sono e smart band

## Resumo

- **Meta de sono faz sentido se for de horário, não de nota.** Regularidade prevê saúde tanto
  quanto a duração ou mais (estudos observacionais); o consenso de duração é "7 h ou mais".
- **Sono vira janela, não placar:** acordar e dormir são as pontas da linha do horizonte; a meta é
  um hábito com folga ("acordar até 07:30, 5 de 7 dias"), sem nota, sem fases, sem aviso à noite.
- **Pulseira mede bem o tempo na cama e mal o resto**; o app guarda só deitar, acordar e minutos.
- **Nenhuma rota de pulseira é local e simples ao mesmo tempo:** Health Connect só existe no
  Android, o Google Fit REST acaba em 2026 e a Fitbit Web API desliga em 02/11/2026.
- **Recomendação:** janela no MVP fase 2, registro de 1 toque na V1, pulseira só na V2 com um
  adaptador. Se comprar: **Garmin + Personal API** (mais simples, nuvem) ou pulseira suportada pelo
  **Gadgetbridge** (mais local, mais frágil).
- **Mi Band (iteração 4, §6):** o dono usa Android e uma Xiaomi Smart Band. Rota recomendada:
  Gadgetbridge exporta o banco para uma pasta, que o Syncthing-Fork leva ao PC. Só o sono entra, na V2.

## Como ler este documento

- **(V)** verificado: li na fonte citada em 24/10/2026. **(V\*)** li só um resumo da fonte ou uma
  fonte secundária. **(I)** inferido: dedução minha. **(NV)** não consegui verificar.
- Referências entre colchetes apontam para a seção 5. Nenhuma conta de desenvolvedor foi criada e
  nenhuma API foi chamada.
- Documentos do projeto usados: `docs/plan/03-arquitetura.md` §4 e §5.1–5.2 (modelo de dados,
  capacidade, força do hábito), `docs/plan/04-integracoes.md` (OAuth do Google, celular pela
  tailnet, fila offline), `docs/brand/01-decisao-de-direcao.md` §10–11.

---

## 1. Metas de sono fazem sentido?

### 1.1 O que a evidência diz

| Tema | O que a fonte diz | Força da evidência | Marca |
|---|---|---|---|
| Duração | Adultos de 18 a 60 anos devem dormir **7 h ou mais** por noite, com regularidade. Dormir menos está associado a ganho de peso, diabetes, hipertensão, doença cardíaca, depressão, mais erros e acidentes. Não há teto firme; mais de 9 h pode ser adequado para quem recupera dívida de sono ou está doente [S1] | consenso de especialistas (método RAND) sobre literatura observacional | V\* |
| Regularidade | Em 60 977 pessoas do UK Biobank, com 7 dias de acelerômetro, quem estava no quintil mais regular teve cerca de **30% menos risco de morte por qualquer causa** que o quintil menos regular. A regularidade previu a mortalidade **melhor que a duração** [S2] | coorte grande, observacional; amostra pouco diversa; não há ensaio que mude a regularidade e meça desfecho [S2] | V |
| Índice de regularidade (SRI) | Probabilidade, em %, de a pessoa estar no mesmo estado (dormindo ou acordada) em dois instantes separados por 24 h. **100** = deita e acorda sempre no mesmo horário; **0** = horários aleatórios. No estudo original, foi calculado a partir de **diário de sono**: grupo regular com média 83, irregular com 52 [S3] | métrica validada em pesquisa; exige dado minuto a minuto ou diário completo | V |
| Medidas mais simples | O editorial do estudo do UK Biobank lembra que o SRI é complexo e que medidas simples, como o desvio-padrão do horário de dormir, se correlacionam com ele [S2] | opinião de especialistas | V |
| Consenso sobre horário | Painel da National Sleep Foundation (2023): horários consistentes de dormir e acordar importam para saúde, segurança e desempenho. Dormir **1 a 2 h a mais nos dias de folga** ajuda a maioria a recuperar dívida de sono quando a semana foi curta. O painel não dá um número de minutos de variação aceitável [S4] | consenso (Delphi) sobre 63 artigos | V |
| Higiene do sono | As recomendações (exercício, cafeína, álcool, barulho, horário) estão associadas a sono melhor, mas o efeito de cada uma isolada na população geral "continua em grande parte não testado" [S5]. Para insônia crônica, a AASM (2021) **recomenda não usar higiene do sono sozinha**; o tratamento com recomendação forte é a terapia cognitivo-comportamental para insônia (TCC-I) [S6] | revisão + diretriz clínica com GRADE | V\* |
| Rastreamento obsessivo | "Ortossonia": caso clínico de pessoas que pioram o sono tentando otimizar o número do rastreador [S7]. Não é diagnóstico formal e há pouca pesquisa [S7]. Autores de validação alertam que retorno impreciso e negativo pode piorar o sono [S8] | série de casos; baixa | V\* |
| Precisão dos aparelhos | Mi Band contra polissonografia: superestimou o sono total em ~70 min, detectou só **5,5%** dos períodos acordado e acertou 53% das fases (acordado, leve, profundo). **Tempo na cama** foi a medida confiável de todos os aparelhos [S8]. Em 7 aparelhos de consumo, sensibilidade para sono > 0,93 e especificidade para vigília de 0,18 a 0,54 [S9]. Num estudo de 11 aparelhos (2023), o melhor F1 macro de fases foi 0,69 [S10] | estudos de validação pequenos; firmware muda rápido | V (S8), V\* (S9, S10) |

### 1.2 O que isso quer dizer para o app

1. **Uma meta de regularidade faz sentido; uma meta de "pontuação de sono" não.** A regularidade é o
   que a evidência mais apoia e é a única coisa que o próprio dono controla de forma direta. Fases e
   notas dependem de medida ruim e alimentam a ortossonia (I, a partir de [S2], [S7], [S8]).
2. **Acordar é a ponta mais útil.** Ela é observável sem aparelho (a pessoa sabe a hora em que
   levantou), começa o dia do Hoje e é mais estável que a hora de deitar (I).
3. **Folga nos dias livres é coerente com a evidência.** "5 de 7 dias" deixa o fim de semana fora,
   o que bate com a recuperação de 1 a 2 h nos dias de folga [S4] (I).
4. **Duração entra como informação, não como meta.** Mostrar "noite de 6 h 50" basta; transformar em
   barra vermelha abaixo de 7 h vira cobrança (I, pelo princípio "sem culpa" do brief).
5. **O app não é tratamento.** Dicas de higiene isoladas têm efeito fraco e insônia crônica pede
   TCC-I com profissional [S6]. O app não dá conselhos de sono (I).
6. **O SRI pode ser calculado com registro manual**, porque o estudo original usou diário [S3]. Mas
   não vale mostrar um índice de 0 a 100: a frase "acordou dentro da janela em 5 de 7 dias" diz o
   mesmo para uma pessoa só (I).

### 1.3 Sono sem culpa no TomorrowPath

**Janela de sono.** Em Ajustes › Rituais, o dono define, por dia da semana, a hora de acordar e a de
dormir (exemplo, hipótese: dias úteis 07:00–23:30; sábado e domingo 08:30–00:30). Sem janela
definida, o Hoje usa a janela de capacidade que já existe (08:00–18:00 no apêndice do brief).

**Pontas da linha do horizonte.** A linha do Hoje vai do acordar ao dormir.

| Situação | O que a linha mostra |
|---|---|
| Sem registro de hoje | ponta esquerda na hora planejada de acordar, traço leve |
| Com registro de hoje (manual ou aparelho) | ponta esquerda na hora real ("acordou 07:40"), traço cheio |
| Evento ou tarefa depois da hora de dormir | aparece além da ponta direita, esmaecido, com o rótulo "depois de dormir" (sem cor de alerta) |
| Hábito ligado ao fim do dia (ex.: "leitura antes de dormir") | ancorado logo antes da ponta direita |
| Encerramento | a ponta direita fica marcada com o ícone de lua; a noite já passou não é desenhada |

A janela de **capacidade** (de onde sai o Livre) continua separada e cabe dentro da janela de sono. A
janela de sono não muda a conta de `03-arquitetura.md` §5.1 (I, decisão proposta).

**Hábito com folga.** A meta de sono é um hábito comum do F-23, com uma regra opcional:

| Campo | Exemplo | Observação |
|---|---|---|
| Nome | "Acordar até 07:30" | o dono escolhe acordar ou deitar; recomendo acordar |
| Regra | horário 07:00, folga 30 min | 30 min é hipótese minha; o painel da NSF não dá número [S4] |
| Frequência | 5 de 7 dias | usa `frequency_n`/`frequency_days` que já existem |
| Versão mínima | "levantei até 08:00" | conta como `mínimo`, como em qualquer hábito |
| Força | fórmula do Loop, sem zerar | igual aos outros hábitos (§5.2) |

O registro de sono marca o hábito sozinho (feito, mínimo ou nada). **Sem registro, o dia fica
desconhecido, nunca vira falta** (regra nova para hábitos automáticos). Marca manual sempre vence.

**Ligação com a capacidade do dia.** Uma única oferta, nunca automática: se a noite registrada foi
mais curta que um limite (hipótese: 6 h, ajustável), o Hoje mostra uma vez, de manhã:

> Noite de 5 h 20. Quer mais folga hoje? **Folga 40%** · Manter 30%

Aceitar muda a folga só daquele dia (o Livre de 4 h 43 do exemplo cairia para 4 h 03, com
`floor(405 × 0,6) = 243 min`). Recusar não pergunta de novo no mesmo dia.

**Textos (seguindo `02-voz-e-tom.md`: número antes de adjetivo).**

| Lugar | Texto |
|---|---|
| Hoje, manhã | "Acordou 07:10, dentro da janela." |
| Hoje, manhã sem registro | "Acordou na hora de sempre? **Sim** · Ajustar" |
| Semana | "Acordou dentro da janela em 5 de 7 dias. Noites entre 6 h 30 e 7 h 50." |
| Ano (almanaque) | "Em 2026, 71% dos dias úteis começaram dentro da janela." |

**Nunca:** nota de sono, fases do sono, comparação com outras pessoas, sequência que zera,
notificação à noite, barra vermelha de "dormiu pouco", dica de higiene não pedida. O sono inteiro
pode ser desligado em Ajustes; desligado, nada aparece e nada é pedido.

---

## 2. Integração com smart band

### 2.1 O problema de base

O TomorrowPath roda no PC com Windows; o celular só abre a PWA pela tailnet. O dado de sono nasce no
pulso, passa pelo celular e, na maioria das marcas, vai para a nuvem do fabricante. Há três jeitos
de trazê-lo ao PC:

| Rota | Como | Bom | Ruim |
|---|---|---|---|
| A. API na nuvem | o PC puxa da nuvem do fabricante com OAuth ou chave | automático, sem nada no celular | dado passa pela nuvem; conta de desenvolvedor; regras mudam |
| B. Arquivo | exportação manual ou agendada (SQLite, ZIP, XML, CSV) que chega ao PC | local, sem conta de desenvolvedor | esquema do arquivo muda sem aviso; precisa de um jeito de levar o arquivo |
| C. App no celular | um app Android lê o Health Connect e envia ao PC | é a rota oficial no Android | exige app nativo; a PWA não lê o Health Connect, que é um SDK do Android (I, a partir de [H1]) |

A rota C está fora: o projeto não tem nem planeja app Android nativo. As opções reais são A e B.

### 2.2 Tabela de integrações

| Fonte | Sono? | Como | Custo | Conta de dev / aprovação | Termos e privacidade | Serve ao app no PC? |
|---|---|---|---|---|---|---|
| **Health Connect** (Android) | sim: sessão com início, fim e fases (profundo, leve, REM, acordado) (V [H2]) | SDK no aparelho; leitura padrão só dos **30 dias** anteriores à primeira permissão, mais histórico exige outra permissão (V\* [H3]). **Exportação agendada** diária, semanal ou mensal, num ZIP para um provedor de nuvem (V [H4]); o ZIP contém um SQLite sem criptografia (V [H5]) | grátis | nenhuma para exportar; app que lê precisa de permissão do usuário | dados no aparelho (V [H1]); a exportação vai para a nuvem escolhida e sai sem criptografia (V [H5]) | **só por arquivo**: exportação agendada para o Google Drive, que o Drive para computador sincroniza (I). Esquema do SQLite não documentado (I) |
| **Google Fit REST API** | tinha | REST | — | **sem cadastro novo desde 01/05/2024**; suporte até o fim de 2026; "não há alternativa à Fit REST API" (V [H1]) | — | **não**: acabando |
| **Fitbit Web API** → **Google Health API** | sim: sessão com fases, eficiência, despertares curtos (V [G1]) | REST em nuvem com OAuth do Google | grátis (NV) | Fitbit Web API sem suporte desde 30/09/2026 e **desligada em 02/11/2026** (V [G1]). Na Google Health API, a maioria dos escopos é **restrita**: app não verificado fica limitado a 100 usuários; verificação exige avaliação de segurança anual (CASA) (V [G2]) | dado na nuvem do Google; o app Fitbit virou "Google Health" em maio/2026 (V\* [G3]) | **sim, tecnicamente** (mesmo OAuth do Google Agenda, com um escopo restrito a mais). Uso pessoal sem verificação parece caber nos 100 usuários (I); API recém-migrada, risco de mudança |
| **Fitbit / Google Health, exportação** | sim | Google Takeout com JSON/CSV (V\* [F1]) | grátis | nenhuma | — | sim, manual (I) |
| **Garmin Personal API** | provável: "Health Data (JSON)" (V [GA1]); repositórios e matérias citam sono e VFC (V\* [GA3]) | chave pessoal gerada nas configurações do Garmin Connect na web; **só puxar** (pull) (V [GA1]); chave vale de 30 dias a 1 ano (V\* [GA3]) | grátis para pessoa física (V\* [GA3]) | **nenhuma aprovação** para o nível pessoal (V [GA2]); níveis Starter/Enterprise são para empresas (V [GA1]) | dado na nuvem da Garmin; só os seus próprios dados (V [GA1]) | **sim, e é o mais simples**: o PC puxa JSON com uma chave. Aberta em 21/10/2026; conteúdo exato de sono e limites de uso ainda não confirmados (V\* [GA2]) |
| **Garmin, exportação** | sim, JSON de sono na exportação de dados da conta (V\* [GA4]) | pedido de exportação da conta | grátis | nenhuma | — | sim, manual (I) |
| **Xiaomi** (Mi Fitness) | sim | não achei API pública (NV). O app escreve sono no Health Connect; análise detalhada fica no app (V\* [X1]) | grátis | — | dado na nuvem da Xiaomi (I) | só via Health Connect (arquivo) ou Gadgetbridge |
| **Zepp / Amazfit** | sim | sem API pública encontrada (NV); escreve sono (duração, início e fim) no Health Connect nos modelos recentes; cada trecho da noite pode virar uma sessão separada (V\* [Z1]) | grátis | — | dado na nuvem da Zepp (I) | só via Health Connect (arquivo) ou Gadgetbridge |
| **Samsung Health** | sim (V\* [SA1]) | **Samsung Health Data SDK**, só Android; produção exige parceria aprovada pela Samsung (V\* [SA1]). Exportação manual em CSV ou JSON no app, com escolha de "Sono" (V\* [SA2]) | grátis | parceria Samsung para o SDK | dado na nuvem da Samsung | só por arquivo manual ou Health Connect (I) |
| **Apple Health** | sim: categorias inBed, asleepCore, asleepDeep, asleepREM; amostras se sobrepõem e somar tudo conta em dobro (V\* [AP1]) | HealthKit só no iPhone (I). Exportação manual no app Saúde: ZIP com XML grande (V\* [AP2]) | grátis | — | dado no aparelho e no iCloud (I) | só por arquivo manual; não há caminho para Windows (I) |
| **Oura** | sim (escopo "daily") (V\* [O2]) | API v2 com OAuth2; tokens pessoais **descontinuados** (V\* [O2]); dados também baixáveis pelo Membership Hub (V [O1]) | **anel Gen3 ou mais novo exige assinatura ativa** para a API (V [O1]) | app OAuth próprio (V [O1]) | nuvem da Oura | sim, mas paga assinatura e é anel, não pulseira |
| **WHOOP** | sim (escopo `read:sleep`) (V\* [W2]) | API v2 com OAuth2 | assinatura do WHOOP (I) | app novo começa no nível Sandbox com **até 10 membros** (V [W1]) | nuvem da WHOOP | sim, mas exige assinatura (I) |
| **Withings** | sim: resumo da noite com eficiência, nota, ronco, episódios REM (V [WI1]) | **Public API sem contrato**, voltada a desenvolvedores individuais; OAuth2; não puxar mais que 1 vez a cada 10 min por usuário (V [WI1]) | não informado (NV) | criar app no painel de desenvolvedor (V [WI1]) | nuvem da Withings | sim; útil se o dono preferir um sensor sob o colchão a uma pulseira (I) |
| **Gadgetbridge** | sim: horas de sono; fases nos modelos novos que mandam as próprias; nas Mi Band antigas, fases imprecisas (V [GB5]) | app Android livre que conversa direto com a pulseira, **sem o app do fabricante** (V [GB1]). **Exportação automática** do banco SQLite ou ZIP para uma pasta escolhida, em intervalo configurável (V [GB3]). Também escreve sono no Health Connect, com relatos de falha (V [GB4], V\* [GB8]) | grátis, AGPLv3 (V [GB1]) | nenhuma | dado fica no celular (I). **Porém**: Xiaomi e Amazfit novos exigem parear uma vez no app do fabricante para tirar a chave, que fica no servidor deles; desparear ou resetar invalida a chave (V [GB7]) | **sim, o mais local**: arquivo SQLite que chega ao PC. Tabelas variam por aparelho (V [GB2]) |

### 2.3 Notas que mudam a decisão

- **Health Connect é a peça central no Android, mas não serve a uma PWA.** A própria Google diz que o
  Health Connect guarda os dados no aparelho e aponta a Google Health API como opção em nuvem [H1].
  Para o PC, sobra a exportação agendada: depende do Drive (ou outro provedor), sai sem criptografia
  e tem esquema não documentado [H4], [H5].
- **Garmin mudou há 3 dias.** Até 20/10/2026 a Garmin não tinha acesso pessoal; agora tem nível
  Personal, sem aprovação [GA1], [GA2]. É a rota A mais limpa que existe hoje para um app no PC. Ainda
  falta confirmar, na documentação da API, quais campos de sono vêm e o limite de chamadas (NV).
- **Google é viável, mas com atrito.** O dono já terá um projeto OAuth do Google para a agenda
  (`04-integracoes.md`, publicado "In production" sem verificação). Somar um escopo restrito de sono
  provavelmente mostra a tela de app não verificado e fica no limite de 100 usuários, o que basta
  para uso pessoal (I, a partir de [G2]). A API acabou de trocar de geração; conto com mudanças.
- **Gadgetbridge é o mais local, e o mais frágil.** Não depende de nuvem depois de pareado, mas o
  primeiro pareamento de Xiaomi/Amazfit passa pelo app e pela conta do fabricante [GB7], o suporte
  varia por modelo [GB5], [GB6] e o banco exportado muda de tabela conforme o aparelho [GB2].
- **Oura, WHOOP e Samsung ficam fora.** Os dois primeiros exigem assinatura [O1] (WHOOP: I); a
  Samsung exige parceria para o SDK [SA1].

---

## 3. Recomendação

### 3.1 O que eu faria

1. **Não comprar pulseira por causa do TomorrowPath.** O que o app precisa para a janela e para o
   hábito (hora de acordar e de deitar) o dono sabe sem aparelho. A pulseira acrescenta minutos
   dormidos, que são a medida menos confiável [S8], [S9].
2. **Sem pulseira: registro de 1 toque no celular.**
   - De manhã, o Hoje no celular pergunta "Acordou na hora de sempre?". **Sim** grava a janela
     planejada como real; **Ajustar** abre dois seletores (deitou, acordou) em passos de 15 min.
   - Opcional, para quem quiser precisão: botões "Vou dormir" (no encerramento) e "Acordei" (no
     primeiro acesso do dia), que gravam o instante.
   - Usa a fila offline que o F-05 já prevê para hábitos: registro de sono é por dia, então dois toques
     viram um (I, mesma regra de `04-integracoes.md`).
3. **Se o dono decidir comprar uma pulseira:**

| Se o dono... | Escolha | Por quê | Como chega ao PC |
|---|---|---|---|
| quer o mais local e usa Android | pulseira marcada "Highly" ou "Mostly supported" no site do Gadgetbridge na data da compra (hoje: Amazfit Band 7, Mi Band 8, Mi Band 9 e 10 "mostly") [GB5], [GB6] | dado fica no celular; sem conta de desenvolvedor | exportação automática do SQLite para uma pasta; no começo, **enviar o arquivo pela PWA**, que já recebe arquivos do celular (F-04); se virar rotina, sincronizar a pasta com o PC (I) |
| quer o mais simples, aceita a nuvem | Garmin (qualquer modelo com sono) | chave pessoal, o PC puxa JSON, nada no celular [GA1] | rota A, uma chamada por dia |
| já tem Fitbit/Pixel Watch | Google Health API | mesmo OAuth da agenda | rota A, escopo restrito, sem verificação (I) |
| usa iPhone | nenhuma integração automática | não há caminho do HealthKit ao Windows (I) | exportação manual do app Saúde, se quiser histórico |

Minha escolha, se o dono pedir uma só: **Garmin pela Personal API**, depois de confirmar na
documentação que o sono vem com início e fim. É a única rota oficial, sem aprovação, que o PC
resolve sozinho. Se a privacidade pesar mais que a conveniência, Gadgetbridge.

### 3.2 Em que fase entra

| Fase | O que entra | Por quê |
|---|---|---|
| MVP fase 2 (Tempo) | **janela de sono** em Ajustes › Rituais; pontas da linha do horizonte | o Hoje precisa das pontas de qualquer jeito; custo baixo; nenhum rastreamento |
| V1 | registro de 1 toque; hábito com regra de horário; oferta de folga depois de noite curta; frase da Semana | depende do hábito (F-23) e do celular (F-04/F-05) prontos |
| V2 | **um** adaptador de importação, o da pulseira que o dono tiver | não vale escrever adaptador para aparelho que ninguém usa; as APIs estão mudando agora |
| Nunca (por ora) | fases do sono, nota, frequência cardíaca, correlação sono × gasto | medida fraca [S8]; motor de correlação já foi descartado no banco de ideias |

O MCP somente leitura (F-44) não expõe sono por padrão: é dado de saúde (I).

### 3.3 O que muda no modelo de dados

Mudanças sobre `docs/plan/03-arquitetura.md` §4. Todas opcionais: sem sono configurado, nada muda.

| Tabela | Mudança | Regras |
|---|---|---|
| `settings` | `sleep_enabled` (padrão falso); `sleep_window` por dia da semana `{wake, bed}` em hora local; `short_night_min` (padrão 360) | `bed` pode passar da meia-noite; sem janela, o horizonte usa a janela de capacidade |
| `sleep_night` (nova) | `id`, `wake_date` (data civil do acordar), `bed_at`, `wake_at` (instantes com fuso), `asleep_min?`, `source` (`manual`, `confirmado`, `gadgetbridge`, `garmin`, `google_health`), `source_ref?`, `recorded_at` | a noite pertence ao dia em que a pessoa acorda (I; o app Saúde da Apple também agrupa de noite a noite [AP1]). Única por `(wake_date, source)`. Na leitura, manual vence; aparelho só preenche dia sem registro manual. `asleep_min` só vem de aparelho e é rotulado como estimativa. Cochilos não entram |
| `habit` | `auto_rule?`: esquema fechado `{kind: acordar_ate \| deitar_ate, time, tolerance_min}` | sem regra, o hábito funciona como hoje |
| `habit_record` | `origin` ganha o valor `sono` | marca automática a partir de `sleep_night`; marca manual sobrescreve; **sem `sleep_night`, o dia não vira falta** |
| `day_override` (nova) | PK `local_date`, `folga` | só a oferta de "mais folga hoje" escreve aqui; capacidade do dia usa essa folga se existir |
| Importação | reaproveitar o lote de importação dos extratos (origem, contagem, desfazer), sem revisão item a item | dado de baixo risco; desfazer o lote apaga só as noites que ele trouxe (I) |

API: `PUT /time/sleep/{wake_date}` (idempotente, como os hábitos), `DELETE` do mesmo recurso,
`GET /time/sleep?from=&to=`. O `GET /rituals/today` passa a trazer a janela do dia e a noite
registrada, se houver.

### 3.4 Riscos e perguntas abertas

| Risco ou pergunta | Proposta |
|---|---|
| O celular do dono é Android ou iPhone? | Não achei no projeto. Muda só a V2; a janela e o registro manual servem aos dois |
| A Personal API da Garmin tem 3 dias de vida | confirmar campos de sono e limites na documentação antes de recomendar a compra |
| O registro de sono vira cobrança | sem nota, sem notificação noturna, sem falta por ausência de registro; pode desligar tudo |
| Esquema do SQLite do Gadgetbridge ou do Health Connect muda | adaptador com fixture real e teste; se quebrar, a importação para e avisa, o resto do app segue |
| Hora de verão e fuso | `bed_at`/`wake_at` com fuso, como os eventos da agenda (I) |

---

## 4. Itens não verificados

- Conteúdo exato do "Health Data" da Garmin Personal API, limites de chamada e se há histórico.
- Se a Google Health API cobra algo e se um app pessoal "In production" com escopo restrito exige
  verificação para funcionar com uma conta só.
- Data exata em que os tokens pessoais da Oura deixaram de funcionar (só fontes secundárias).
- Preço da Withings Public API (a página lida não diz).
- APIs públicas da Xiaomi (Mi Fitness) e da Zepp: não encontrei nenhuma.
- Menus exatos de exportação da Samsung, da Zepp e da Garmin (só fontes secundárias).
- O texto completo de Chinoy et al. (2021) e de Baron et al. (2017): li resumos.

## 5. Fontes

Todas acessadas em 24/10/2026.

**Sono**

- [S1] Watson et al., consenso AASM/SRS, *Sleep* 2015;38(6):843–844 — https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/ (V\*)
- [S2] Zuraikat et al., editorial sobre Windred et al. (*Sleep* 2024, UK Biobank) — https://pmc.ncbi.nlm.nih.gov/articles/PMC10782489/ (V); página do UK Biobank — https://www.ukbiobank.ac.uk/publications/sleep-regularity-is-a-stronger-predictor-of-mortality-risk-than-sleep-duration-a-prospective-cohort-study/ (V\*)
- [S3] Phillips et al., *Scientific Reports* 7:3216 (2017), doi:10.1038/s41598-017-03171-4 — PDF em https://dash.harvard.edu/server/api/core/bitstreams/7312037e-385a-6bd4-e053-0100007fdf3b/content (V)
- [S4] National Sleep Foundation, consenso sobre regularidade (*Sleep Health* 9(6):801–820, 2023), comunicado de 06/09/2023 — https://www.thensf.org/sleep-schedules-sleep-timing-guideline/ (V)
- [S5] Irish et al., "The role of sleep hygiene in promoting public health", *Sleep Medicine Reviews* 22:23–36 — https://pmc.ncbi.nlm.nih.gov/articles/PMC4400203/ (V\*)
- [S6] AASM, diretriz de tratamentos comportamentais para insônia crônica (2021) — https://aasm.org/new-guideline-supports-behavioral-psychological-treatments-for-insomnia/ (V\*)
- [S7] Baron et al., "Orthosomnia", *J Clin Sleep Med* 13(2):351–354 (2017) — https://pubmed.ncbi.nlm.nih.gov/27855740/ (V\*); Sleep Foundation — https://www.sleepfoundation.org/sleep-tracking/orthosomnia (V\*)
- [S8] Ameen et al., "About the Accuracy and Problems of Consumer Devices in the Assessment of Sleep", *Sensors* 19(19):4160 (2019) — https://pmc.ncbi.nlm.nih.gov/articles/PMC6806072/ (V)
- [S9] Chinoy et al., *Sleep* (2021), resumo da Sleep Foundation — https://sleepfoundation.org/sleep-news/new-research-evaluates-accuracy-of-sleep-trackers (V\*)
- [S10] Lee et al., 11 rastreadores de consumo, *JMIR mHealth* (2023) — https://mhealth.jmir.org/2023/1/e50983 (V\*)

**Google, Android e Fitbit**

- [H1] Google Fit Migration FAQ (atualizada em 21/08/2026) — https://developer.android.com/health-and-fitness/health-connect/migration/fit/faq (V)
- [H2] Health Connect, experiências de sono — https://developer.android.com/health-and-fitness/health-connect/experiences/sleep (V)
- [H3] Referência `HealthPermission` (histórico e leitura em segundo plano) — https://developer.android.com/reference/kotlin/androidx/health/connect/client/permission/HealthPermission (V\*)
- [H4] Ajuda do Android, backup e exportação do Health Connect — https://support.google.com/android/answer/15323271 (V)
- [H5] Android Authority, teste da exportação do Health Connect — https://www.androidauthority.com/health-connect-data-backup-3498985/ (V)
- [G1] Google Health API, sono (atualizada em 22/09/2026) — https://developers.google.com/health/data-types/sleep (V)
- [G2] Google Health API, verificação de app — https://developers.google.com/health/app-verification (V)
- [G3] 9to5Google, fim do Google Fit e app Google Health (07/05/2026) — https://9to5google.com/2026/05/07/google-fit-shut-down-health-replacement-migration-tool-coming/ (V\*)
- [F1] Exportação do Fitbit pelo Google Takeout — https://takeoutday.org/guides/fitbit-data-export (V\*)

**Garmin**

- [GA1] Garmin Connect Developer Program, visão geral — https://developer.garmin.com/gc-developer-program/overview (V)
- [GA2] the5krunner, "Garmin Personal API Key 2026" (22/10/2026) — https://the5krunner.com/2026/10/22/garmin-personal-api/ (V)
- [GA3] Gadgets & Wearables (21/10/2026) — https://gadgetsandwearables.com/2026/10/21/garmin-connect-personal-api-health-data-access/; iDevice, "free personal keys" — https://idevice.com/garmin-reopens-its-connect-api-with-free-personal-keys-and-a-fee-for-big-apps; garmin-personal-mcp — https://github.com/Mason-Levyy/garmin-personal-mcp (V\*)
- [GA4] Fórum Garmin, exportação de sono — https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/116254/export-sleep-data-to-excel/651425 (V\*)

**Gadgetbridge**

- [GB1] Página inicial — https://gadgetbridge.org/ (V)
- [GB2] Gestão de dados — https://gadgetbridge.org/internals/development/data-management/ (V)
- [GB3] Exportação automática — https://gadgetbridge.org/internals/automations/auto-export/ (V)
- [GB4] Integração com Health Connect — https://gadgetbridge.org/basics/integrations/health-connect/ (V)
- [GB5] Aparelhos Xiaomi — https://gadgetbridge.org/gadgets/wearables/xiaomi/ (V)
- [GB6] Aparelhos Amazfit — https://gadgetbridge.org/gadgets/wearables/amazfit/ (V)
- [GB7] Pareamento com servidor Huami/Xiaomi — https://gadgetbridge.org/basics/pairing/huami-xiaomi-server/ (V)
- [GB8] Issue #6297, sono não enviado ao Health Connect — https://codeberg.org/Freeyourgadget/Gadgetbridge/issues/6297 (V\*)

**Outros fabricantes**

- [X1] FitMesh, Mi Fitness → Health Connect — https://www.fitmesh.fit/en/sync/xiaomi-mi-band (V\*)
- [Z1] FitMesh, Zepp → Health Connect — https://www.fitmesh.fit/en/sync/amazfit-zepp (V\*)
- [SA1] Junction, guia Samsung Health — https://docs.junction.com/wearables/guides/samsung-health (V\*)
- [SA2] TakeoutDay, exportação do Samsung Health — https://takeoutday.org/guides/how-to-export-samsung-health-data (V\*)
- [AP1] Apple, `HKCategoryValueSleepAnalysis` — https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis (V\*); fórum de desenvolvedores — https://developer.apple.com/forums/thread/725166 (V\*)
- [AP2] Comunidade Apple, exportar dados do app Saúde — https://discussions.apple.com/thread/255890117 (V\*)
- [O1] Oura, "The Oura API" — https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API (V)
- [O2] README do cliente `@pinta365/oura-api` (tokens pessoais descontinuados) — https://jsr.io/@pinta365/oura-api (V\*)
- [W1] WHOOP, App Approval — https://developer.whoop.com/docs/developing/app-approval (V)
- [W2] Terra, "WHOOP API in 2026" — https://tryterra.co/blog/whoop-api-data-access-permissions-limitations-2026 (V\*)
- [WI1] Withings, referência da API para agentes — https://developer.withings.com/llms.md (V)

---

## 6. Xiaomi Smart Band (Mi Band)

Acrescentado em 25/10/2026 (iteração 4, R12). Parte das decisões do dono em
`docs/plan/06-decisoes-pendentes.md`: celular **Android** (#3) e sono a partir do que uma **Xiaomi
Smart Band** consegue entregar (#7). Com isso, a pergunta "Android ou iPhone?" de §3.4 está
respondida. Para a Mi Band, esta seção substitui a linha "quer o mais local" da tabela de §3.1. As
fontes estão em §6.7, com o prefixo MB. As marcas (V), (V\*), (I) e (NV) são as mesmas do começo do
documento, com acesso em 25/10/2026.

### 6.0 Resumo

- **A Mi Band mede bem o bastante o que o TomorrowPath usa:** a hora de deitar e a de acordar. Mede
  mal os minutos acordados no meio da noite e as fases. Contra polissonografia, a Mi Band 5 contou
  30 min a mais de sono e acertou só 35% dos trechos acordados [MB10].
- **No Android há três saídas reais:** (1) o Mi Fitness grava no Health Connect, que exporta um ZIP
  por dia para a nuvem; (2) o **Gadgetbridge** substitui o Mi Fitness e exporta um SQLite para uma
  pasta do celular; (3) o pedido de dados da conta Xiaomi manda CSVs por e-mail, uma vez.
- **Recomendo:** Gadgetbridge com exportação automática do banco e a pasta sincronizada com o PC pelo
  **Syncthing-Fork**. É a rota mais local e, depois de montada, não pede nada no dia a dia. Vale para
  as Smart Band 8, 9, 10 e 10 Pro. Reserva: exportação diária do Health Connect (para 8 Pro, 9 Pro ou
  se o dono quiser manter o Mi Fitness).
- **O que entra:** sono (deitar, acordar, minutos dormidos como estimativa) na **V2**, como o único
  adaptador de pulseira. Passos e FC de repouso do dia, opcionais e desligados, só como número.

### 6.1 Modelos atuais e o que medem

**Modelos e apps** (V [MB1], [MB2]; V\* [MB11], [MB12]):

| Modelo | App oficial | Gadgetbridge (rótulo do site) | Observação |
|---|---|---|---|
| Smart Band 8 | Mi Fitness | **Highly supported**; testado nos firmwares 2.1.8, 2.2.12 e 2.3.14 | o firmware 2.1.8 pode ter problema de sincronização |
| Smart Band 8 Pro | Mi Fitness | Unknown support (experimental, não testado) | — |
| Smart Band 8 Active | Mi Fitness | Unknown support | — |
| Smart Band 9 | Mi Fitness | **Mostly supported** | alarme não configura; treino com GPS precisa de um tempo de espera maior |
| Smart Band 9 Pro | Mi Fitness | Unknown support (experimental) | há relato de uso com sono [MB13] |
| Smart Band 9 Active | Mi Fitness | Partially supported | faltam ajustes, como o de SpO2 |
| Smart Band 10 | Mi Fitness | **Mostly supported** | relatos de passos, FC, sono e vitalidade funcionando [MB4] |
| Smart Band 10 Pro | Mi Fitness | Mostly supported (experimental, pouco testado) | — |
| Mi Band 7 e anteriores | Zepp Life | Highly supported (4, 5, 6, 7) | outra família e outro app; fora desta análise |

O Gadgetbridge já lista uma "Mi Band 11" só nas versões noturnas, como "not yet released" (V [MB1]).
Não procurei outra informação sobre ela.

**Métricas** (Smart Band 9, 9 Pro e 10, as mais documentadas):

| Métrica | O que a pulseira entrega | Precisão conhecida | Serve ao TomorrowPath? |
|---|---|---|---|
| Sono: início e fim | detecção automática ao dormir com a pulseira (V\* [MB11]) | boa para o tempo na cama; o sono total sai inflado (+29,5 min na Mi Band 5 [MB10]; ~70 min numa Mi Band mais antiga [S8]). Um review da Band 10 achou horários de sono errados (V [MB14]) | **sim**: deitar e acordar alimentam a janela e o hábito |
| Sono: fases (leve, profundo, REM, acordado) | sim; na Band 9, a precisão alta exige ligar o monitoramento de REM (V\* [MB12]) | fraca: kappa 0,22 contra polissonografia; REM subestimado e sono profundo superestimado [MB10]. O review da Band 10 chama REM e profundo de pouco confiáveis [MB14] | não (§3.2) |
| Nota de sono, "animal do sono", análise | só no Mi Fitness, com o monitoramento avançado ligado (V\* [MB11]) | sem validação | não |
| Cochilos | menos de 3 h vira cochilo, só com início e fim, sem fases; menos de 20 min não é gravado (V\* [MB11]) | — | não: cochilo não entra (§3.3) |
| Respiração no sono | listada na Band 10 (V\* [MB15]) e na 9 Pro (V\* [MB11]) | sem validação; o Gadgetbridge não lê (V [MB3]) | não |
| Frequência cardíaca | contínua; FC de repouso (V\* [MB15]) | Mi Band 5 contra ECG na esteira: erro médio de 6,89%, dentro do limite de 10% do estudo, piorando com o esforço (V\* [MB16]). Review: Band 10 "muito mais precisa" que as anteriores (V [MB14]) | opcional: só a FC de repouso, 1 número por dia |
| SpO2 | contínua (V\* [MB15]) | "em geral precisa, com pequeno desvio" contra um oxímetro (V [MB14]) | não |
| Estresse | contínuo, a partir da variabilidade cardíaca (V\* [MB15]) | sem validação; o Health Connect não tem tipo padrão para estresse (V\* [MB17]) | não |
| Passos | sim | não achei estudo das bandas atuais (NV) | opcional: total do dia |
| Vitalidade (equivalente ao PAI) | sim (V\* [MB15]; V [MB3]) | sem validação | não |
| Exercícios | mais de 150 modos (V\* [MB14]) | — | não |
| Ciclo menstrual | não verifiquei (NV); o Gadgetbridge não implementa "Cycles" (V [MB3]) | — | não |

A Xiaomi avisa que a pulseira e o Mi Fitness não são aparelhos médicos e que os dados servem só de
referência (V\* [MB11], [MB12]).

**O que importa para o app (I):** o fim do sono é a medida mais útil e bate com o que a pessoa sabe
(a hora em que levantou). O começo pode errar por alguns minutos. "Minutos dormidos" é estimativa
otimista. A regra de §3.3 continua: o registro manual vence; a pulseira só preenche dia sem registro;
`asleep_min` aparece como estimativa.

### 6.2 Como os dados saem, num Android

O ponto de partida não muda (§2.1): a PWA não lê o Health Connect, então tudo chega ao PC como
**arquivo**. A diferença está em quem escreve o arquivo e por onde ele passa.

| Rota | Caminho | O que chega ao PC | Passa por nuvem? | Montagem | Dia a dia |
|---|---|---|---|---|---|
| **A. Mi Fitness → Health Connect → exportação** | Mi Fitness grava no Health Connect → exportação agendada diária num ZIP → app de nuvem do celular (Google Drive) → Drive para computador → pasta no PC | ZIP com um SQLite sem criptografia; esquema não documentado ([H4], [H5]) | sim: Xiaomi (o Mi Fitness sincroniza) e Google Drive | poucos toques, Android 14+ | nada; atraso de até um dia |
| **B. Gadgetbridge → pasta → Syncthing** | Gadgetbridge no lugar do Mi Fitness → exportação automática do banco para uma pasta → Syncthing-Fork → pasta no PC | arquivo SQLite `Gadgetbridge` com tabelas `XIAOMI_*` ([GB2], [MB18]) | **não**, depois de tirar a chave uma vez | 30 a 60 min, uma vez (chave, pareamento, pasta) (I) | nada; dado novo a cada desbloqueio do celular e a cada exportação |
| C. Gadgetbridge → envio pela PWA | como a B, mas o dono envia o arquivo pela tela de envio do celular (F-04) | o mesmo SQLite | não | menos que a B | um envio manual; bom para testar, ruim como rotina (I) |
| D. Pedido de dados da Xiaomi | account.xiaomi.com › Privacidade › Gerenciar seus dados › Mi Fitness › baixar → link por e-mail | CSVs por tabela, valores em JSON ([MB5], [MB6]) | sim | um pedido | não é contínuo: traz o histórico uma vez |
| E. APIs privadas da nuvem Xiaomi | ferramentas da comunidade com o login da conta | JSON/CSV | sim | — | **descartada**: API privada que "pode parar a qualquer momento" e exige guardar o token de login (V [MB7]) |
| F. Zepp Life → Google Fit → Health Connect | só Mi Band 7 e anteriores | — | sim | — | **descartada**: não serve às bandas atuais; as conexões diretas de apps pelo Google Fit acabaram em 30/06/2025 (V\* [MB19]) |

#### 6.2.1 Rota A: Mi Fitness e Health Connect

- **Quem escreve.** As Smart Band 7 Pro, 8, 9 e 10 usam o Mi Fitness (pacote `com.xiaomi.wearable`)
  (V [MB2]). Segundo integradores, o Mi Fitness grava no Health Connect desde 2024: passos, FC, sono,
  calorias e, conforme o modelo, SpO2. A ligação fica em Perfil › Dados de terceiros › Health Connect
  (V\* [MB8], [MB9], [MB17]). Não achei documentação da própria Xiaomi sobre isso (NV). O review da
  Band 10 cita sincronização com Apple Health, Google Fit, Strava e Suunto, sem falar do Health
  Connect (V [MB14]).
- **O que fica de fora.** Nota de sono, análise detalhada, vitalidade e estresse ficam no app da
  Xiaomi (V\* [MB9], [MB17]). Sobre as fases, as fontes se contradizem ("sono com fases" contra
  "duração e fases básicas") (V\* [MB9], [MB17]). Para o TomorrowPath tanto faz: basta o início e o
  fim da sessão.
- **Como chega ao PC.** Pela exportação agendada do Health Connect: diária, semanal ou mensal, num
  arquivo "Health Connect.zip", para um provedor de nuvem instalado no celular, no Android 14 ou mais
  novo (V [H4]). O ZIP traz um SQLite sem criptografia (V [H5]). O Drive para computador espelha a
  pasta no PC e o TomorrowPath lê dali (I).
- **Bom:** mantém o app oficial (nota de sono, firmware, mostradores) e não tem gambiarra de chave.
- **Ruim:** o dado passa pela nuvem da Xiaomi e pelo Google Drive. A exportação é no máximo diária,
  então o Hoje das 08:40 pode ainda não ter a noite que acabou às 07:30 (I). O esquema do SQLite do
  Health Connect não é documentado; o adaptador depende de engenharia reversa (I).

#### 6.2.2 Rota B: Gadgetbridge

- **O que é.** App Android livre que conversa direto com a pulseira, sem o app do fabricante
  ([GB1]). Versão atual: 0.95.1, de 12/10/2026 (V [MB20]).
- **A chave.** As Smart Band 8, 9 e 10 precisam de uma chave tirada do Mi Fitness uma vez (V [MB2]):
  1. parear a pulseira no Mi Fitness, com conta Xiaomi;
  2. ler a chave nos logs do app, em `/sdcard/Android/data/com.xiaomi.wearable/files/log/` (campos
     `encryptKey`, `token` ou `authKey`), por adb, MTP ou Termux, sem root. Outra opção é o "Xiaomi
     Cloud Tokens Extractor", que busca a chave na nuvem da Xiaomi;
  3. tirar as permissões do Mi Fitness ou desinstalá-lo e digitar a chave no Gadgetbridge com o
     prefixo `0x`.

  Cuidados da própria documentação: **não desparear a pulseira no Mi Fitness** (a chave deixa de
  valer); reset de fábrica muda o endereço Bluetooth e pede chave nova; a extração "falha em alguns
  casos" (V [MB2]). No relato da Band 10, o Mi Fitness precisa estar fechado e a pulseira em modo
  "conectar novo celular" (V [MB4]).
- **O que lê das Xiaomi atuais** (família "protobuf"; V [MB3]): FC e passos, calorias, SpO2,
  estresse, vitalidade, **horários e fases do sono**, estatísticas de FC (repouso, mínima, máxima,
  média), treinos. Não lê respiração no sono nem ciclo. Problema conhecido: "as fases do sono não
  funcionam em todos os aparelhos"; a sincronização foi testada sobretudo na Mi Band 8.
- **Relato da Band 10** (issue de 31/08/2025, versão 0.86.1): sono "funciona corretamente", FC em
  tempo real funciona, alertas de FC irregular não; SpO2 e estresse funcionam. Um comentário de julho
  de 2026 diz que passos, FC, sono e vitalidade funcionam (V [MB4]).
- **Sincronização com a pulseira.** Ajustes › Automações › "Auto fetch activity data" busca os dados
  a cada desbloqueio do celular, com intervalo mínimo em minutos; exige bloqueio de tela configurado
  (V\* [MB21]).
- **Exportação.** A exportação automática grava, em intervalos, o banco (só atividades, em SQLite) ou
  um ZIP completo, cada um numa pasta escolhida (V [GB3]). O banco se chama `Gadgetbridge`, sem
  extensão; as tabelas são por família de aparelho, com `device_id`; o esquema muda entre versões; e
  a própria documentação diz que a "compreensão" dos dados é em boa parte suposição (V [GB2]). Para
  Xiaomi existem `XIAOMI_SLEEP_TIME_SAMPLE` e `XIAOMI_SLEEP_STAGE_SAMPLE` (V\* [MB18]); não conferi
  as colunas (NV).
- **Health Connect, se quiser.** O Gadgetbridge também grava sessões de sono, passos, FC, FC de
  repouso, SpO2 e outros tipos no Health Connect (V [GB4]). Uma falha que perdia noites da Band 9 Pro
  foi corrigida em 28/06/2026 (V\* [GB8]). Isso serve a outros apps do celular, não ao PC.
- **Levar a pasta ao PC.** O app oficial do Syncthing para Android foi descontinuado em dezembro de
  2024 (V\* [MB22]). O substituto da comunidade, **Syncthing-Fork**, está no F-Droid, com a versão
  2.1.2.0 adicionada em 10/07/2026 (V\* [MB23]). No Windows, o Syncthing oficial tem binários e
  integrações (V [MB24]). A sincronização é direta entre os aparelhos, pela rede de casa ou pela
  tailnet que o projeto já usa (I).
- **O que o dono perde (I):** o Mi Fitness inteiro (nota de sono, "animal do sono", mostradores da
  Xiaomi e, provavelmente, atualização de firmware pelo app; NV). Dá para voltar ao Mi Fitness, mas
  desparear invalida a chave e obriga a repetir a extração [MB2].

#### 6.2.3 Rota D: pedido de dados da Xiaomi

- **Como pedir.** Em account.xiaomi.com, Privacidade › Gerenciar seus dados › Mi Fitness, botão de
  baixar, vinculando um e-mail (V\* [MB5]; a página de suporte devolveu 403, li o trecho da busca).
- **O que chega.** Segundo um conector de código aberto: link por e-mail "em geral em minutos", às
  vezes num ZIP com senha; CSVs `<data>_<conta>_MiFitness_<tabela>.csv` e um guia em PDF. O sono fica
  na tabela `fitness_data` (chaves `sleep`, `watch_night_sleep`, `watch_daytime_sleep`), com
  `heart_rate`, `resting_heart_rate`, `steps` e `spo2`; cada valor é um JSON; o fuso vem em quartos
  de hora (V\* [MB6]).
- **Para que serve.** Carga única de histórico. Dado novo pede uma nova cópia (V\* [MB6]).
- **Privacidade.** O grupo noyb abriu em jan/2025 uma reclamação sobre o Mi Fitness em que a usuária
  usou essa exportação para investigar envio de dados à China (V\* [MB25]; não consegui ler o PDF).

### 6.3 Comparação

| Critério | A. Health Connect | B. Gadgetbridge + Syncthing | D. Pedido à Xiaomi |
|---|---|---|---|
| Local | não (Xiaomi + Google Drive) | **sim** | não |
| Simples de montar | **sim** | não (chave por adb ou MTP, dois apps novos) | sim |
| Simples de manter | sim | sim, enquanto ninguém desparear a pulseira | não é contínuo |
| Noite disponível às 08:40 | talvez não (exportação diária) | sim, se o celular foi desbloqueado depois de acordar (I) | não |
| Mantém o app oficial | **sim** | não | sim |
| Formato | SQLite não documentado | SQLite parcialmente documentado, muda entre versões | CSV com JSON, sem documentação oficial |
| Quebra quando | o Google muda o esquema da exportação | o Gadgetbridge muda a tabela ou a pulseira perde a chave | a Xiaomi muda a exportação |

### 6.4 Recomendação

**O que eu faria:** a **rota B**, se a pulseira do dono for uma Smart Band 8, 9, 10 ou 10 Pro.

1. O dado de saúde fica entre o pulso, o celular e o PC, como o resto do app local-first. A extração
   da chave pede adb ou Termux, que o dono domina (I).
2. O que o TomorrowPath lê é pouco e estável: início e fim das sessões de sono e, se ligado, um total
   de passos e uma FC de repouso por dia. Se o Gadgetbridge errar as fases, nada muda no app.
3. A busca ao desbloquear o celular, com a pasta espelhada, entrega a noite antes do Hoje das 08:40.
   A rota A pode chegar só no dia seguinte.

**Quando ir para a rota A:** pulseira 8 Pro ou 9 Pro (suporte "desconhecido"), extração da chave
falhou, ou o dono quer manter a nota de sono do Mi Fitness. Aí: ligar a exportação diária do Health
Connect para o Google Drive e apontar o TomorrowPath para a pasta do Drive no PC. O registro de um
toque continua cobrindo a manhã.

**A rota D** fica para depois, e só se o dono quiser o sono antigo no Ano. Sem ela o app funciona igual.

**Montagem da rota B (para o guia do dono, não para o app):**

1. Instalar Gadgetbridge e Syncthing-Fork pelo F-Droid; instalar o Syncthing no PC.
2. Tirar a chave do Mi Fitness ([MB2]), desinstalar o Mi Fitness e parear no Gadgetbridge.
3. No Gadgetbridge, ligar a busca ao desbloquear (intervalo mínimo de 60 min, hipótese) e a
   exportação automática do **banco** para a pasta `Gadgetbridge-export` (intervalo de 1 h,
   hipótese; não conferi as opções, NV).
4. No Syncthing, compartilhar a pasta só no sentido celular → PC ("só enviar" no celular), para uma
   pasta fora do repositório e fora de qualquer nuvem (I).
5. Em Ajustes › Integrações do TomorrowPath, apontar a pasta e escolher o aparelho (se houver mais de
   um `device_id`).

**Como o TomorrowPath lê (desenho para a V2, I):**

- Ao abrir o app e a cada hora, ver se o arquivo mudou (data e tamanho). Se mudou, copiar para um
  temporário e abrir a cópia **só para leitura**; nunca abrir o arquivo que o Syncthing está
  escrevendo.
- Ler só o que veio depois da última importação. Cada sessão vira uma `sleep_night` com `source =
  gadgetbridge`, ligada à data do acordar. Sessões com menos de 3 h são cochilos, como na Xiaomi
  [MB11], e ficam fora.
- Gravar um lote de importação (o mesmo dos extratos, §3.3). Desfazer o lote apaga só as noites que
  ele trouxe.
- Se a tabela esperada sumir ou mudar, parar a importação e mostrar em Ajustes: "Não consegui ler o
  arquivo do Gadgetbridge de 25/10. As noites continuam pelo registro manual." O resto do app segue.
- O adaptador nasce com uma fixture tirada de um arquivo real do dono e **anonimizada**; o arquivo
  real nunca entra no repositório (`05-plano-de-implementacao.md`, regra 10).

**Que dados entram e em que fase:**

| Fase | O que entra | Observação |
|---|---|---|
| MVP fase 2 | nada da pulseira; janela de sono (§3.2) | sem mudança |
| V1 | registro de um toque (§3.2). O dono já pode montar a rota B e mandar o arquivo pela PWA (rota C) | serve para tirar a fixture real antes do adaptador |
| **V2** | **adaptador da rota B** (ou da A): `sleep_night` com deitar, acordar e `asleep_min` como estimativa; marca automática do hábito de acordar | um só adaptador, o da rota que o dono usa |
| V2, opcional | passos do dia e FC de repouso do dia, **desligados por padrão** | só como número na Semana e no Ano ("Média de 7.900 passos por dia nesta semana."), sem meta, sem cor, sem alerta. Revê o "nunca" de §3.2 só para a FC de repouso, um número por dia |
| Depois, se pedir | histórico pela rota D | carga única |
| Nunca (por ora) | fases, nota de sono, SpO2, estresse, vitalidade, cochilos, FC minuto a minuto | medida fraca ou sem uso no app [MB10], [MB14] |

**Mudanças no modelo de dados (sobre §3.3):**

| Tabela | Mudança |
|---|---|
| `sleep_night` | `source` ganha `health_connect` (rota A); `gadgetbridge` já estava previsto |
| `daily_metric` (nova, opcional) | `local_date`, `kind` (`passos`, `fc_repouso`), `value`, `source`, `import_batch_id`; única por `(local_date, kind, source)`; só existe se a opção for ligada |
| `settings` | `health_import_folder`, `health_import_device_id?`, `daily_metrics_enabled` (padrão falso) |

O MCP (F-44) continua sem expor sono, passos ou FC por padrão (§3.2).

### 6.5 Riscos

| Risco | Efeito | Proposta |
|---|---|---|
| Desparear ou resetar a pulseira | a chave deixa de valer [MB2] | o guia diz isso em destaque; o app mostra "Nenhuma noite nova desde 22/10." depois de 3 dias sem dado (I) |
| O Gadgetbridge muda as tabelas Xiaomi | a importação para | fixture e teste; aviso em Ajustes; o registro manual cobre |
| Syncthing-Fork é projeto pequeno, fora da Play Store [MB22] | a sincronização para | a rota C (envio pela PWA) é a reserva; trocar de ferramenta só muda a pasta |
| Firmware novo quebra o suporte | a pulseira para de sincronizar | não atualizar firmware sem olhar o site do Gadgetbridge (I) |
| Noite errada (deitou e ficou no celular) | deitar adiantado | o manual vence; a Semana mostra faixas, não minutos exatos |
| Exportação do Health Connect sem criptografia no Drive (rota A) [H5] | dado de saúde na nuvem | só se o dono escolher a rota A; o guia avisa |

### 6.6 Perguntas para o dono

1. Qual é o modelo exato da pulseira (8, 9, 10, Pro ou Active)? Decide entre a rota B e a A.
2. Ela já está pareada no Mi Fitness, e o dono faz questão da nota de sono do app?
3. O Android do celular é 14 ou mais novo? Só importa para a rota A [H4].
4. Quer o histórico antigo no Ano (rota D) ou basta a partir da V2?

### 6.7 Fontes da seção 6

Todas acessadas em 25/10/2026.

- [MB1] Gadgetbridge, aparelhos Xiaomi — https://gadgetbridge.org/gadgets/wearables/xiaomi/ (V)
- [MB2] Gadgetbridge, pareamento com servidor Huami/Xiaomi (chave) — https://gadgetbridge.org/basics/pairing/huami-xiaomi-server/ (V)
- [MB3] Gadgetbridge, relógios Xiaomi protobuf — https://www.gadgetbridge.org/basics/topics/xiaomi-protobuf/ (V)
- [MB4] Gadgetbridge, issue #5323 "[Mi Smart Band 10] My Experience" — https://zff.dev/Freeyourgadget/Gadgetbridge/issues/5323 (V)
- [MB5] Xiaomi, "How to download/export data from Mi Fitness App?" — https://www.mi.com/global/support/article/KA-11566/ e tradução em https://www.mi.com/fr/support/article/KA-09814/ (V\*: as duas devolveram 403; li o trecho da busca)
- [MB6] open-health-sync, conector Xiaomi — https://github.com/soma-intelligence/open-health-sync/blob/main/docs/connectors/xiaomi.md (V\*)
- [MB7] Mi Fitness Data Bridge (projeto não oficial) — https://glama.ai/mcp/servers/f6q9hydd94 (V)
- [MB8] WalkFit, integração Xiaomi — https://walkfit.welltech.com/help-center/integrations-devices/xiaomi-mi-band--watch-integration/ (V\*); Sahha, integração Xiaomi — https://sahha.ai/integrations/xiaomi/ (V\*)
- [MB9] FitMesh, Mi Band — https://www.fitmesh.fit/en/sync/xiaomi-mi-band (V\*: fornecedor comercial)
- [MB10] Concheiro-Moscoso et al., "Quality of Sleep Data Validation From the Xiaomi Mi Band 5 Against Polysomnography", *J Med Internet Res* 25:e42073 (2023) — https://pmc.ncbi.nlm.nih.gov/articles/PMC10238963/ (V)
- [MB11] Xiaomi, Smart Band 9 Pro (produto e FAQ KA-515584) — https://www.mi.com/global/product/xiaomi-smart-band-9-pro/ e https://www.mi.com/uk/support/faq/details/KA-515584/ (V\*: 403; li os trechos da busca)
- [MB12] Xiaomi, Smart Band 9 — https://www.mi.com/global/xiaomi-smart-band-9 (V\*: trecho da busca)
- [MB13] Gadgetbridge, issue #6297 (Smart Band 9 Pro, HyperOS) — https://zff.dev/Freeyourgadget/Gadgetbridge/issues/6297 (V)
- [MB14] GSMArena, review da Xiaomi Smart Band 10 (20/07/2025) — https://m.gsmarena.com/xiaomi_smart_band_10_review_-news-68687.php (V)
- [MB15] Xiaomi, FAQ da Smart Band 10 (KA-579104) — https://www.mi.com/global/support/faq/details/KA-579104/ (V\*: 403; li o trecho da busca)
- [MB16] Jachymek et al., "Wristbands in Home-Based Rehabilitation — Validation of Heart Rate Measurement", *Sensors* 22(1):60 (2022) — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8747642/ (V\*: resumo)
- [MB17] FitMesh, Xiaomi e Amazfit no Health Connect — https://www.fitmesh.fit/en/blog/xiaomi-amazfit-health-connect-data-dashboard (V\*)
- [MB18] Gadgetbridge, PR #6134 (respiração no sono, tabela de fases Xiaomi) — https://zff.dev/Freeyourgadget/Gadgetbridge/pulls/6134 (V\*)
- [MB19] Welltory, conectar Mi Band — https://help.welltory.com/en/articles/3364869-how-to-connect-mi-band (V\*); Android Authority, Zepp Life — https://www.androidauthority.com/mi-fit-app-zepp-life-3266258 (V\*)
- [MB20] Gadgetbridge, blog de versões — https://gadgetbridge.org/blog/ (V)
- [MB21] Gadgetbridge, sincronização — https://gadgetbridge.org/basics/features/sync/ (V\*)
- [MB22] AlternativeTo, "The Syncthing Android app is being discontinued" (out/2024) — https://alternativeto.net/news/2024/10/the-syncthing-android-app-is-being-discontinued-but-alternatives-remain-available (V\*)
- [MB23] F-Droid, Syncthing-Fork — https://f-droid.org/packages/com.github.catfriend1.syncthingfork/ (V\*: trecho da busca)
- [MB24] Syncthing, downloads — https://syncthing.net/downloads/ (V)
- [MB25] noyb, reclamação sobre o Mi Fitness (jan/2025) — https://noyb.eu/sites/default/files/2025-01/MiFitness_complaint_redacted_FIN_EN.pdf (V\*: o PDF não abriu como texto; li o resumo da busca)

Fontes de §5 reaproveitadas aqui: [S8], [H4], [H5], [GB1]–[GB4], [GB8].
