**Resultado: não aprovado** — HEAD `f8afc3a26f2a4e49d8cb744f6efd066227ffbc00`; 1 alto, 2 médios, 0 baixos.

Revisão de código do WP F-1, em 02/11/2026. Worktree revisada somente para leitura; nenhum código, índice, branch ou HEAD alterado. A revisão visual independente fica com o outro revisor.

## Achados

### 1. Alto — diferença monetária perde centavo por cálculo em `number`

**Arquivo:** `frontend/src/views/Dinheiro/Fatura/model.ts:15`.

`invoiceDifference` faz subtrações em ponto flutuante. Cada operando pode estar dentro da faixa inteira exata da API, mas um resultado intermediário pode sair dela e perder precisão antes de voltar a um valor pequeno. Isso afeta a manchete, o total de diferença e a mensagem de recusa da conciliação.

**Reprodução confirmada:** fatura aceita pela API com `informed_total_cents = 9007199254740991`, `items_total_cents = -2`, `previous_balance_cents = 9007199254740991` e ajustes nulos. Foi criada com cartão sintético, saldo anterior e estorno de 2 centavos. O cálculo inteiro é **2 centavos**; a função real, carregada pelo Vite, retorna **1 centavo**. O cenário usa o limite do contrato, não valores cotidianos, mas viola a garantia explícita de dinheiro exato.

**Correção sugerida:** converter os operandos para `BigInt` antes da primeira operação e manter o resultado inteiro até a formatação, como já faz `money`. Acrescentar teste de fronteira com cancelamento de operandos grandes; os testes atuais só exercitam valores pequenos.

### 2. Médio — apagar campos opcionais da compra é ignorado ao salvar

**Arquivo:** `frontend/src/views/Dinheiro/Fatura/model.ts:103` (também linhas 108–110).

Total, mês da primeira parcela e data da compra só entram no PATCH quando o texto está preenchido. Se já existiam e a pessoa os apaga, `purchaseChanges` omite os campos. O backend permite limpá-los com `null` explícito.

**Reprodução confirmada:** compra com total `157900`, data `2026-08-12` e primeiro mês `2026-09`; limpar os três produz apenas `{expected_revision: 2}`, sem erro. A folha fecha como se nada tivesse mudado. Se a descrição também for editada, ela salva e anuncia sucesso, mantendo os valores que a pessoa tentou apagar. Em banco sintético, PATCH com os três campos nulos retornou HTTP 200 e os três valores nulos.

**Correção sugerida:** distinguir vazio original de campo existente apagado; enviar `null` para este último. Cobrir limpeza isolada e limpeza junto de outra alteração nos testes da função e da folha.

### 3. Médio — falha de leitura vira afirmação de que não há compras parceladas

**Arquivo:** `frontend/src/views/Dinheiro/Fatura/index.tsx:167` (a condição `ready`, linha 69, não depende dessas consultas).

Enquanto as consultas de parcelas/compras não têm dados, os parâmetros de `Parcelas` viram `[]`. A seção então afirma “Nenhuma compra parcelada nesta fatura”, inclusive durante carregamento e após erro inicial. O aviso geral de erro aparece, mas a afirmação de ausência continua ao lado; não houve resposta vazia do backend que a sustente.

**Reprodução confirmada no Chromium:** GET de parcelas devolvendo uma parcela sintética de `15790` centavos e GET de compras devolvendo HTTP 503. A página mostra o erro de carregar a fatura e, simultaneamente, a seção “Compras parceladas / Nenhuma compra parcelada nesta fatura”.

**Correção sugerida:** só renderizar o vazio após sucesso das duas leituras; antes disso, manter estado de carregamento/erro da seção. Se houver dados anteriores, preservá-los com indicação de desatualização. Acrescentar e2e com falha inicial de cada consulta.

## Backend e escopo

