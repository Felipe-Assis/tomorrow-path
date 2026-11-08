**Resultado: aprovado — HEAD `5c1a8b121acf6a00566b7398e1083211dee454f7` — 0 altos, 0 médios, 0 baixos pendentes.** Dois achados altos foram reproduzidos, corrigidos pelo implementador e reavaliados independentemente. Aprovação do código no escopo A1; a avaliação remota G16 permanece pendente antes de ligar a função.

# Revisão A1 — segurança e contrato — 08/11/2026

## Escopo e estado

Revisão independente, sem alterações de produto ou commits. Li o spec A-1, ADR-13, G1–G17, regras comuns, relatório do implementador, R4 e correções atuais. Não abri `.env`, cofre, banco ou arquivo real; usei apenas fixtures sintéticas, cofre em memória, SQLite temporário e `httpx.MockTransport`. Não instalei dependências nem usei Docker.

Na primeira verificação, dez arquivos tinham alterações do implementador: relatório A-1, `core/ai/{import_mapping,masking}.py`, script de avaliação, casos adversariais, README do kit e quatro arquivos de teste. HEAD permaneceu na base acima. Hashes Git do conteúdo revisado antes das novas correções:

| Arquivo | Blob |
|---|---|
| `core/ai/masking.py` | `d96fcd2cbae14b97979585b701606bb95f0d05ac` |
| `core/ai/import_mapping.py` | `59ce3d727421add4cc325bade8228a4aa1e9eb32` |
| `app/routers/ai_import.py` | `4791f2b6ebf92d9ddf080eafad71650ee6c02abf` |
| `app/routers/ai_settings.py` | `35cc1167e3050fb377460fa36224aa5e54a76c19` |

## Achados reproduzidos antes da correção

### A1-1108-1 — Alto: nome livre em cabeçalho chega ao provedor e à auditoria

Local: `core/ai/import_mapping.py:65`, `core/ai/masking.py:179`. O desenho estrutural protege células, mas cabeçalhos ainda passam por `mask_cells`, cuja permissão de palavras conserva nomes sem os prefixos reconhecidos.

Reprodução sintética, passando pela inspeção tabular real e pelos routers reais:

```csv
Data;Titular AMELIA CORREA;Valor
02/11/2026;PIX OUTRA PESSOA;-12,34
```

Inspeção reconhece o cabeçalho; preview e send respondem 200. O teste confirma igualdade entre `payload_text`, `messages[0].content` capturado e `ai_request.payload_mascarado`, com `AMELIA CORREA` presente nos três. `OUTRA PESSOA` desaparece da célula e o nome não aparece nos logs capturados. Não há obfuscação nem caractere especial; o vetor é um cabeçalho personalizado com nome do titular. Não alego vazamento na exportação: ela exclui o payload.

O ADR anterior explicitamente mantinha máscara textual de cabeçalhos, mas isso não garante ausência de nomes livres na fronteira remota. O coordenador aceitou o vetor e autorizou atualizar a decisão: aliases únicos por posição, pistas de vocabulário fechado calculadas localmente e tradução das referências de volta no PC, com validação integral. Só trocar todo cabeçalho por `[TEXTO]` cria colisões e não resolve o contrato de referência por nome.

### A1-1108-2 — Alto: exclusão da chave conclui antes de um envio antigo começar

Local: `app/routers/ai_import.py:72`, `:82`, `:88`, `:92`; `app/routers/ai_settings.py:77`. O send lê ajustes e chave, mas não serializa essa autorização com alterações de ajustes/cofre.

Reprodução determinística com duas requisições concorrentes, sem alterar produto: preparar uma prévia válida; suspender `ai_import.vault_get` depois de obter a chave em memória e antes de devolvê-la; executar `DELETE /api/settings/ai/key`; conferir resposta 200 e GET com `enabled=false`, `key_present=false`; liberar o send. O send responde 200 e o transporte recebe uma chamada com a chave antiga. A pausa precede consumo da confirmação, início da auditoria e qualquer chamada ao provedor; não é tentativa de cancelar bytes que já saíram.

