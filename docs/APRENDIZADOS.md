# Aprendizados do TomorrowPath

Consulte antes de alterar o fluxo. Atualize a linha quando a regra ou a prova mudar.

| Sintoma | Causa e prevenção | Regressão |
|---|---|---|
| Um diálogo fecha antes que o teste consiga pressionar Esc | Uma espera fixa no servidor simulado pode terminar antes da interação. Mantenha a resposta pendente, confira o estado ocupado e libere a resposta em `finally`. | [remoção nos Ajustes](../frontend/e2e/ia.spec.ts) |
| O foco some ao abrir a prévia ou escolher outro extrato | O próximo quadro pode chegar antes de o React montar o título. Mova o foco em `useLayoutEffect` quando a etapa mudar e preserve a seleção inicial. | [DriveWealth](../frontend/e2e/drivewealth.spec.ts) |
| O primeiro uso cria dezenas de cópias vazias | Sob reserva de escrita, confira versão zero e esquema vazio. Crie tudo em uma transação. Se houver esquema, mantenha o backup antes de cada etapa, inclusive na versão zero. | [criação e retomada](../tests/test_foundation.py) |
| Duas aberturas repetem uma atualização ou bloqueiam o banco | Ative o WAL com espera limitada e confira a versão após reservar a escrita. Interrompa a cópia se o destino continuar ocupado. | [concorrência e backup](../tests/test_foundation.py) |
| Uma edição atrasada atinge outro registro após desfazer a rotina | O SQLite pode reutilizar o último ID removido. Use `routine_id_allocator` dentro da transação e compartilhe o alocador por lote. | [rotina](../tests/test_routine_import_api.py) e [celular](../tests/test_mobile_sync.py) |
| Duas prévias válidas duplicam o mesmo lançamento | Outra importação mudou a base após a prévia. Confira as sobreposições na confirmação, sem fundir compras distintas já revisadas. | [perfis de importação](../tests/test_import_profiles.py) |
| Livre hoje antecipa pagamentos ou desconta uma parcela duas vezes | Corte saldos, lançamentos e pagamentos pela data consultada. O vencimento vai até o fim do mês. A fatura assume a parcela quando passa a cobri-la. | [dinheiro livre](../tests/test_money_free.py) |
| Uma posição importada muda ao cadastrar câmbio manual | O preço da CoinGecko foi convertido com a taxa da OKX daquele dia. Na reconversão exija essa fonte e data. | [CoinGecko](../tests/test_coingecko.py) |
| A ficha mensal quebra ou o MCP carrega o cofre | A semana também devolve os minutos cobertos. Consuma só os fatos na ficha e mantenha cálculos locais fora dos módulos de integração. | [fichas](../tests/mcp/test_review_regressions.py) e [isolamento](../tests/mcp/test_isolation.py) |
| Uma resposta lenta faz a meta voltar no tempo | A ordem de chegada varia. Reserve a atualização por sala, leitor e ano antes do HTTP e confira a reserva na gravação. | [progresso das salas](../tests/test_room_progress.py) |
| A Semana desconta trabalho já planejado ou subestima o excesso | Desconte das metas o tempo já coberto pelas tarefas. Use o saldo com sinal para calcular quanto falta e limite a zero só a disponibilidade exibida. | [cálculo](../tests/test_week_core.py) e [mensagem](../frontend/tests/semana.test.ts) |
| O mesmo aviso reaparece à meia-noite | O dia pode virar entre a verificação e o aviso. Use um único instante e preserve a identificação dos eventos ainda futuros. | [lembretes](../desktop/tests/reminders-core.test.js) |
| Desfazer uma reabertura muda o dia de conclusão | Marcar como feita usa a hora atual. No desfazer, envie o instante original com a revisão da alteração e valide a transição. | [tarefas](../tests/test_time_tasks.py) e [tela](../frontend/e2e/tasks.spec.ts) |
| O teste termina enquanto a rota ainda lê a resposta | `route.fetch()` pode devolver a resposta durante o fechamento da página. Se a preferência é fixa no cenário, carregue-a antes de navegar e devolva o JSON no GET simulado. | [paginação de tarefas](../frontend/e2e/tasks.spec.ts) |
| O segundo toque num hábito some ao recarregar | Ignorar toques durante a gravação perde a última intenção. Ordene as escritas locais e acompanhe o último valor por hábito e dia. | [celular](../frontend/e2e/mobile-revisions.spec.ts) |
| A semana diverge do dia após uma mudança de fuso | Recortar eventos já convertidos altera os limites da recorrência. Reutilize os candidatos no fuso de origem e aplique a regra de cada janela antes da conversão. | [São Paulo e Apia](../tests/test_calendar_fit_mcp.py) |
| A carteira repete consultas por posição | Reutilize as partes e os dados do ativo lidos no lote. Só procure preço quando existir quantidade e conserve a ordem que define o câmbio. | [visão da carteira](../tests/test_investments_overview.py) |
