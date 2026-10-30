# Revisão — fix-e2e-instaveis, segunda rodada

**Aprovado** para os dois achados solicitados. HEAD 06b37e32b69332c74971220483f311ebdcec0aff; critical: 0, important: 0, médio: 0, minor: 0.

A falha de PUT mantém as respostas, reabilita o controle e apresenta o erro com `role=alert`; quando o foco caiu no `body`, o efeito foca esse alerta, e quando a pessoa moveu o foco para outro elemento ele permanece ali. Os testes cobrem os oito comandos de salvamento e o caso de foco movido, nos dois projetos e em três repetições. O papel de alerta fornece a semântica de anúncio; não foi executado leitor de tela real.

Os casos que deixam gravar a revisão semanal pela API real usam períodos distintos por caso, projeto e repetição: slots 0 e 1 para os temas, 2 para persistência e 3 para rascunho longo. Os testes de falha interceptam o PUT; os testes mensais de edição usam respostas simuladas. Os asserts anteriores foram preservados e foram acrescentadas verificações de revisão inicial e sucesso do PUT.

Verificação: cópia física do HEAD em `%TEMP%`, sem junções, dependências Node copiadas, ambiente Python preparado com `uv sync --frozen` e frontend reconstruído com `npm run build`. Com `TOMORROW_PATH_E2E_PORT=8810`, `npx --no-install playwright test e2e/reviews.spec.ts --repeat-each=3 --output=<caminho em TEMP>`: **138 passed (1.7m)**, exit 0, dois workers, desktop e celular. O servidor utiliza banco temporário e transportes simulados. Não identifiquei segredos ou dados reais no diff; só os dois arquivos esperados mudaram, `git diff --check` passou e a worktree permaneceu limpa no HEAD indicado. Nenhum Docker foi usado; TodoWrite não estava disponível.

A limpeza da cópia temporária `C:/Users/Felipe/AppData/Local/Temp/tp-review-r2-aae3cc70ea334b89ad4710dddc36feb3` foi rejeitada pela revisão automática de comandos, apesar da verificação do caminho; ela permanece para limpeza pelo coordenador. Contém código, dependências e resultados sintéticos, sem junções criadas pelo revisor.
