# Checklist da correção da revisão

TodoWrite não está exposto nesta sessão; este registro acompanha os passos.

- [x] Ler revisão, relatório, contrato e código (completed).
- [x] Reproduzir regressões de foco e de períodos compartilhados (completed).
- [x] Aplicar correção mínima e provar GREEN (completed).
- [x] Executar reviews.spec.ts --repeat-each=5 com dois projetos e dois workers (completed; 230 passed).
- [x] Executar gate completo e tratar falhas conforme contrato (completed; exceção de Ajustes aceita pelo coordenador).
- [x] Atualizar relatório, copiar logs, limpar tmp e commitar (completed; commit 06b37e3, logs conferidos; remoção recursiva bloqueada e caminhos registrados).
- [x] Conferir mensagens e preparar a comunicação final (completed).



- [x] Corrigir recarga iniciada antes da resposta do segundo PUT (completed; provado na repetição, 230 passed).




- [x] Se o gate falhar só em e2e fora do escopo, refazer build e rodar desktop/celular isolados com um worker (completed; desktop 426/1 externo, celular 416 passed e 11 skips existentes).


- [x] Resolver com o coordenador a falha externa também no desktop isolado (completed; exceção aceita explicitamente, sem ampliar escopo).




