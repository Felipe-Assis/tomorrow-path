**Resultado: aprovado** — HEAD `5092e579dfe44785fbc31a2443f64501f3b04e58`. Achados: **0 altos, 0 médios, 0 baixos**.

Revisão independente do WP I-1b, em modo somente leitura do código. Foram lidos o spec, as instruções comuns e globais, o design da rodada, os itens 1–4 do brainstorm, o ADR-05, o contrato de mapeamento e o relatório do autor. O diff `git diff main...HEAD` contém 11 arquivos, todos dentro do escopo autorizado; em `frontend/e2e/mes.spec.ts` só foram completados os mocks do contrato, sem enfraquecer asserts.

## Achados

Nenhum defeito alto ou médio identificado nos caminhos examinados e nos cenários executados. Não há correção solicitada nesta revisão.

## Conferência dos requisitos

- Correspondência: persistida no perfil com revisão, normalização de caixa/acento e validação de categoria ativa. A escolha explícita, inclusive `null`, prevalece sobre regra e dica por nome. Alterar o perfil invalida a prévia; arquivar a categoria selecionada impede o commit sem deixar gravação parcial.
- Privacidade: `category-hints` seleciona apenas categoria e contagem, agrupa as variantes normalizadas e apresenta o mapa atual. O teste dedicado confere resposta e log contra descrição, nome sintético presente na descrição e valor. A rota retorna os textos da coluna de categoria conforme o contrato; não há promessa de anonimizar texto pessoal que o usuário coloque nessa própria coluna.
- Datas: corte inclusivo (`posted_on <= cutoff_on`); arquivo inteiro determina primeira/última data e meses da sobreposição, enquanto só linhas incluídas entram em deduplicação e commit. Sobreposição ignora anulados e outras contas. Aviso anterior à abertura usa `<`, consulta a abertura atual e também aparece no PATCH. O caminho novo compara datas civis normalizadas, sem conversão UTC ou dependência do relógio/fuso do servidor; o leitor OFX mantém sua regra preexistente de data local.
- Histórico: apenas criações com categoria recebem revisão; sem categoria continuam pendentes. Os vínculos financeiros são aplicados depois, preservando transferências reconhecidas como pendentes, vínculo de fatura, parcelas e bloqueios de mês fechado. As contagens refletem o estado após esses vínculos. Duplicatas não são promovidas a revisadas pelo histórico. Commit repetido reapresenta marca/contagens e undo conserva a trilha.
- Duplo commit: a consulta de lote irmão confirmado fica dentro de `write_tx` / `BEGIN IMMEDIATE` da rota, antes das aplicações. A corrida sintética de dois commits de prévias com cortes diferentes produziu exatamente um 200 e um 409 `preview_stale`, sem duplicação. Após desfazer o vencedor, uma nova importação foi permitida. Reapresentação prioriza lote confirmado.

## Evidências executadas pelo revisor

Ambiente: `TEMP` e `TMP` em `X:/dev-tmp/tomorrow-path/I-1b-rev`, `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/I-1b-rev/pytest`, `PYTHONDONTWRITEBYTECODE=1`, `VIRTUAL_ENV` limpo. Apenas bancos e conteúdo sintéticos; fixtures de cofre em memória e bloqueio de rede externa também usados nos experimentos em Python. TodoWrite não está disponível no harness.

1. `uv run pytest tests/test_import_history.py tests/test_import_profiles.py tests/test_imports_service.py tests/test_imports_api.py tests/test_money_links_imports.py tests/test_tabular.py -q -p no:cacheprovider`
   - **164 passed in 121.31s**, exit 0.
   - Cobre os testes novos de histórico e regressões de perfil, importação, deduplicação, vínculos financeiros e leitura tabular. Inclui rollback de lote com mês fechado, revisão do perfil, privacidade, exportação, upgrade e desfazer.
2. Em `frontend`, com `TOMORROW_PATH_E2E_PORT=8823` e `VITEST_MAX_WORKERS=2`: `npx --no-install playwright test e2e/mes.spec.ts --grep 'prévia com 501|vários candidatos|prévia antiga|erro ao continuar' --output=X:/dev-tmp/tomorrow-path/I-1b-rev/playwright --workers=1`
   - **10 passed (26.7s)**, exit 0: cinco casos desktop e cinco celular sobre os mocks alterados. Não há spec e2e novo neste WP, que não entrega tela.
3. Experimentos adicionais por `uv run python -`, sem criar scripts no checkout, com TestClient e bancos temporários isolados:
   - Dois commits sincronizados por `Barrier(2)` em `ThreadPoolExecutor`, para prévias do mesmo arquivo com corte completo e corte em 02/09: exatamente um 200 e um 409; número de transações igual ao vencedor. Undo do vencedor e reimportação com corte em 01/09: uma linha ativa.
   - Arquivo com 31/12/2025, 01/01/2026, 28/02/2026 e 01/03/2026, com transações OFX sintéticas nos quatro meses: uma sobreposição em cada mês. Corte em 28/02 incluiu essa linha e excluiu 01/03; abertura em 01/01 marcou apenas 31/12; commit criou três linhas.
   - Pagamento de fatura com categoria e `historical=true`: continuou `transferencia/pendente`, contagens 0 revisadas e 1 pendente. Compra histórica em cartão: preservou vínculo da fatura e entrou revisada; fatura fechada bloqueou undo com 409 e manteve a transação ativa.
   - Todos os asserts passaram, exit 0 nos dois comandos.
4. `git diff --check main...HEAD` sem erros e `git status --porcelain` vazio na worktree; HEAD reconferido.

O gate completo não foi repetido, conforme instrução da revisão. Os experimentos adicionais são evidência desta revisão, não testes persistidos no repositório. Nenhum código, índice, branch ou commit foi alterado.

## Temporários e entrega

O Playwright encerrou o servidor próprio da porta 8823 e executou seu cleanup do banco descartável. Nenhum recurso Docker foi criado ou utilizado. Os diretórios sintéticos de cada experimento Python foram removidos por `TemporaryDirectory`.

A remoção final de `X:/dev-tmp/tomorrow-path/I-1b-rev` foi recusada pela política da ferramenta, mesmo com verificação do caminho absoluto. Essa pasta de pytest/Playwright fica para limpeza pelo coordenador; não pertence às sobras do autor em `I-1b`. O único arquivo durável escrito por esta revisão é este relatório. Integração e gate na principal continuam sob responsabilidade do coordenador.
