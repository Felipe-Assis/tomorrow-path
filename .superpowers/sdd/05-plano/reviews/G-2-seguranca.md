**Resultado: não aprovado** — HEAD `8701cb135c8aa12b6d48d800c593fa8803f4f9ab`; severidades: **1 alto, 0 médios, 0 baixos**.

Revisão de segurança e código do G-2, em 02/11/2026. Base do diff: `276310577f9987c8f08cfe54ce88e15466d633e9` (`git merge-base main HEAD`). Código, índice, branch e HEAD permaneceram inalterados. O único arquivo de entrega é este parecer.

## Achado alto — o título permite sair dados pessoais e links

**Local:** `mcp_server/queries.py:31`, ao chamar `mask_description(event.title)`; máscara em `mcp_server/privacy.py:7–14`. A insuficiência da máscara já existia para descrições, mas o G-2 abre este novo caminho de saída de títulos de eventos.

A projeção explícita elimina os campos privados do objeto, mas não elimina os mesmos dados quando aparecem dentro de `titulo`. A máscara troca nomes somente após prefixos financeiros (`PAG*`, `PIX`, `TED`), deixa nomes comuns de compromissos intactos, não cobre e-mail com parte local entre aspas e não remove URLs. Isso afeta as consultas diária e semanal e, pelo mesmo caminho, a revisão agendada.

**Reprodução com dados inteiramente sintéticos:** banco descartável, MCP ligado e calendário selecionado; uma série diária de três ocorrências iniciada em 02/11/2026, às 09:00–12:00, e uma exceção em 03/11, às 13:00–14:00. Chamadas feitas pelo `mcp.Client` ao servidor real em memória, com `origin="agendada"`:

| Entrada sintética | `titulo` observado na resposta MCP |
|---|---|
| `Consulta com Marina Exemplo marina@example.com` | `CONSULTA COM MARINA EXEMPLO [EMAIL]` |
| `Consulta com Marina Exemplo "marina exemplo"@example.com https://example.com/sala-privada` | `CONSULTA COM MARINA EXEMPLO "MARINA EXEMPLO"@EXAMPLE.COM HTTPS://EXAMPLE.COM/SALA-PRIVADA` |

A primeira entrada saiu em `agenda_do_dia`; a segunda saiu na exceção recorrente dentro de `agenda_da_semana.dias[].eventos[]`. O nome permaneceu nas três ocorrências. Portanto, a presença dos cinco campos autorizados não basta para garantir o título mascarado nem a ausência de e-mail/link solicitada pelo despacho. Nenhuma consulta externa foi necessária para reproduzir.

**Correção sugerida:** aplicar uma política própria e conservadora para títulos antes da serialização. A solução mais simples é substituir o conteúdo integral por um rótulo genérico, preservando horários, dia inteiro e ocupado/livre; não tentar reconhecer nomes arbitrários com os prefixos financeiros. Acrescentar regressões que procurem nomes, e-mail comum e entre aspas, URLs e identificadores sintéticos em toda a resposta das duas ferramentas, incluindo série e exceção recorrente. O teste atual (`tests/test_calendar_fit_mcp.py:217`) cobre apenas um título com e-mail simples e telefone e passa apesar deste vazamento.

## Verificações que passaram

