# Brainstorm do fim da etapa 1 (rodada de 02/11/2026)

Tema: carga inicial de dados e criação de tarefas, antes de escrever as telas da etapa 2 (I-2, I-3, R-2, F-2).
Feito pelo orquestrador com `/product-management:brainstorm`, sem o dono na conversa (ele pediu para seguir até o
fim). Fatos conferidos no código: a conta tem `opening_balance_cents` e `opening_date`; todo lançamento importado
nasce com `review_state = 'pendente'`; as pendências do fechamento são por mês (`sem_categoria`, fatura sem
conciliar, importação aberta).

## Enquadramento

O trabalho do dono é "fazer o TomorrowPath refletir a minha vida real numa tarde, sem cadastrar item por item".
São duas cargas diferentes: o **histórico de dinheiro** (planilha antiga, extratos de anos) e a **rotina de hoje**
(tarefas soltas, hábitos, metas). E há o gesto diário de **anotar uma tarefa em segundos**, que a etapa 1 deixou
coerente.

Hoje nenhum release saiu porque falta uso real (primeiro fechamento do mês cronometrado). A carga inicial é o que
destrava esse uso. Se ela deixar o app cheio de pendências, o dono desiste antes do primeiro fechamento.

## O que apareceu

1. **Dívida de revisão do histórico (a lacuna mais séria).** Importar três anos de planilha cria milhares de
   lançamentos `pendente` e centenas de "sem categoria" espalhados pelos meses. O plano da I-2 trata cada arquivo
   como extrato do mês, não como passado. Falta um modo **"Importar como histórico"**: as linhas com categoria
   entram já revisadas, e o app diz quantas ficaram sem.
2. **Categorias da planilha que não existem no app.** A dica de categoria da I-1 só vale se o nome bater. Uma
   planilha antiga tem "Mercado", "Uber", "Farmácia"; o app tem outras. Falta uma **tabela de correspondência**
   na prévia ("12 categorias da planilha: associar a uma existente ou criar"), salva no perfil para o próximo
   arquivo. Sem ela, o modo histórico vira "tudo sem categoria".
3. **Sobreposição com o que já entrou.** A descrição da planilha não é a do OFX, então a chave de conteúdo não pega
   a duplicata. A prévia precisa mostrar **quantos lançamentos a conta já tem no período do arquivo** e oferecer
   uma **data de corte** ("importar só até 30/09/2026").
4. **Saldo de abertura.** A conta tem saldo e data de abertura. Linhas anteriores à data de abertura dobram o
   saldo. A prévia deve avisar e oferecer mover a data de abertura para antes da primeira linha (com o saldo
   daquele dia, se a planilha tiver coluna de saldo; senão, o dono informa).
5. **Planilha com várias contas.** Planilha antiga costuma ter uma coluna "Conta". Fica para depois: o caminho
   simples é filtrar por valor dessa coluna e importar uma conta por vez. Estacionado.
6. **Transferências em lote.** Depois de carregar o histórico de duas contas, a F-2 vai listar centenas de pares.
   Confirmar um por um não funciona: falta **"Confirmar as N de alta confiança"** (mesmo valor, contas do dono,
   até um dia de diferença), com prévia.
7. **Tarefas soltas de outro lugar.** O modelo de planilha serve para quem prepara a planilha. Quem tem a lista
   num bloco de notas quer **colar várias linhas na captura** e ver "Criar 12 tarefas?". É o atalho mais barato e
   mais usado da carga de rotina.
8. **"Começar" que termina no primeiro fechamento.** A página de primeiro uso não deve ser uma lista de
   configurações; os passos levam ao primeiro fechamento do mês, que é o critério do release 1.12: contas com
   saldo de abertura, histórico, mês atual, rotina, fechamento.
9. **Data em linguagem natural na captura** ("dentista amanhã 30min"): bom, mas estacionado; a captura já tem
   Hoje/Amanhã/Sem data e Quanto tempo.
10. **IA para sugerir a correspondência de categorias**: fora do ADR-13 (que limita a IA ao formato do arquivo).
    Estacionado; pediria outro ADR.

## Provocação

- *O dono precisa mesmo de histórico?* Para metas e o Ano, sim: ritmo e "cabe" usam meses passados. Mas um ano
  basta para começar. A tela deve sugerir "comece pelos últimos 12 meses".
- *Marcar histórico como revisado não esconde erro?* Só as linhas com categoria entram revisadas, e a
  correspondência de categorias é confirmada pelo dono na prévia. As sem categoria continuam pendentes, mas
  agrupadas por descrição na revisão (já existe agrupamento por regra).

## Convergência (o que muda no plano)

| Ideia | Onde entra | Quem |
|---|---|---|
| Modo histórico, correspondência de categorias salva no perfil, sobreposição e data de corte, aviso de data de abertura | **I-1b** (backend, novo) e **I-2** (tela) | I-1b: Sol high; I-2: Opus high |
| Confirmar transferências de alta confiança em lote | **F-2** (em andamento: mensagem ao worker) | Opus |
| Colar várias linhas na captura | **C-3** (novo, pequeno) | Opus medium |
| "Começar" leva ao primeiro fechamento, com saldo de abertura | **R-2** (spec ajustado) | Opus high |

**Direção mais forte:** o modo histórico com correspondência de categorias. Sem ele, a carga inicial de dinheiro
gera mais trabalho do que tira.

**Suposição mais arriscada:** que o dono aceite confirmar a correspondência de categorias uma vez por planilha.
Se a planilha antiga tiver 80 categorias, a tabela precisa de "aplicar a todas iguais" e de "deixar sem categoria".

**Estacionado:** planilha com várias contas, data em linguagem natural, IA para categorias.
