# TomorrowPath, Social e Finance: ideias que facilitam o uso (22/12/2026)

**Posição:** fazer primeiro **Anotar entende a frase**. É usada todo dia, corrige um erro silencioso e não precisa de IA. No teste com base sintética, "Dentista terça 15h", anotada na segunda 26/10, foi gravada para a própria segunda (`capturas/atual-anotar-*`, `atual-hoje-*`).

## O que já existe e onde está escondido

| App | Existe | Escondido ou faltando |
|---|---|---|
| TomorrowPath | Anotar em toda tela (`components/QuickCapture`), com "Cabe" e tarefas parecidas | Só Hoje, Amanhã ou Sem data. O prazo (`due_on`) só aparece ao editar. Data em linguagem natural foi adiada na rodada de 02/11 |
| TomorrowPath | Semana, Diário e Ano; resumo das salas | As salas mandam totais e "agora", não fatos por dia. O Diário não sabe o que foi jogado, lido ou visto |
| Social | Campanhas com horário, versões e revisão (`Campaigns.tsx`) | A Agenda não mostra publicações: com cinco marcadas para a semana aberta, diz "Nenhum compromisso" (`atual-social-agenda-*`) |
| Social | Arquivo do Content Room (`CampaignForms.tsx`) | Entra em um destino por vez; o limite fica em "Formato, mídia e limite" |
| Finance | Categorias, revisão e fluxo (`practice_review.py`) | Só exercício. Dinheiro real e regras (`Dinheiro › Regras`) vivem no hub |

## Doze ideias

1. **Anotar entende a frase.** 2. **Edição da semana**, em jornal. 3. Noite livre: uma coisa das salas que cabe hoje. 4. Promessas da semana passada, para manter ou soltar. 5. Mala de viagem: livro, jogo e filme para os dias fora. 6. **Varal** das publicações. 7. **Um texto, vários destinos.** 8. Ensaio: ver a semana como o seguidor veria. 9. **Rio do dinheiro.** 10. **Três correções viram regra.** 11. "E se": tirar uma despesa fixa e ver o ano. 12. Constelação única de tarefas, livros, jogos e gastos.

## Escolhidas, em ordem

### TomorrowPath 1. Anotar entende a frase (protótipo) · P, depois M
- **Problema:** a pessoa diz o dia e o app guarda em outro, sem avisar.
- **O que faz:** escreve como fala, vê o que foi entendido e guarda no dia certo.
- **Entrada:** botão Anotar ou tecla N, em qualquer tela.
- **Dados:** dia, prazo, estimativa e área já existem em `task`. **Hora não existe.** Fase 1 (P): a hora continua no título. Fase 2 (M): coluna opcional de hora, como o protótipo mostra.
- **Sem IA:** tudo; 39 casos testados, 0,13 ms por frase. **Com IA:** ganho pequeno e título pode ser privado. Não fazer.
- **Vazio:** três exemplos tocáveis. **8 e 2.000 itens:** a tira soma por dia, então não cresce.
- **Risco:** entender errado. Por isso o botão diz o destino, cada trecho volta ao texto com um toque e frase dúbia ("segunda", "3h") vira pergunta. A fila sem conexão só aceita título, dia e estimativa (`offline/model.ts`): sem ampliá-la, prazo e área se perdem no celular.
- **Não fazer:** reagendar, criar gasto, escrever no Google, criar hábito sozinho.

### Social 1. Varal da semana · P/M
- **Problema:** com duas campanhas, ninguém vê buracos nem três posts no mesmo dia.
- **O que faz:** mostra todas as publicações da semana, por dia e conta, com estado em ícone e nome.
- **Entrada:** Agenda, que hoje aparece vazia. **Dados:** já existem; `list_campaigns` devolve propostas e horários.
- **Sem IA:** tudo. **Com IA:** nada a ganhar.
- **Vazio:** botão para a primeira campanha. **8:** cartões. **2.000:** só a semana aberta, agrupada por conta; exige consulta por período.
- **Risco:** parecer que a sala publica. Manter "Nada é publicado daqui". **Não fazer:** arrastar para remarcar algo já revisado, "melhor horário".

