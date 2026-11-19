# Avaliação manual do mapeamento (G16)

Origem: criadas do zero para A-1 em 02/11/2026. Todos os nomes, datas e valores são
inventados; nenhum arquivo da I-1 nem dado do dono foi reutilizado.

- `conta.csv`: data brasileira, valor com sinal natural e separador decimal vírgula.
- `cartao.csv`: data brasileira curta e saída positiva, com cabeçalho explícito.
- `debitos-creditos.csv`: data ISO, decimal ponto e duas colunas de valor.
- `planilha.xlsx`: primeira aba, datas nativas do Excel e valores com sinal natural. Duas células têm valores numéricos e uma contém texto com centavos, que exige ponto decimal.
- `metadados.csv`: duas linhas sintéticas de metadados antes do cabeçalho.
- `cartao-internacional.csv`: adicionado em 19/11/2026 com três lançamentos inventados, valores em BRL, compra em USD parcelada, estorno em EUR e categoria por linha.
- `expected.json`: mapeamentos, linhas, datas e centavos esperados, conferidos à mão.

São seis layouts pequenos, com três lançamentos cada. Cada layout tem o mesmo
peso; repetir linhas não aumenta o número de acertos. Data inclui coluna, formato
e posição do cabeçalho; valor inclui as colunas de valor/débito/crédito e o decimal;
sinal exige a regra exata. Um único erro nesses campos é grave e reprova a execução.
Além dos campos, o leitor local aplica a resposta ao arquivo original. A aprovação
exige todas as linhas, datas, descrições e centavos esperados, na mesma ordem.
Também confere o texto da categoria, a parcela e os valores em moeda original quando presentes.
Delimitador/aba errados, filtro que elimina linhas e qualquer diferença reprovam.
A amostra é produzida pela inspeção local, sem consultar o mapeamento esperado;
envia a posição original do cabeçalho e os índices das colunas de data nativa.
As linhas anteriores ao cabeçalho ficam fora do pedido.

Depois da quarta revisão, o runner usa o mesmo payload da prévia: apenas datas e
valores que ocupam a célula inteira permanecem; as demais células viram tipos.
Inteiros com mais de seis dígitos sem moeda nem decimal viram `[NUMERO]`, mesmo
com sinal. Cabeçalhos saem como aliases únicos por posição, com pistas de vocabulário
fechado; nenhum trecho livre sai, inclusive nomes sem prefixo. Todas as referências
da resposta são restauradas localmente antes da avaliação e da leitura do arquivo
original. Alias desconhecido e nome original duplicado em uma coluna referida são
recusados. O resultado esperado continua usando os nomes originais.
Por coluna saem tamanho médio do
texto normalizado (vazio conta zero) e quantidade de valores distintos, contando
vazio. As estatísticas usam somente as até 30 linhas da amostra local.

Conferência offline dos layouts: as datas/valores, a posição do cabeçalho,
as datas nativas do XLSX e os cabeçalhos que identificam descrição, débito/crédito
e sentido do sinal continuam disponíveis. O esperado permanece inferível; não
há layout novo ambíguo neste kit. Isso não mede a inferência de um modelo real.
Colunas de texto com cabeçalhos genéricos e estatísticas iguais podem continuar
ambíguas; o kit atual não cobre esse caso. Não se deve inventar texto para filtros
de linhas nem recuperar descrições a partir dos marcadores. A leitura local usa
o arquivo original e continua exigindo as descrições e centavos esperados.

O dono executa `uv run python -m scripts.ai_eval_mapping --model gpt-6-luna` na raiz,
com a chave no cofre e a função ainda desligada. A execução faz seis chamadas
reais à OpenAI e pode consumir créditos; imprime apenas acertos e códigos seguros,
sem chave, texto enviado ou resposta do modelo. O gate não executa este comando.
Só ligue a função depois de PASSOU (100% em data, valor e sinal); registre modelo,
data e saída e repita ao trocar modelo, prompt ou máscara. O programa não liga a IA.
