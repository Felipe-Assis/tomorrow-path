# Revisão independente final — rodada 1108

**Parecer: aprovado no escopo de integração, sem achados novos que exijam correção.** Não identifiquei bloqueador nos pontos abaixo. O gate completo `scripts/check.ps1` permanece sob responsabilidade do coordenador; este parecer não declara a suíte completa verde nem encerra os aceites externos.

## Base e limites

Revisão do intervalo `1bb0b78..3a43c37`, com foco nos encontros de A-1, B-1, PDF Inter e UI. Durante a leitura, a main avançou até `2f28b01`: as diferenças commitadas posteriores ao HEAD solicitado são documentação e remoção de uma linha vazia em `tests/test_card_statement_import.py`, sem mudança de comportamento. A pedido do coordenador, acrescentei a revisão dos nove arquivos P3 ainda não commitados, congelados pelo manifesto identificado abaixo. Alterações concorrentes de documentação foram preservadas.

Li o [plano](../superpowers/plans/2026-11-08-pendencias-e-integracao.md), o [ledger](../orquestracao/rodada-2026-11-08.md) e as revisões [A1](2026-11-08-a1-seguranca.md), [B1](2026-11-08-b1-revisao.md), [UI](2026-11-08-ui-revisao.md), [I2b](2026-11-08-i2b-revisao.md) e [backend](2026-11-08-backend-iof-habitos.md). Os achados históricos corrigidos nesses relatórios não são reapresentados como defeitos atuais.

Somente este relatório foi alterado pelo revisor. Sem stage, commit, instalação, Docker, leitura de `.env`, cofre ou banco pessoal e sem rede externa. Reutilizei Python e Playwright instalados; bancos, scripts e perfis temporários ficaram em `X:/dev-tmp/tomorrow-path/rodada-1108/final-review`.

## Conferências de integração

| Fronteira | Evidência conferida | Resultado |
| --- | --- | --- |
| Migrações PDF/IA | `app/db.py:54–55` mantém PDF em 45 e IA em 46. Probe criou banco sintético até 45 com sentinelas nos dois campos `card_statement_*`, atualizou até 46 e repetiu `init_db`. | Metadados preservados; IA desligada, revisão 1; integridade e referências válidas; segunda inicialização sem mudança. `.bak-v45` permanece na versão 45, com a sentinela e sem tabelas IA. |
| Backup antes da primeira escrita | A rota `app/routers/imports.py:170` abre `write_tx` e passa o caminho configurado. Em `batches.py:758–779`, ausência/falha da cópia recusa antes dos hooks; `card_statement.before_commit` e Pluggy vêm depois. | Probe instrumentado confirmou `total_changes == 0` ao criar backup e ao entrar no hook. A cópia na versão 46 conserva o estado anterior e os campos PDF. Falha de disco e caminho omitido retornam 503 sem chamar o hook ou mudar o banco. |
| Rollback após hook | Probe fez o hook escrever e falhar dentro do `write_tx`; comparou o dump integral antes/depois. Também executei o teste real de falha de linha após criação da fatura. | Dump integral idêntico após a recusa; teste real passou. O hook do probe é uma fronteira instrumentada com metadado sintético, não uma alegação de suporte a carga histórica de PDF: o serviço continua recusando histórico fora de CSV/XLSX. |
| Concorrência A1 | O lock criado em `app/main.py:115` é compartilhado pelo send e por PATCH, PUT/DELETE de chave e importação de `.env` (`ai_settings.py:22,58,74,82,90`). A leitura de chave/configuração e o consumo da confirmação ocorrem dentro dessa proteção. | Os quatro testes de envio admitido versus exclusão, desligamento, rotação e troca de modelo passaram no código integrado. A mutação aguarda o envio admitido; a confirmação seguinte segue o estado atualizado. |
| Consentimento/hash | Backend recalcula payload/hash com modelo e revisão, verifica e consome a prévia. Frontend usa amostra/modelo/revisão como identidade, retira o aceite quando obsoleta e pede outra prévia após falha de envio. | Três testes de vínculo entre amostra/ajustes e prévia passaram. Leitura do fluxo não encontrou envio automático ou salvamento automático. |
| StrictMode e resposta tardia IA | `IaSugestao.tsx:92` rearma `alive` no setup e o desarma no cleanup; após o send, sucesso/erro conferem a guarda antes de aplicar resposta. A folha de cada abertura tem refs próprias. | A correção de I2b permanece integrada. Conferência por código; não executei novo teste React de montagem/desmontagem. |
| Revisão antes de salvar | `Mapeamento/index.tsx:75–80,113–125` aplica a sugestão como rascunho, desmarca `reviewed` a cada nova sugestão e exige revisão antes do POST do perfil `origin=ia`. `applySuggestion` valida os formatos conhecidos. | Caminhos de envio e salvamento continuam separados; a sugestão não grava lançamentos. |
| Prazo opcional | `FormInput` mantém `optional=false` por padrão e só suprime o erro local para texto vazio quando explicitamente opcional. `GoalForm.tsx:251` passa `optional`; prazo preenchido continua validado e o corpo usa `null` quando vazio. | Não encontrei afrouxamento dos outros campos de data nem mudança na regra semanal da decisão 45. O complemento P3 abaixo inclui conferência adicional do componente e das capturas. |
| Folhas ocupadas e sessões | Sheets de Dinheiro e Metas e `HabitDialog` usam `closedby="none"` durante gravação, junto do `onCancel`. GoalForm confere sessão antes de aplicar a área e fechar; as folhas de Progresso/Salas preservam as guardas da revisão UI. | Probe Chromium confirmou que Esc duplo mantém o diálogo ocupado aberto; remover `closedby` restaura o fechamento por Esc. Leitura das guardas de sessão, sem repetir os E2E amplos. |

