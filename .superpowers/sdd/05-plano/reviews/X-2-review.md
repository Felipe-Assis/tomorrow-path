# Revisão de código — X-2

**Não aprovado.** Critical: 0. Important: 2. Minor: 1.

Revisado em 28/10/2026, HEAD `b3688235a16c543f8a397a85cc237d68b0984cd4`, diff `994f81d..HEAD`. Worktree preservada, sem alterações no índice, HEAD ou branches. Relatório escrito fora da worktree, no caminho solicitado.

## Important

### I1 — Foto anterior a um fluxo já contabilizado inventa rendimento

**Arquivo:** `app/services/investments/benchmarks.py:219` (encadeamento nas linhas 223–229).

O limite de sete dias aceita uma foto que ainda não contém uma entrada já somada à base do período anterior. No fluxo seguinte, o código compara essa base aumentada com a mesma foto antiga, contabilizando o dinheiro adicionado como perda. A mesma ausência de validação existe na foto final.

**Reprodução executada:** SQLite em memória com as migrações do HEAD, uma conta OKX e um ativo BRL sintéticos; entradas de 100000 centavos em 01, 02 e 03/01/2026; fotos de 100000 em 01/01 e 300000 em 04/01. `compare(conn, date(2026,1,1), date(2026,1,4))` devolveu `time_weighted_pct='-25.00'` e fotos `[2026-01-01, 2026-01-04]`. Não houve rendimento: só entraram 300000 centavos. O primeiro intervalo usa 100000/100000, o segundo 100000/200000 e o último 300000/200000.

**Correção sugerida:** exigir que as fotos usadas após cada fluxo incluam os fluxos já contabilizados, validando a cobertura por posição/conta; se isso não puder ser comprovado, devolver nulo. Não basta a foto ter menos de sete dias. Adicionar regressões com dois fluxos entre fotos e com a foto final anterior ao último fluxo. A aproximação autorizada no ADR-11 aceita a distância entre foto e fluxo, mas não torna válida a reutilização de um saldo que comprovadamente não contém dinheiro já somado.

### I2 — Arquivamento muda o universo do valor, mas não o dos fluxos

**Arquivos:** `app/services/investments/benchmarks.py:72` e `app/services/investments/benchmarks.py:146`.

`cash_flows` inclui todas as contas de investimento, inclusive arquivadas. `_value` usa as contas de `valuation.summary`, que exclui as arquivadas na data avaliada. Assim, CDI/IPCA incluem dinheiro de uma conta ausente do valor atual; no percentual, uma conta que é arquivada durante o período desaparece da avaliação sem fluxo correspondente. O serviço de contas permite arquivar sem exigir saldo zero.

**Reprodução executada:** duas contas OKX sintéticas com entrada e foto de 100000 centavos cada em 01/01/2026; segunda conta arquivada em 03/01, sem retirada; primeira com foto ainda de 100000 em 04/01. Cobertura SGS até 04/01, CDI de 1% em 02/01 e IPCA de janeiro de 1%. A comparação de 01 a 04/01 devolveu `current_cents=100000`, `cdi_cents=202000`, `ipca_cents=200000` e `time_weighted_pct='-50.0'`. O arquivamento administrativo virou perda financeira e a comparação monetária deixou de usar a mesma carteira.

**Correção sugerida:** definir um conjunto consistente de contas para fluxos, validação histórica e valores durante todo o cálculo; não interpretar arquivamento como desaparecimento econômico. Se a continuidade não puder ser estabelecida, devolver percentual nulo. Cobrir arquivamento antes e durante o período, garantindo que CDI/IPCA e valor atual usem a mesma carteira.

## Minor

### M1 — Mensagem de sucesso contradiz falha da fonte

**Arquivo:** `frontend/src/views/Ajustes/Cotacoes/Benchmarks.tsx:36`.

`refresh` retorna HTTP 200 com fontes atrasadas quando a rede falha; nesse caso `change.isSuccess` mostra “CDI e inflação atualizados.”, embora os cartões informem ausência de atualização. A mesma frase aparece ao simplesmente desligar a integração. Usar a operação realizada e os estados devolvidos para distinguir configuração salva, atualização concluída e última leitura preservada.

## Evidências e escopo

- Lidos brief X-2, Task 16, Global Constraints e Review Focus do plano de orquestração, linha X-2 e mapa de fontes do plano 05, contrato do revisor e relatório do autor. Confrontados R12 §2, §3.2 e §3.5, R08 §6.5, dados do dia D6, ADR-11 e regras de integração aplicáveis. As mudanças de cálculo autorizadas estão registradas no ADR-11.
- O diff contém 24 arquivos. Os auxiliares e ajustes de integração/UI estão contemplados no brief, nas autorizações declaradas pelo autor e no ADR; nenhuma ampliação adicional de escopo identificada. Nenhuma dependência nova.
- Verificados motor Decimal/centavos, cliente SGS com destino fixo e sem redirects, migração/exportação, atualização opt-in, API, integração do job, UI e testes próprios. Não identificado segredo ou dado real no diff examinado; fixtures SGS têm README e valores sintéticos. Testes usam MockTransport e o bloqueio global de rede/cofre em memória de `tests/conftest.py`.
- Testes executados: `.venv/Scripts/python.exe -B -m pytest tests/test_benchmarks.py tests/test_benchmarks_core.py tests/test_sgs.py -q -p no:cacheprovider --basetemp=C:/Users/Felipe/AppData/Local/Temp/tp-x2-review-6972` → **31 passed in 30.37s**. As duas reproduções adicionais rodaram em SQLite `:memory:`, sem rede ou arquivos de banco.
- `git diff --check 994f81d..HEAD` passou. `git status --short` permaneceu vazio. Nenhum gate completo foi executado nesta revisão.
- Conferidos os logs `x2-green-review.log` (31 testes), `x2-red-review-isolated.log` (duas falhas anteriores) e os finais de `x2-e2e-desktop-isolated.log` (286 passed) / `x2-e2e-mobile-isolated.log` (279 passed, 7 skipped). Isso sustenta a repetição isolada relatada; não transforma o gate original falho em verde.
- Não foi feita revisão visual independente nem novo e2e; a revisão de tela e a renumeração da migração continuam com o coordenador. Não foi usado Docker. TodoWrite não estava disponível nas ferramentas desta sessão.
- **Limpeza pendente:** `C:/Users/Felipe/AppData/Local/Temp/tp-x2-review-6972`. A revisão automática de aprovação rejeitou o comando de remoção com `blocked by policy`; não tentei contornar o bloqueio. O coordenador pode providenciar a limpeza dos bancos sintéticos temporários.

Os testes existentes passam, mas não cobrem os dois cenários financeiros acima. Corrigir I1 e I2 com regressões antes de integrar; M1 pode seguir como pendência menor conforme o plano.
