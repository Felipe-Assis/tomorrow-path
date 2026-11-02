# Revisão dos WPs da rodada de 02/11/2026

Você revisa um WP que outro modelo implementou. **Só leitura do código:** não edite, não faça commit, não mude
branch, índice nem HEAD. O único arquivo que você escreve é a revisão, no checkout principal:
`C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews/<WP>-review.md` (ou o nome que o
despacho der).

## Leia

1. O spec do WP (`.superpowers/sdd/05-plano/specs/<WP>.md`) e `_rodada-1102-comum.md`.
2. `docs/superpowers/specs/2026-11-02-importacao-ia-e-coerencia-design.md` (decisões e o que seria fracasso).
3. `.superpowers/sdd/05-plano/global-constraints.md`.
4. O relatório do WP (`reports/<WP>.md`).
5. O diff: `git diff main...HEAD` na worktree do WP (a base é o merge-base; arquivos de `.superpowers/` e `docs/`
   que só diferem por virem da base não são do WP).

## O que procurar

- Cada critério de aceite do spec tem teste que falharia sem a mudança? Algum foi trocado por algo mais fraco?
- Defeitos reais: dinheiro errado, dado perdido, idempotência, transação, revisão/409, fuso, limite, erro silencioso.
- Segurança e privacidade: segredo, log com conteúdo, rede real em teste, dado sensível em resposta ou exceção,
  borda (Host, cabeçalho, celular), caminho vindo de requisição.
- Escopo: arquivos fora do "pode tocar" sem autorização registrada no relatório.
- Tela (se houver): estados vazio/carregando/erro/desatualizado, foco, teclado, 390 px, Dia e Noite, status não só
  por cor, texto na voz da marca.

Rode os testes do WP (pytest dos arquivos novos e o e2e dos specs novos, com a porta do spec e
`$env:TEMP`, `$env:TMP`, `$env:PYTEST_ADDOPTS='--basetemp=X:/dev-tmp/tomorrow-path/<WP>-rev/pytest'`). Não rode o gate
inteiro: o autor já rodou.

## Formato

Primeira linha: **Resultado: aprovado** ou **não aprovado**, HEAD revisado, contagem por severidade.
Severidades: **alto** (defeito que o dono veria ou risco de segurança/dinheiro), **médio** (defeito real menor ou
critério sem teste), **baixo** (melhoria, vira pendência). Cada achado com arquivo:linha, o problema, o cenário
concreto que falha e a correção sugerida. Depois, as evidências (comandos e resultados). Aprovado = nenhum alto
nem médio. Seja específico; não liste estilo.

Ao terminar, `worker_done` com `--report-path` apontando para a revisão.
