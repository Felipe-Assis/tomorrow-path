# Falhas do gate E2E — 08/11/2026

## Escopo e resultado

Investigação em `main`, HEAD `15f84f0`, sobre as cinco falhas desktop do gate integrado. Alterações limitadas a `frontend/e2e/importacao.spec.ts`, `frontend/e2e/inter-pdf-real.spec.ts` e `frontend/e2e/shell.spec.ts`; produto, backend, servidor E2E e `fixtures.ts` intactos. Nenhum stage ou commit feito pelo worker.

As cinco passaram juntas no banco limpo antes das correções. No cenário controlado com dados anteriores e parser atrasado, as cinco voltaram a falhar; depois das correções, os dez casos correspondentes passaram em desktop e celular, com os dois workers habituais, sem retries ou aumento de timeout. A validação limpa incluiu mais três consumidores do helper e passou nos 16 casos desktop/celular (1,5 min, exit 0).

## Causa de cada falha

| Falha original | Evidência e causa | Correção no teste |
| --- | --- | --- |
| `importacao.spec.ts:314`, correspondência após falha | O seletor global `getByRole(button, Descartar prévia)` encontrou 2 botões no gate. A página também exibe prévias antigas no histórico; a trava entre testes não apaga essas prévias. No RED controlado encontrou 4 botões. | Restringir à seção da prévia aberta, `section[aria-labelledby="import-next"]`, aguardar DELETE com HTTP 204 e a remoção da seção. |
| `importacao.spec.ts:406`, edição do perfil | Mesma causa; 4 botões no gate e 6 no RED controlado, pois as prévias dos casos que falharam continuam no histórico. | Mesmo helper nos cinco descartes deste spec, inclusive os três que ainda não tinham falhado no gate. |
| `inter-pdf-real.spec.ts:148`, cópia regenerada do PDF | O trace original contém GET `/api/imports/3` com `state=preview`, `parser_version=pendente`, `card_statement=null`, `row_count=0`, seguido do PATCH que retorna 409 `card_statement_missing`. O ID veio corretamente da resposta de criação; o erro está no critério de prontidão: o lote nasce em preview antes do parsing assíncrono. | Aguardar `succeeded` no job retornado pela criação, depois exigir preview da conta correta com 4 linhas e fatura presente antes de confirmar datas. |
| `shell.spec.ts:44`, light | O snapshot original de `/mes/2026-10` mostra saídas revisadas de R$ 30,00 e lançamentos nos dias 10, 11 e 12. A simulação removia só `dues` e `fixed_bills`; o componente considera também `days[].entries` e `cycles` ao decidir pelo estado vazio. | Esvaziar entradas e ciclos e zerar contagens, totais e valores dos dias na resposta simulada; preservar a estrutura e as datas reais do calendário. |
| `shell.spec.ts:44`, dark | Mesma fixture e mesma dependência do banco compartilhado. Não é problema de tema. | Mesma fixture vazia completa, mantendo a exigência de `.empty-state`, axe, título, tema e alvos móveis. |

Não houve evidência de defeito de produto nestas cinco falhas. Não foi acrescentada serialização; as travas já existentes foram preservadas.

## Reprodução e verificações

Raiz das evidências: `X:/dev-tmp/tomorrow-path/rodada-1108/gate-fix/`.

| Execução | Condição | Resultado |
| --- | --- | --- |
| `red-clean.log` | Código original, banco novo, cinco casos desktop | **5 passed**, 54,8 s; confirma dependência de estado/tempo. |
| `red-polluted.log` e `red-polluted/` | Código original, duas prévias antigas, lançamento sintético em outubro e atraso de 2 s apenas na leitura da cópia PDF | **5 failed** nas mesmas causas: dois seletores ambíguos, PDF 409 e dois estados vazios ausentes. |
| `green-polluted.log` | Mesma preparação, specs corrigidos, desktop e celular no mesmo processo | **10 passed**, 1,4 min. |
| `green-clean.log` | Servidor E2E normal, banco novo, cinco casos e outros três descartes, nos dois projetos | **16 passed**, 1,5 min, **Playwright exit 0**. |
| `tsc.log` | `node node_modules/typescript/bin/tsc --noEmit --incremental false` | **exit 0**. |
| `oxlint.log` | `node_modules/.bin/oxlint.cmd --deny-warnings e2e/importacao.spec.ts e2e/inter-pdf-real.spec.ts e2e/shell.spec.ts` | **exit 0**. |
| `git diff --check` | Somente os três specs | **exit 0**. |

