from pathlib import Path
import subprocess

root = Path.cwd()
report = Path('C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reports/X-6.md')
evidence = root / '.superpowers/X-6-evidence'
raw = (evidence / 'check.log').read_bytes()
log = raw.decode('utf-16') if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else raw.decode('utf-8-sig')
summary = log[log.index('==> Resumo do gate'):]
sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
files = subprocess.check_output(['git', 'diff', '--name-only', '4500d27..HEAD'], text=True).strip()
text = report.read_text(encoding='utf-8')
text = text.replace('Status: implementação pronta; gate completo em andamento. HEAD de entrega será preenchido após o gate.', f'Status: **DONE_WITH_CONCERNS**. HEAD de entrega: `{sha}` — `Importa Google Tasks com consentimento incremental`. Gate completo verde; limpeza recursiva bloqueada pela revisão automática.')
text = text.replace('.superpowers/sdd/05-plano/evidence/X-6', '.superpowers/X-6-evidence')
text = text.replace('`evidence/X-6/desktop-captures/`', '`.superpowers/X-6-evidence/desktop-captures/`')
text = text.replace('Resumo original será acrescentado quando a execução terminar.', 'Código de saída: **0**. As 12 etapas passaram, sem repetir nenhum projeto e2e. Os 11 casos móveis ignorados pertencem à configuração já existente. O resumo foi emitido antes do commit, conforme o fluxo de implementação.\n\n```text\n' + summary + '```')
text = text.replace('A lista `git diff --name-only 4500d27..HEAD` será acrescentada após o commit e confrontada com as autorizações.', 'Saída de `git diff --name-only 4500d27..HEAD`, conferida contra o brief e as ampliações autorizadas (21 arquivos):\n\n```text\n' + files + '\n```\n')
text = text.replace('Limpeza de `tmp/pytest` e estado final serão registrados após o gate.', 'A remoção recursiva de `tmp/pytest` e `tmp/x6` ficou para o coordenador após duas recusas da revisão automática, detalhadas abaixo.')
text = text.replace('Leitura, decisões, implementação e testes dirigidos concluídos; gate completo em andamento; relatório/commit/limpeza pendentes.', 'Leitura, decisões, implementação, testes dirigidos, gate completo, autorrevisão, relatório e commit concluídos. A única etapa em andamento está bloqueada: remoção recursiva dos temporários pela revisão automática.')
text += f'''

## Estado final e limpeza

- Commit e branch: `{sha}`, `wp/X-6-google-tasks`. `git status --short` vazio após o commit; `git diff --check 4500d27..HEAD` sem erros. Branch main preservada, sem push ou stash.
- Li o diff final do código e dos testes após o commit. Não encontrei defeito adicional na autorrevisão; essa conferência não substitui as revisões independentes do coordenador. Contratos gerados conferidos pelo gate.
- Varredura de segredos após o commit: `0 achados em 1950 arquivos e 1 commits`, exit 0.
- Evidências foram movidas, depois do encerramento do gate, da pasta local `sdd/05-plano/evidence/X-6` para `.superpowers/X-6-evidence/`, já ignorada pelo Git. Não houve mudança no `.gitignore`. Logs RED/GREEN, resumo integral, auditoria premium JSON e capturas Dia/Noite de desktop e celular foram preservados.
- Limpeza: os 973 links simbólicos `current` do pytest foram removidos sem seguir seus alvos, após validar caminhos e destinos dentro da própria raiz temporária. Conferência final: zero vínculos restantes. A revisão automática rejeitou a operação recursiva inicial e a tentativa mais restrita, com caminhos literais após remover os links, com a razão exata `blocked by policy`. Nenhum outro motivo foi informado.
- Permanecem `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/X-6-google-tasks/tmp/pytest` e `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/X-6-google-tasks/tmp/x6`. O coordenador foi avisado pelo Orca; a exceção de limpeza bloqueada do brief/contrato permite entregar com esses caminhos informados. Não foram usados outros shells para contornar o bloqueio.
- Os servidores de e2e foram encerrados pelo Playwright e seus bancos descartáveis foram limpos. `.venv` e `frontend/node_modules` ficam para a revisão e os próximos checks da worktree. Sem Docker ou recurso externo temporário.
'''
report.write_text(text, encoding='utf-8', newline='')
(evidence / 'cleanup.log').write_text('Links current removidos sem seguir alvos: 973\nLinks restantes: 0\nRemoção recursiva de tmp/pytest e tmp/x6 rejeitada duas vezes pela revisão automática: blocked by policy\nAmbas as pastas permanecem; coordenador avisado.\n', encoding='utf-8')
(evidence / 'progress.md').write_text(f'''# X-6 — acompanhamento final
Base: 4500d27d124ed63890c7b49143e7133f9bedbeda.
HEAD: {sha}.
TodoWrite indisponível nesta sessão.
- completed: brief, fontes e decisões autorizadas.
- completed: backend e testes RED/GREEN.
- completed: interface, acessibilidade e e2e.
- completed: gate completo de 12 etapas.
- completed: autorrevisão, relatório e commit na branch do WP.
- in_progress: limpeza recursiva de tmp/pytest e tmp/x6, bloqueada pela revisão automática (blocked by policy); 973 links current removidos e zero vínculos restantes, coordenador avisado.
''', encoding='utf-8')
print('Relatório final:', report)
print('Evidências:', evidence)
print('HEAD:', sha)
