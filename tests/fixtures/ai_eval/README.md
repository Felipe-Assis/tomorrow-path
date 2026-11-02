# Avaliação manual do mapeamento (G16)

Origem: criadas do zero para A-1 em 02/11/2026. Todos os nomes, datas e valores são
inventados; nenhum arquivo da I-1 nem dado do dono foi reutilizado.

- `conta.csv`: data brasileira, valor com sinal natural e separador decimal vírgula.
- `cartao.csv`: data brasileira curta e saída positiva, com cabeçalho explícito.
- `debitos-creditos.csv`: data ISO, decimal ponto e duas colunas de valor.
- `planilha.xlsx`: primeira aba, datas nativas do Excel e valores numéricos com sinal natural.
- `metadados.csv`: duas linhas sintéticas de metadados antes do cabeçalho.
- `expected.json`: mapeamentos, linhas, datas e centavos esperados, conferidos à mão.

São cinco layouts pequenos, com três lançamentos cada. Cada layout tem o mesmo
peso; repetir linhas não aumenta o número de acertos. Data inclui coluna, formato
e posição do cabeçalho; valor inclui as colunas de valor/débito/crédito e o decimal;
sinal exige a regra exata. Um único erro nesses campos é grave e reprova a execução.
Além dos campos, o leitor local aplica a resposta ao arquivo original. A aprovação
exige todas as linhas, datas, descrições e centavos esperados, na mesma ordem.
Delimitador/aba errados, filtro que elimina linhas e qualquer diferença reprovam.
A amostra é produzida pela inspeção local, sem consultar o mapeamento esperado;
envia a posição original do cabeçalho e os índices das colunas de data nativa.
As linhas anteriores ao cabeçalho ficam fora do pedido.

O dono executa `uv run python -m scripts.ai_eval_mapping --model gpt-6-luna` na raiz,
com a chave no cofre e a função ainda desligada. A execução faz cinco chamadas
reais à OpenAI e pode consumir créditos; imprime apenas acertos e códigos seguros,
sem chave, texto enviado ou resposta do modelo. O gate não executa este comando.
Só ligue a função depois de PASSOU (100% em data, valor e sinal); registre modelo,
data e saída e repita ao trocar modelo, prompt ou máscara. O programa não liga a IA.
