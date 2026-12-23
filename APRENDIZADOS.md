# Aprendizados do TomorrowPath

2026-12-22 | O computador reiniciou no meio de uma gravação | docs/guia-rooms.html ficou com o tamanho certo e só bytes nulos, e o git status mostrava apenas uma modificação. | Depois de uma queda, rode git fsck e procure bytes nulos nos arquivos modificados antes de retomar ou fazer commit.

2026-12-22 | Texto trocado durante o toque | Uma versão nova podia chegar entre apertar e soltar o botão, e o toque valia para um texto não lido. | Prenda o botão à versão mostrada e peça leitura quando o texto mudar, antes, durante ou depois do toque. Confira [a escrita nas salas](frontend/e2e/escrita-salas.spec.ts).

2026-12-22 | Entender a frase da pessoa | Três rodadas de regras para cortar o dia do título ainda estragavam frases: "pagar diarista sexta" e "estudar prova sexta" têm a mesma forma. | Não altere o texto nem aplique sozinho o que a forma não distingue; ofereça um toque. Confira a [tabela de frases](frontend/tests/capture-phrase.test.ts).

2026-12-22 | App local sem internet | O TanStack Query pausava leituras e gravações do servidor local, e um hábito aparecia feito sem ter sido gravado. | No PC, use networkMode "always". Deixe em "online" o que consulta a internet e guarda a hora da tentativa, como o clima. Veja [query-client](frontend/tests/query-client.test.ts).

2026-12-22 | Inspeção do pacote | O inspetor aprovava um setup com bytes a mais e um app.asar trocado, porque só olhava os pacotes internos. | Confira também o SHA-256 do setup, a casca e as versões fixadas no commit do release. Veja [inspect-installer](desktop/tests/inspect-installer.py).

2026-12-22 | Instalador NSIS e falha no meio | A seleção só era gravada no fim. Uma atualização interrompida perdia as salas na repetição, e gravar a escolha antes fazia a primeira instalação falha contar como pronta. | Durante a extração, guarde só o que já estava instalado, e a nova seleção depois das salas. Teste falha e repetição em [installer_components](desktop/tests/installer_components.py).

2026-12-22 | Anotar na abertura do app | O redirecionamento da raiz trocava o endereço depois que a pessoa já tinha começado a escrever, e a folha tratava isso como saída voluntária. | Separe a navegação do próprio app (REPLACE) da ação da pessoa e segure a resposta que decide o destino em [quick-capture-pending](frontend/e2e/quick-capture-pending.spec.ts).

2026-12-22 | Anotar durante o carregamento | O endereço de destino já aparecia quando a pessoa começou a escrever. A chegada de Semana ou Mês fechava Anotar e apagava a edição. | Compare o endereço da abertura com o da tela que chegou. Confira o foco, o texto e a limpeza da confirmação em [quick-capture-pending](frontend/e2e/quick-capture-pending.spec.ts).

2026-12-22 | Navegação rápida | O redirecionamento sem título desmontava Hoje, mas o caminho registrado ficava igual ao da nova página de Hoje. O foco não voltava ao título. | Cubra a volta antes de o destino carregar, o primeiro Tab e a entrada num campo enquanto a rota carrega em [shell.spec.ts](frontend/e2e/shell.spec.ts).

2026-12-22 | Área de toque da prévia da DriveWealth | O resumo de dividendos só ganhava a altura necessária quando a outra página de investimentos já tinha carregado o CSS. | Abra a importação diretamente em uma aba nova nos dois temas. Use o estilo da própria tela, como em [DriveWealth](frontend/src/views/Dinheiro/Importar/DriveWealth.tsx) e [sua prova no celular](frontend/e2e/drivewealth.spec.ts).

2026-12-21 | Validação dos scripts do instalador | Os ensaios passaram isolados, mas o gate verificou também a organização dos imports e a formatação de desktop/tests. | Antes de rodar o conjunto, confira ruff check e ruff format --check na raiz, usando o pyproject.toml do projeto.

2026-12-21 | Ensaios do pacote no Windows | O .venv iniciou um processo intermediário com PID diferente do Python que registrou a abertura. | Compare o PID do evento de início ao da recusa da mesma execução, conforme desktop/tests/test_family_fixture.py.

2026-12-21 | Prévia OKX | O aviso de valor ausente no CSV aparecia mesmo quando a outra ponta da negociação informava BRL. | Derive avisos dos movimentos montados. Conte as transferências internas à parte e preserve o sinal da taxa, como em tests/test_okx_csv.py.

2026-12-21 | Abertura de salas pelo aplicativo | Uma sala pode estar instalada e parada. Uma avulsa pode sair entre a sondagem e o clique. | Use a lista de instalação para iniciar as locais. Confira a identidade das avulsas numa conexão nova antes de abrir. Veja [a prova do desktop](desktop/tests/standalone-room-health.test.js) e [as transições de foco](frontend/e2e/salas-desktop.spec.ts).

2026-12-21 | Troca de versão com uma aba móvel aberta | Apagar todos os arquivos anteriores impedia a primeira abertura do editor sem rede. Uma resposta antiga também podia voltar depois de uma recusa do PC. | Preserve apenas scripts e estilos com hash do conjunto anterior, retire o retrato de Hoje e ordene gravações e remoções. [Cenários de atualização e recusa](frontend/e2e/mobile-room-entry.spec.ts).

2026-12-21 | Teclado no guia local | Ao abrir um exemplo com Enter, o salto de URL podia mover o foco de novo quando a pessoa já tinha passado ao próximo campo. | Faça a abertura e a mudança de foco na mesma ação. Em [guia-rooms.html](docs/guia-rooms.html), teste Enter, Tab e Voltar, inclusive em 320 px.