## Correção X7 em `3a43c37`

**Aceita.** `frontend/e2e/dinheiro.spec.ts:679–691` mede `getBoundingClientRect()` somado a `window.scrollX/scrollY`, conservando largura e altura. Continua comparando por igualdade exata os três controles: Categoria, Marcar como revisado e Sugerir categoria. Não houve tolerância maior, remoção de eixo/dimensão ou comparação apenas relativa entre os controles.

Probe Chromium sem servidor ou recursos externos reproduziu uma fila abaixo da dobra com a mesma função de medição: o clique rolou a janela em **872 px**, alterando as caixas de viewport enquanto as caixas de página ficaram idênticas. Acrescentar **1 px** ao espaço anterior à fila mudou a geometria de página; aumentar **1 px** na largura do botão também foi detectado. Portanto a correção elimina a influência da rolagem sem esconder essas mudanças reais de layout. Na casca atual, a rolagem vertical interna encontrada pertence à navegação lateral; a fila está no fluxo da página.

Limite: este probe verifica o método geométrico, não substitui executar X7 contra a aplicação. O teste ainda mede o estado final da sugestão, como antes; não é medição de todos os frames intermediários.

## Verificação independente executada

```powershell
$env:PYTHONDONTWRITEBYTECODE='1'
$env:TEMP='X:/dev-tmp/tomorrow-path/rodada-1108/final-review'
$env:TMP=$env:TEMP
.venv/Scripts/python.exe -m pytest tests/test_ai_api.py tests/test_card_statement_import.py -k 'test_ai_mutation_waits_for_admitted_send or test_preview_binds_sample_and_settings or test_full_rollback_if_a_row_fails_after_invoice_creation' -q --tb=short -o addopts='' -p no:cacheprovider --basetemp=X:/dev-tmp/tomorrow-path/rodada-1108/final-review/pytest
```

Resultado observado: **8 passed, 357 deselected in 10.28s**, exit 0. A seleção reutiliza os fixtures de cofre em memória, `.env` sintético e bloqueio de rede externa; não soma nem reapresenta as suítes anteriores como novas execuções.

Probes próprios executados por Python e Node, ambos exit 0:

```text
MIGRATION 45->46: metadata retained; disabled default; integrity/fk ok; backup-v45 retained; rerun idempotent
BACKUP hook_rollback: events=['backup', 'hook']; full database unchanged after refusal
BACKUP backup_failure: events=['backup']; full database unchanged after refusal
BACKUP missing_path: events=[]; full database unchanged after refusal
X7: viewport changes with scrollY=872; exact page boxes preserved; real +1px vertical shift and width change detected
CLOSEDBY: busy survives double Esc; default closes on Esc
```

## Pendências e alcance do parecer

Não surgiram achados novos com prioridade/reprodução a encaminhar. Permanecem o gate integrado do coordenador, a execução X7 na aplicação e os limites já explicitados nas revisões especializadas: G16 com modelo/payload finais antes de ativar IA, contas/chaves/pareamento reais, aceite de uso e verificação do desktop empacotado. Os P3 de Agenda, Prazo e offset foram reavaliados no complemento abaixo; não ficam pendentes por causa da versão anterior da revisão UI.

Os probes de migração/backup e geometria foram isolados e proporcionais ao risco de merge. Não refiz as baterias completas, avaliação remota, smoke desktop ou auditoria ampla de todos os arquivos do intervalo. Nenhum recurso Docker foi criado ou reutilizado. A remoção da raiz própria `X:/dev-tmp/tomorrow-path/rodada-1108/final-review` foi recusada antes da execução com `blocked by policy`; limpeza encaminhada ao coordenador. Os testes e browsers próprios terminaram; a pasta contém somente scripts, bancos sintéticos e temporários dos probes. Recursos preexistentes e evidências de outros workers foram preservados.

## Complemento P3 congelado — aprovado

