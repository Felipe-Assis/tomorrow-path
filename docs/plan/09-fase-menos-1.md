# 09 — Fase -1: o que o dono faz antes dos leitores

Escrito em 26/10/2026. São quatro testes baratos (T-1 a T-4, `05-plano-de-implementacao.md` §9). Nenhum
exige código. Os pacotes 0.1 (esqueleto) e 0.3 (design system no código) **não esperam** esta fase. Só
os leitores de arquivo bancário (F-11 a F-13) esperam os arquivos do T-1.

| Teste | O que é | Quanto tempo | Para quê |
|---|---|---|---|
| T-2 | Fechar à mão a fatura do Nubank que fechou em 24/10 | cerca de 1 hora, uma vez | tempo de referência e pontos que doem |
| T-1 | Baixar os arquivos dos três bancos | 30 a 60 minutos | decide quais leitores existem |
| T-3 | Usar o Hoje estático por uma semana | 1 minuto por dia | ajusta a tela antes de construir |
| T-4 | Responder 3 perguntas | 5 minutos | fecha o escopo do Google e do Hoje |

Regras que valem para tudo: arquivos reais ficam **fora do repositório**, em
`C:/Users/Felipe/Documents/Extratos`. Ninguém cola valor, saldo ou número de conta em chat, issue ou
commit. Os agentes não abrem esses arquivos: os leitores são escritos com arquivos fictícios e
conferidos por você, no seu PC (`docs/research/15-extratos-do-dono.md` §9, passo 6).

---

## 1. T-2 — Fechamento manual da fatura do Nubank (roteiro de uma página)

A fatura fechou em 24/10 e vence em 1/11. Faça agora, com cronômetro, **do jeito que você faria sem o
app**. O objetivo é medir o tempo e achar onde dói, não fazer bem feito.

**Antes de começar**

- Abra o bloco de notas. Anote a hora de início.
- Tenha à mão: o app do Nubank, o extrato da conta do Inter e uma planilha em branco (ou papel).
- Um bom resultado é o tempo total e a lista de pontos chatos. Não é a fatura perfeita.

**Passo a passo (marque a hora ao fim de cada bloco)**

| # | O que fazer | O que anotar |
|---|---|---|
| 1 | Abrir a fatura fechada no app do Nubank | quanto levou para achar |
| 2 | Conferir o total e a data de vencimento (1/11) | o total, só para você; não escreva aqui |
| 3 | Passar os lançamentos para a planilha, um por um, ou baixar o arquivo (§2.3) | quantos lançamentos; se copiou à mão ou baixou |
| 4 | Dar uma categoria a cada lançamento | quantos você não soube classificar |
| 5 | Separar o que é parcela de compra antiga | quantas parcelas |
| 6 | Marcar o que não é gasto: pagamento da fatura anterior, estorno, IOF | quantos |
| 7 | Conferir se a soma da planilha bate com o total da fatura | bateu? se não, quanto faltou |
| 8 | Olhar o que saiu da conta do Inter para pagar a fatura | se achou o pagamento sem esforço |
| 9 | Escrever uma frase: "o mês de outubro foi…" | se foi fácil dizer |

**Onde costuma doer** (marque os que doeram)

- achar o lançamento certo no meio de muitos iguais
- parcelas: não saber de qual compra veio
- compra feita num dia e lançada em outro
- categoria que muda de ideia no meio
- o total não bater
- esquecer de conferir a conta corrente

**Ao terminar**, anote: tempo total, tempo por bloco, número de lançamentos e os 3 pontos mais chatos.
Esse tempo é a referência para o alvo de 15 minutos por mês. Se passar de 2 horas, avise: pode mudar o que
o app faz primeiro.

---

## 2. T-1 — Arquivos que faltam, por banco

Pasta de destino: `C:/Users/Felipe/Documents/Extratos`. Crie uma subpasta por banco, com estes nomes:

```
Extratos/
  Inter/        (extrato da conta, fatura do cartão)
  Banco do Brasil/
  Nubank/
```

B3, OKX e DriveWealth já estão lá e **não precisam de nada novo agora**. Nomes dos arquivos: deixe o
original que o banco der. Não troque nem apague números dentro deles. Os agentes não leem a pasta.

**Quantidade:** pelo menos **3 meses** de cada item. Se o banco deixar, **6 meses** é melhor, porque
mostra mais casos (parcela, estorno, compra internacional). Pegue sempre o mês **fechado**.

**Aviso sobre as fontes:** não achei página oficial dos bancos com esses passos. As fontes abaixo são
guias de terceiros, lidos em outubro de 2026 (`docs/research/06-arquivos-bancarios.md`, fontes B1 a B22).
Os menus mudam. Se o seu app estiver diferente, anote o que viu em vez de adivinhar.

### 2.1 Inter

| Item | Formato a preferir | Meses | Como baixar |
|---|---|---|---|
| Extrato da conta | **OFX**; se não houver, CSV | 6 (o Inter deixa até 2 anos por vez) | App: Saldo, depois "Enviar por e-mail". Internet banking: Extrato, depois Exportar |
| Fatura do cartão | **PDF** (é o que o Inter oferece) | 6 faturas fechadas | App: Cartões, abrir a fatura, "Exportar fatura" (guarda os últimos 12 meses) |

- O CSV do extrato do Inter tem linhas de aviso antes do cabeçalho. É normal; não edite.
- Fontes (terceiros): ExtractPro, "Extrato Banco Inter PDF/CSV/OFX"
  <https://extractpro.app/br/blog/como-baixar-extrato-banco-inter-pdf-csv-ofx>; Projete,
  <https://www.projete.app.br/guias/como-exportar-extrato-ofx-do-banco>.
