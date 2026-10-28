# Guia do TomorrowPath

Como usar o que já está pronto. O app abre em `http://127.0.0.1:8792` (como instalar e rodar está em
[dev/rodar-e-verificar.md](dev/rodar-e-verificar.md)). Tudo fica neste PC: o banco é um arquivo local e as
chaves ficam no cofre do Windows.

Este guia cobre o tempo (Hoje, Semana, hábitos, horários e céu) e as metas e as salas. O dinheiro
(importar extrato, fechar o mês) entra aqui com a documentação da fase 1.

## O que ainda não existe

Duas coisas do plano ainda não estão no app. Ele funciona sem elas, e cada uma depende de um passo seu.

| O que | Como está hoje | O que falta |
|---|---|---|
| Agenda do Google | O Hoje diz "Sem agenda conectada, o dia conta só a janela e as tarefas." Os números usam só a janela do dia e as tarefas. | Você cria o projeto no Google Cloud e o cliente OAuth desktop (passo P-G, em [04 §1.2](plan/04-integracoes.md)). Depois vem a conexão pelo app. |
| Celular (PWA pelo Tailscale) e fila offline | O app só abre no PC. | Você instala o Tailscale no PC e no celular (passo P-T, em [dev/celular.md](dev/celular.md)). Depois vêm a instalação no celular e a fila para quando o PC estiver desligado. |

Quando cada uma entrar, este guia ganha a seção dela.

## Hoje

O Hoje responde quanto do dia sobra. A frase principal traz o número ("Hoje sobram 3 h 18.") e o subtítulo mostra
de onde ele vem: "Livre 4 h 43 · Planejado 1 h 25".

- **Livre** é o tempo da janela do dia que não está ocupado, já descontada a margem (veja "Horários").
- **Planejado** é a soma das estimativas das tarefas marcadas para hoje.
- **Sobra** é Livre menos Planejado. Se passar, a tela diz "Não cabe por 30 min.", em texto.
- Tarefa sem estimativa fica fora da conta, e a tela avisa quantas ficaram de fora.

Embaixo da frase principal ficam a linha do dia (do acordar ao dormir, com a hora de agora), o próximo passo e o
resumo de tarefas, hábitos, dinheiro (a fatura que fecha hoje, por exemplo) e salas. Marque tarefa feita e
hábito do dia direto ali.

**Volta.** Se você ficou pelo menos um dia inteiro sem abrir o app e há tarefas de dias anteriores, o Hoje
mostra a lista delas e deixa escolher: começar só com hoje, trazer para hoje ou deixar de lado. Dá para
desfazer a escolha.

**Encerrar o dia.** Depois do fim da janela, o próximo passo vira "Encerrar o dia". A tela mostra o que ficou
aberto e você decide, tarefa por tarefa: amanhã, outro dia ou deixar de lado. Uma linha de diário é opcional.
Tudo é aplicado de uma vez. Se alguma tarefa mudou enquanto você decidia, nada é aplicado pela metade. Um
dia encerrado pode ser reaberto. As tarefas que você não mexeu depois voltam ao que eram, e a tela lista as
que ficaram como estavam.

## Tarefas e captura rápida

Anote uma tarefa de qualquer tela pelo botão **Anotar** ou pela tecla `N`. Só o título é obrigatório. A
estimativa, o dia planejado, o vencimento e a área da vida podem ser preenchidos depois. A tarefa nasce
aberta e pode ficar feita ou **deixada de lado**. Deixar de lado tira a tarefa do plano sem apagar o
histórico.

A lista completa fica em Tempo › Tarefas. Se a gravação falhar, o texto continua na tela para você tentar de
novo, sem perder o que escreveu.

## Hábitos

Em Tempo › Hábitos, cada hábito tem um gatilho ("depois do café"), uma versão mínima ("só abrir o livro") e
uma frequência: todo dia, ou um número de vezes por período (3 vezes por semana, por exemplo).

- A **força** é um percentual que sobe devagar quando você faz e desce devagar quando não faz. Não existe
  sequência que zera: faltar um dia não apaga o que você construiu.