O hash vincula a revisão lida, mas essa leitura fica obsoleta. Correção requerida: serializar mutações de chave/ajustes com a admissão e início do envio, definindo o comportamento de pedidos já em andamento; a resposta de exclusão/desligamento não pode preceder um novo envio autorizado pelo estado antigo. Uma releitura sem coordenação apenas move a janela da corrida.

## Evidências já executadas

Ambiente Python existente; `TEMP`/`TMP` em `X:/dev-tmp/tomorrow-path/rodada-1108/a1-review`, bytecode desativado. Sem gate completo ou rede real.

```powershell
.venv/Scripts/python.exe -m pytest tests/test_ai_client.py tests/test_ai_mapping.py tests/test_ai_masking.py tests/test_ai_eval_mapping.py tests/test_ai_api.py -k 'not review_masking_from_preview and not header_controls and not fourth_review_cells_preview and not third_review_cells_keep' -q --tb=short -o addopts='' -p no:cacheprovider --basetemp=X:/dev-tmp/tomorrow-path/rodada-1108/a1-review/pytest
```

Resultado: **484 passed, 287 deselected in 31.84s**, exit 0. A seleção evita repetir centenas de combinações HTTP históricas; mantém cliente, núcleo, G16 offline e controles de ajustes, erro, exportação, retenção, hash e celular.

```powershell
.venv/Scripts/python.exe -m pytest tests/test_ai_api.py -k 'header_controls and (r4-header or r4-url)' -q --tb=short -o addopts='' -p no:cacheprovider --basetemp=X:/dev-tmp/tomorrow-path/rodada-1108/a1-review/pytest-headers
```

Resultado: **11 passed, 308 deselected in 11.39s**, exit 0. Confirma R4-2 e a correção atual de R4-3 nos cabeçalhos nas três fronteiras. R4-1 está coberto pela inspeção dos três CSVs na seleção anterior; nomes e Pix nas células viram tipos. Os achados novos não repetem os defeitos R4 já corrigidos.

Harness independente `probe.py`, temporário no mesmo diretório X:, usa routers reais, `LocalOnlyMiddleware(port=8814)`, erros reais, banco com migração A1, cofre em memória, relógio injetado e OpenAIClient com MockTransport. Também bloqueia socket/DNS externos. Exit 0:

```text
HEADER: inspected header preserved; preview=transport=audit; free name present; cell name absent; no name in logs
RACE: DELETE key completed 200; GET disabled/key_absent; then send 200 and one provider request with old key
```

## Controles conferidos

| Controle | Evidência / limite |
|---|---|
| G1, G10 | Desligado por padrão, prévia sem rede e confirmação consumida; mudança sequencial de modelo invalida o hash. Corrida corrigida e reavaliada nas duas ordens, conforme seção final. |
| G2, G3, G6 | Resposta é mapeamento, sem gravação de perfil/lote; números são lidos localmente. Conferência de total de PDF pertence a I-3. |
| G4, G9 | Até 30 linhas; células inteiras de data/valor ou tipos, com estatísticas locais. Na versão final, cabeçalhos livres ficam no PC e só saem aliases e pistas fechadas. |
| G5, G8, G14 | Schema estático, objetos fechados, dados delimitados, sem ferramentas; resposta validada pelo contrato integral, inclusive restrições retiradas da variante remota. |
| Rede | HTTPS fixo `api.openai.com/v1/chat/completions`, `trust_env=False`, `follow_redirects=False`, timeout httpx de 20 segundos; redirects, falhas, recusa e resposta inválida viram códigos seguros. |
| Chaves / logs | SecretStr, serviço `tomorrowpath`, entrada `openai.api_key`, sem retorno da chave, erros sanitizados; testes usam somente `.env` sintético e MemoryKeyring. |
| G11 | Registro antes do envio; hash/texto exatos, tokens/custo/resultados; expurgo lógico após 90 dias ao listar e iniciar app; exportação remove `payload_mascarado` antes de gerar CSV/XLSX. |
| G7, G12, G13, G15 | Narrativa, MCP e Ollama não são alterados por A1. |
| G17 | Logs/cofre examinados; BitLocker e restauração de backup são dependências de instalação/base, não verificados nesta revisão de código. |