### TomorrowPath 2. Edição da semana · M, depois G
- **Problema:** a semana termina em números, e o que foi vivido fica espalhado em três salas.
- **O que faz:** uma página de jornal com manchete, o que foi feito e o que foi jogado, lido e visto, cada item com dia e motivo da ligação ("terminou na quinta, conta para a meta de 12 livros").
- **Entrada:** Semana, botão "Ler a edição". **Dados:** tarefas, hábitos e linhas do diário existem. O fio por dia pede contrato novo nas salas (`days?from&to`); o hub não deve ler o banco delas.
- **Sem IA:** manchete por regra. **Com IA:** só reescrever a manchete a partir de contagens, com prévia e custo. Diário, notas e gastos nunca saem.
- **Vazio:** não há edição, sem cobrança. **8:** meia página. **2.000:** até cinco por seção e lista completa.
- **Risco:** jornal ralo; testar com quatro semanas reais antes da fase G. **Não fazer:** nota, sequência, correlação.

### Social 2. Um texto, vários destinos · M
- **Problema:** o texto do Content é colado e aparado conta por conta.
- **O que faz:** escolhe as contas e ajusta as versões lado a lado, com o limite de cada uma.
- **Entrada:** Campanhas, "Usar arquivo do Content Room". **Dados:** texto e propostas existem; falta lembrar o limite por conta.
- **Sem IA:** copia, conta caracteres e mostra o que passa; nunca corta. **Com IA:** encurtar ou mudar o tom do texto público, com prévia do envio, custo, desfazer e resultado guardado.
- **Vazio:** pede uma conta. **8:** colunas. **Muitas contas:** uma por vez, com contador.
- **Risco:** repetir a matriz de adaptação do Content. Lá se cria; aqui só se ajusta ao destino. **Não fazer:** aprovar várias de uma vez, publicar.

### Finance 1. Rio do dinheiro · M
- **Problema:** o fluxo mostra totais, não para onde foi cada parte.
- **O que faz:** do que entrou, abre faixas para fixo, escolhas e sobra, depois categoria e lugar.
- **Entrada:** Fluxo do mês. **Dados:** valores e categorias existem; fixo ou escolha vem de "O que se repete", no hub.
- **IA:** nenhuma. **Vazio:** "importe um mês". **8:** lista basta, sem desenho. **2.000:** seis faixas e "outros", com tabela igual ao lado.
- **Risco:** pendente parecer gasto certo; usar faixa tracejada. **Não fazer:** somar moedas, pizza, conselho.

### Finance 2. Três correções viram regra · P no hub, M na sala
- **Problema:** o hub oferece regra a cada correção, cedo demais para saber se vale.
- **O que faz:** junta correções iguais e propõe uma regra com as provas e o que ela mudaria.
- **Entrada:** Lançamentos, no fim da revisão. **Dados:** no hub, motor e prévia existem; confirmar se o histórico guarda cada correção.
- **IA:** nenhuma. **Vazio:** não aparece. **8:** raro. **2.000:** até três propostas por vez.
- **Risco:** mesmo lugar, categorias diferentes; se houver conflito, não propor. **Não fazer:** aplicar sozinha, mudar mês fechado.

**Aviso:** ideias de Finance só ajudam Felipe de verdade no Dinheiro do hub ou depois da migração. Fazer no hub primeiro.

## Descartadas

- **12, constelação:** vira novelo com 300 nós e não leva a uma decisão. Reprovada por julgamento, não por teste. O fio com motivo, na Edição, resolve melhor.
- **3 e 5:** boas, mas dependem de duração confiável nas salas; voltam após o contrato por dia.
- **4:** cabe dentro da Edição. **8:** o Varal já mostra buracos. **11:** útil, porém raro.
- **IA na captura e na categoria:** custo e exposição sem ganho sobre a regra local.
