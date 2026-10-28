# Revisão de código — V-8

**Parecer: NÃO APROVADO.** Critical: 0. Important: 2. Minor: 0.

HEAD revisado: `3fc4d8f17c61d9326e4dc2072836967108b35075`. Base: `f5ca9f7dbc95dde73b5d337b677a218cdb204a81`. Um commit próprio no intervalo, sem merges a descontar.

## Important

### I1 — Importar sobre uma posição manual da mesma data soma o saldo duas vezes

**Local:** `core/imports/pdf/drivewealth.py:110` e `app/services/imports/drivewealth.py:126`.

O leitor atribui `situation=livre` a todas as posições. O saldo manual existente usa `situation=''`; a situação faz parte da chave de posição. `apply_batch` remove apenas posições com a chave do próprio lote, portanto preserva a linha manual e insere outra linha para o mesmo ativo e data. A avaliação soma ambas como partes da posição.

**Cenário reproduzido:** importar a fixture, informar via `/api/investments/positions/manual` XAAA em 30/09/2026 com quantidade `3.25000` e valor `683.80`, e reimportar o PDF. Todas as gravações retornaram 200. `GET /api/investments/positions?as_of=2026-09-30&account_id=1` retornou quantidade `6.50000` e valor `1367.60`. A ordem manual antes da primeira importação tem a mesma colisão de fontes. O formulário de reserva da 1.16 também grava a situação vazia, por `balance.put_balance` → `positions.put_manual`.

**Impacto:** patrimônio incorreto sem aviso na transição do saldo manual para o extrato, contrariando o aceite de manter a posição manual como reserva e R12 §8.5 (somar sem contar duas vezes).

**Correção sugerida:** reconciliar explicitamente a posição manual e a foto importada do mesmo par conta/ativo/data, dentro da transação, de forma que só uma represente o saldo. Preservar o histórico de outras datas e situações legítimas. Acrescentar regressão da passagem pelo saldo manual da 1.16 seguida de importação e reimportação, conferindo a posição avaliada, não só a contagem de linhas.

### I2 — Dividendo de ativo sem posição no fim do mês impede toda a importação

**Local:** `core/imports/pdf/drivewealth.py:210`.

O código exige que o símbolo de cada DIV/DIVNRA esteja no dicionário construído exclusivamente a partir de Holdings. Essa dependência não existe no contrato: Holdings é a foto do fim do período, enquanto Activity contém movimentos ocorridos durante o mês.

**Cenário reproduzido:** remover somente a linha de Holdings de XDDD da fixture, preservando seu DIV e DIVNRA. `parse_text` lança `drivewealth_activity_invalid`. Isso representa um ativo vendido integralmente depois de receber o dividendo, ou um pagamento recebido após encerrar a posição. Mesmo que o ativo já exista no banco, a prévia falha antes de consultar o serviço. A divergência do resumo é independente: na fixture original ela já é aceita mediante confirmação, mas aqui o lote nem chega à prévia.

**Impacto:** deixa de importar posições e proventos válidos de todo o mês. Contraria o aceite de que cada DIV se torne rendimento e DIVNRA se ligue ao provento pelo dia/símbolo (R15 §10.5; ADR-11 item 4). Os códigos de venda podem continuar como atividade desconhecida; isso não deveria bloquear os códigos DIV/DIVNRA já suportados.

**Correção sugerida:** resolver a referência dos movimentos pelo símbolo independentemente de haver posição final. Reutilizar ativo existente; para ativo novo, incluir a classificação necessária na prévia sem inventar uma posição. Cobrir DIV/DIVNRA de ativo ausente em Holdings, inclusive quando já cadastrado.

## Evidências e limites

- Lidos brief, Task 9 e Review Focus, linha V-8 e mapa de fontes, R15 §10.2–10.8, R12 §8.2/8.4/8.5/8.7, ADR-11, F-61, decisões 28/29, restrições globais, contrato do revisor e relatório de implementação.
- Executado: `.venv/Scripts/python.exe -B -m pytest tests/test_drivewealth_pdf.py tests/test_drivewealth_api.py -q --tb=short -p no:cacheprovider` → **29 passed in 63.47s**. Esses testes não cobrem os dois cenários acima.
- Reproduções adicionais em processos Python com fixture sintética e banco em `TemporaryDirectory`, removido ao sair. A primeira reprodução de I1 mostrou as duas linhas e depois terminou por importar um nome de função inexistente; foi repetida sem esse erro, com saída 0 e conferência da API de posições descrita acima.
- `git diff --check f5ca9f7..HEAD` sem erros; worktree limpa antes e depois da revisão. Nenhuma alteração de código, índice ou branch.
- Conferidos o log do gate (`check-final.log`, resumo nas linhas 591–606) e os registros RED/GREEN disponíveis. O gate completo não foi reexecutado, conforme o despacho. Revisão visual independente e verificação completa continuam com os responsáveis designados.
- Arquivos alterados correspondem ao brief e às autorizações adicionais registradas no relatório (router/modelos de importação e Ajustes). Não identifiquei segredo ou dado real no diff, chamada real de integração nos testes novos ou persistência do nome original do PDF. Cabeçalhos pessoais são descartados e há teste de resposta/banco/log.
- Review Focus 3 continua pendente para integração com 1.9a, conforme decisão do coordenador registrada no relatório. Não foi contada como novo achado, mas precisa do teste da fonte DriveWealth antes de concluir a integração.
- A confirmação da diferença entre resumo e Holdings foi tratada como decisão explícita registrada no relatório, não como defeito. Conferência do layout com arquivo real permanece com o dono.
- Nenhum Docker, arquivo real, `.env`, banco real ou listagem de variáveis de ambiente foi usado. TodoWrite não está disponível entre as ferramentas desta sessão.
