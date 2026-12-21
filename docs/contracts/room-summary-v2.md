# Resumo local de salas v2

Watch, Social e Content publicam o resumo anual após o usuário autorizar a combinação de sala, escopo e ano. O TomorrowPath recebe o código em **Salas > Conectar resumo de outra sala** e consulta apenas o endereço loopback registrado para aquela sala. A leitura é manual, sem cookies encaminhados e com limite de 64 KiB e dois segundos.

| Identidade | Porta | Medidas, na ordem do contrato |
| --- | --- | --- |
| Watch | 8791 | `films`, `episodes`, `measured_minutes`, `estimated_minutes` |
| Social | 8795 | `open_returns`, `completed_returns` |
| Content | 8793 | `published_pieces` |

O produtor responde a `GET /api/hub/summary?year=AAAA&profile=ID`. O envelope `schema_version: 2` inclui sala, perfil, versão, fuso IANA, data UTC até microssegundos, contagem atual e medidas do ano. O [validador](../../core/integrations/room_local_summary.py) verifica também limites, ordem, origem, unidade e qualidade de cada número. Um valor nulo significa desconhecido. Um zero informado continua zero. Uma consulta posterior substitui o total, sem somar duas leituras do mesmo ano.

A resposta do hub à interface contém só datas, proveniência e totais. Ela existe enquanto **Salas** estiver montada e some ao sair da tela ou recarregar a página. Não alimenta metas, relatórios persistentes ou armazenamento offline. Uma pane na rede local ou formato incompatível conserva o último resultado válido mostrado, com a data. Reabrir a sala mantém **Resumo anterior** até uma nova leitura bem-sucedida. Negação, troca de origem ou **Esquecer resumo** limpam a leitura. Limpar a seleção invalida respostas em trânsito. Uma resposta com instante anterior não substitui a leitura atual.

O código representa uma seleção autorizada pela sala. Ele é previsível e o compartilhamento fica disponível a programas locais até a revogação na origem ou o fim daquela sessão. Revogação fica visível no hub na próxima tentativa de leitura. Finance mantém dados e cotações fora deste contrato. Reading e Gaming continuam no [contrato v1](hub-summary-v1.schema.json).

Veja [testes de cliente e isolamento](../../tests/test_room_local_summary.py) e [testes de interface](../../frontend/e2e/salas.spec.ts).
