# Revisão de código — X-14

**NÃO APROVADO. Critical: 0. Important: 4. Minor: 2.**

Diff `8e142ed..HEAD`, HEAD `ddd2cb0b01ac35951bb1acc88e74d44f97ee2fa8`; um commit, nenhum merge. Worktree, índice e branches preservados.

## Important

### I1 — Símbolo ambíguo pode cotar outra moeda

**Local: `core/integrations/coingecko.py:24` e `:30`.** A consulta usa `symbols` sem `include_tokens=all`. A API usa `top` por padrão e pode devolver só o token mais bem ranqueado; uma resposta com uma entrada passa na validação mesmo quando outras moedas compartilham o símbolo. Assim, uma moeda fora da OKX pode receber o preço de outra moeda. A fixture com dois ids no primeiro nível não demonstra a recusa desse cenário real.

A [documentação oficial](https://docs.coingecko.com/reference/simple-price), consultada em 28/10/2026, documenta o padrão `top` e a opção `all`. Não foi feita chamada de cotação real.

**Correção:** resolver um identificador único verificável ou consultar todos os candidatos e recusar ambiguidade, respeitando o formato real da resposta. Adicionar regressão que confira os parâmetros e represente o contrato da API.

### I2 — Conversão perde o câmbio usado e altera o valor BRL depois

**Local: `app/services/investments/coingecko.py:59` e `:67`.** Reproduzido em SQLite em memória: preço CoinGecko R$ 10, câmbio anterior R$ 5/USDT, quantidade 2. O serviço grava preço de hoje de 2 USDT. Quando chega o câmbio de hoje de R$ 6/USDT, a valorização mostra **2400 centavos**, qualidade `medida`, em vez dos **2000** informados pela fonte. O cache impede recalcular essa conversão por 24 h. Pode ocorrer se o job CoinGecko preceder a atualização OKX ou se a OKX recuperar depois de uma falha.

A decisão relatada autoriza gravar USDT, mas não resolve a perda da taxa/data usada. A alegação de que a valorização preserva a qualidade estimada deixa de valer quando chega o câmbio novo.

**Correção:** conservar a relação com o preço BRL e a taxa/data da conversão, ou condicionar a gravação USDT a câmbio compatível e estável para a data. Cobrir chegada posterior do câmbio e cache, mantendo valor e qualidade coerentes com a fonte.

### I3 — Normalização grava zero ou aborta o lote por precisão

**Local: `app/services/investments/coingecko.py:68`; captura em `:77`.** Reproduzidos dois casos com câmbio 5 BRL/USDT e respostas aceitas pelo cliente:

- `brl=0.000000000000000001`: grava `price='0'` e sinaliza sucesso. Um preço positivo vira zero, podendo substituir o valor anterior; contraria a preservação sem zero da Review Focus 5.
- `brl=100000000000`: `quantize(1e-18)` lança `InvalidOperation`, pois executa fora do contexto de precisão 120. A exceção escapa, interrompe outras moedas e deixa o estado da integração sem atualização.

**Correção:** dividir, quantizar e normalizar no contexto apropriado; validar resultado positivo e representável no contrato decimal; tratar resultado fora da faixa por ativo como indisponível, preservando preço anterior e marcando atraso. Adicionar testes dessas fronteiras.

### I4 — Resposta antiga é publicada como preço de hoje

**Local: `core/integrations/coingecko.py:24` e `:33`; persistência em `app/services/investments/coingecko.py:74`.** Uma moeda sem liquidez recente pode responder HTTP 200 com preço antigo. O cliente não pede `include_last_updated_at`, ignora esse campo quando presente e sempre atribui `on`; o serviço também grava `on`, independentemente de `quote.date`. A fonte fica `ok` e o preço parece atual.

Reprodução com a própria fixture: `last_updated_at=1761652800` é **2025-10-28T12:00:00Z**, mas `price_brl('ZZT', date(2026,10,28))` devolve **2026-10-28**. O teste atual aprova essa troca. A [documentação oficial](https://docs.coingecko.com/reference/simple-price) orienta verificar frescor pela atualização da fonte.

**Correção:** pedir/validar timestamp da fonte e preservar data efetiva ou recusar preço velho conforme a política diária; manter último preço com data e estado atrasado. A persistência deve respeitar a data validada. Adicionar teste de resposta 200 com timestamp antigo.

## Minor

### M1 — Autorização de arquivos fora da lista não demonstrada

**Referência:** relatório `reports/X-14.md`, seção 4; exemplo `app/jobs/prices.py:11`. O relatório reconhece alterações fora da lista literal em jobs, serviço de cotações, tipos/modelos e views/modelo do frontend. São relacionadas à entrega, mas justificativa posterior não demonstra a autorização prévia exigida pelo contrato. Registro em `app/db.py`, migração, testes próprios e contratos gerados têm autorização global.

**Correção:** coordenador confirmar e registrar autorização antes do merge. Não se presume que não houve autorização; ela apenas não está comprovada no material revisado.

### M2 — Evidência incompleta da recuperação do gate

**Referência:** relatório `reports/X-14.md`, seção 3. O gate falhou no e2e celular; o contrato exige repetir isoladamente desktop e celular quando a falha externa ocorre. O relatório registra somente a repetição do celular. Desktop passou na rodada original, mas falta a execução isolada exigida. O log completo é anunciado como temporário e destinado à remoção.

**Correção:** completar/registrar a evidência exigida e preservar log durável. Esta revisão não executou o gate completo, conforme despacho.

## Verificação e cobertura

Comando executado:

```text
.venv/Scripts/python.exe -B -m pytest tests/test_coingecko.py tests/test_quotes.py -q -p no:cacheprovider -o addopts= --basetemp=C:/Users/Felipe/AppData/Local/Temp/tp-x14-review-pytest
52 passed in 75.59s (0:01:15)
```

Exit 0; IDs curtos; rede externa bloqueada por conftest e cofre em memória. Reproduções adicionais por stdin, SQLite `:memory:` e `httpx.MockTransport`, sem criar arquivos na worktree, confirmaram I2, I3 e I4. `git diff --check 8e142ed..HEAD`: exit 0. `git status --short` vazio antes/depois dos testes.

Limpeza: a política automática bloqueou `Remove-Item` do diretório exclusivo `C:/Users/Felipe/AppData/Local/Temp/tp-x14-review-pytest`, após confirmação do caminho absoluto. Restaram somente artefatos sintéticos desses testes fora da worktree; o coordenador pode removê-los.

Lidos: brief X-14; Task 17, Global Constraints e Review Focus; linha X-14 e mapa de investimentos; R12 §2 e §5.3; ADR-11 e consumidores de valorização; restrições globais; contrato, especialmente “Se você for revisor”; relatório do autor.

Há teste de upgrade e preservação da tabela price, uso do cliente OKX da V-7, filtro por pares BRL/USDT, cache por fetched_at e atribuição no texto de origem de Investimentos/Cotações. Existe o teste nominal da Review Focus 5 com falha CoinGecko/OKX e health 200, mas ele não cobre os cenários acima. A Review Focus 1 não exige caso específico de navegação para X-14.

Não encontrei segredo, dado real ou payload financeiro novo em log no diff. Fixtures declaradas sintéticas e testes usam transporte simulado. Não foram abertos .env, Extratos, banco real ou Gadgetbridge, nem listadas variáveis de ambiente. Nenhum Docker foi usado. A ausência de atualização manual CoinGecko no botão de Cotações foi declarada e não é bloqueadora por não ser requisito explícito de X-14.
