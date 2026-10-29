# Revisão de código — coerência de dinheiro, rodada 2

**Parecer: aprovado. Critical: 0. Important: 0. Minor: 0.**

Revisão em 29/10/2026, somente leitura no código. HEAD: `0f99c73639fac10d459e128bafc92fd1bac7c4fd`. Correção comparada com `ea0e189`; contexto completo comparado com `bd28d9d`. Foram lidos o parecer anterior e a seção “Correção da revisão” do relatório de implementação. Este parecer é o único documento produzido; não houve alteração de código, commit nem integração pelo revisor.

## Achados anteriores

- **I1 resolvido — `app/services/investments/benchmarks.py:264` e `:274`.** A comparação consulta o guardado total do resumo antes de simular. O resumo inclui contas sem posição e marca ausência de movimento elegível até a data consultada; portanto uma conta conhecida acompanhada de outra sem histórico deixa CDI/IPCA desconhecidos. A guarda usa `is None`, preservando zero conhecido. `cash_flows` e o resumo usam a mesma base de movimentos e o mesmo conjunto de contas. Uma conta com movimentos conhecidos e sem posição continua contribuindo integralmente à simulação: `tests/test_benchmarks.py:260` exige CDI=144228 e IPCA=141400, com valor atual desconhecido.
- **I2 resolvido — `app/services/investments/benchmarks.py:268`, `:274`, `:277` e `:280`.** Os retornos por histórico ausente, valor desconhecido e histórico inicial tardio ocorrem antes do cálculo do TWR. Os padrões do modelo (`:36` e `:37`) garantem percentual `None` e indicador `False`; o valor atual conhecido permanece disponível. A insuficiência de posições dentro de `_twr` também retorna percentual ausente, e a atribuição de `:282` mantém o indicador falso. Falta isolada de taxas não invalida TWR com movimentos e posições suficientes. Com os índices e o percentual ausentes, a condição em `frontend/src/views/Investimentos/Benchmarks.tsx:52` não oferece o botão.
- **M1 resolvido — `frontend/src/views/Ano/Dinheiro.tsx:173` e `frontend/src/views/Ano/Meses.tsx:172`.** As mensagens são exatamente “Faltam dados das entradas e retiradas para calcular o guardado.” e “faltam dados das entradas e retiradas”. O teste `frontend/e2e/ano.spec.ts:246` exige ambos os textos, rejeita a explicação por posição e zero monetário, e preserva o acesso aos investimentos.

## Evidências independentes

Com `VIRTUAL_ENV` removido, sem gate completo:

```powershell
uv run pytest -q tests/test_benchmarks.py tests/test_benchmarks_core.py --basetemp=tmp/r2b -o cache_dir=tmp/r2c
```

**29 passed in 22.00s.** Além das regressões novas, a execução cobre simulação conhecida, retiradas, movimentos internos, contas arquivadas, TWR válido, posições insuficientes e taxas ausentes/incompletas.

Para comprovar a sensibilidade das regressões, carreguei somente a função `compare` de `ea0e189` em memória, em um processo Python separado, e executei os testes atuais selecionados por `without_cash_history or insufficient_cash_history or missing_position_of_an_account`. Nenhum arquivo fonte foi substituído. Resultado esperado: **4 failed, 2 passed, 15 deselected in 7.88s**:

- `tests/test_benchmarks.py:206`, conta sem histórico nem posição: a função antiga publica CDI parcial de 103020.
- `tests/test_benchmarks.py:208`, conta sem histórico com posição: motivo antigo `historico_incompleto`, em vez de `sem_movimentacao`.
- `tests/test_benchmarks.py:243`, histórico ausente: a função antiga publica TWR de 10.0.
- `tests/test_benchmarks.py:243`, valor inicial desconhecido: a função antiga publica TWR de 10.0.

Histórico tardio e movimentos conhecidos sem posição são controles que já passavam antes. A primeira tentativa desse controle parou antes da coleta por `PytestAssertRewriteWarning` de importação antecipada de anyio; mover a substituição em memória para `pytest_sessionstart` permitiu a execução acima, sem suprimir avisos nem alterar testes.

Executei também dois controles sintéticos com a implementação atual e as fixtures do projeto:

1. Duas contas completas, uma OKX e uma B3, com movimentos e posições inicial/final: **CDI=144228, IPCA=141400, valor atual=154000, TWR=10.0, reason=None**. A nova guarda não esconde resultados de uma carteira completa.
2. Na mesma carteira, o único movimento da segunda conta passa para depois da data consultada: **CDI/IPCA/TWR=None, time_weighted_approximate=False, reason=sem_movimentacao**. Movimento futuro não preenche o histórico atual.

O teste de interface em `frontend/e2e/benchmarks.spec.ts:105` confirma ausência do botão e do percentual ao receber o contrato corrigido. Ele já passa com o componente anterior porque a falha estava no backend; a regressão que falha sem a correção é a de backend acima. O teste do Ano exige textos ausentes na revisão anterior e detecta M1. Nesta rodada não repeti Playwright nem o gate: a interface foi conferida pelo diff, pelas condições de renderização e pelos asserts; os resultados e2e registrados pelo implementador não são apresentados como execução independente.

`git diff ea0e189..HEAD --check` e `git diff bd28d9d..HEAD --check` passaram. Não identifiquei novo Critical, Important ou Minor no escopo revisado. A correção não altera categorias, snapshots, contrato, dependências ou esquema.

## Limites e entrega

Nenhuma variável de ambiente foi consultada ou listada; apenas a atribuição autorizada de `VIRTUAL_ENV` foi usada. Não abri Extratos nem `.env`, não usei dados reais, Docker ou rede externa. O ambiente local de dependências foi reutilizado. O controle adicional removeu seu próprio diretório ao sair de `TemporaryDirectory`.

A revisão automática de permissões recusou o comando PowerShell de limpeza recursiva com `blocked by policy`, antes de executá-lo, apesar da validação de caminhos dentro do worktree e uso de `Remove-Item -LiteralPath`. Não tentei contornar a recusa. Restam os diretórios sintéticos exclusivos desta rodada para limpeza pelo coordenador:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/tmp/r2b`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/tmp/r2c`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/tmp/r2r`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/tmp/r2rc`

Integração na branch principal e limpeza dos temporários ficam com o coordenador. A revisão de código está concluída e aprovada, sem achados pendentes.