Formato do cliente conferido em 08/11/2026 com a skill OpenAI Docs e a [documentação oficial de Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat): `response_format.json_schema`, modo estrito, recusa e saída incompleta precisam de tratamento separado. Isso não comprova acesso da conta nem qualidade de um modelo real.

## Dependência externa G16

O ADR-13 item 10 exige execução real do kit pelo dono antes de ligar. Esta revisão roda somente o kit offline e não satisfaz essa dependência externa. Com a mudança de cabeçalhos/prompt, será necessário avaliar novamente o modelo final com o payload final; exige 100% em data, valor e sinal e leitura local equivalente. Essa pendência é separada dos dois bloqueios de código e não será tratada como resultado de mocks.

## Reavaliação das correções de 08/11

Os dois achados acima estão **corrigidos no código reavaliado**, com as mudanças de decisão registradas no ADR-13 itens 4 e 9 e autorizadas pelo coordenador via Orca. O relato inicial foi preservado para mostrar o defeito efetivamente reproduzido, sem atribuí-lo à versão corrigida.

- `core/ai/import_mapping.py:27`, `:36`, `:40`, `:102`: cabeçalhos passam a aliases de posição e pistas de vocabulário fechado. Conteúdo livre não é transportado. Todas as propriedades de `columns`, inclusive opcionais e lista de descrição, são traduzidas no PC; aliases desconhecidos, nomes originais duplicados nas colunas referidas e mapeamentos restaurados inválidos são recusados. O contrato é validado antes e depois da tradução.
- `app/routers/ai_import.py:68`, `:94`, `app/routers/ai_settings.py:22`, `app/main.py:115`: lock assíncrono por app cobre send e as quatro mutações de ajustes/chave, incluindo importação de `.env`. A mutação aguarda um envio já admitido antes de confirmar; um envio que chega depois da mutação lê a revisão nova. O lock é restrito à IA e não mantém transação SQLite durante o HTTP.
- `scripts/ai_eval_mapping.py:134`: o runner G16 aplica a mesma tradução antes de avaliar o leitor local. A interface pública continua devolvendo os nomes locais necessários ao leitor/perfil, sem colocá-los no pedido remoto ou no registro de auditoria.

Harness independente final, com `asyncio.Lock` instrumentado apenas para sinalizar espera concorrente, routers reais, banco em memória e MockTransport. A instrumentação permite confirmar que a segunda requisição chegou ao lock, sem depender de uma pausa arbitrária. Executei:

```powershell
.venv/Scripts/python.exe X:/dev-tmp/tomorrow-path/rodada-1108/a1-review/final_probe.py
```

Exit 0, com oito verificações reportadas:

```text
FINAL HEADER: preview=wire=audit/hash; no names in egress/audit/log; local mapping reads original header and -1234 cents
FINAL RACE delete: mutation waits; send completes first; old confirmation rejected afterwards without network
FINAL RACE disable: mutation waits; send completes first; old confirmation rejected afterwards without network
FINAL RACE rotate: mutation waits; send completes first; old confirmation rejected afterwards without network
FINAL RACE model: mutation waits; send completes first; old confirmation rejected afterwards without network
FINAL RACE delete-first: queued send rejected 409, zero network
FINAL INVALID ALIAS: rejected and audited; no mapping returned
FINAL G16 OFFLINE: all five alias round-trips preserve expected full local reading; no claim about real model quality
```

