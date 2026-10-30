# Revisão de código — V-2, segunda rodada

**Parecer: NÃO APROVADO.** Critical: 0. Important: 1. Médios: 0. Minor: 0.

Base `11f3d4b1803ecaf70408eea908ce1feda588eb80`; HEAD `96c33a5e404f36edbf199b439ab5103175ce9eb8`.

## Important 1 — identificação da conta candidata pode usar o token da conta anterior

`app/jobs/google_calendar.py:141`, `:159` e `:188`; `core/integrations/google_calendar.py:167` e `:171`; `app/jobs/google_calendar.py:52`. O cliente do callback é construído com o refresh token antigo do cofre. Após a troca do código OAuth, `account_id()` consulta com o access token candidato, mas, se a consulta retornar 401, `get()` renova com aquele refresh token antigo e repete a consulta. Ao trocar da conta A para B, a identidade obtida pode ser A, preservando indevidamente a agenda e os blocos de A; o callback então grava o refresh token de B e publica o access token de A, deixando vínculo e credenciais inconsistentes. A aplicação pode continuar lendo ou escrevendo com A até a próxima renovação, e então operar com B sobre um vínculo associado a A.

Reprodução isolada com `httpx.MockTransport`: a troca devolveu `candidate-refresh` e `candidate-access`; a primeira consulta de agenda com `candidate-access` recebeu 401; a renovação usou `old-refresh` e a segunda consulta retornou `old-account` com `old-access`. O método retornou `old-account` enquanto o refresh token candidato ainda era `candidate-refresh`. Os testes de mesma conta e troca de conta não exercitam esse 401.

Sugestão: durante a validação do candidato, fazer toda renovação usar exclusivamente o refresh token candidato, ou recusar a autorização se a consulta receber 401; publicar credenciais e preservar vínculo somente depois de confirmar identidade com credenciais da mesma autorização. Acrescentar regressão de troca A→B com 401 na consulta de identidade, garantindo que A não seja consultada por refresh, que seus blocos não sejam associados a B e que access/refresh publicados correspondam à mesma conta.

## Achados anteriores e verificações

- A preservação da mesma conta, inclusive desligar/leitura/ligar e reinício, e o descarte na troca normal têm testes; o cenário 401 acima impede aprovar o isolamento de contas.
- Criação incerta por resposta perdida ou falha ao persistir é reconciliada pela marca após reinício; caso ainda não visível, permanece bloqueada sem segundo POST. Testes em `tests/test_time_blocks.py:526` e `:562`.
- Desconexão remove o vínculo local antes da tentativa de revogação, mantém pendência durável e impede escrita mesmo após reinício; a API retorna 503 quando a revogação falha. Teste em `tests/test_time_blocks.py:365`.
- O mock efetivamente exclui o evento; o teste confere estado remoto e local e ausência de nova escrita na repetição. Exportação CSV e XLSX é aberta e verificada com agenda e bloco sintéticos (`tests/test_time_blocks.py:148` e `:578`).
- O teste de migração encontra `time_blocks.sql` pelo nome e aplica o upgrade duas vezes (`tests/test_time_blocks.py:232`).
- `uv run python -B -m pytest tests/test_time_blocks.py tests/test_google_blocks_client.py -q --tb=short -p no:cacheprovider` com basetemp externo: **56 passed in 92.88s**. A reprodução acima foi independente e sem rede real. E2E e gate completo não foram executados nesta rodada.
- `git diff --check 11f3d4b..HEAD` sem achados; os nove arquivos do diff pertencem ao escopo ou às ampliações registradas no relatório do autor. Não identifiquei segredo ou dado real no diff. A worktree rastreada e o índice permaneceram limpos; branch e HEAD inalterados.
- Não foram consultados `.env`, Extratos, banco real ou variáveis de ambiente, e não foi usado Docker. TodoWrite não está disponível nesta sessão.
- O diretório sintético `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews/v2-r2-pytest` permanece: a revisão automática rejeitou o comando de remoção; contém apenas dados de teste.
