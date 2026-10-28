# Revisão de código V-10 — não aprovado

Data: 28/10/2026. Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-10-gadgetbridge`.
Base: `81b1dec`; HEAD: `6161a77000c58c601741fe6390bf61b88e03d3ac`.
Escopo: `git diff 81b1dec..HEAD`, sem atribuir ao WP as mudanças dos merges de main.

**Parecer: não aprovado. Critical: 0. Important: 4. Minor: 3.**

## Important

### I1 — A validação aceita UNC com separadores misturados

- Local: `app/services/time/sleep_import.py:50`; acesso ao disco em `app/services/time/sleep_import.py:135`.
- Cenário: salvar `/\review-invalid.example/share` ou `\/review-invalid.example/share` como pasta. No Windows, `Path` reconhece esses caminhos como UNC absolutos, mas o teste de prefixo só rejeita duas barras iguais. `valid_folder` aceitou ambas as strings na reprodução, sem acessar a rede.
- Efeito: o próximo job ou “Ler agora” faz `stat` em um destino de rede, contrariando a restrição explícita do GC §6 e a intenção da própria função; pode iniciar autenticação SMB e expor credenciais NTLM. Não foi feita chamada SMB para demonstrar esse efeito.
- Correção: validar a representação Windows normalizada, rejeitando qualquer drive/âncora UNC, inclusive separadores misturados, antes de qualquer I/O. Manter o aceite de diretórios locais absolutos.
- Regressão: parametrizar os dois prefixos e verificar 422; verificar também que nenhuma operação de disco é chamada para eles.

### I2 — Desfazer uma atualização apaga uma noite de um lote anterior

- Local: `app/services/time/sleep_import.py:193` e `app/services/time/sleep_import.py:226`.
- Cenário: o lote A importa a noite de 21/10; uma exportação posterior estende seu despertar de 06:30 para 07:30 e o lote B faz o upsert. O upsert transfere `import_batch_id` para B; desfazer B executa DELETE, sem restaurar a versão de A.
- Evidência sintética: `batch-ids: 1 2`, `nights-before-undo: 1`, `nights-after-undo: 0`. A segue committed e seu cursor impede a recuperação por reimportação.
- Efeito: desfazer B elimina o dado que A trouxe, contrariando a reversão limitada ao lote de R11 §3.3/§6.4 e do aceite V-10. A autorrevisão do implementador reconhece o cenário, mas não o resolve.
- Correção: preservar e restaurar a versão anterior quando um lote atualiza uma noite existente, ou impedir a substituição se o contrato escolhido for apenas inserir novas noites. Definir também a ordem suportada para desfazer lotes que tocaram a mesma noite.
- Regressão: importar, estender, desfazer o segundo lote e conferir que a noite e suas marcas automáticas voltam ao estado do primeiro.

### I3 — Recuperar o mesmo arquivo mantém a integração em falha

- Local: `app/services/time/sleep_import.py:138`.
- Cenário: importar normalmente, deixar a pasta/arquivo indisponível e restaurar o arquivo sem alterar tamanho e mtime. A indisponibilidade grava `atrasada/unavailable`; a próxima leitura entra no atalho de metadados iguais e só atualiza `last_checked_at`.
- Evidência sintética: `missing: atrasada`, `same-file-restored: atrasada`.
- Efeito: o estado de falha persiste nas leituras seguintes, inclusive em “Ler agora”, até mudar o arquivo ou salvar novamente a configuração. Ajustes não reconhece a recuperação da fonte, embora o arquivo válido esteja de volta.
- Correção: distinguir arquivo já validado de falha de disponibilidade posterior; ao recuperar o acesso, revalidar a cópia ou restaurar o estado de sucesso conhecido, sem transformar arquivo previamente inválido em sucesso.
- Regressão: sucesso → ausência → restauração com tamanho/mtime preservados → sucesso, mantendo noites e contagem de lotes.

### I4 — O filtro incremental permite trocar de aparelho sem escolha

- Local: `app/services/time/sleep_import.py:161` (a seleção automática em 163–164 não é persistida; a leitura em 149 já aplica o cursor).
- Cenário: importar primeiro um arquivo com apenas o aparelho 1, sem escolha explícita. Na exportação seguinte, o mesmo arquivo passa a conter uma sessão mais nova do aparelho 2. Como as sessões antigas do aparelho 1 já foram filtradas pelo cursor, `devices` contém só 2 e ele é aceito automaticamente.
- Evidência sintética: primeira leitura `device_id=None, devices_seen=[1]`; arquivo contendo ambos na segunda leitura `status=ok, device_id=None, devices_seen=[2]`, com a segunda noite importada sem confirmação.
- Efeito: noites de outro aparelho entram no histórico da pessoa sem a seleção exigida quando há mais de um aparelho (R11 §6.4). A tela também oculta o primeiro aparelho na lista disponível.
- Correção: descobrir aparelhos independentemente do cursor de sessões e manter a seleção estável; ao aparecer outro aparelho, não importar suas noites sem escolha. Considerar o cursor da fonte/aparelho quando a escolha muda.
- Regressão: primeira exportação com aparelho único → segunda com dois aparelhos e dados novos apenas do outro → nenhuma importação silenciosa do outro aparelho.

## Minor — 3

### M1 — A leitura não atualiza o registro de sono já aberto na mesma página

- Local: `frontend/src/views/Ajustes/Pulseira/api.ts:19`.
- Cenário: Ajustes › Horários já carregou `['sleep', day]`; “Ler agora” ou desfazer muda a noite. A mutação invalida `settings` e `sleep-today`, mas não `sleep` nem os hábitos. O formulário da noite pode continuar exibindo o estado anterior até um novo refetch.
- Correção: invalidar as chaves de noites e hábitos afetadas, seguindo o padrão das mutações em `Tempo/Sono/index.tsx`. Verificar na mesma montagem da página, sem recarregar.

### M2 — Fonte parada por vários dias continua como leitura concluída

- Local: `app/services/time/sleep_import.py:138`; `frontend/src/views/Ajustes/Pulseira/index.tsx:40`.
- Cenário: depois de um sucesso, o arquivo fica inalterado por mais de três dias porque a pulseira perdeu o pareamento. O atalho mantém `ok`, sem aviso de ausência de noites novas.
- Fonte: R11 §6.5, citado pela linha V-10, prevê “Nenhuma noite nova desde …” após três dias. O relatório declara que não implementou esse aviso.
- Correção: distinguir última verificação de última noite recebida e mostrar o aviso pela idade da última noite; testar com relógio congelado e arquivo inalterado.

### M3 — Desvios ficaram só no relatório do WP

- Local: `frontend/src/views/Ajustes/Pulseira/index.tsx:32` e `app/migrations/pending/gadgetbridge.sql:16`.
- Cenário: textos e composição escolhidos pelo implementador sem o ask previsto no brief, e configuração em `band_import_state` em vez de `settings` como R11 §6.4. O relatório admite ambos, mas o diff não inclui ADR/item de decisão em `06`, exigido pelo plano 05, princípio 11.
- Correção: o coordenador deve registrar a decisão do modelo de configuração e encaminhar a revisão dos textos/composição ao responsável previsto na Task 8 antes do merge. O RED do serviço também é declarado como posterior à implementação; não deve ser tratado como evidência de TDD anterior.

## Evidência e limites

- Lidos: brief V-10, Task 8 e Global Constraints/Review Focus do plano de orquestração, linha V-10 e mapa §1.1 do plano 05, R11 nas seções citadas, product brief F-25/F-63/Fora do escopo, decisões 3/7/26, arquitetura de sono/hábitos/configuração, regras globais, relatório do autor e contrato de revisão.
- Comando: `uv run --no-sync pytest tests/test_gadgetbridge_core.py tests/test_sleep_import.py -q --tb=short -p no:cacheprovider`, com `VIRTUAL_ENV` limpo. Resultado: **24 passed in 50.04s**. Nenhum gate completo ou e2e foi executado nesta revisão.
- I1–I4 reproduzidos por scripts em stdin, usando somente SQLite e arquivos sintéticos em `TemporaryDirectory`; tudo removido ao sair do contexto. I1 verificou apenas a validação lexical, sem tocar o destino de rede.
- O teste existente cobre a ausência da pasta, mas não sua recuperação; cobre dois aparelhos desde a primeira leitura, mas não o aparecimento posterior; cobre desfazer noites distintas, mas não atualização da mesma noite.
- Review Focus 1: caso novo em `ajustes.spec.ts` abre Pulseira pelo sumário e preserva os casos anteriores. Review Focus 5: teste de indisponibilidade preserva noites/data e confere `/api/health`; recuperação descoberta em I3 precisa de teste adicional.
- Review Focus 4: esta base ainda não contém o MCP/snapshot da V-4; o teste não pôde ser executado. A integração posterior deve executar o snapshot e a ausência de sono nas fichas, sem dispensar essa verificação.
- A consulta ao [SleepDetailsParser da tag 0.95.1](https://codeberg.org/Freeyourgadget/Gadgetbridge/raw/tag/0.95.1/app/src/main/java/nodomain/freeyourgadget/gadgetbridge/service/devices/xiaomi/activity/impl/SleepDetailsParser.java) confirmou a gravação dos dois instantes em milissegundos. Não foi usado banco real para validar semântica/unidades das durações. A fixture declara essa limitação.
- Os arquivos modificados estão no escopo autorizado, incluindo auxiliares expressamente permitidos pelo GC; nenhuma dependência foi adicionada. No diff lido, não identifiquei segredo, dado real, log com conteúdo sensível ou rede real nos testes.
- O relatório do autor apresenta gate completo verde e aponta `tmp/check-v10b.log` (arquivo existente); isso é evidência do autor, não execução independente desta revisão.
- `git status --short` vazio antes e após as verificações. Worktree, índice e branches não foram alterados; somente este parecer foi escrito fora da worktree. Docker não foi usado.
