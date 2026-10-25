# R7 — Finanças pessoais no Brasil e ciência do comportamento

## 1. Resumo

- **O ano brasileiro tem três picos previsíveis:** jan–fev (IPVA, IPTU, material escolar, faturas do Natal), abr–mai (IR a pagar, Dia das Mães) e nov–dez (Black Friday e Natal, cobertos em parte pelo 13º). Quase tudo o mais é "aniversário de contrato" (plano de saúde, aluguel, seguro, anuidade), que só o histórico do próprio usuário revela.
- **Gastos excepcionais são o que quebra o orçamento,** não o mercado do mês. As pessoas acertam o gasto rotineiro e erram o resto [E10]. O TomorrowPath deve prever os meses pesados com o histórico (gastos que se repetem no mesmo mês, ano após ano), e não pedir estimativas.
- **O parcelado sem juros responde por cerca de 41% do valor das compras no crédito** [C11]. Uma compra parcelada é um compromisso futuro e precisa aparecer como tal: no fechamento, separar "parcelas antigas" de "parcelas novas assumidas este mês" e mostrar o total comprometido nos próximos meses.
- **O Pix tem quatro formas que importam ao modelo:** imediato, agendado (inclusive recorrente, obrigatório desde 28/10/2024 [C13]), automático (débito autorizado, lançado em 16/06/2025 [C12]) e cobrança com vencimento [C14]. As formas recorrentes viram compromissos conhecidos do mês.
- **Método de orçamento:** limites por categoria (já no MVP), mais provisões mensais para os gastos do ano e "pague-se primeiro" para as metas. Envelope completo e base zero pedem disciplina diária demais para quem quer controle sem planilha.
- **Comportamento:** o fechamento deve combater o efeito avestruz (abrir pelo que está bom, sem vermelho), usar recomeços (1º de janeiro, aniversário, mês do 13º) para propor ajustes, e trocar culpa por "plano para o próximo mês". Lembretes ajudam, mas podem empurrar o problema para outra conta [E21].
- **Indicadores:** taxa de poupança, custo de vida mensal, meses de reserva, comprometimento com parcelas e inflação pessoal versus IPCA. São números para o ritual do Mês e do Ano, não blocos de um painel.

## Como ler este documento

Pesquisa para o TomorrowPath (nome técnico `tomorrow-path`). Data de acesso de todas as fontes:
**2026-10-24**. Legenda, igual à de `01-financas.md` e `06-arquivos-bancarios.md`:

- **V** = verificado (li a página ou a resposta da API);
- **V\*** = verificado só pelo trecho da busca, pelo resumo ou por fonte secundária, sem abrir o texto completo;
- **I** = inferido (dedução minha ou conhecimento geral não conferido nesta pesquisa).

Os itens 1 a 7 do brief correspondem às seções 2 a 8 deste documento.

Códigos: `[Cn]` regras e dados do Brasil, `[Mn]` métodos de orçamento, `[En]` estudos de
comportamento. Lista completa na seção 8. Nada aqui é recomendação de investimento nem orientação
de IR: o app só organiza o que já aconteceu e o que já está contratado.

Escopo regional: o Felipe mora no Brasil, mas o estado e a cidade não estão nos documentos. Usei
**São Paulo** como exemplo de IPVA e IPTU porque é o caso mais documentado. Datas e regras mudam por
estado e município (I).

---

## 2. Calendário financeiro do ano

### 2.1 Os 12 meses

"Pesa" = saídas típicas; "Entra" = receitas típicas de quem tem carteira assinada. Uma pessoa não tem
todos os itens. O app só deve mostrar o que aparece no histórico dela ou o que ela marcou.

| Mês | O que pesa | O que entra | Notas e fontes |
|---|---|---|---|
| **Janeiro** | **IPVA**: cota única com desconto ou 1ª parcela (SP: dias 12 a 23, pelo final da placa; desconto de 3% na cota única de janeiro) [C1]. Fatura do cartão com as compras de Natal. Matrícula e **material escolar**. Férias de verão (viagem). Assinaturas anuais renovadas na virada | Fim do recesso; para alguns, férias coletivas pagas em dezembro | IPVA em até 5 parcelas, de janeiro a maio, conforme o valor (V\* [C1][C2]; as fontes divergem sobre as faixas) |
| **Fevereiro** | **IPTU**: cota única ou 1ª parcela (SP: em fevereiro, à vista com 3% de desconto ou em até 10 parcelas) [C3]. IPVA sem desconto ou 2ª parcela. Restante do material escolar. Carnaval (17/02/2026; 09/02/2027) | — | Em 2026, SP deixou de mandar carnê com as parcelas seguintes do IPTU, que devem ser emitidas pela internet (V\* [C3]). Datas do Carnaval: calculadas a partir da Páscoa (I) |
| **Março** | Parcelas de IPVA e IPTU. Começa a declaração do IR: juntar recibos. Reajuste de contratos que fazem aniversário no mês | — | O prazo do IR começa em março e termina em maio (V\* [C4]) |
| **Abril** | Parcelas de IPVA e IPTU. Páscoa | — | — |
| **Maio** | **IR a pagar** (cota única ou 1ª cota no último dia de entrega; em 2026, 29/05) [C4]. Última parcela do IPVA (SP). **Dia das Mães** (2º domingo: 10/05/2026). Início do ciclo de reajuste dos planos de saúde individuais | **Restituição do IR**, 1º lote no fim de maio (em 2026, 29/05) [C4] | Em 2026, a restituição saiu em 4 lotes: 29/05, 30/06, 31/07 e o último no fim de agosto (as fontes divergem entre 28 e 31/08) (V\* [C4]). Quem pede por Pix e usa a declaração pré-preenchida tem prioridade (V\* [C4]) |
| **Junho** | Cotas do IR. Dia dos Namorados (12/06). Festas juninas. Reajuste do plano de saúde para quem faz aniversário em maio/junho, cobrado com retroativo em julho ou agosto [C8] | Restituição, 2º lote | Teto da ANS para planos individuais de mai/2026 a abr/2027: **5,11%**; planos coletivos não seguem esse teto (V\* [C8]; coletivos: I) |
| **Julho** | **Férias escolares** (viagem, colônia de férias). Cotas do IR | Restituição, 3º lote. Para quem tira férias: salário das férias + 1/3, pago até 2 dias antes do início [C6] | O mês seguinte às férias costuma ser apertado: o pagamento das férias adianta o salário (I) |
| **Agosto** | **Dia dos Pais** (2º domingo: 09/08/2026). Cotas do IR | Restituição, último lote. Para alguns, PLR (pode ser paga até 2 vezes por ano) [C7] | PLR: a lei proíbe pagar mais de 2 vezes no mesmo ano civil e com intervalo menor que um trimestre (I, Lei 10.101/2000, art. 3º, §2º; o site do Planalto não abriu) |
| **Setembro** | Licenciamento do veículo em alguns estados (I). Reajustes de aniversário. Começam as compras parceladas de fim de ano | — | IGP-M de 12 meses em setembro/2026: 3,34%, usado nos aluguéis que fazem aniversário em outubro (V\* [C9]) |
| **Outubro** | **Dia das Crianças** (12/10). Seguro e renovações anuais conforme o contrato | — | — |
| **Novembro** | **Black Friday** (última sexta: 27/11/2026). Compras de Natal começam, quase sempre parceladas | **13º, 1ª parcela**: até 30/11 (metade do salário do mês anterior; pode ser adiantada com as férias) [C5] | O 13º pode ser adiantado entre fevereiro e novembro, então nem todos o recebem em novembro (V\* [C5]) |
| **Dezembro** | **Natal** e Ano-Novo: presentes, ceia, viagem. Primeiras parcelas da Black Friday. Fatura de dezembro alta, paga em janeiro. Última cota do IR para quem parcelou no máximo (8 cotas, de maio a dezembro, I) | **13º, 2ª parcela**: até 20/12 (em 2026, 20/12 é domingo; a prática é pagar na sexta, 18/12) [C5]. A 2ª parcela tem os descontos de INSS e IR (I) | A lei não diz o que fazer quando o dia 20 cai no fim de semana; antecipar é prática, não texto legal (V\* [C5]) |