- A **versão mínima** conta como feito.
- **Hábito de 3 vezes por semana** não cobra os dias sem marca. O que conta é o total do período fechado.
- **Pausar** congela o hábito. Os dias pausados não contam como falta.
- Dias de hoje em aberto não punem: só a marca positiva entra na conta.
- Trocar a frequência vale a partir de hoje e não reescreve o passado. O período que estava aberto no
  momento da troca fica fora da conta.

A frase principal conta o que foi marcado hoje ("Hoje teve Caminhada."). Os sete últimos dias aparecem de relance
em cada linha.

## Semana

A Semana é uma revisão guiada em três fases, com o tempo de cada uma na tela: limpar (5 min), rever (5 a 10
min) e planejar (5 a 10 min). Na tela, as sete janelas mostram o planejado por dia e por área. A partir de 1024
px também dá para ver em faixas, a um toque.

- A **versão de 5 min** conta como revisão.
- Cada troca de fase grava o rascunho. Se você sair no meio, a Semana abre onde parou.
- Os gastos da semana não incluem transferências. As saídas sem categoria ou sem revisão ficam à parte.
- Ao concluir, a tela guarda uma foto dos números daquela semana. Ela não muda depois.
- Semana futura não pode ser revisada. A semana vai de segunda a domingo.

## Horários: janela do dia, margem e sono

Em Ajustes › Horários você diz a que horas seu dia começa e termina, dia da semana por dia da semana. É a
base das contas do Hoje e da Semana.

- **Janela do dia.** Horas em 24 h, como 08:00. Dormir depois da meia-noite termina o dia seguinte.
- **Margem do dia.** 20%, 30% ou 40% do tempo livre são deixados de reserva. O padrão é 30%. Dá para
  mudar a margem de um dia só.
- **Janela de sono.** Vem desligada. Ligada, acordar e dormir viram as pontas da linha do dia, e o registro da
  noite pode ser feito à mão (hora de dormir e de acordar). Desligada, nada sobre sono aparece nem é pedido.
- **Noite curta.** Com o sono ligado e uma noite abaixo do limite que você escolheu (padrão: 6 h), o Hoje
  oferece, só pela manhã, subir a margem do dia para 40%. A escolha vale para o dia e não se repete.
- Um hábito de regularidade (como "Acordar até 07:30, 5 de 7 dias") pode ser marcado sozinho pelo sono
  registrado. Dia sem registro de sono não reduz a força.

Os horários de sono não saem do PC e não ficam no navegador.

## Céu e clima

O fundo do Hoje é um céu que segue a hora: sol e lua são calculados neste PC para o Rio de Janeiro, sem
internet. De manhã cedo e no fim da tarde as cores mudam, e à noite aparecem estrelas e a lua.

- **Clima.** Vem ligado. O app pergunta o tempo ao Open-Meteo, no máximo uma vez por hora, e só a cidade
  sai do PC. O clima só tira cor e luz do céu (nuvem, chuva), nunca acrescenta. Se o Open-Meteo falhar e
  houver um contato configurado em `TOMORROW_PATH_WEATHER_CONTACT`, o app usa o MET Norway no lugar.
- **Sem clima.** Se a leitura tiver mais de 6 h, ou o clima estiver desligado, o céu segue só a hora e o
  chip do tempo some. Para desligar, vá em Ajustes › Integrações › Clima.
- **Demonstração.** Em Ajustes › Sobre você escolhe uma hora e um tempo e vê o céu no Hoje, sem mudar nada.
- O céu não usa imagem e as nuvens e a chuva não se mexem.

## Metas

Em Metas ficam as metas por área da vida (as áreas são simples e você cria as suas). Cada meta tem uma
unidade (item, livro, jogo, filme, página, minuto ou reais), um alvo, a data de início e um prazo opcional.

