# Brief R1 — Pesquisa: apps de finanças pessoais e importação de dados no Brasil

Leia antes: `docs/orquestracao/contexto-comum.md`.

## Saída (único arquivo que você escreve)

`docs/research/01-financas.md`

## Pergunta que o documento responde

Como o Tomorrow Path deve organizar as finanças de uma pessoa no Brasil a partir de planilhas,
extratos e faturas, o que os apps existentes fazem bem ou mal, e o que é viável sincronizar
automaticamente hoje?

## Conteúdo obrigatório

1. **Resumo** (até 10 linhas) com as conclusões e a recomendação.
2. **Panorama de apps** (tabela), cobrindo pelo menos:
   - Brasil: Mobills, Organizze, Minhas Economias, Meu Pluggy, Pierre (assistente financeiro),
     Kinvo e Gorila (investimentos), apps de banco com categorização (Nubank, Inter, Itaú).
     Inclua os que fecharam (Guiabolso, por exemplo) e por quê, se houver fonte.
   - Global: YNAB, Monarch Money, Copilot Money, Lunch Money, Tiller, Wallet (BudgetBakers),
     Emma, Spendee.
   - Self-hosted / open source / texto puro: Actual Budget, Firefly III, Maybe Finance,
     Beancount + Fava, hledger.
   Colunas: tipo, como os dados entram, categorização, orçamento/metas, visualizações, preço,
   pontos fortes, reclamações recorrentes (com fonte), o que vale copiar.
3. **Importação no Brasil**, por fonte:
   - formatos de exportação por banco e cartão (Nubank, Itaú, Bradesco, Banco do Brasil,
     Santander, Inter, C6, BTG/XP): OFX, CSV, XLSX, PDF; o que vem em cada um;
   - fatura do cartão: parcelamento ("3/10"), estornos, IOF, compras em dólar, anuidade,
     pagamento da fatura como transferência e não como gasto;
   - **Open Finance Brasil para pessoa física**: dá para uma pessoa acessar os próprios dados
     sem ser instituição autorizada? Agregadores (Pluggy, Belvo, Klavi e outros): planos,
     preço, se aceitam uso pessoal, termos; o que o "Meu Pluggy" oferece;
   - e-mails de notificação de compra e de fatura (Gmail) como fonte alternativa;
   - investimentos: B3 Área do Investidor (extrato, posição), corretoras;
   - o que é proibido ou arriscado (scraping de internet banking, guardar senha do banco).
4. **Categorização e conciliação**: regras, aprendizado com correções do usuário, uso de LLM
   (local ou remoto) e o impacto em privacidade; detecção de duplicatas entre extrato e fatura;
   transferências entre contas próprias.
5. **Modelo de dados mínimo** sugerido (conta, transação, transferência, fatura, parcela,
   categoria, regra, orçamento, meta), em uma tabela curta. Sem SQL.
6. **Visualizações que funcionam** (fluxo de caixa mensal, sankey de entradas e saídas,
   calendário de gastos, orçamento por envelope, evolução de patrimônio, assinaturas
   recorrentes) e quais apps fazem cada uma bem.
7. **Recomendação** em três listas: MVP, depois, nunca. Para cada item, o motivo.
8. **Fontes** com URL e data de acesso.

## Aceite observável

- O arquivo existe, começa pelo resumo e cobre as 8 seções.
- Pelo menos 20 apps na tabela do panorama.
- A seção de Open Finance responde sim/não/depende com fonte para "pessoa física acessando os
  próprios dados".
- Cada fato de terceiro tem fonte; o que não foi verificado está marcado como inferido.

## Ferramentas

Use busca e leitura na web. Se uma página exigir login, registre isso e siga em frente.