A execução poluída usa `polluted.config.mts`, que importa a configuração habitual, mantém `workers=2`, `retries=0`, projetos e limites originais e acrescenta `polluted-setup.cjs`. O setup usa HTTP local para criar conta, lançamento em outubro, perfil CSV e duas prévias; aguarda os jobs dessas prévias. O comando do servidor aponta para `delayed-server.py`, que chama o mesmo `tests.e2e_server.main()` após envolver apenas o leitor PDF: conteúdo com `% regenerated synthetic copy` espera 2 s. Nenhum arquivo do backend foi editado. Esse atraso é instrumentação de reprodução, não timeout, retry ou correção de comportamento.

Ambiente comum, em PowerShell a partir de `frontend`:

```powershell
$env:TOMORROW_PATH_E2E_PORT='8833'
$env:TOMORROW_PATH_E2E_TEMP_ROOT='X:/dev-tmp/tomorrow-path/rodada-1108/gate-fix'
$env:TOMORROW_PATH_E2E_PYTHON='C:/Users/Felipe/Documents/GitHub/tomorrow-path/.venv/Scripts/python.exe'
$env:PLAYWRIGHT_OUTPUT_DIR='X:/dev-tmp/tomorrow-path/rodada-1108/gate-fix/green-polluted'
node node_modules/@playwright/test/cli.js test --config=X:/dev-tmp/tomorrow-path/rodada-1108/gate-fix/polluted.config.mts --project=desktop --project=celular --grep 'histórico: repetir|editar o perfil reconhecido|PDF real: duplicata manual|toda rota do MVP'
```

O RED usa os specs anteriores à correção e só `--project=desktop`. A execução limpa usa a configuração habitual e limita os arquivos a `e2e/importacao.spec.ts e2e/inter-pdf-real.spec.ts e2e/shell.spec.ts`; o filtro acrescenta `|CSV sem perfil:|XLSX com débito|fatura com sinal invertido` para verificar todos os cinco usos do novo helper.

A suíte completa não foi repetida pelo worker; desktop e celular completos ficam com o coordenador. A primeira tentativa de carregar o config temporário com extensão `.ts` falhou antes de iniciar testes por resolução CommonJS; a extensão `.mts` corrigiu apenas o harness temporário.

## Congelamento

SHA-256 dos arquivos de teste após a correção:

```text
CF2A7A6F84C03617592720904428B6652C7A0D38AE355142EF944F7D47595A53  frontend/e2e/importacao.spec.ts
B32381C4111453938D4B4393B783D66D26F2EC95D90070B295A78840E3D76D45  frontend/e2e/inter-pdf-real.spec.ts
8C0225C07F7889ECABC994A18E538409A5807BA3E041F44AD4043E340FC41735  frontend/e2e/shell.spec.ts
```

Reutilizados `.venv`, `node_modules` e `frontend/dist` existentes, sem rebuild. Nenhum Docker, rede externa, `.env`, cofre ou banco pessoal foi acessado; `get_env_path=None` permanece no servidor E2E habitual. Os dados descartáveis são criados sob o X e a limpeza do Playwright/servidor remove os bancos ao terminar. Logs, traces e harness sintético no X ficam sob responsabilidade do coordenador para a revisão e podem ser removidos quando as evidências forem consumidas; não há novo worktree.

Conferência final: nenhum listener na porta 8833 e nenhuma pasta de dados `e2e-*` restante na raiz do gate-fix. Os três hashes foram conferidos novamente após os testes e permanecem iguais.