### 2.2 O que não tem mês fixo: os aniversários de contrato

Estes itens caem no mês em que o contrato começou. São os que mais surpreendem, porque a pessoa
não lembra a data e o valor muda a cada ano.

| Item | Regra | Como o app descobre |
|---|---|---|
| Plano de saúde individual/familiar | Reajuste só no mês de aniversário do contrato, limitado ao teto da ANS (5,11% para mai/2026–abr/2027) [C8] | Mesmo fornecedor, valor que sobe uma vez por ano no mesmo mês (I) |
| Plano de saúde coletivo (empresa, adesão) | Sem teto da ANS; negociado entre operadora e contratante (I) | Igual ao anterior; o salto costuma ser maior (I) |
| Aluguel | Reajuste anual pelo índice do contrato (IGP-M ou IPCA, o que for combinado). Setembro/2026: IGP-M 3,34% em 12 meses [C9]; IPCA: série 433 do BC [C10] | Transferência ou boleto mensal para o mesmo destinatário, com degrau anual (I) |
| Seguro do carro, da casa, de vida | Renovação anual (I) | Gasto grande que se repete a cada 12 meses ±1 mês (I) |
| Anuidade do cartão | Cobrada em 12 parcelas ou uma vez por ano, conforme o banco. Na fatura do C6 aparece como "ANUIDADE DIFERENCIADA" (`06-arquivos-bancarios.md`) | Tipo `tarifa` com o nome "ANUIDADE" (já previsto na R4) |
| Assinaturas anuais (software, streaming, clube) | Cobrança única no mês da contratação (I) | Mesmo estabelecimento, uma vez por ano |
| Matrícula escolar, curso, academia anual | Varia (I) | Idem |
| Reajuste do salário (data-base da categoria) | Fixado pela convenção coletiva (I) | Degrau na entrada recorrente |

### 2.3 Como o TomorrowPath antecipa os meses pesados

A ideia é usar o próprio passado como referência ("previsão por classe de referência" [E25]), e não
pedir ao usuário que estime. Estimativas de gasto futuro saem sistematicamente baixas [E9][E10].

**Sem histórico (primeiros meses):** no início, o app pergunta só o necessário, em uma tela:

- "Tem carro?" → estado do IPVA e final da placa (preenche jan–mai);
- "Paga IPTU?" → valor aproximado e se paga à vista ou parcelado;
- "Plano de saúde, aluguel, seguro: em que mês reajustam?" → mês e valor atual;
- "Recebe 13º? PLR? Em que meses tira férias?".

Cada resposta vira um **gasto do ano** (nome, mês, valor estimado, origem "informado por você"). O
usuário pode pular tudo; o app aprende com o histórico depois (I).

**Com histórico (a partir de ~12 meses importados):**

1. **Detectar sazonais.** Um gasto é sazonal quando o mesmo estabelecimento ou a mesma categoria
   aparece com valor alto no mesmo mês (±1) em anos seguidos, ou uma vez a cada 12 meses. Exemplos:
   IPVA, IPTU, seguro, anuidade (I).
2. **Projetar os próximos 12 meses.** Para cada mês: custo de vida típico (mediana dos meses sem
   sazonais) + sazonais previstos + parcelas já contratadas (o app já sabe pela fatura) − entradas
   extraordinárias previstas (13º, férias, PLR, restituição) (I).
3. **Marcar o mês como pesado** quando a saída projetada passa da saída típica em mais de 15%, ou
   quando o total previsto passa da entrada média (I; o limite de 15% é um ponto de partida a ajustar
   com dados reais).
4. **Mostrar com antecedência e uma ação.** No fechamento do mês, uma linha: "Janeiro vem pesado:
   IPVA (R$ 2.100) + IPTU (R$ 1.400) + parcelas do Natal (R$ 980). Separar R$ 750/mês a partir de
   agora cobre isso." O cálculo é `soma dos sazonais ÷ meses até lá`. É o "For Later" do YNAB [M1] e a
   "partição" de Soman & Cheema [E4] (I no desenho).
5. **Agrupar os excepcionais.** Sussman & Alter mostram que tratar cada gasto excepcional como único
   leva a gastar mais; ver o conjunto ajuda [E10]. No Ano, o app mostra a soma "gastos que só
   acontecem uma vez por ano: R$ 11.400 em 2026", e não cada um sozinho (I no desenho).

Onde isso aparece: no **Mês** (próximos 3 meses, uma linha por mês pesado) e no **Ano** (mapa de 12
colunas com os meses pesados marcados por ícone + texto, nunca só por cor).

---

## 3. Hábitos de pagamento brasileiros

### 3.1 Tabela por hábito

Os tipos de lançamento (`compra`, `estorno`, `iof`, `tarifa`, `pagamento`, `transferencia`…) e os
formatos de arquivo estão em `06-arquivos-bancarios.md`. Aqui o foco é o significado para o orçamento.

