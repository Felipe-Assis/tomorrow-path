# V-6 — Revisão de segurança

**Resultado: APROVADO, com 1 minor.** Critical: 0. Important: 0.

Revisão em 28/10/2026 de `git diff b26c192..HEAD`, no HEAD `a0161c08ddff57e1ecc34126a5e818e7a378d687`. O intervalo contém um commit de implementação, sem merges. Worktree limpa antes e depois da revisão; nenhum arquivo de código, índice, HEAD ou branch foi alterado.

## Achados

### Critical

Nenhum confirmado.

### Important

Nenhum confirmado.

### Minor — M1: saída do processo filho sem limite durante a leitura

- **Local:** `app/services/reviews/inbox.py:449`; relacionados `:463` e `:472`.
- **Cenário:** um Claude com falha ou excessivamente verboso produz grande volume em stdout/stderr dentro dos cinco minutos. `communicate()` acumula os dois fluxos inteiros antes da validação. O limite de 1 MiB só verifica stdout depois da alocação; stderr não tem teto. Em erro, concatenar, decodificar e converter para minúsculas ainda cria cópias. Isso pode consumir memória e interromper a preparação sem registrar a tentativa normalmente.
- **Evidência:** inspeção do fluxo e reprodução com `Popen` simulado, stdout JSON pequeno e stderr de `MAX_BYTES + 1`: `stderr_over_limit_accepted=True`. Nenhum processo real, acesso ao cofre ou arquivo foi necessário.
- **Correção sugerida:** limitar os bytes acumulados de ambos os fluxos durante a leitura, encerrar a árvore do processo iniciado ao exceder o teto e devolver um dos códigos seguros existentes. Acrescentar teste com fluxo simulado excessivo que confirme encerramento e ausência de conteúdo bruto no erro.
- **Severidade:** defesa de disponibilidade local; não identifiquei entrada HTTP que permita controlar diretamente esses fluxos, vazamento nem escrita de domínio por esse caminho. Não bloqueia a aprovação.

## Controles conferidos

- Segredos: nenhuma chave nova, leitura do login do Claude ou integração nova com keyring. `ANTHROPIC_API_KEY` bloqueia runner/script e disparos; o ambiente entregue ao Claude usa lista fechada. A exportação acrescenta somente `review_config` (id, enabled, revision), sem credenciais ou rascunhos.
- Logs e erros: conteúdo bruto de stdout/stderr não é persistido pelo runner; `.erro.json` guarda código conhecido. A API retorna mensagens fixas e erros de validação não ecoam o rascunho. O mecanismo existente do MCP registra metadados/hash e recusa devolver dados quando não consegue registrar.
- Rede e execução: opt-in inicialmente desligado; abertura de tela não dispara Claude. Comando sem shell, stdin fechado, timeout, configuração própria, opções de ferramentas/MCP restritas e persistência de sessão desligada. O modo padrão usa pasta sob LocalAppData, fora do repositório. O MCP continua com `mode=ro` e `query_only=ON`; o diff só altera seus prompts, sem acrescentar ferramentas.
- Borda: router sob middleware existente de Host/CSRF, respostas `no-store`, períodos canônicos validados antes de formar caminhos e SQL parametrizado. GET não dispara subprocesso nem altera dados de domínio. Aceite/descarte exige POST, digest e a trava compartilhada.
- Rascunho: schema fechado, limites de listas/textos, conferência de referências contra fichas, rejeição de dígitos fora dos marcadores, leitura de arquivo limitada e gravação por renomeação. React renderiza texto; ações são enum fechado e navegam para rotas fixas. Nenhuma operação recebida do JSON executa mutação de tarefa/hábito/meta/lançamento.
- Escopo: os 29 arquivos correspondem ao brief e auxiliares autorizados; a mudança dos prompts MCP tem autorização registrada no relatório do autor. Não identifiquei segredo ou dado real introduzido no diff.

## Evidência de execução

Executado somente o conjunto do WP, pelo Python já instalado da worktree, com bytecode e cache do pytest desativados:

```text
.venv/Scripts/python.exe -B -
pytest.main(['tests/reviews', '-q', '--tb=short', '-p', 'no:cacheprovider',
             '--basetemp', <subpasta de TemporaryDirectory>])
38 passed in 46.77s
```

O diretório temporário identificado por `tomorrowpath-v6-security-` foi criado fora da worktree e removido automaticamente ao final. As fixtures usam banco sintético, cofre em memória e bloqueio de rede externa; chamadas ao Claude e ao Agendador são simuladas. Nenhum Docker foi usado. O gate completo e os e2e não foram repetidos; os resultados completos citados pelo autor não são apresentados aqui como verificação independente.

A inspeção adicional da pasta de execução mostrou que um banco configurado sob o repositório também colocaria `cwd` em uma subpasta dele. Não classifiquei isso como execução confirmada de hooks ancestrais: a documentação atual distingue a pasta primária e as regras de descoberta, inclusive no Windows. A aprovação não afirma que foi realizada uma execução real do Claude. Referências consultadas: [configurações e escopos](https://code.claude.com/docs/en/settings#where-claude-code-keeps-the-local-file-in-a-git-repository) e [execução não interativa](https://code.claude.com/docs/en/headless#start-faster-with-bare-mode).

## Fontes e limites

Lidos: brief V-6; Task 20, Global Constraints e Review Focus do plano de orquestração; linha V-6 e mapa MCP/revisão do plano 05; documento 07; documento 04 §§5.1–5.9; F-44/F-46 e critérios pertinentes do brief 01; decisões 27 e 32–39 do 06; pesquisa 09 §§2.3, 3.3, 3.5 e 5.2; restrições globais; relatório V-6 do autor; contrato, especialmente “Se você for revisor”.

A skill `security-review` não estava disponível no catálogo nem na busca local de skills; a revisão foi realizada pelo foco de segurança e pelos critérios explícitos do despacho. TodoWrite também não estava disponível; as etapas foram acompanhadas pelos checkpoints, sem criar arquivos auxiliares na worktree.

Não abri `.env`, Extratos, banco real, cofre real ou logs reais do MCP; não listei variáveis de ambiente. O incidente anterior de exposição de variáveis ORCA consta do relatório do autor e já foi comunicado ao coordenador por ele; não examinei nem reproduzi os valores. A execução real com a conta do dono e a recuperação física pelo Agendador permanecem como verificações do dono previstas no brief.
