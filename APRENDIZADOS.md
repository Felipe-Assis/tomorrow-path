# Aprendizados do TomorrowPath

2026-12-21 | Resumo local em Salas | Sair e voltar antes que outra tela terminasse de carregar podia recuperar o resumo de uma visita anterior. | Invalide a visita no início da navegação e limpe o conteúdo em `pagehide` antes de o navegador congelar a página. Exercite o roteador com carregamento sob demanda e a ida e volta imediata em [Salas](frontend/e2e/salas.spec.ts) e [rotas](frontend/e2e/routes.spec.ts).

2026-12-21 | Limite de espera da revisão | Somar 300 segundos ao instante 212,2 e depois subtrair o instante produziu uma espera superior a 300 segundos. | Desconte o tempo já gasto de um único orçamento de espera. A leitura e o encerramento do processo usam esse mesmo saldo. [Regressão com relógio controlado](tests/reviews/test_inbox.py).

Consulte também os [aprendizados anteriores](docs/APRENDIZADOS.md).