| Hábito | Como aparece no extrato ou na fatura | Como o app trata | Status |
|---|---|---|---|
| **Parcelado sem juros** | Na fatura, uma linha por mês com sufixo `n/N` (`03/10`, `Parcela 3/10`, coluna `Parcela`); o Itaú lista as parcelas futuras numa seção "próximas faturas" (R4) | Uma **compra parcelada** (data, valor total, categoria, N) com N parcelas ligadas. A parcela do mês conta no limite da categoria do mês. As futuras viram compromisso (§3.2). A seção "próximas faturas" não soma no total da fatura atual | V\* [C11] para a participação de 41%; tratamento: I |
| **Parcelamento da fatura e rotativo** | Linhas "ENCARGOS", "JUROS", "PARCELAMENTO DE FATURA", "SALDO ANTERIOR" (I) | Tipo `encargo`, categoria própria "Juros e encargos", nunca misturada com consumo. O app mostra o custo, sem sermão. Desde jan/2024, juros e encargos do rotativo e do parcelamento da fatura não podem passar de 100% da dívida original (Lei 14.690/2023) [C16] | V\* [C16]; tratamento: I |
| **Pix imediato** | No OFX, linha "PIX ENVIADO/RECEBIDO" + nome; no Itaú pode vir em 3 linhas (R4) | Lançamento comum. Pix para conta do próprio titular → sugerir transferência (F-15) | I |
| **Pix agendado / agendado recorrente** | Igual ao Pix imediato, na data agendada. Recorrente = mesmo valor, mesmo dia de cada mês, configurado pelo pagador; obrigatório nas instituições desde 28/10/2024 [C13] | Detectar o padrão (mesmo destinatário, mesmo valor, mesmo dia ±2) e oferecer "marcar como compromisso mensal". Entra na projeção do mês | V\* [C13] |
| **Pix Automático** | Débito na data combinada com uma empresa, depois de autorização única no app do banco; o pagador pode definir valor máximo e cancelar. Lançado em 16/06/2025 (Resolução BCB 402); gratuito para o pagador [C12] | Igual ao débito automático: compromisso recorrente com valor variável. Alerta pontual quando o valor sobe (F-45) | V\* [C12]. Algumas fontes citam 13/10/2025 como início; provavelmente a obrigatoriedade para as instituições (I) |
| **Pix Cobrança (QR com vencimento)** | QR code com vencimento, juros, multa e desconto, como um boleto; pagamento sai como Pix comum (V\* [C14]) | Igual a boleto pago | V\* [C14] |
| **"Pix no crédito" / "Parcele no Pix"** | Na fatura do cartão, como compra parcelada com juros; o recebedor vê um Pix (I) | Tratar como **compra parcelada com juros**: total com juros + encargo separado quando a fatura discriminar. O BC desistiu de regular o produto em dez/2025 e proibiu o nome "Pix Parcelado"; "Pix no crédito" continua permitido [C15] | V\* [C15] |
| **Boleto** | Linha "PAGTO BOLETO", "PAG TIT", às vezes com o nome do beneficiário (I) | Lançamento comum; a regra de categoria usa o beneficiário. Boleto que se repete todo mês vira compromisso | I |
| **Débito automático** | Linha "DEB AUT" + convênio (luz, água, telefone, seguro) (I) | Compromisso recorrente com valor variável. Útil para a "inflação pessoal" (§6.5): mesma conta, valor que muda | I |
| **Cartão virtual** | Na fatura do cartão principal, igual às outras compras; alguns bancos indicam o final do cartão virtual (I) | Sem tratamento especial: a conta é a fatura do cartão. Se houver coluna de portador/cartão, guardar (R4 já prevê `portador`) | I |
| **Cashback** | Crédito na fatura ("CASHBACK", valor negativo) ou na conta, dias ou semanas depois da compra (I) | Tipo `estorno`/crédito, **não** receita. Reduz o gasto da categoria da compra quando o vínculo é claro; senão, categoria "Cashback e créditos" | I |
| **Pontos e milhas** | Não aparecem no extrato; às vezes uma tarifa de clube de pontos (I) | MVP: só a tarifa do clube (tipo `tarifa`). Saldo de pontos fica fora: não é dinheiro na conta | I |
| **Conta conjunta** | Extrato normal, com movimentos das duas pessoas (I) | Conta marcada como "conjunta" com a parte do usuário (ex.: 50%). Os indicadores pessoais usam a parte; a conta mostra o total. Multiusuário continua fora do escopo | I |
| **Vaquinha e reembolso entre amigos** | Um gasto grande no cartão e depois vários Pix recebidos de pessoas (I) | Marcar o gasto como **dividido**: "minha parte R$ 120; a receber R$ 360 de 3 pessoas". Os Pix recebidos são sugeridos como reembolso daquele gasto e **não** contam como receita. O gasto da categoria fica só com a parte do usuário | I |
| **Adiantamento salarial ("vale")** | Duas entradas do mesmo empregador por mês, por exemplo ~40% perto do dia 20 e o restante no início do mês seguinte [C18] | As duas entradas formam o salário do mês de referência. Sem isso, o mês parece ter "renda dobrada" e o seguinte "renda pela metade" (I). O vale de 40% não é lei geral; vem da convenção coletiva, do contrato ou da política da empresa [C18] | V\* [C18] |
| **13º salário** | Duas entradas extras (nov e dez), a segunda já com descontos [C5] | Entrada **extraordinária**: aparece no mês, mas fica fora da "renda típica" usada na taxa de poupança mensal e no custo de vida. No Ano, entra no total | V\* [C5]; tratamento: I |
| **Férias** | Entrada antecipada (salário das férias + 1/3) até 2 dias antes do início; o mês seguinte tem salário menor ou nenhum [C6] | Marcar como "adiantamento de salário": o app avisa no mês seguinte que a entrada vai ser menor (I) | V\* [C6] |
| **PLR** | Entrada extra, até 2 vezes por ano; tributação exclusiva na fonte (I) [C7] | Entrada extraordinária, como o 13º | I (o texto da lei não abriu) |
| **Restituição do IR** | Crédito "REST IRPF" ou Pix da Receita entre maio e agosto [C4] | Entrada extraordinária. O app não calcula IR (fora do escopo) | V\* [C4] para as datas |
| **Compra internacional, IOF, estorno** | Ver `06-arquivos-bancarios.md` §5 | Já tratado na R4 (tipos `iof` e `estorno`) | — |

### 3.2 Parcelado sem juros: o efeito no orçamento futuro

O parcelado sem juros é o hábito que mais muda o modelo. Cerca de 41% do valor das compras no crédito
é parcelado sem juros, e a maior parte em até 6 vezes [C11]. O cartão é a principal dívida de 85% das
famílias endividadas, segundo a Peic/CNC de julho de 2026 [C17]. Isso não quer dizer atraso: a
pesquisa conta parcelas a vencer como dívida (I).

Três problemas e a resposta do app:

| Problema | Por que acontece | Resposta no TomorrowPath |
|---|---|---|
| A fatura deste mês mistura decisões de meses atrás | Cada parcela antiga é uma decisão já tomada; o usuário não consegue mudar nada nela | No fechamento, a fatura aparece em dois blocos: **parcelas antigas** (só confirmar) e **compras novas** (revisar). Já está no brief (F-17); aqui fica a justificativa |
| A compra parcelada parece barata | Parcelar separa o prazer da compra da dor de pagar [E5][E7] | Ao revisar uma compra parcelada nova, mostrar as duas visões juntas: "R$ 157,90 × 3 = R$ 473,70; R$ 157,90 por mês até dezembro" |
| O futuro fica comprometido sem que se perceba | As parcelas somam com o tempo | Indicador "comprometido com parcelas" (§6.4): total e por mês nos próximos 6 meses, com a data em que cada compra termina. É o F-18 |

**Decisão de contagem (proposta):** o limite da categoria conta a **parcela do mês**, porque é o que sai
do caixa e é o que bate com a fatura. A **compra inteira** aparece na revisão como informação, não
como gasto do mês. As duas regras alternativas têm defeitos: contar a compra inteira no mês da compra
faz um mês "estourar" e os seguintes "sobrarem"; ignorar as parcelas futuras esconde o compromisso
(I).

---

## 4. Métodos de orçamento

### 4.1 Comparação