- **Projeção e campos aninhados:** cada evento retornado contém exatamente `inicio`, `fim`, `dia_inteiro`, `ocupado`, `titulo`. Injetei no JSON de cache sentinelas em `attendees[].email`, `attendees[].displayName`, `location`, `description`, `htmlLink` e `extendedProperties.private.secret`; nenhuma saiu. Também não saíram os IDs de calendário, série ou exceção do Google. A falha acima está no conteúdo do título.
- **Somente leitura:** `open_database` usa `mode=ro` e `PRAGMA query_only=ON`. A tentativa de `DELETE FROM external_event` foi recusada. O dump lógico do banco permaneceu igual antes/depois das consultas MCP; os testes também verificam ausência de alteração após o Cabe. O registro de auditoria não contém títulos nem as sentinelas privadas.
- **Sem rede de integração:** o caminho novo lê `calendar.view`, expande recorrências localmente e calcula capacidade. Não chama sincronização nem cofre. A suíte bloqueia rede externa e `GoogleCalendar._request`; a reprodução também bloqueou rede externa. O loopback interno do asyncio no Windows foi permitido, sem servidor HTTP ou chamada real a provedor.
- **Cabe e Hoje:** ambos usam `cached_agenda` e `agenda_snapshot`, sem duplicar a regra. Janela 08:00–18:00, evento 09:00–12:00 e margem de 30% resultam em 420 minutos livres antes da margem e 294 de capacidade, contra 420 de capacidade sem evento. A queda final de 126 minutos está correta porque a margem incide depois dos eventos.
- **Fronteiras:** os testes passam para dia inteiro comum (não bloqueia), ausência `outOfOffice` (bloqueia), transparente, cancelado, recusado, sem fim, recorrência, sobreposição e janela após meia-noite. Duas verificações adicionais passaram: evento de 01/11 23:00 a 02/11 09:00 numa janela 08:00–18:00 deixa 378 minutos de capacidade; evento de 02/11 23:00 a 03/11 01:00 numa janela 22:00–02:00 deixa 84. Cabe e Hoje coincidiram.
- **Cache marcado como velho:** `atrasada` e `precisa_entrar` mantêm o desconto dos eventos disponíveis e indicam cobertura falsa, com motivo. Sem conexão, a cobertura também é falsa. Ressalva preexistente: a validade usa o estado persistido, não a idade de `last_success_at`; um timestamp de 2020 com estado `ok` continua `ok`. Isso já ocorre em `app/services/time/calendar.py:236–247` e no Hoje; não foi tratado como regressão do G-2 nem como prova de vencimento por relógio.
- **Snapshot:** comparação estrutural da base com o HEAD, restaurando somente `eventos.items` e removendo a nova definição `AgendaEvent` nas duas ferramentas, resultou em igualdade integral. Nenhuma outra ferramenta ou campo mudou no snapshot.
- **V-6:** `automacao/revisao-semanal.md:1` solicita `agenda_da_semana`; `app/services/reviews/inbox.py:436` a chama na conferência e `:835–836` configura o mesmo servidor com origem agendada. A reprodução com essa origem confirma que o achado também alcança esse caminho. Nenhum processo Claude foi executado.
- **Escopo:** os arquivos adicionais `app/routers/rituals_day.py` e `mcp_server/schemas.py` têm autorização do coordenador transcrita no relatório do autor. O primeiro move o leitor para compartilhamento; o segundo tipa os cinco campos. OpenAPI e tipos alteram apenas a descrição da cobertura.

## Evidências de execução

Ambiente reaproveitado: `.venv/Scripts/python.exe`, sem instalação, Docker ou build. `TEMP` e `TMP` apontaram para `X:/dev-tmp/tomorrow-path/G-2-rev`, `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/G-2-rev/pytest` e `PYTHONDONTWRITEBYTECODE=1`.

```text
./.venv/Scripts/python.exe -m pytest tests/test_calendar_fit_mcp.py tests/mcp/test_server.py -q --tb=short -p no:cacheprovider
26 passed in 47.00s

Provas independentes via Python em stdin:
names_exposed: True
quoted_email_exposed: True
url_exposed: True
minimal_projection_nested_private_fields_and_google_ids_absent: PASS
readonly_and_database_unchanged: PASS
audit_without_content: PASS
fit_today_mcp_and_stale_status_same_rule: PASS
snapshot_only_event_schema_changed: PASS
overnight_into_day: PASS (378 min)
overnight_across_window: PASS (84 min)

git diff --check main...HEAD
saída 0, sem avisos

git status --porcelain
vazio na worktree revisada
```

A primeira execução da prova independente bloqueou o socketpair de loopback usado pelo asyncio; a repetição permitiu somente loopback. A comparação inicial de snapshot usou a codificação padrão do Windows; repetida com leitura UTF-8 explícita, passou. Esses dois ajustes foram somente no comando de diagnóstico, sem mudar código ou testes do projeto.

Não há spec e2e novo nem tela alterada no diff; por isso não houve e2e adicional na porta 8819. O gate inteiro não foi repetido, conforme as instruções da revisão. A aprovação depende da correção do achado alto e de suas regressões.

**Temporários:** a política de execução rejeitou a limpeza por `Remove-Item`, mesmo com verificação do caminho. O coordenador deve remover `X:/dev-tmp/tomorrow-path/G-2-rev/` após consumir este parecer; contém apenas `pytest/`, `probe-audit/` e `review-probe.db` sintéticos desta revisão. Não foi tentada rota alternativa de exclusão.

**Ocorrência operacional:** a descoberta inicial imprimiu variáveis internas de autenticação do Orca; interrompi, escalei sem valores e retomei com autorização do coordenador, que informou a invalidação dos tokens ao liberar o terminal; nenhum valor foi copiado para arquivos ou este parecer.