- O relatório do autor registra autorização do coordenador para os três arquivos de backend alterados. O diff contém apenas GET de compras parceladas e desligamento explícito por `null`; não encontrei defeito novo nesses blocos.
- `iof_of_id: null` verifica o mês da compra antes de limpar `iof_cents`/`iof_mode`; o PATCH já verifica revisão e mês da linha de IOF. As alterações ficam dentro de `write_tx` do router.
- Os testes novos confirmam restauração dos campos da compra, igualdade dos totais da fatura e do fluxo do mês antes/depois, categoria editável após desligar estorno, revisão velha e mês fechado recusados, inclusive mês da compra fechado com mês do IOF aberto.
- GET de compras usa parâmetros SQL, filtro por conta, inclui canceladas e não escreve. O teste cobre filtro, revisão, canceladas, listagem sem filtro e conta inválida.
- Os demais valores monetários exibidos vêm dos campos da API. Formatação, entrada de centavos e moeda original reaproveitam as funções com `BigInt`; a exceção encontrada é a diferença do achado 1.
- As mudanças nos testes do shell substituem a expectativa do antigo vazio pela tela efetivamente implementada. Não encontrei enfraquecimento de guarda monetária nesses ajustes.

## Evidências

Ambiente: dependências existentes, sem instalação, Docker ou rede externa. `TEMP` e `TMP` em `X:/dev-tmp/tomorrow-path/F-1-rev`; `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/F-1-rev/pytest`; `VIRTUAL_ENV` limpo antes do uv; `VITEST_MAX_WORKERS=2`.

| Comando | Resultado |
|---|---|
| `uv run pytest tests/test_money_invoice_screen_api.py -q -p no:cacheprovider` | **5 passed**, 10,01 s |
| `npx vitest run tests/fatura.test.ts tests/shell.test.ts` em `frontend/` | **30 passed**, 2 arquivos, 13,07 s |
| `npx playwright test e2e/fatura.spec.ts --output=X:/dev-tmp/tomorrow-path/F-1-rev/playwright`, porta **8816** | **12 passed**, desktop e celular, 39,3 s; inclui axe, 390 px, Dia/Noite e conciliação real |
| `git diff --check main...HEAD` | Sem erros |

Sondas adicionais executadas sem gravar código: `node --input-type=module` com `createServer`/`ssrLoadModule` do Vite para chamar as funções reais; `uv run python -` com banco sintético isolado para confirmar o contrato da fatura e os PATCH nulos; Playwright em memória para simular HTTP 503 e verificar a seção de parcelas. Saídas relevantes: `difference actual: 1 expected: 2`; `clear optional fields: {"changes":{"expected_revision":2},"errors":{}}`; `clear fields PATCH: 200` com os três campos nulos; seção de compras afirmando ausência após 503.

Limites: o e2e existente de edição parcelada simula GETs e PATCH; o de mês fechado simula o estado do mês. Os novos pytest verificam as guardas reais de desligamento. O gate completo não foi repetido, conforme instrução da rodada. Os achados acima não são cobertos pelos casos verdes atuais.

O runner só aceita banco e2e em `ROOT/tmp/e2e-*`; o coordenador autorizou essa exceção por `ask`, mantendo todas as outras saídas no X:. Nenhum recurso Docker foi usado. Worktree permanece limpa e no mesmo HEAD. O único arquivo durável criado é este relatório; nenhum commit ou merge foi feito por se tratar de revisão somente para leitura.

**Limpeza pendente por bloqueio da ferramenta:** o comando PowerShell de remoção, com validação prévia dos caminhos absolutos, foi rejeitado com `blocked by policy`. O servidor adicional da revisão foi encerrado; as seguintes pastas descartáveis são desta revisão e podem ser removidas pelo coordenador:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/F-1-fatura/tmp/e2e-f1-code-review`
- `X:/dev-tmp/tomorrow-path/F-1-rev`

As pastas `tmp/e2e-<UUID>` variaram durante a revisão, indicando execução concorrente; não há atribuição segura delas a este worker. Não removê-las como parte desta entrega sem confirmar o dono.