Recebi o congelamento pelo coordenador em `msg_608333161241` e conferi os nove SHA-256 do working copy contra `X:/dev-tmp/tomorrow-path/rodada-1108/ui-p3/freeze-manifest.txt`: todos correspondem. Backend permaneceu igual a `2f28b01`. Li também o [relatório do autor](2026-11-08-ui-p3.md).

- **Prazo/FormInput:** `readOnly={busy}` conserva o foco sem liberar edição; o blur não emite mudança nesse estado. A dica cede lugar ao erro e `aria-describedby` aponta para o conteúdo existente. Erro recebido do formulário não duplica seu alerta; erro detectado no blur continua anunciado. O ícone usa o padrão dos campos vizinhos, sem alterar o parser nem o valor enviado. Conferi também a Fatura: o formulário foca o primeiro erro e mantém seu uso anterior de `disabled`.
- **Reserva de espaço:** o grid mede uma cópia invisível do erro de formato com recuo do ícone, em vez de reservar três linhas fixas. Probe próprio com o componente real, `Kit.css`, sprite real, React em modo development/StrictMode e Chromium a 390 px confirmou igualdade exata da caixa do botão seguinte antes/depois do erro de blur. Confirmou também vazio opcional, data inválida com ícone e associação acessível, correção da data e foco/valor preservados em leitura apenas. Os hashes do componente/CSS usados no probe são os mesmos do congelamento.
- **Ano:** Agenda saiu do seletor, do tipo `Layer` e do ramo de `dayLevel`; as outras camadas mantêm o cálculo anterior. A validação contra `LAYERS` faz uma URL antiga `camada=agenda` cair em Gastos, sem referenciar legenda inexistente. O E2E agora exige exatamente as quatro camadas disponíveis.
- **Tarefas:** `offset` deixa de contar como filtro. O vazio de página exige simultaneamente itens vazios, offset positivo e total positivo; a ação retira só o offset e preserva os filtros. Total zero continua distinguindo vazio geral de vazio filtrado. O E2E novo confere retorno de foco e preservação de `state=aberta`.

Evidência do autor conferida, separada das execuções próprias: `vitest.log` registra **104 testes em seis arquivos**; `build.log` registra build concluído com aviso de tamanho de chunk. `e2e-run1.log` registra **188 passaram e quatro falharam**; os quatro são os scripts extras de captura de Fatura, cuja montagem foi corrigida sem mudar produto. `e2e-capturas.log` registra a reexecução dessas capturas com **4 passaram em 9,1 s**, incluindo medidas iguais dos slots com e sem erro. Os casos novos de Prazo e offset e o caso de camadas aparecem aprovados para desktop/celular; Fatura e Inter PDF também integram os 188. Typecheck e lint foram informados verdes pelo autor/coordenador; não os repeti.

Inspecionei sete capturas finais: erros de Metas em Dia/1440 e Noite/390, Prazo gravando em Noite/390, Fatura sem/com erro em Noite/390, Ano › Dias em Noite/390 e vazio de página em Dia/1440. O Prazo usa o mesmo ícone/estilo dos erros vizinhos e mantém uma só mensagem; Agenda não aparece no seletor; o vazio oferece a ação correta. As imagens de página inteira com elementos fixos não demonstram, sozinhas, a posição desses elementos em todos os estados de rolagem; não atribuí defeito novo apenas a essa composição de captura.

Identificação durável do complemento aprovado:

```text
f292b70ddd70de952670fdd013f30b803b339c2fa93681cd15c89dd330aa92c9 frontend/e2e/ano.spec.ts
62c1aafd12ca2044faf909f25c10fd5cd1a31ab5b64e3eeeef48e68b87765731 frontend/e2e/metas.spec.ts
b379bdda0697a3f27507e3092f848bbf26223184275951f101dba2be58d6f5fc frontend/e2e/tasks.spec.ts
1394f5b4214076f52330dd9a757a4e54df37b3abe37a75b10193ef2669d52c88 frontend/src/components/FormInput/FormInput.css
b774ba1f7e8b65ce39b6c304ae646651697d36b3119fe5bf241afafcbcbb0959 frontend/src/components/FormInput/index.tsx
fa9149f408d08c26d9ad7337502238c4c5fd7bf1b0023c7ae767c68355b4f93e frontend/src/views/Ano/Dias.tsx
a73a0f194207a8e2d78c9e9bab515a1c32d69e4cb5d8074856303d9d73d15618 frontend/src/views/Ano/model.ts
36bd6fdab0a1bb53aad318476ac3ab260349b8627869ae82527ca47fbdb506b9 frontend/src/views/Metas/GoalForm.tsx
cf65e86c47945b19a02e74c78f6b808a166c14e5f742cbc3edee991567920f93 frontend/src/views/Tempo/Tarefas/index.tsx
```
