# Ano e Diário: redesenho

Direção escolhida em 13/12/2026 a partir dos drafts. Identidade atual mantida. O desenho vale como
referência de composição; tokens, componentes e textos do app prevalecem. Só gasto revisado entra nas
somas, e categoria ausente aparece como "A identificar".

## Ano: folha de ritmos
Pergunta: com o que foi o ano, e quanto disso se repete?

- **Manchete:** a categoria que pesou num mês só e a que aparece todo mês, quando existirem. Nada de dias
  restantes. Um botão primário: "Ver o que se repete" (`/dinheiro/recorrentes`).
- **Terreno:** ocupa toda a largura do cartão, com a legenda embaixo, em linha. Altura: saídas do mês;
  horizonte tracejado: entradas do mês; acima dele, o mês gastou mais do que entrou. Uma bandeira por
  mês com o número de compras quitadas, sem nome. Estações ao fundo e sol em hoje, como agora. As
  entradas variam por mês: a linha acompanha o valor de cada um. Sem entrada registrada, não há linha.
- **Linhas:** oito maiores categorias do ano e "Outras N", que abre a lista. "A identificar" é sempre uma
  linha quando existe e conta fora das oito. Cada linha: ícone, nome, doze marcas, total do ano em
  destaque e, abaixo, a média só dos meses com gasto, dizendo quantos ("R$ 620 em 8 meses").
- **Marca do mês:** espessura pelo valor; vazio é um ponto; mês futuro é tracejado; parcela é segmentada.
  Selo: "todo mês", "N de M meses" ou "parcelas em N de M meses".
- **Linha aberta:** valor por mês, maiores estabelecimentos e link para os lançamentos.
- **Rodapé:** parcelas do mês atual, da maior alta se vier antes (10% ou mais), e de quando a queda acontece, e total de saídas.
- **Mês a mês:** os blocos dos meses continuam, logo abaixo da folha. A folha diz com o quê; os blocos, quanto
  sobrou. Em destaque, "sobrou" ou "faltou" com o valor; abaixo, quanto entrou e saiu. A faixa da estação repete
  o terreno na mesma escala. O bloco inteiro leva ao Mês. Depois vêm os números do ano, as metas e os hábitos.
- **Mês sem os gastos:** com entrada e nenhuma despesa, o bloco diz que faltam os gastos. O mês não conta na sobra
  do ano, que diz qual ficou de fora, nem nos selos de repetição. No mês em andamento, o bloco diz "Nenhum gasto
  ainda". Mês só com transferências não recebe aviso. Se houve só devolução, o valor aparece e entra no total.
- A soma das linhas é igual à soma dos meses e ao total. Existe leitura em tabela.
- Com menos de 3 meses, sem selos de repetição. Sem lançamentos, a ilustração e "Importar".
- As abas Dias, Dinheiro e Prateleira continuam.

## Diário: semanas com achados
Pergunta: o que houve naquele dia, e o que meus dias têm em comum?

- Cada semana: sete pedras (tamanho pelo gasto do dia; pedra dupla se o dia foi encerrado; contorno se não
  houve compra), total, uma frase calculada e a linha escrita ou a meta da semana, se houver. A tela
  funciona sem nenhum dia encerrado.
- Dia selecionado abre a folha com compras de nome limpo, sono, hábitos e metas, humor e a linha escrita.
  "Ir para uma data" no topo. Meses anteriores recolhidos.
- Até três achados, em ordem fixa; escolher um destaca os dias que o sustentam. Sem achado válido, a
  manchete é um fato da semana, sem inventar padrão.

| Achado | Cálculo | Mínimo |
|---|---|---|
| Semana fora do costume | total ÷ mediana das 8 anteriores, fora de 0,75 a 1,25 | 5 semanas |
| Dia da semana mais caro | maior mediana ≥ 1,5 × a geral; diz "N de M" | 8 semanas |
| Mês concentrado | 5 dias mais caros ÷ saídas do mês, se ≥ 40% | 20 dias com saída |
| Voltou ao mesmo lugar | estabelecimento em 3 ou mais dias em 30 | 30 dias |
| Compras pequenas | quantidade e soma abaixo de R$ 30 no mês | 10 lançamentos |
| Categoria que subiu | 3 últimos meses ÷ 3 anteriores, ≥ 25% e ≥ R$ 100 | 6 meses |

Nunca afirmar causa. Cada achado tem "Como calculamos". Mês sem importação não é mês sem gasto.

## Comum
Parcela conta no mês da fatura para os totais mensais; no Diário, a compra conta no dia em que foi feita,
uma vez. Teclado, foco, leitor de tela, claro e escuro, 1280 e 390 px. Mais de 1.000 lançamentos no ano
sem travar. Sem migration.
