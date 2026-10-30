# Correção das revisões 2.6

TodoWrite indisponível no catálogo da sessão. Acompanhamento equivalente.

- completed: Ler brief, relatórios, revisões, regras e rastrear as causas.
- completed: Reproduzir e corrigir limite do corpo com RED/GREEN; cobrir atomicidade e concorrência (105 testes verdes).
- completed: Reproduzir e corrigir rejeições e avanço da fila com RED/GREEN (lotes 100 + 1, persistência e remoção).
- completed: Reproduzir e corrigir estados, foco e anúncios; gerar capturas Dia/Noite (33 e2e passaram, 1 pulado).
- completed: Rodar gate completo e conferir diff (2100 backend, 2 privacidade, 229 Vitest, 420 desktop e 410 celular; código 0).
- completed: Regressão adicional para o anúncio após recusa, sem manter aviso de pendência (24 e2e verdes).
- in_progress: Limpeza de tmp bloqueada pela revisão automática da ferramenta (blocked by policy), sem motivo detalhado. Relatório atualizado e commit 68305bb concluído; tmp preservado para o coordenador, conforme exceção expressa do contrato. Nenhuma tentativa de contornar o bloqueio.