| Método | Ideia em uma linha | Fonte | Esforço | Serve para "controle sem planilha"? |
|---|---|---|---|---|
| **Envelope (YNAB)** | Todo real tem uma função antes de ser gasto. Desde 2025, o YNAB trocou as "Quatro Regras" por uma pergunta, "Para que é esse dinheiro?", em cinco áreas: para agora, para depois (gastos não mensais), para folga (um mês adiantado), para você e para mudar (ajustar o plano sem culpa) | V [M1]; troca das regras em 2025: V\* [M2] | Alto: decidir a função de cada entrada e rever sempre que algo muda | Em parte. A ideia de "para depois" é ótima; a alocação contínua é trabalho demais para um ritual mensal de 10 min (I) |
| **50/30/20** | Da renda líquida: 50% necessidades, 30% desejos, 20% poupança e quitação de dívidas. Popularizado por Elizabeth Warren e Amelia Warren Tyagi em *All Your Worth* (2005); a autoria original é discutida | V\* [M3] | Baixo: precisa só de três grupos de categorias | Sim, como **lente** anual ou trimestral. Ruim como regra mensal: aluguel alto ou mês de IPVA quebram a proporção sem que haja erro (I) |
| **Orçamento base zero** | Renda − alocações = 0 todo mês; nada fica sem destino. É o "give every dollar a job" que o YNAB chama de única regra que importa [M2] | V\* [M2]; o método genérico: I | Alto: refazer o plano a cada mês | Não, para este usuário. Bom para quem está saindo de dívida (I) |
| **Pague-se primeiro** | Separar a poupança no dia em que o dinheiro entra, antes de gastar. Atribuído a George S. Clason, *The Richest Man in Babylon* (1926): guardar pelo menos 1/10 do que se ganha [M4] | V\* [M4] | Muito baixo depois de configurado (uma transferência agendada) | Sim. Combina com o viés do presente: a decisão é tomada uma vez, longe da tentação [E16][E17] |
| **Limites por categoria** | Um teto mensal por categoria, com aviso perto do limite. É o que bancos e apps brasileiros oferecem (Itaú, Organizze; `01-financas.md`) | V\* (`01-financas.md` [S13][S23]) | Médio no início, baixo depois | Sim. Já é o F-18 do MVP |
| **Metas de reserva / provisões** ("sinking funds") | Para cada gasto grande e previsível, separar um valor por mês até a data | Mesma ideia do "para depois" do YNAB [M1] | Baixo, se o app calcular o valor | Sim. É a resposta direta aos meses pesados (§2.3) |

### 4.2 O que a pesquisa diz sobre orçamentos mentais

| Achado | Fonte | O que muda no produto |
|---|---|---|
| Ter orçamento por categoria muda o gasto: as pessoas acompanham o gasto contra o orçamento e podem até gastar menos do que deveriam numa categoria cujo orçamento acabou | Heath & Soll 1996 [E3] (V\*) | Limites funcionam. Mas o app deve deixar mover dinheiro entre categorias sem drama ("passar R$ 100 de Lazer para Restaurantes"), para o limite não virar culpa nem subconsumo |
| Separar o dinheiro em partes (envelopes) aumenta a poupança; abrir a segunda parte pesa mais | Soman & Cheema 2011 [E4] (V\*) | A provisão do IPVA aparece como uma "parte" com nome, não como saldo solto |
| As pessoas preveem gastar menos na semana seguinte do que de fato gastam, e metas de poupança mais fortes pioram a previsão; para compras concretas, acertam | Peetz & Buehler 2009 [E9] (V\*) | O app propõe limites a partir da média real dos últimos meses, não do desejo. "Seu mercado foi R$ 1.480 em média. Quer manter R$ 1.600?" |
| Gastos excepcionais são subestimados no total e cada um custa mais do que o previsto | Sussman & Alter 2012 [E10] (V\*) | Provisões e mapa do ano (§2.3) |

### 4.3 Recomendação

Adotar uma combinação, sem dar nome de método ao usuário:

1. **Limites por categoria** sugeridos pela média real (MVP, F-18).
2. **Provisões para os gastos do ano**, calculadas pelo app a partir do calendário (§2.3).
3. **Pague-se primeiro** para as metas: cada meta com valor mensal ("Japão: R$ 1.400/mês") vira uma
   transferência esperada no início do mês, e o fechamento só confere se aconteceu.
4. **50/30/20 só como lente** no Ano ("necessidades 54%, desejos 26%, poupança 20%"), sem cobrança.

Não adotar envelope completo nem base zero: pedem decisões a cada entrada e contradizem "importar >
digitar" e o fechamento em 10 minutos (I).

---

## 5. Ciência do comportamento aplicada

### 5.1 Estudos e detalhes de produto

São 25 referências, das quais 21 foram conferidas ao menos pelo resumo (V ou V\*). As marcadas **I**
são clássicas; citei pelo conhecimento geral, sem abrir a fonte nesta pesquisa.