- **Cabe ou não cabe.** Ao criar a meta você diz quanto ela custa em tempo e em dinheiro. A tela compara com
  o tempo livre das suas janelas (as de Ajustes › Horários) e com o orçamento do mês. A frase principal diz as duas
  coisas, por exemplo "Cabem no dinheiro, mas faltam 2 h por semana." Quando o motivo de não caber é
  falta de dado, a tela diz qual. Sem janelas configuradas, ela pede os horários. A agenda do Google ainda
  não entra na conta.
- **Ritmo.** Se a meta tem ritmo (3 livros por mês) ou prazo, a tela diz se você está no ritmo. Meta sem
  prazo e sem ritmo não mostra "atrás" nem "adiantada".
- **Pausar ou desistir.** As duas coisas são normais e ficam no histórico. A pausa suspende o ritmo, e as
  duas aparecem sem vermelho.
- **Etapas.** Dividem a meta em partes. Concluir uma etapa não soma progresso se ele vem de outra fonte.
- **De onde vem o progresso.** Cada meta tem uma fonte só: você mesmo, uma lista, uma sala ou uma carteira.
  O progresso é sempre o último valor lido, nunca a soma de leituras.

### Listas

Uma lista finita (filmes, séries, cursos) tem itens que passam por "quero", "em andamento", "concluído" e
"desisti". O percentual é concluídos sobre o total. Quem desistiu continua no total e aparece à parte. Se
você tirar um item, o app avisa que o total muda e pede confirmação.

### Meta de leitura e de jogo

Uma meta em livros, páginas, jogos ou minutos de jogo, com início e prazo no mesmo ano, pode contar pelo
resumo da sala (botões **Contar pelo Reading Room** e **Contar pelo Gaming Room**). O número vem do resumo do
ano que a sala publica. Se a sala sair do ar, a meta mantém o último valor, com a data. Para voltar a preencher à mão,
desligue a ligação com a sala. O app guarda a última medida.

### Reserva de emergência ligada aos investimentos

A reserva de emergência é uma meta na área Dinheiro. Em Investimentos você escolhe quais contas e ativos
formam a reserva ("Escolher os investimentos da reserva"). O progresso é o **guardado**, que é o dinheiro
que você de fato colocou, e não o valor de mercado de hoje. Cripto mostra um aviso, porque o depósito não tem
valor em reais. Um mesmo ativo não pode ser a fonte principal de duas metas.

Quem já tinha um alvo de reserva em Ajustes encontra uma meta chamada "Reserva de emergência" com esse alvo.
Os ativos não são ligados sozinhos: você escolhe.

## Salas

A tela Salas mostra as portas do Reading Room e do Gaming Room, abertas ou fechadas, com um resumo de cada
uma: o que você está lendo ou jogando e os números do ano. Os mesmos itens aparecem no Hoje, como "lendo" e
"jogando".

- O app só pergunta à sala o resumo, no endereço local fixo. Ele não abre o banco da sala nem inicia a
  sala por você.
- Sala fechada mostra o último resumo com a data: "Última consulta ontem às 22:10". Quando a sala não mede
  um dado, ele aparece como "sem dado", nunca como zero.
- O app consulta uma sala no máximo a cada 5 minutos. Você pode pedir de novo, mas ele espera 60 segundos entre
  tentativas.
- No Reading Room você escolhe qual leitor entra no resumo. Isso não muda o leitor ativo da sala.
- Livros e jogos continuam nas salas. O preço que você pagou por um jogo não vira lançamento no dinheiro.
- Horas de leitura do Reading Room não são medidas e vêm como "sem dado". As horas de jogo são medidas.
- Cada sala precisa estar na versão que publica o resumo para o app lê-lo. Versão que o app não conhece
  aparece como "sala com versão incompatível".

## Se algo parecer errado

- O app diz o que aconteceu e quando foi a última atualização. Nada de "erro" sem explicação.
- Os números do Hoje vêm da janela, das tarefas e das estimativas. Se estiverem estranhos, confira
  Ajustes › Horários.
- Para sair do app com os dados, use Ajustes › Exportar. A exportação não leva chaves nem senhas.
