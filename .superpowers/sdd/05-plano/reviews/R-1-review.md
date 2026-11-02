Resultado: não aprovado — HEAD 967894cd5f49ff685e32e86b4cffdfd575f28425 — alto: 0; médio: 3; baixo: 0.

1. **Médio — CSV com campo grande gera erro interno** (core/imports/routine_sheet.py:350, :363). Um CSV menor que o limite de upload de 20 MiB, com um campo acima do limite padrão do leitor CSV (131072 caracteres), levanta _csv.Error fora do tratamento de RoutineSheetError. A prévia ou confirmação resulta em erro 500 em vez de recusa sanitizada ou erro da linha, apesar de o campo exceder o limite de texto. Tratar csv.Error e retornar erro seguro, com teste de API para campo grande.

2. **Médio — duplicata impede validação de regras da linha** (app/services/routine_import.py:146). A detecção de duplicata retorna antes de verificar área arquivada e regras dos modelos. Por exemplo, uma tarefa já existente com a mesma data e uma área arquivada é marcada ja_existe em vez de erro; uma linha de hábito duplicado com frequência inválida também passa. Com outras linhas válidas, o commit prossegue apesar de a planilha conter essas linhas inválidas, contrariando a recusa de área arquivada e de qualquer erro. Validar a linha inteira antes de decidir ja_existe e testar duplicatas com área arquivada e regras inválidas.

3. **Médio — contagem de itens alterados pode omitir área independente** (app/services/routine_import.py:363). Se uma tarefa de um lote foi editada e outra área criada no mesmo lote passou a ser usada por um registro externo, a tarefa incrementa changed, mas a área bloqueada pela FK é ignorada porque changed != 0; o 409 informa apenas um item quando dois mudaram. Determinar se a área tem dependência externa separadamente dos itens do lote já contados e testar as duas alterações simultâneas em áreas diferentes.

Evidências:
- uv run pytest tests/test_routine_sheet.py tests/test_routine_import_api.py -q, com TEMP, TMP e basetemp em X:/dev-tmp/tomorrow-path/R-1-rev: **28 passed in 39.87s**.
- Reprodução sintética direta do CSV com cabeçalho Tarefa e campo de 140000 caracteres: _csv.Error: field larger than field limit (131072).
- Não há spec e2e novo neste WP backend; nenhum e2e foi executado. Gate completo não foi repetido, conforme o roteiro.
- git diff main...HEAD: arquivos no escopo; extração em app/services/time/habits.py fora da lista original registrada como autorizada no relatório. HEAD e índice preservados; git status --short vazio.
- Os testes existentes cobrem os critérios principais isoladamente, mas não os cenários de erro acima. Nenhum dado real foi usado.
- A limpeza da pasta temporária X:/dev-tmp/tomorrow-path/R-1-rev foi bloqueada pela política; o coordenador deve removê-la.
