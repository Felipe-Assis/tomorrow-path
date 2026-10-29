# X-4 — Revisão de código

Parecer: **não aprovado**. Critical: **0**; important: **1**; minor: **2**.

Revisão de `a1353d8..d8669d8c5454d72e2670c62b0b5b53969a49ea62`, sem merges de main nesse intervalo. Worktree e índice limpos antes e depois da revisão; nenhum arquivo de produto foi alterado.

## Important

### I1 — As propostas exigem identificadores que o cliente MCP não consegue descobrir

- **Arquivo:linha:** `mcp_server/server.py:372` e `mcp_server/server.py:381`; também afeta o campo opcional em `mcp_server/server.py:356`.
- **Cenário:** numa conversa nova, o dono pede para dividir a meta “Curso sintético” ou categorizar um lançamento em “Lazer”. `metas_ativas` devolve título e nome da área, mas nenhum ID (`mcp_server/queries.py:90`). As consultas de categoria devolvem nomes, sem IDs (`core/reviews/sheets.py:126`), e não existe ferramenta de catálogo/resolução. Entretanto, `propor_partes_da_meta` exige `meta_id` e `propor_categoria` exige `categoria_id`, ambos inteiros; passar os nomes recebidos falha na validação. Para atribuir área à tarefa existe a mesma lacuna. O cliente precisa adivinhar IDs ou obtê-los por fora do MCP, embora esses sejam os fluxos centrais do WP.
- **Evidência:** inspeção de todas as projeções em `mcp_server/queries.py`, das fichas e dos schemas das 16 ferramentas. Os testes contornam a lacuna recebendo IDs de criação via API ou SQL (`tests/mcp/test_proposals.py:145`, `tests/mcp/test_proposals.py:229`, `tests/mcp/proposal_args.py:13`); não exercitam consulta MCP seguida de proposta com os dados consultados.
- **Correção sugerida:** resolver nomes explícitos e não ambíguos dentro das três ferramentas novas, preservando as 13 anteriores; em caso de ambiguidade, recusar com orientação segura. Alternativamente, combinar um mecanismo de identificação acessível ao cliente e rever o contrato autorizado com o coordenador. Não adivinhar IDs nem ampliar silenciosamente as consultas antigas. Acrescentar teste que prepara IDs não triviais e realiza o fluxo usando somente respostas MCP e a solicitação do dono.
- **Contrato:** `07` §5.3 e X-4 exigem propostas utilizáveis para esses alvos; Task 25 exige preservar o contrato anterior. O relatório registra aprovação dos campos pelo coordenador, mas não documenta como o cliente obteria esses identificadores: a correção precisa reconciliar essa decisão de interface.

## Minor

### M1 — Atualizar reabilita uma proposta cujo contexto já ficou inválido

- **Arquivo:linha:** `frontend/src/views/Propostas/index.tsx:56`, em conjunto com `app/services/reviews/inbox.py:310`.
- **Cenário:** após gerar a proposta, muda uma etapa existente ou a revisão de um lançamento. Aplicar retorna 409 corretamente. “Atualizar propostas” lê o mesmo arquivo, com o fingerprint antigo, limpa o aviso e reabilita “Aplicar proposta”; a tentativa seguinte retorna o mesmo 409. A atualização não torna essa proposta aplicável, mas a interface induz a repetir a tentativa.
- **Correção sugerida:** informar que é preciso descartar e pedir outra proposta quando o contexto ficou inválido; manter aplicação desabilitada para essa proposta. Não atualizar o fingerprint silenciosamente. Testar o ciclo 409 → atualizar → proposta ainda inválida. O bloqueio de escrita está correto, por isso o impacto é de orientação/UX.

### M2 — O teste de isolamento não executa os dois novos caminhos de sucesso

- **Arquivo:linha:** `tests/mcp/test_isolation.py:51`.
- **Cenário:** `propor_partes_da_meta` e `propor_categoria` recebem argumentos incompletos e o teste espera erro. Assim, param antes de executar seus caminhos específicos; uma futura chamada de rede nesses caminhos não faria esse teste falhar. As chamadas de sucesso nos outros testes não substituem o processo com sockets bloqueados.
- **Correção sugerida:** preparar alvos sintéticos e argumentos válidos antes de iniciar o processo isolado, como já faz o helper dos testes de sigilo, e exigir sucesso das 16 ferramentas com os sockets bloqueados. Manter os casos de argumentos inválidos nos testes de validação.

## Pontos conferidos

- As três ferramentas novas possuem `anthropic/requiresUserInteraction=true`, saída estruturada e recusa de origem agendada no servidor. A conexão continua `mode=ro`/`query_only`.
- As propostas vão para arquivos; a aplicação ocorre pela API local protegida. Digest, revalidação dentro da transação e recibo atômico impedem aplicação de contexto alterado e duplicação quando falha o arquivamento.
- Categoria usa lote mascarado exato, preserva revisão pendente e recusa mês fechado. Etapas existentes são preservadas; BRL é validado e armazenado em centavos inteiros.
- Snapshot acrescenta exatamente três ferramentas e fixa por hash as 13 anteriores. Migração provisória tem teste de upgrade por nome e tabela incluída na exportação.
- Os 25 arquivos alterados estão no escopo ou nas autorizações registradas no relatório. Os quatro testes de sigilo preservam seus asserts e passam argumentos válidos às propostas; não identifiquei segredo, dado real ou chamada de rede real acrescentados no diff.
- Frontend usa o cliente HTTP comum, TanStack Query e componentes/tokens existentes; e2e cobre os três locais e as ações com respostas simuladas. A crítica visual independente continua sendo a revisão de tela prevista no despacho.

## Verificação

Comando executado nesta revisão, com fixtures sintéticas, sem gate completo:

```text
.venv/Scripts/python.exe -B -m pytest tests/mcp/test_proposals.py tests/mcp/test_server.py tests/mcp/test_isolation.py -q --tb=short -p no:cacheprovider --basetemp=tmp/x4-review
32 passed in 36.98s
```

Processo terminou com código 0. `git diff --check a1353d8..HEAD` passou; `git status --porcelain` permaneceu vazio. A leitura do final de `.superpowers/sdd/05-plano/logs/X-4/check-3.log` confirmou o resumo verde transcrito no relatório, com 1.974 testes backend, 384 e2e desktop e 373 e2e celular; esse gate é evidência do implementador, não uma nova execução desta revisão.

Fontes confrontadas: brief X-4, Task 25 e Review Focus/Global Constraints do plano de orquestração, linha X-4 e mapa MCP do plano 05, `07` §5.3–5.4 e contexto de privacidade/automação, `04` §5, brief do produto F-44/F-46/Depois, pesquisa 09 (MCP, mascaramento, registro e guardrails), decisões do dono pertinentes, restrições globais, contrato do revisor e relatório X-4.

Comportamentos deixados para outra revisão: composição visual das três telas e avaliação visual das capturas, pois o despacho reserva uma revisão de tela própria; auditoria aprofundada de segurança, também prevista separadamente. Esta revisão conferiu os controles de segurança diretamente envolvidos no diff e seus testes.

Sem Docker, rede real, acesso a `.env`, Extratos, banco real ou listagem de ambiente. Artefatos descartáveis dos testes permanecem em `tmp/x4-review` para limpeza pelo coordenador; os artefatos preexistentes foram preservados. TodoWrite não estava disponível nas ferramentas desta sessão. Apenas este relatório durável foi criado fora da worktree.
