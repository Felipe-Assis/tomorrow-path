# Revisão de código X-7

Veredito: **não aprovado**. Critical: **1**. Important: **2**. Minor: **1**.

HEAD: `a2aa6ce584bbb041323264e0d40ad09cb3a73db8`. Diff: `911cfb3..HEAD`, sem atribuir merges de main ao WP. Revisão em 28/10/2026, somente leitura da worktree, índice e branches; apenas este relatório foi escrito fora da worktree.

## Critical

### C1 — Proxy pode receber descrições bancárias

**Arquivo:linha:** `app/services/money/local_llm.py:21`.

**Cenário:** com `HTTP_PROXY=http://proxy.invalid:3128` e sem exceção para loopback, `httpx.Client` usa `trust_env=True` por padrão e envia o POST ao proxy mesmo com URL `http://127.0.0.1:11434`. O corpo contém a descrição normalizada e categorias; validar hostname e recusar redirects não impede esse envio. Viola o aceite de X-7: nenhum dado sai do PC.

**Evidência:** reprodução sem rede, com ambiente inteiramente sintético via `patch.dict(..., clear=True)`, inspecionando o transporte selecionado para a URL local: `Loopback selects proxy: HTTPProxy`; `Uses direct transport: False`. Nenhuma variável real foi listada ou impressa.

**Correção:** usar `trust_env=False` no cliente local e acrescentar regressão com proxy sintético sem exceção de loopback. Os testes existentes com cliente injetado e MockTransport não exercitam essa seleção.

## Important

### I1 — Resposta atrasada de A aparece e pode ser aceita em B

**Arquivo:linha:** `frontend/src/views/Dinheiro/Lancamentos/parts.tsx:63` e `:71`; integração em `frontend/src/views/Dinheiro/Lancamentos/index.tsx:147`.

**Cenário:** pedir sugestão para A e clicar em “Pular por agora” antes da resposta. A mesma instância passa a mostrar B; o efeito limpa o estado, mas a promessa de A depois executa `setSuggestion(result)`. A sugestão de A aparece sob B e “Usar” chama o callback atual, preenchendo B; salvar grava a categoria em B. Também é possível avançar revisando A com a requisição pendente.

**Evidência:** executei o próprio corpo de SuggestCategory, extraído do arquivo e transpilado com TypeScript, com hooks simulados e promessa controlada. Render de A, chamada pendente, render de B e resolução de A produziram: `Current transaction: 2`; `Visible response: Sugestão do modelo local: Categoria de A. Nada foi salvo.`; `Applies to transaction 2 category 5`. Reprodução determinística da atualização assíncrona; não foi teste completo de navegador.

**Correção:** vincular a resposta ao id/revisão que iniciou a requisição e ignorar respostas obsoletas, ou remontar com chave de id/revisão. Acrescentar regressão com resposta atrasada após troca de lançamento, verificando que B não oferece nem recebe a categoria de A.

### I2 — Falta “desligado” em Ajustes

**Arquivo:linha:** `app/routers/money_suggest.py:27` e `frontend/src/views/Dinheiro/api.ts:19` (status consumido somente pela sugestão); integração ausente em `frontend/src/views/Ajustes/Integracoes/index.tsx:23`.

**Cenário:** instalação padrão, sem endereço/modelo local; abrir Ajustes não apresenta a integração como “desligado”. Apenas some o botão em Lançamentos. A Task 11 exige literalmente: “Ajustes diz ‘desligado’ até o dono apontar um endereço local”. O relatório reconhece a omissão, sem apresentar decisão que dispense esse aceite.

**Correção:** coordenador autorizar os arquivos necessários de Ajustes, mostrar o estado explícito e acrescentar e2e para o estado padrão. Esconder o botão em Lançamentos não atende a esse requisito.

## Minor

### M1 — Cliente HTTP sem encerramento explícito

**Arquivo:linha:** `app/routers/money_suggest.py:18` e `app/services/money/local_llm.py:21`.

**Cenário:** cada consulta de status e sugestão cria um httpx.Client sem fechamento explícito. Após chamadas ao modelo, recursos do pool ficam dependentes da coleta de lixo; o status cria cliente sem necessidade de I/O.

**Correção:** ciclo de vida simples com encerramento explícito, por exemplo dependência com yield/finally, e status calculado diretamente da configuração.

## Verificação e confronto com o relatório

- Lidos: brief X-7; Task 11, Global Constraints e Review Focus; linha X-7 e mapa §1.1 do plano 05; R09 §2.1 e §5.1 e guardrails relacionados; global constraints §5; relatório do autor; contrato, incluindo “Se você for revisor”.
- Comando independente: `$env:VIRTUAL_ENV=$null; uv run pytest tests/test_money_suggest_core.py tests/test_money_suggest_api.py -q -o addopts='' --basetemp=C:/Users/Felipe/AppData/Local/Temp/x7rev -p no:cacheprovider`.
- Resultado: **31 passed in 21.66s**, exit code 0. IDs parametrizados curtos preservados. Gate completo não executado, conforme despacho.
- `git diff --check 911cfb3..HEAD`: exit code 0. Worktree limpa antes e após as verificações.
- Testes confirmam sugestão sem gravação, aceite pelo PATCH existente, categorias ativas do tipo correto, recusa de regra correspondente e revisão concluída, configuração desligada e erros sem descrição em log. O serviço reutiliza elegibilidade para mês fechado, transferência e lançamento anulado; esses ramos não receberam testes específicos novos neste WP.
- Não encontrei arquivo de implementação fora do escopo autorizado nem segredo/dado real aparente no diff. A segunda chave de configuração é declarada pelo autor como autorizada pelo coordenador; isso não comprova funcionamento. Testes novos usam dublês e MockTransport; esta revisão não chamou Ollama real.
- Os cinco conjuntos da Review Focus do topo são atribuídos a outros WPs, não à Task 11; os aceites próprios de X-7 continuam exigíveis.
- O autor relata gate amplo verde, mas registra falhas na primeira rodada mobile e fornece tabela resumida em vez do bloco literal completo. Esta revisão comprova apenas os testes específicos acima; o gate amplo permanece evidência do autor, sujeito à verificação separada.
- Avaliação de qualidade em 200 lançamentos reais continua pendência do dono antes do uso, conforme R09 e o relatório. Não abri arquivos reais, .env, Extratos ou banco real; não usei Docker.
- TodoWrite não está disponível nas ferramentas desta sessão. A revisão seguiu os passos de leitura, confronto, verificação e relatório sem simular uma ferramenta inexistente.
- Temporário sintético do pytest: `C:/Users/Felipe/AppData/Local/Temp/x7rev`. A ferramenta bloqueou por política o comando que incluía a limpeza; deixado para o coordenador remover. Nenhum recurso Docker foi criado.

A aprovação depende de C1, I1 e I2. M1 pode seguir como pendência de baixa prioridade.