2026-12-21 | Fonte do câmbio | A regra de conversão em dólar mencionava PTAX mesmo quando o preço escolhido era manual. | Leia a origem na mesma linha que forneceu a taxa. A prova em `tests/rituals/test_month.py` preserva a revisão do fechamento histórico e `frontend/tests/investimentos.test.ts` separa informe manual e fonte declarada.

2026-12-21 | Consulta de outra sala pelo Hoje | O mesmo remonte que retirava o código ao voltar também reabria salas ocultadas quando o navegador não conseguia persistir preferências. | Preserve as preferências no componente da tela e reinicie só o estado da leitura. A regressão em `frontend/e2e/hoje.spec.ts` simula o erro de armazenamento.

2026-12-21 | Diagnóstico de OFX | Um campo XML de moeda vazio podia gerar apenas um aviso de arquivo incompleto. | Verifique a moeda do extrato e a de cada lançamento, preserve a informação da moeda original e mostre o motivo da recusa sem exibir o conteúdo do arquivo. [Leitor](tests/test_ofx.py) e [prévia e histórico](frontend/e2e/importar-ofx-falha.spec.ts).

2026-12-21 | Prévia e destino de uma importação | Um perfil salvo podia contornar a escolha de moeda do arquivo. Corrigir o mapeamento depois de uma prévia recusada também podia criar outro perfil ou usar a revisão antiga. | Revalide moeda e tipo da conta ao criar e confirmar a prévia. Reaproveite o ID e a revisão retornados ao salvar o perfil, mesmo quando a leitura falhar. [Leitor e serviço](tests/test_import_currency.py) · [Retomada na tela](frontend/e2e/importar-moeda.spec.ts).

2026-12-21 | Transferência entre contas | Uma saída em reais podia quitar uma fatura em dólares só pela coincidência do número de centavos. | Compare as moedas antes de formar pares e também ao confirmar. Para a remessa identificada no extrato, mantenha o débito avulso na moeda de origem. [Pareamento e remessa](tests/test_account_statement_import.py) e [confirmação](tests/test_money_links_api.py).

2026-12-21 | Reenvio de uma prévia descartada | Apagar a última prévia liberava o número para outro lote. Uma leitura antiga podia preencher ou confirmar o novo arquivo. | Reserve lote e trabalho de forma transacional. Em bases com contas na atualização para v53, conserve os IDs antigos, use o sinal negativo nos novos e compare os módulos para a ordem de criação. [Descarte e nova leitura](tests/test_import_discard.py) e [regressões do Pluggy](tests/test_pluggy_regressions.py).

2026-12-21 | Unidade do lançamento | Uma despesa de R$ 40 e outra de US$ 20 apareciam juntas como R$ 60. | Filtre os totais pela moeda da conta, mantenha todas as pendências na revisão e confira separadamente a moeda original da compra. [Contas mistas](tests/test_hub_currency.py) e [mês só em dólar](frontend/e2e/mes-fechamento-moeda.spec.ts).

2026-12-21 | Foco após a consulta | A troca de estrutura ao receber o Ano desmontava o título focado. Em Investimentos, a aba ficava com o texto de carregamento. | Preserve o elemento durante a leitura e confira o título depois da resposta, com e sem carteira. [Cenários de rotas](frontend/e2e/routes.spec.ts).

2026-12-21 | Somas em centavos | Com 2.050 movimentos compensados, o acumulador inteiro do SQLite podia exceder o limite antes de subtrair os estornos. | Preserve a consulta indexada habitual. Se apenas o acumulador transbordar, repita a soma com inteiros de precisão arbitrária e valide a faixa do resultado final. [Regressões de caixa e Livre hoje](tests/test_money_free.py).

2026-12-21 | Vídeo do Content Room no Windows | Um nome de destino já existente e uma troca de pasta durante a confirmação podem invalidar a gravação. | Confira a identidade da pasta de novo ao salvar, grave os blocos em arquivo temporário e crie o nome final sem substituir o que já existe. O comprovante é opcional e só aparece depois da gravação. [Testes da janela e do disco](desktop/tests/content-save.test.js).

2026-12-21 | Primeiro aceite no celular | A outra aba podia continuar no editor se o PC recusasse a conta antes da primeira gravação. | Compartilhe o aviso de recusa mesmo sem uma conta gravada, confira a sessão ao concluir a operação local e teste a retomada antes de o aviso chegar. [Cenários com duas abas](frontend/e2e/escrita-salas.spec.ts).

2026-12-21 | Ensaio de captura | Uma simulação de transporte desatualizada pode deixar uma rota opcional tentar se conectar à rede. | Monte o app de teste sem os roteadores externos e restrinja as conexões do processo aos destinos do ensaio. [Servidor do ensaio](scripts/room_capture_server.py).

2026-12-21 | Resumo local em Salas | Sair e voltar antes que outra tela terminasse de carregar podia recuperar o resumo de uma visita anterior. | Invalide a visita no início da navegação e limpe o conteúdo em `pagehide` antes de o navegador congelar a página. Exercite o roteador com carregamento sob demanda e a ida e volta imediata em [Salas](frontend/e2e/salas.spec.ts) e [rotas](frontend/e2e/routes.spec.ts).

2026-12-21 | Limite de espera da revisão | Somar 300 segundos ao instante 212,2 e depois subtrair o instante produziu uma espera superior a 300 segundos. | Desconte o tempo já gasto de um único orçamento de espera. A leitura e o encerramento do processo usam esse mesmo saldo. [Regressão com relógio controlado](tests/reviews/test_inbox.py).

Consulte também os [aprendizados anteriores](docs/APRENDIZADOS.md).