- CSV e OFX da fatura: há relatos de que o Inter deixou de oferecer esses formatos. Se aparecer no seu app, baixe também e avise.

### 2.2 Banco do Brasil

| Item | Formato a preferir | Meses | Como baixar |
|---|---|---|---|
| Extrato da conta | **OFX**; se não houver, CSV | o que o banco deixar: cerca de **60 dias** por vez | **Só no computador**, no internet banking (não no app): Extrato, período, exportar em "Money 2000+ (ofx)" ou CSV |
| Fatura do cartão (Ourocard) | PDF | 3 faturas fechadas | App: Cartões, Fatura, ver em PDF. Não achei fonte; veja a pergunta abaixo |

- O limite de 60 dias faz o histórico do BB ser curto. Baixe agora o máximo e **repita todo mês**. É um
  dos motivos do fechamento mensal.
- Se você não usa cartão do BB, escreva isso em `Banco do Brasil/leia-me.txt` e pule a linha da fatura.
- Fontes (terceiros): Conta Azul, "CSV do Banco do Brasil"
  <https://ajuda.contaazul.com/hc/pt-br/articles/37835476984973>; Projete (link acima).
- O nome do formato OFX muda entre guias ("Money 2000+" ou "Money 100/102"). Pegue o que o site mostrar.

### 2.3 Nubank

| Item | Formato a preferir | Meses | Como baixar |
|---|---|---|---|
| Extrato da conta | **OFX**; se não houver, CSV | 6 | App: Conta, "Pedir extrato", escolher o período, "Exportar extrato". Chega por e-mail |
| Fatura do cartão | **CSV**; se não houver, OFX; PDF por último | 6 faturas fechadas, **começando pela de 24/10** | App: Cartão, abrir a fatura, botão de compartilhar, escolher o formato. Chega por e-mail |

- Para o T-2, use a fatura de 24/10: ela serve aos dois testes.
- Há relatos de mês faltando nos arquivos enviados por e-mail. Se faltar, peça de novo e anote qual.
- Não abra o CSV direto no Google Planilhas: os acentos quebram. Só guarde o arquivo.
- Fontes (terceiros): Plusdin, "Como ver extrato Nubank" <https://plusdin.com.br/como-ver-extrato-nubank/>;
  Tecnoblog <https://tecnoblog.net/responde/como-tirar-o-extrato-da-conta-nubank-no-aplicativo/>;
  Comunidade Nubank <https://comunidade.nubank.com.br/duvidas/post/exportacao-csv-WVD5s922UH5TDTz>.

### 2.4 Conferência final do T-1

Quando terminar, preencha uma tabela **sem valores**, só com o que existe:

| Banco | Item | Formato que veio | Meses | Faltou algo? |
|---|---|---|---|---|
| Inter | extrato | | | |
| Inter | fatura | | | |
| Banco do Brasil | extrato | | | |
| Banco do Brasil | fatura | | | |
| Nubank | extrato | | | |
| Nubank | fatura | | | |

Essa tabela decide os leitores (F-11 a F-13). Fatura só em PDF escaneado, por exemplo, sai do escopo.

Também vale criar, fora do git, um arquivo de **termos proibidos** (seu nome, CPF, números de conta e
de cartão). É a lista que o teste de privacidade das fixtures vai usar (`docs/plan/08-gate-e-verificacao.md`).

---

## 3. T-3 — Hoje estático por uma semana

1. Abra `docs/design/drafts/hoje.html` no navegador e defina como página inicial.
2. Use por **7 dias**, olhando pela manhã e à noite. Os dados são de exemplo; isso é esperado.
3. Em um bloco de notas, uma linha por dia: "o que olhei primeiro", "o que procurei e não achei",
   "o que nunca olhei".
4. No fim da semana, responda:
   - A manchete respondeu a pergunta da manhã?
   - O que faltou no Hoje para você abrir ele de verdade?
   - O que podia sair?
   - A linha do dia (5h à 1h) e o clima ajudaram?

O resultado volta para o design (D-1) e para a tela Hoje (2.5) antes de qualquer pixel no código.

---

## 4. T-4 — Perguntas que ainda faltam

Já decidido, não precisa responder de novo: celular Android; Rio de Janeiro; sono pela Xiaomi Smart
Band 8; lendo e jogando agora com o progresso (`06-decisoes-pendentes.md`).

| # | Pergunta | Por quê |
|---|---|---|
| 1 | Você tem **outras agendas no Google** além da principal (trabalho, família, feriados, aniversários)? Quais devem entrar no app? | decide o escopo do Google Agenda (2.1) |
| 2 | Pode dar ao app a permissão de **só listar** suas agendas (`calendar.calendarlist.readonly`)? É a permissão que mostra a lista para você escolher | sem ela, o app lê só a principal (`04-integracoes.md` §6) |
| 3 | Dos dados das salas no Hoje (leitura e jogo), quais **2 ou 3** você quer ver? Exemplos: título e capa do livro atual, página ou porcentagem, jogo em andamento, horas jogadas na semana | fecha o pacote 3.6 |
| 4 | Você tem cartão do Banco do Brasil, ou só a conta? | define se há fatura do BB (§2.2) |
| 5 | Onde estão Caixinhas do Nubank e outros saldos que a B3 não mostra? Aceita digitar o saldo uma vez por mês? | `15-extratos-do-dono.md` §7 |

Responda em `docs/plan/06-decisoes-pendentes.md`, como itens novos, ou direto ao coordenador.

---

## 5. Ao fim da fase

O coordenador registra a decisão: seguir, ou ajustar o escopo. Entram nela: o tempo do T-2, a tabela do
T-1, as notas do T-3 e as respostas do T-4. Só os leitores bancários esperam esse registro.