Hashes dos arquivos dessa reavaliação, comparados novamente depois do aviso de estabilização do implementador:

| Arquivo | Blob Git |
|---|---|
| `core/ai/import_mapping.py` | `256c5f28e52416580a2270e6cef55dd4535d40ff` |
| `app/routers/ai_import.py` | `df54cb626217e2b81ad503704db57261a8aba459` |
| `app/routers/ai_settings.py` | `d967dd1cfcc4747858b2de3cefbeb39ae221f03b` |
| `app/main.py` | `4d109c650fcb5e9982ce77fb206de3f1df714de9` |
| `scripts/ai_eval_mapping.py` | `3434043a61399c4e49052018556ee563a37b2569` |
| `docs/adr/13-ia-remota-openai-para-formato-de-arquivo.md` | `af40f706b6738281e56ff58bbb8a9ce29ee1ab1d` |
| `core/ai/masking.py` | `d96fcd2cbae14b97979585b701606bb95f0d05ac` |

## Verificação final e limpeza

Sobre a árvore estabilizada pelo implementador, executei:

```powershell
.venv/Scripts/python.exe -m pytest tests/test_ai_client.py tests/test_ai_mapping.py tests/test_ai_masking.py tests/test_ai_eval_mapping.py tests/test_ai_api.py tests/test_money_exports.py -k 'not review_masking_from_preview and not review_headers_expose and not fourth_review_cells_preview and not third_review_cells_keep' -q --tb=short -o addopts='' -p no:cacheprovider --basetemp=X:/dev-tmp/tomorrow-path/rodada-1108/a1-review/pytest-final
```

**519 passed, 287 deselected in 109.97s (0:01:49), exit 0.** Inclui os novos testes de concorrência, tradução de todas as referências, duplicatas/aliases desconhecidos, cabeçalho privado, validação posterior, runner G16 e exportação. Os 287 casos excluídos são combinações históricas HTTP; o núcleo correspondente continua coberto. Os hashes de produto não mudaram entre harness, aviso de estabilização e teste final. `git diff --check` passou; somente avisos de conversão LF/CRLF do Git.

O implementador criou o commit de produto `5c1a8b121acf6a00566b7398e1083211dee454f7`. Conferi com `git rev-parse HEAD:<caminho>` os sete blobs da tabela: todos são exatamente os conteúdos testados. `git diff HEAD --name-only -- app core scripts tests docs/adr` ficou vazio. O implementador informou também **806 passed in 428.31s** na suíte integrada completa; esse resultado é dele, separado dos 519 testes e do harness executados por esta revisão.

Na última conferência, HEAD era o commit aprovado acima e restavam apenas `.superpowers/sdd/05-plano/reports/A-1.md` modificado pelo implementador e este parecer não rastreado em `docs/reviews/`. Nenhuma alteração de produto ficou fora do commit. O único arquivo acrescentado por mim é este parecer; não alterei índice, HEAD, branch ou código. O commit de documentação, a integração e a remoção da worktree ficam com implementador/coordenador; uma mudança posterior de produto exige reavaliação proporcional.

Reutilizei `.venv` existente. Não houve Docker, dependências novas, servidor ou porta aberta. Os temporários próprios ficaram somente em `X:/dev-tmp/tomorrow-path/rodada-1108/a1-review`; os scripts de reprodução são descartáveis e seus cenários/resultados estão registrados acima. A conferência somente leitura confirmou raiz absoluta própria, sem reparse point, e 58 links internos do pytest com alvos contidos nessa raiz. A revisão automática rejeitou `Remove-Item -LiteralPath ... -Recurse -Force` com **`blocked by policy`**, antes de executar; não contornei a recusa. Limpeza encaminhada ao coordenador pela escalation `msg_521c28785483`. O `tmp` preexistente/compartilhado da worktree e ambientes de outras sessões foram preservados.
