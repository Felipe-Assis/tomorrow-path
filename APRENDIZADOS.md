# Aprendizados do TomorrowPath

2026-12-21 | Limite de espera da revisão | Somar 300 segundos ao instante 212,2 e depois subtrair o instante produziu uma espera superior a 300 segundos. | Desconte o tempo já gasto de um único orçamento de espera. A leitura e o encerramento do processo usam esse mesmo saldo. [Regressão com relógio controlado](tests/reviews/test_inbox.py).

Consulte também os [aprendizados anteriores](docs/APRENDIZADOS.md).
