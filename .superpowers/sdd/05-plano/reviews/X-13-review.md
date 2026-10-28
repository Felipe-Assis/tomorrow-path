# X-13 — Revisão de código

Parecer: **não aprovado**. Critical: **0**. Important: **2**. Minor: **0**.

Base: `911cfb3`; HEAD: `c0e9e978de4badcd02696038ec6c8dbd487f4049`.
Revisão somente leitura da worktree `X-13-meta-fracao`, sem alterações no índice ou branches. Único arquivo produzido: este relatório.

## Important

### I1 — O editor impede remover todos os vínculos de um par

Local: `frontend/src/views/Investimentos/GoalAllocation.tsx:37` (bloqueio no submit em `:58`).

Cenário: abrir “Dividir entre metas” no detalhe de uma meta BRL, desmarcar todas as metas e salvar para voltar ao progresso manual. `entries.length > 0` torna a seleção vazia inválida; o formulário mostra “A soma precisa dar 100%.” e nunca chama a API. Isso também ocorre com uma única meta selecionada. No detalhe de metas não há outra ação para remover esse vínculo; no seletor da reserva os checkboxes de pares compartilhados estão desabilitados.

A API já implementa expressamente `allocations: []` com todas as metas anteriores em `removed`, e o teste `test_partial_delete_and_legacy_replace_cannot_leave_incomplete_allocation` demonstra que esse desligamento é válido. Portanto o fluxo de remoção existe no backend, mas está inacessível nesse editor.

Correção sugerida: aceitar seleção vazia para remover os vínculos existentes, preservando `removed` e as revisões; exigir soma 100% somente quando houver alocações. Acrescentar e2e que desmarque todas as metas, salve e confira a fonte manual e a ausência de vínculos, tanto no detalhe quanto no seletor da reserva.

Evidência: inspeção direta do predicado e do retorno antecipado; o caso de remoção na API passou na execução dirigida. Não foi feita uma execução de navegador própria para este cenário.

### I2 — Arquivar o ativo torna o rateio compartilhado impossível de remover

Local: `app/services/goals/portfolio_progress.py:508-509`.

Cenário reproduzido pelas fixtures do projeto: criar duas metas BRL, dividir um par 60/40, arquivar o ativo pelo PATCH de investimentos e tentar remover todos os vínculos com as revisões atuais. `replace_allocation` chama `validate_pair` também para os itens de `removed`; a validação exige ativo e conta não arquivados e recusa a remoção. O DELETE individual também recusa porque o par é compartilhado. Além disso, as opções do editor excluem o ativo arquivado, embora os vínculos permaneçam.

Saída da reprodução com banco temporário, cofre em memória e rede externa bloqueada:

```text
split 200
archive 200
remove_all_archived 422 investment_unknown
delete_individual_archived 409 allocation_shared
options_after_archive 0 remaining_links 1
```

O usuário fica obrigado a desarquivar o ativo para desfazer uma associação existente. Antes do rateio, o DELETE de vínculo individual não exigia ativo disponível; a nova proteção contra soma parcial elimina esse caminho para pares compartilhados.

Correção sugerida: separar validação de criação/manutenção de alocações da validação de remoção. Para retirar todas as alocações, verificar existência, pertencimento e revisões das metas, sem exigir que o ativo/conta esteja disponível para novos vínculos. Disponibilizar os vínculos arquivados existentes para remoção na UI. Acrescentar regressões para ativo e conta arquivados, mantendo rollback e soma dos vínculos remanescentes.

## Conferências e evidências

- Lidos: brief X-13, Task 13 e Global Constraints/Review Focus do plano de orquestração, linha X-13 e mapa de fontes do plano 05, R12 §4.2/§5.3, regras pertinentes de metas da arquitetura, restrições globais, relatório do autor e contrato do revisor.
- Os cinco focos globais de revisão são atribuídos a outros WPs; a Task 13 exige preservar o e2e de carteira e permitir compartilhamento com soma 100%.
- Os 16 arquivos do diff estão no escopo do brief e das autorizações registradas no relatório. Nenhuma dependência adicionada. Exportação já inclui `goal_link` e descobre suas colunas, portanto a fração segue na exportação existente.
- Rateio inteiro por maior resto, revisões de todas as metas afetadas, atualização transacional, rollback ao falhar snapshot, histórico append-only, GET sem escrita e tratamento de dado desconhecido têm cobertura dirigida aprovada.
- Não identifiquei segredo, dado real, chamada de rede real em teste ou log novo com conteúdo financeiro no diff. O teste de caplog do rateio passou. Não abri `.env`, Extratos ou banco real e não listei variáveis de ambiente.
- Conferidos os logs RED/GREEN do autor e o final de `check-4.log`: o gate reportado terminou verde. O gate foi executado pelo autor antes do commit, com árvore modificada na base `911cfb3`; isso não é uma verificação independente do HEAD final.
- Executei somente os testes dirigidos, sem gate completo, sem Docker, sem instalar dependências e sem iniciar servidor persistente.

Execução própria: Python da `.venv`, com `-B`, chamou `pytest.main` usando os argumentos abaixo; `TemporaryDirectory` forneceu e removeu o basetemp fora da worktree, e o cache do pytest foi desabilitado:

```text
tests/test_goal_allocations.py tests/test_goal_portfolio.py -q --tb=short -p no:cacheprovider --basetemp=<diretório temporário exclusivo>/tests
40 passed in 67.07s (0:01:07)
```

A reprodução adicional reutilizou `tests.test_goals.client`, `memory_keyring`, `no_external_network` e os helpers sintéticos de carteira/rateio. O banco descartável foi removido por `TemporaryDirectory`. Uma primeira tentativa usou GET individual de ativo, rota inexistente; foi corrigida para GET da lista antes da reprodução acima, sem alteração de produto.

`git diff --check 911cfb3..HEAD` sem erros; `git status --porcelain` vazio ao concluir a inspeção. Revisão visual independente e renumeração da migração continuam com o coordenador. Para aprovação de código, faltam as duas correções importantes e suas regressões.