| # | Conceito | Estudo de referência | Achado em uma linha | Status | Detalhe de produto no TomorrowPath |
|---|---|---|---|---|---|
| 1 | Contabilidade mental | Thaler, R. (1985). "Mental Accounting and Consumer Choice". *Marketing Science* 4(3). [doi:10.1287/mksc.4.3.199](https://doi.org/10.1287/mksc.4.3.199) [E1] | Dinheiro não é tratado como uma coisa só: cada "conta mental" tem regras próprias | I | Categorias e provisões com nome são contas mentais que o usuário já tem; o app só as torna visíveis |
| 2 | Contabilidade mental (revisão) | Thaler, R. (1999). "Mental Accounting Matters". *J. Behavioral Decision Making* 12(3), 183–206. [PDF](https://people.bath.ac.uk/mnsrf/Teaching%202011/Thaler-99.pdf) [E2] | Pessoas rotulam dinheiro pela origem e pelo uso; uma réplica de 2025 confirmou 11 de 17 problemas clássicos | V\* | 13º, PLR e restituição são "dinheiro extra" na cabeça das pessoas. Quando eles entram, o app mostra uma linha: "Entrou o 13º. Janeiro tem R$ 3.500 em IPVA e IPTU; quer reservar parte?" Não decide pelo usuário |
| 3 | Orçamento mental | Heath, C.; Soll, J. (1996). "Mental Budgeting and Consumer Decisions". *J. Consumer Research* 23(1), 40–52. [IDEAS](https://ideas.repec.org/a/oup/jconrs/v23y1996i1p40-52.html) [E3] | Orçamentos por categoria mudam o gasto, e às vezes levam a gastar de menos | V\* | Mover dinheiro entre categorias em 1 toque no fechamento |
| 4 | Partição | Soman, D.; Cheema, A. (2011). "Earmarking and Partitioning: Increasing Saving by Low-Income Households". *J. Marketing Research* 48. [PDF](https://www.russellsage.org/sites/default/files/u137/jmr-C-s014-s021-online.pdf) [E4] | Dividir o dinheiro reservado em partes e ter um lembrete visual aumentam a poupança | V\* | Provisão "IPVA 2027" como parte com nome e barra de progresso; meta da viagem separada da reserva |
| 5 | Dor de pagar / acoplamento | Prelec, D.; Loewenstein, G. (1998). "The Red and the Black: Mental Accounting of Savings and Debt". *Marketing Science* 17(1). [INFORMS](https://pubsonline.informs.org/doi/10.1287/mksc.17.1.4) [E5] | O cartão separa o consumo do pagamento; o que já foi pago é aproveitado "como se fosse grátis" | V\* | Ao revisar parcelada nova, mostrar o total e quantos meses ainda faltam, juntos (§3.2) |
| 6 | Dívida por tipo de compra | Quispe-Torreblanca, E. et al. (2019). "The Red, the Black, and the Plastic". *Management Science* 65(11). [doi:10.1287/mnsc.2018.3195](https://doi.org/10.1287/mnsc.2018.3195) [E6] | Em 1,8 milhão de contas, dívida de bens não duráveis é quitada antes que a de duráveis | V\* | No comprometimento com parcelas, listar o que cada parcela "é" (sofá, viagem), não só o valor |
| 7 | Meio de pagamento | Soman, D. (2001). "Effects of Payment Mechanism on Spending Behavior". *J. Consumer Research* 27(4), 460–474. [IDEAS](https://ideas.repec.org/a/oup/jconrs/v27y2001i4p460-74.html) [E7] | Gastos passados freiam gastos futuros só quando a pessoa lembra deles; pagar no crédito enfraquece essa lembrança | V\* | O ritual do Mês existe para isso: rever o que foi gasto no cartão faz a lembrança voltar. O gasto da semana aparece no ritual da Semana |
| 8 | Falácia do planejamento | Buehler, R.; Griffin, D.; Ross, M. (1994). "Exploring the 'Planning Fallacy'". *JPSP* 67(3), 366–381. [doi:10.1037/0022-3514.67.3.366](https://doi.org/10.1037/0022-3514.67.3.366) [E8] | Pessoas subestimam o tempo das próprias tarefas mesmo sabendo que atrasaram antes | V\* | Custo de meta em horas usa folga (30%, já no brief); estimativa de dinheiro usa a média real |
| 9 | Falácia do orçamento | Peetz, J.; Buehler, R. (2009). "Is There a Budget Fallacy?". *PSPB* 35(12), 1579–1591. [doi:10.31234/osf.io/epcyb](https://doi.org/10.31234/osf.io/epcyb) [E9] | O gasto da semana seguinte é subestimado; metas de poupança fortes pioram a previsão | V\* | Limites sugeridos pela média, não por desejo. Nunca perguntar "quanto você acha que vai gastar?" |
| 10 | Gastos excepcionais | Sussman, A. B.; Alter, A. L. (2012). "The Exception Is the Rule". *J. Consumer Research* 39(4), 800–814. [doi:10.1086/665833](https://doi.org/10.1086/665833) [E10] | Gasto rotineiro é previsto bem; o excepcional sai quase o dobro do esperado | V\* | Mapa do ano, provisões e o total "gastos de uma vez por ano" (§2.3) |
| 11 | Intenções de implementação | Gollwitzer, P. M. (1999). "Implementation Intentions: Strong Effects of Simple Plans". *American Psychologist* 54(7), 493–503. [doi:10.1037/0003-066X.54.7.493](https://doi.org/10.1037/0003-066X.54.7.493) [E11] | Planos "quando X, faço Y" aumentam a chance de agir | I | Cada provisão ou meta pode ter um gatilho: "Quando cair o salário, transfiro R$ 750 para a reserva do IPVA". O app confere no fechamento |
| 12 | Intenções de implementação (meta-análise) | Gollwitzer, P. M.; Sheeran, P. (2006). *Advances in Experimental Social Psychology* 38. [doi:10.1016/S0065-2601(06)38002-1](https://doi.org/10.1016/S0065-2601(06)38002-1) [E12] | 94 testes; efeito médio a grande (d = 0,65) | V\* (também em `02-rotina-e-agenda.md`) | Campo "Quando… então…" opcional na meta, com sugestões prontas ligadas a eventos do extrato (salário caiu, fatura fechou) |
| 13 | Efeito do recomeço | Dai, H.; Milkman, K.; Riis, J. (2014). "The Fresh Start Effect". *Management Science* 60(10), 2563–2582. [doi:10.1287/mnsc.2014.1901](https://doi.org/10.1287/mnsc.2014.1901) [E13] | Buscas por "dieta", idas à academia e novos compromissos sobem depois de marcos de tempo (início de semana, mês, ano, aniversário) | V\* | O app propõe revisar limites e metas nos marcos: 1º de janeiro (Ano), aniversário do usuário, início do mês depois do 13º. Uma proposta, nunca uma cobrança |
| 14 | Recomeço aplicado a poupança | Beshears, J.; Dai, H.; Milkman, K.; Benartzi, S. (2021). "Using Fresh Starts to Nudge Increased Retirement Savings". *OBHDP* 163, 6–16. [doi:10.1016/j.obhdp.2021.06.005](https://doi.org/10.1016/j.obhdp.2021.06.005) [E14] | Com 6.082 funcionários, oferecer o aumento "a partir do seu aniversário" levou a cerca de 25% mais contribuições em 8 meses; datas comuns (Dia dos Namorados) não tiveram efeito | V\* | "Quer aumentar a meta da viagem a partir de janeiro?" O usuário decide hoje, e a mudança vale a partir do marco |
| 15 | Aversão a perda | Kahneman, D.; Tversky, A. (1979). "Prospect Theory". *Econometrica* 47(2), 263–291. [doi:10.2307/1914185](https://doi.org/10.2307/1914185) [E15] | Perdas pesam mais que ganhos do mesmo tamanho | I | **Não usar perda para pressionar** (nada de "você vai perder R$ X"). Usar só para proteger: "Se não separar agora, janeiro fica R$ 3.500 mais apertado" aparece uma vez, como informação |
| 16 | Viés do presente | Laibson, D. (1997). "Golden Eggs and Hyperbolic Discounting". *QJE* 112(2), 443–477. [PDF](https://scholar.harvard.edu/sites/scholar.harvard.edu/files/laibson/files/golden_eggs_and_hyperbolic_discounting.pdf) [E16] | Preferências inconsistentes no tempo criam demanda por compromisso: o "eu de hoje" quer amarrar o "eu de amanhã" | V\* | "Pague-se primeiro" como transferência agendada no dia do salário, configurada uma vez |
| 17 | Viés do presente (aplicação) | Thaler, R.; Benartzi, S. (2004). "Save More Tomorrow". *J. Political Economy* 112(S1), S164–S187. [DOL CLEAR](https://clear.dol.gov/study/save-more-tomorrow%E2%84%A2-using-behavioral-economics-increase-employee-saving-thaler-benartzi-2004) [E17] | Quem se comprometeu a poupar mais nos próximos aumentos foi de 3,5% para 13,6% da renda; a evidência causal é considerada baixa | V\* | Quando a renda típica sobe (reajuste, promoção), o app pergunta uma vez: "Quer mandar parte do aumento para uma meta?" |
| 18 | Efeito avestruz | Karlsson, N.; Loewenstein, G.; Seppi, D. (2009). "The Ostrich Effect". *J. Risk and Uncertainty* 38, 95–115. [PDF](https://www.cmu.edu/tepper/faculty-and-research/assets/docs/ppaper-61264983153898-ostrich-effect-1.pdf) [E18] | Investidores olham a carteira mais quando o mercado sobe e evitam olhar quando cai | V\* | O fechamento começa pelo que está em ordem ("8 de 10 categorias dentro do limite") e depois mostra o que passou. Sem vermelho, sem número negativo em destaque |
| 19 | Avestruz nas finanças pessoais | Olafsson, A.; Pagel, M. (2017). "The Ostrich in Us". NBER w23945. [NBER](https://www.nber.org/papers/w23945) [E19] | Na Islândia, as pessoas abrem o app de finanças quando recebem o salário e evitam abri-lo quando gastam muito ou entram no cheque especial | V\* | Convite ao fechamento no dia em que o salário cai, não no dia de maior gasto. Depois de dias sem abrir, a volta é gentil: "Tem 3 semanas para revisar; dá para fazer só a fatura em 5 min" |
| 20 | Lembretes e saliência | Karlan, D. et al. (2016). "Getting to the Top of Mind: How Reminders Increase Saving". *Management Science* 62(12). [doi:10.1287/mnsc.2015.2296](https://doi.org/10.1287/mnsc.2015.2296) [E20] | Lembretes aumentaram o alcance das metas de poupança, sobretudo os que citam a meta específica; enquadrar como ganho ou perda não fez diferença | V\* | Lembrete raro, ligado à meta pelo nome ("Japão: faltou a transferência de outubro"), uma vez por mês, no ritual |
| 21 | Efeito colateral do lembrete (Brasil) | Medina, P. (2021). "Side Effects of Nudging: Evidence from a Randomized Intervention in the Credit Card Market". *Review of Financial Studies* 34(5), 2580–2607. [IDEAS](https://ideas.repec.org/a/oup/rfinst/v34y2021i5p2580-2607..html) [E21] | Em uma plataforma brasileira, lembretes da fatura reduziram multas por atraso em 14%, mas aumentaram tarifas de cheque especial em 9%; quem já usava cheque especial pagou 5% a mais no total | V\* | O aviso de vencimento mostra também o saldo da conta: "Fatura de R$ 4.312 vence dia 5; a conta tem R$ 3.900." O app não incentiva a cobrir um buraco abrindo outro |
| 22 | Autocompaixão | Breines, J.; Chen, S. (2012). "Self-Compassion Increases Self-Improvement Motivation". *PSPB* 38(9), 1133–1143. [PubMed](https://pubmed.ncbi.nlm.nih.gov/22645164/) [E22] | Em 4 experimentos, tratar a própria falha com aceitação aumentou a vontade de melhorar | V\* | Texto do limite estourado: "Restaurantes passou R$ 212. Quer ajustar o limite de novembro ou mover de Lazer?" Nunca "você estourou" |
| 23 | Perdoar-se | Wohl, M.; Pychyl, T.; Bennett, S. (2010). "I forgive myself, now I can study". *Personality and Individual Differences* 48(7), 803–808. [BPS](https://bps.org.uk/research-digest/cure-procrastination-forgive-yourself) [E23] | Alunos que se perdoaram por ter adiado o estudo adiaram menos na prova seguinte (estudo correlacional) | V\* | Fechamento atrasado não acumula: o app oferece fechar o mês "como está" e começar o próximo limpo |
| 24 | Sequência quebrada | Silverman, J.; Barasch, A. (2023). "On or Off Track". *J. Consumer Research*. [doi:10.1093/jcr/ucac029](https://doi.org/10.1093/jcr/ucac029) [E24] | Ver uma sequência quebrada reduz o engajamento seguinte, qualquer que tenha sido o comportamento real | V\* (`02-rotina-e-agenda.md`) | Nenhum contador de "meses no orçamento" que zera |
| 25 | Previsão por classe de referência | Lovallo, D.; Kahneman, D. (2003). "Delusions of Success". *Harvard Business Review*. [HBR](https://hbr.org/2003/07/delusions-of-success-how-optimism-undermines-executives-decisions) [E25] | Para corrigir o otimismo, prever pelo resultado de casos parecidos, não pelo plano | I | Toda projeção do app parte do histórico ("nos últimos 12 meses…"); o usuário pode corrigir, mas o ponto de partida é o real |

### 5.2 Regras de texto que saem daqui

Estas regras valem para todo texto do Dinheiro e complementam a identidade verbal (`docs/brand/`).

| Faça | Evite | Base |
|---|---|---|
| "Restaurantes passou R$ 212 do limite." | "Você estourou Restaurantes!" | [E22][E23] |
| Começar pelo que está bem: "8 de 10 categorias no limite." | Abrir pelo pior número | [E18][E19] |
| "Janeiro vem pesado: separar R$ 750/mês cobre." | "Cuidado! Janeiro vai ser difícil." | [E10][E15] |
| Uma pergunta com duas saídas: "Ajustar o limite ou mover de outra categoria?" | Só alerta, sem ação | [E11] |
| Propor mudança no marco: "A partir de janeiro?" | Propor mudança no meio de um mês ruim | [E13][E14] |
| Mostrar o total e o mensal de uma parcelada | Mostrar só a parcela | [E5][E7] |
| Ícone + texto para status | Cor sozinha (regra-mãe das salas) | `01-product-brief.md` |

---

## 6. Indicadores úteis para uma pessoa

Cinco números, cada um com dono num ritual. Nenhum vira "card" fixo de painel. Definições usadas
abaixo (I):

- **Entradas típicas** = salário, renda recorrente e o adiantamento somado ao mês de referência.
  Sem 13º, férias adiantadas, PLR, restituição, reembolsos e transferências próprias.
- **Saídas de consumo** = compras, contas, tarifas, juros e IOF, menos estornos e cashback. Sem pagamento
  de fatura (é transferência), transferências próprias, aportes em reserva e metas, e a parte dos
  amigos numa vaquinha.

Exemplo com os dados de outubro do apêndice do brief: entradas R$ 12.400,00, saídas R$ 9.870,35.

| Indicador | Fórmula simples | Exemplo | Quando mostrar | Cuidados |
|---|---|---|---|---|
| **6.1 Taxa de poupança** | `(entradas típicas − saídas de consumo) ÷ entradas típicas` | (12.400 − 9.870,35) ÷ 12.400 = **20,4%** | No fechamento do Mês (uma linha) e no Ano (média de 12 meses + total com o 13º) | Varia muito de um mês para outro: no Mês, mostrar também a média de 3 meses. Mês negativo mostra "gastou R$ X a mais que entrou", sem vermelho |
| **6.2 Custo de vida mensal** | Dois números: **mês típico** = mediana das saídas de consumo dos últimos 12 meses; **média real** = soma de 12 meses ÷ 12 (inclui os meses pesados) | Ex.: típico R$ 9.400; real R$ 10.350 (I, ilustrativo) | No Ano e quando o usuário cria uma meta de reserva | A diferença entre os dois é o tamanho dos gastos de uma vez por ano. Com menos de 6 meses, mostrar "ainda aprendendo" |
| **6.3 Meses de reserva** | `saldo das contas marcadas como reserva ÷ custo de vida (média real)` | R$ 41.400 ÷ 10.350 = **4,0 meses** (I, ilustrativo) | No Mês, só quando muda (aporte ou saque); no Ano, sempre | O app não diz quanto é "certo". A faixa de 3 a 6 meses de despesas é a mais citada [C20]; o usuário escolhe o alvo. Não opinar sobre onde aplicar |
| **6.4 Comprometimento com parcelas** | `soma das parcelas a vencer nos próximos 6 meses`, e `parcelas do próximo mês ÷ entradas típicas` | Dados do brief: R$ 2.940 comprometidos até março. Se o próximo mês tiver R$ 1.180 de parcelas: 1.180 ÷ 12.400 = **9,5%** | No fechamento (junto às compras novas) e ao revisar uma parcelada nova | Mostrar por compra e com a data em que cada uma termina ("Notebook acaba em fev"). Incluir "Pix no crédito" e parcelamento de fatura (com juros) |
| **6.5 Inflação pessoal × IPCA** | Para os **gastos recorrentes com o mesmo fornecedor** (aluguel, plano de saúde, assinaturas, contas): `Σ peso_i × variação_i em 12 meses`, com `peso_i = gasto do item ÷ gasto recorrente total`. Comparar com o IPCA de 12 meses (série 433 do BC, composta) [C10] | Ex.: aluguel +3,3% (IGP-M), plano de saúde +5,1%, streaming +12% → média ponderada comparada com o IPCA (I, ilustrativo) | No Ano; e um alerta pontual quando um recorrente sobe bem acima do IPCA (F-45) | O app **não** consegue medir preço de mercado ou de restaurante (não sabe a quantidade comprada). Por isso o indicador se restringe a recorrentes e diz isso na tela. O Ipea publica a inflação por faixa de renda [C19], útil como contexto |

**Fonte do IPCA para o app (V [C10]):** a API do BC devolve JSON sem chave:
`https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/12?formato=json`. Em 24/10/2026, os
últimos valores mensais eram jul/2026 0,07%, ago/2026 −0,32% e set/2026 0,82%. O IGP-M é a série
189 do mesmo serviço (I, não conferido). A consulta é anônima, mas é uma chamada de rede: fica
desligada por padrão e é opt-in, como as outras integrações (I).

---

## 7. Recomendações para o produto

Os IDs `F-xx` são do `docs/plan/01-product-brief.md`.

### MVP (entra nas fases já planejadas, sem tela nova)

| Item | Onde | Por quê |
|---|---|---|
| **Compra parcelada como entidade** (total, N, categoria) com as parcelas ligadas; parcela do mês conta no limite; fechamento separa parcelas antigas das compras novas, mostrando total e mensal | F-14, F-17, F-18 | 41% do crédito é parcelado [C11]; dor de pagar [E5][E7] |
| **Comprometimento com parcelas** por compra e por mês nos próximos 6 meses | F-18 | §6.4 |
| **Tipos de entrada**: salário (com adiantamento somado ao mês de referência), 13º, férias, PLR, restituição, reembolso. Os extraordinários ficam fora da renda típica | F-10 (categorias), F-17 | Sem isso, a taxa de poupança e o custo de vida mentem (§3.1) |
| **Gasto dividido / a receber** (vaquinha): minha parte + a receber; Pix recebido sugerido como reembolso | F-14 a F-16 | Hábito comum; evita receita falsa (I) |
| **Gastos do ano informados** (IPVA, IPTU, seguro, reajustes, anuidade) numa tela curta da configuração, com mês e valor | F-18 | Meses pesados sem esperar 12 meses de histórico (§2.3) |
| **"Próximos 3 meses"** no fechamento: uma linha por mês pesado, com o valor mensal para cobrir | F-17 | [E10][E20] |
| **Recorrentes detectados** (Pix agendado, Pix Automático, débito automático, boleto mensal) marcados como compromisso | F-16, F-18 | Base para a projeção e para a inflação pessoal |
| **Regras de texto da §5.2** em todo o Dinheiro: começar pelo que está bem, sem vermelho, pergunta com duas saídas | F-17, F-18 | [E18][E19][E22] |
| **Taxa de poupança** no fim do fechamento | F-17 | §6.1 |
| **Aviso de vencimento da fatura com o saldo da conta** junto | F-17 | Medina 2021, Brasil [E21] |

### V1

| Item | Onde | Por quê |
|---|---|---|
| **Detecção automática de sazonais** com 12+ meses de histórico; projeção dos 12 meses seguintes | F-43, F-45 | Precisa de dados acumulados (§2.3) |
| **Mapa do ano** no almanaque: meses pesados, total de "gastos de uma vez por ano", 50/30/20 como lente | F-43 | [E10]; §4.3 |
| **Provisões** com nome e barra ("IPVA 2027: R$ 1.500 de R$ 2.100") e gatilho "quando cair o salário…" | F-30, F-31 | [E4][E11][E16] |
| **Propostas nos marcos**: 1º de janeiro, aniversário, mês depois do 13º, aumento de renda | F-43, F-24 | [E13][E14][E17] |
| **Custo de vida (típico e real) e meses de reserva** | F-43 | §6.2, §6.3 |
| **Inflação pessoal dos recorrentes × IPCA** (BC SGS, opt-in) e alerta de recorrente que subiu acima do IPCA | F-43, F-45 | §6.5 |
| **Conta conjunta** com a parte do usuário | F-10 | §3.1 |

### Depois, se houver uso

- Cashback ligado à compra de origem (precisa de vínculo confiável entre crédito e compra).
- Saldo de pontos e milhas, se houver arquivo exportável do programa.
- Sincronização via Meu Pluggy (F-40) para recorrentes e Pix do dia, sem esperar o extrato.
- Calendário de IPVA por estado como dado embarcado (hoje só SP está documentado aqui).

### Nunca

- Recomendação de investimento, de onde guardar a reserva, de quitar ou não uma dívida.
- Cálculo ou simulação de IR.
- Pressão por perda ("você vai perder…"), contador que zera, ranking, vermelho como único sinal.
- Notificação diária de gasto. O lugar do dinheiro é o ritual (Semana e Mês), não um alerta constante.

### Perguntas para o dono

1. Em que estado e cidade estão o carro e o imóvel? Muda o calendário de IPVA e IPTU.
2. Recebe adiantamento salarial, PLR, 13º? Em que meses costuma tirar férias?
3. Mora de aluguel? Qual índice e mês de reajuste? O plano de saúde é individual ou coletivo?
4. Usa conta conjunta ou divide despesas com alguém de forma regular?
5. Usa "Pix no crédito" ou parcelamento de fatura? Define a prioridade do tipo `encargo`.

---

## 8. Fontes

Todas acessadas em **2026-10-24**. "Trecho" = só o resumo da busca ou uma fonte secundária; "lida" =
página aberta e lida; "conhecimento" = não aberta nesta pesquisa.

### Brasil: regras, calendário e dados

| Código | Fonte | URL | Como |
|---|---|---|---|
| C1 | Olhar Digital — IPVA 2026: SP publica calendário com desconto de 3% em janeiro (Decreto 70.087) | https://olhardigital.com.br/2025/11/14/carros-e-tecnologia/ipva-2026-governo-de-sp-publica-calendario-com-desconto-de-3-em-janeiro/ | trecho |
| C2 | Fast Company Brasil — IPVA 2026: calendário completo em SP | https://fastcompanybrasil.com/money/ipva-2026-veja-o-calendario-completo-de-pagamento-em-sao-paulo/ | trecho |
| C3 | Prefeitura de SP — Edital do IPTU 2026 | https://prefeitura.sp.gov.br/web/fazenda/w/editaldoiptu2026 | trecho |
| C3b | CNN Brasil — IPTU 2026: prazos, descontos e mudanças em SP | https://www.cnnbrasil.com.br/economia/financas/iptu-2026-veja-prazos-descontos-e-mudancas-para-sao-paulo/ | trecho |
| C4 | Fast Company Brasil — IR 2026: Receita divulga datas das restituições | https://fastcompanybrasil.com/money/imposto-de-renda-2026-receita-divulga-datas-de-pagamento-das-restituicoes/ | trecho |
| C4b | Contabilizei — calendário de restituição do IR | https://www.contabilizei.com.br/contabilidade-online/calendario-restituicao-imposto-de-renda/ | trecho |
| C5 | Lei 4.749/1965 (13º salário) — Planalto | https://www.planalto.gov.br/ccivil_03/leis/l4749.htm | a página não abriu (ECONNRESET); conteúdo pelo trecho de C5b |
| C5b | O Povo — 13º de 2026: 30 de novembro e 18 de dezembro | https://www.opovo.com.br/trends/13o-salario-de-2026-tem-duas-datas-chave-primeira-parcela-ate-30-de-novembro-e-segunda-ate-18-de-dezembro/ | trecho |
| C6 | Contábeis — Pagamento de férias: regras e prazos (CLT arts. 143 e 145) | https://www.contabeis.com.br/noticias/73282/pagamento-de-ferias-regras-prazos-e-impactos-tributarios/ | trecho |
| C7 | Lei 10.101/2000 (PLR) — Planalto | https://www.planalto.gov.br/ccivil_03/leis/l10101.htm | a página não abriu (ECONNRESET); conhecimento |
| C8 | Money Times — ANS: reajuste de 5,11% para individuais e familiares (2026–2027) | https://www.moneytimes.com.br/ans-reajuste-dos-planos-de-saude-individuais-e-familiares-fica-em-511-no-periodo-2026-2027/ | trecho |
| C9 | Debit — IGP-M de setembro de 2026 | https://www.debit.com.br/blog/igp-m-setembro-2026 | trecho |
| C10 | Banco Central — SGS, série 433 (IPCA mensal), API JSON | https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/3?formato=json | lida (resposta da API) |
| C11 | InfoMoney — Cartões movimentaram R$ 1,1 tri no 1º tri de 2025 (Abecs: parcelado sem juros 41,2%) | https://www.infomoney.com.br/minhas-financas/pagamentos-com-cartoes-movimentaram-r-11-trilhao-no-primeiro-trimestre-de-2025/ | trecho |
| C12 | IstoÉ Dinheiro — BC define que Pix Automático será lançado em junho de 2025 (Resolução BCB 402) | https://istoedinheiro.com.br/bc-define-que-pix-automatico-sera-lancado-em-junho-de-2025/ | trecho |
| C12b | Stone — Pix Automático | https://conteudo.stone.com.br/pix-automatico/ | trecho |
| C13 | Fenacon — Pix Agendado Recorrente torna-se obrigatório | https://fenacon.org.br/noticias/pix-agendado-recorrente-torna-se-obrigatorio/ | trecho |
| C14 | InfoMoney — Pix Cobrança: como funciona | https://www.infomoney.com.br/minhas-financas/pix-cobranca-novo-servico-esta-disponivel-a-partir-desta-sexta-veja-como-funciona/ | trecho |
| C14b | Tecnoblog — Pix Cobrança com QR para pagamentos futuros é adiado | https://tecnoblog.net/393803/pix-cobranca-com-qr-code-para-pagamentos-futuros-e-adiado/ | trecho |
| C15 | B3 Bora Investir — Após adiamentos, BC desiste de regular Pix Parcelado | https://borainvestir.b3.com.br/noticias/apos-adiamentos-banco-central-desiste-de-regular-pix-parcelado/ | trecho |
| C16 | COAD — Limite dos juros do cartão entra em vigor (Lei 14.690/2023) | https://www.coad.com.br/home/noticias-detalhe/123777/limite-dos-juros-do-cartao-entra-em-vigor | trecho |
| C17 | Gazeta SP — Endividamento atinge 60 milhões de lares em julho (Peic/CNC) | https://www.gazetasp.com.br/economia/endividamento-familiar-atinge-60-milhoes-de-lares-em-julho-e-bate-6o-recorde-seguido-no-pais-aponta-cnc/ | trecho |
| C18 | CNT — Adiantamento salarial: como funciona e regras | https://contadores.cnt.br/projetos/46/noticias/tecnicas/2026/05/18/adiantamento-salarial-como-funciona-quem-tem-direito-calculo-e-regras-da-clt.html | trecho |
| C19 | Ipea — Carta de Conjuntura 71, Nota 16: inflação por faixa de renda (mai/2026) | https://www.ipea.gov.br/cartadeconjuntura/wp-content/uploads/2026/06/260618_cc_71_nota_16_ifr_mai26.pdf | trecho |
| C20 | Olhar Digital — Quanto poupar para a reserva de emergência | https://olhardigital.com.br/2026/04/21/curiosidades/quanto-polpar-para-montar-uma-reserva-de-emergencia/ | trecho |

### Métodos de orçamento

| Código | Fonte | URL | Como |
|---|---|---|---|
| M1 | YNAB — página do método ("What's it for?", cinco áreas) | https://www.ynab.com/the-four-rules | lida |
| M2 | Budget Nerds (podcast) — YNAB troca as Quatro Regras por cinco perguntas, "spendfulness" (jan/2025) | https://podbay.fm/p/budget-nerds/e/1738134000 | trecho |
| M2b | YNAB — post com as Quatro Regras antigas | https://www.ynab.com/blog/how-i-use-the-four-rules-to-hit-my-health-goals | trecho |
| M3 | HuffPost — lições de *All Your Worth* (Warren & Tyagi), 50/30/20 | https://www.huffingtonpost.ca/entry/elizabeth-warren-book-all-your-worth-lessons_l_5cbe4b4ae4b0f7a84a73f5a9 | trecho |
| M4 | Wikipedia — *The Richest Man in Babylon* (Clason, 1926) | https://en.wikipedia.org/wiki/The_Richest_Man_in_Babylon | trecho |

### Estudos de comportamento

Os links completos estão na tabela da §5.1. Estado da verificação:

| Código | Referência curta | Como |
|---|---|---|
| E1 | Thaler 1985, *Marketing Science* | conhecimento |
| E2 | Thaler 1999, *JBDM* | trecho (PDF hospedado na Univ. de Bath) |
| E3 | Heath & Soll 1996, *JCR* | trecho (resumo IDEAS/Duke) |
| E4 | Soman & Cheema 2011, *JMR* | trecho |
| E5 | Prelec & Loewenstein 1998, *Marketing Science* | trecho (resumo INFORMS) |
| E6 | Quispe-Torreblanca et al. 2019, *Management Science* | trecho |
| E7 | Soman 2001, *JCR* | trecho (resumo IDEAS) |
| E8 | Buehler, Griffin & Ross 1994, *JPSP* | trecho |
| E9 | Peetz & Buehler 2009, *PSPB* | trecho (resumo da tese e entrevista da autora) |
| E10 | Sussman & Alter 2012, *JCR* | trecho (resumo e nota da NYU Stern) |
| E11 | Gollwitzer 1999, *American Psychologist* | conhecimento |
| E12 | Gollwitzer & Sheeran 2006, *AESP* | trecho (KOPS) |
| E13 | Dai, Milkman & Riis 2014, *Management Science* | trecho (PDF da Wharton) |
| E14 | Beshears, Dai, Milkman & Benartzi 2021, *OBHDP* | trecho (fontes secundárias) |
| E15 | Kahneman & Tversky 1979, *Econometrica* | conhecimento |
| E16 | Laibson 1997, *QJE* | trecho (PDF de Harvard) |
| E17 | Thaler & Benartzi 2004, *JPE* | trecho (DOL CLEAR) |
| E18 | Karlsson, Loewenstein & Seppi 2009, *JRU* | trecho (PDF da CMU) |
| E19 | Olafsson & Pagel 2017, NBER w23945 | trecho |
| E20 | Karlan, McConnell, Mullainathan & Zinman 2016, *Management Science* | trecho |
| E21 | Medina 2021, *RFS* | trecho (resumo publicado; texto completo restrito) |
| E22 | Breines & Chen 2012, *PSPB* | trecho (PubMed) |
| E23 | Wohl, Pychyl & Bennett 2010, *PAID* | trecho (BPS Research Digest) |
| E24 | Silverman & Barasch 2023, *JCR* | via `02-rotina-e-agenda.md` (lá: V) |
| E25 | Lovallo & Kahneman 2003, *HBR* | conhecimento |
