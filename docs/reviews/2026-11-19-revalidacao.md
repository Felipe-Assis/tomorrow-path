# Revalidação de importação, interface e salas

O [plano da rodada](../superpowers/plans/2026-11-19-revalidacao.md) parte da [auditoria anterior](2026-11-19-integracao.md). As verificações de integração usaram os três aplicativos com bancos sintéticos. A avaliação da OpenAI usou a chave local em memória.

Na continuação, o TomorrowPath passou a proteger o texto da Semana e a permitir desfazer mudanças em tarefas, prazos e hábitos. O Gaming Room ganhou um catálogo offline com 6.123 jogos, e o Reading Room passou a guardar trechos por leitor e edição. As seções da auditoria inicial preservam os resultados anteriores a essas entregas. As verificações da continuação estão no fim deste relatório.

## Importação

| O que foi exercitado | Resultado observado |
|---|---|
| Formato de CSV e XLSX com `gpt-6-luna` | Na avaliação final, 6/6 nos 14 critérios, incluindo leitura local. O leitor recuperou os 18 lançamentos esperados. O sexto layout cobre cartão internacional, moeda original, categoria e parcela. |
| Sinal de cartão | Na primeira tentativa com o novo layout, o modelo inverteu o sentido de compra e estorno. O mascaramento mantinha as palavras soltas e perdia a relação entre elas. Agora envia pistas fechadas como `saida positiva` e `estorno negativo`. As descrições textuais das seis amostras foram mascaradas. |
| Classificação remota experimental | 13/13 categorias corretas nos casos com finalidade clara. Em 5 casos ambíguos, houve 3 abstenções e 2 classificações indevidas. O modelo escolheu Mercado para um caixa conjunto de drogaria e mercado e Outras receitas para um crédito sem finalidade. Foram 16/18 decisões corretas. |
| Sugestão local de categoria | Categorias elegíveis com nomes iguais podiam produzir um ID arbitrário. Uma categoria chamada “não sei” também podia transformar a abstenção em sugestão. O modelo local agora recebe apenas opções que identificam uma categoria. A pessoa ainda pode escolher qualquer categoria válida. |

As 35 chamadas à OpenAI nesta rodada incluem as tentativas de diagnóstico. O [guia de execução](../dev/rodar-e-verificar.md) documenta os dois comandos. São amostras pequenas, escolhidas para exercer casos específicos. A classificação remota de extratos reais continua fora do produto.

## Interface

| Fluxo | Falha e correção |
|---|---|
| Mês › Importação › Histórico | O seletor dizia que seguiria regras, mas a importação usava o nome da planilha. Salvar outra linha também podia fixar o primeiro ID de um nome repetido. Agora a opção inicial preserva a busca por nome e tipo em cada linha. As opções manuais mostram a categoria pai quando existe. |
| Mês › Vencimentos | O cadastro de conta fixa rejeitava `1.600,00`. Agora aceita o mesmo formato de Dinheiro, identifica o campo inválido e move o foco até ele. Na edição, “Pagamento de outubro de 2026” substitui o mês em ISO. |
| Mês › Importação › Lançar à mão | O valor zero recebia um aviso sobre formato numérico. O campo agora informa que o valor deve ser maior que zero. |
| Salas › Usar o leitor principal | Uma falha ao salvar a escolha era ignorada. A tela agora informa a falha e permite repetir. O teste do navegador simula a resposta 503 e repete a troca. |
| Semana e Hoje › Volta | Falhas de rede ao mover ou deixar tarefas de lado apareciam como conflito de edição. Só o HTTP 409 indica conflito agora. Se a resposta do Desfazer se perde, a tela permite conferir em Tarefas e repetir. |

O Opus 5.5 revisou a interface com o guia e o design do projeto. O Playwright exercitou esses fluxos em 1440 e 390 px, incluindo o ciclo de importar, revisar, fechar, reabrir e desfazer. Passaram oito cenários de Mês e Salas e oito de Semana e Volta.

Uma segunda leitura do Opus 5.5 cobriu Hoje, Diário, Semana, Ano, Metas, Ajustes e celular. A revisão do código e dos guias identificou estas pendências de UX:

- **Hábitos no celular.** Um toque em “feito” impede corrigir para “mínimo” na fila. Após a sincronização, a correção é feita no PC. O guia agora explica esse limite. Desfazer no próprio celular requer tratar também a marca que já está a caminho do PC.
- **Texto da Semana.** Trocar de fase ou usar “Salvar texto” persiste o rascunho. Sair pelo menu enquanto se escreve pode perder a edição desde a última gravação. O guia passou a indicar a ação de salvar.
- **Ações reversíveis.** Em Metas, “Tirar o prazo” remove a data imediatamente. A pessoa pode digitar outra data, mas o botão não oferece recuperar a anterior. Na Semana, mover todas as tarefas oferece confirmação do resultado sem ação para desfazer o lote.
- **Pulseira.** Desligar passos e frequência cardíaca e salvar apaga as medidas importadas. A tela avisa sobre esse efeito. Recuperá-las depende de ainda haver histórico no arquivo do Gadgetbridge.

### Correções após a auditoria

- **Semana.** Ao sair com texto por salvar, a pessoa escolhe entre continuar escrevendo e sair. Se a gravação está em curso, o retorno da API respeita o destino escolhido. Na fase Limpar, **Desfazer** usa as revisões devolvidas pelo servidor e restaura a data de cada tarefa. Acima de cem tarefas, a tela informa quantas serão movidas por vez.
- **Metas.** Depois de tirar o prazo, **Desfazer** restaura a data anterior com a revisão da meta. Uma falha de rede permite tentar de novo pelo teclado. Se houver outra edição, a revisão impede sobrescrevê-la.
- **Hábitos.** No mesmo navegador do celular, a marca de hoje pode ser corrigida ou desfeita antes, durante e depois do envio. A operação em voo conserva o identificador mesmo se a resposta se perder. Correções no PC continuam tendo prioridade. Marcas sincronizadas antes desta versão só podem ser corrigidas no PC.
- **Reading Room.** Editar o texto de My Clippings ou abrir outro arquivo invalida a prévia anterior, inclusive uma resposta que chegue atrasada. A correção da prévia está no commit `85f3a85`. A gravação dos trechos é uma ação posterior à prévia.
- **Gaming Room.** Um teste que simulava a leitura de um arquivo desaparecido deixava a simulação ativa durante a limpeza da pasta temporária. No Windows isso derrubava a suíte depois de as asserções passarem. O commit `cc570bc` limitou a simulação à consulta que precisava dela.

Na repetição com três serviços reais e bancos sintéticos, o hub recebeu dois livros em andamento, 261 páginas anuais estimadas e um jogo com dez minutos no ano. Depois que o Gaming Room fechou, o hub preservou o conteúdo e a data do último resumo e continuou atualizando a leitura.

O ensaio móvel usou Chromium a 390 px, service worker, IndexedDB e API reais. Com um hábito sintético, o celular registrou feito, mudou para mínimo, desfez após recarregar e marcou feito novamente. Por fim, enviou uma correção que tinha preparado offline depois que o PC já havia marcado falta. Os cinco envios receberam HTTP 200. No último, o resultado `kept` conservou a falta. Uma consulta independente ao Hoje conferiu o resultado de cada envio. A migração da versão 48 para a 49 também foi verificada com marca e recibo antigos.

## Contrato e pendências identificadas na auditoria inicial

Com os dois servidores ativos, o hub consultou cada um por HTTP no loopback. O Reading Room em 8788 retornou dois livros em andamento e quatro medidas anuais. O Gaming Room em 8790 retornou a biblioteca vazia e cinco medidas anuais. Na repetição após os commits das salas, o bloqueio exclusivo do banco de jogos produziu HTTP 503 com `no-store`; o hub marcou erro e conservou o resumo. Liberar o banco restaurou o estado aberto. Encerrar o processo produziu o estado “Sala fechada”, com o último resumo e sua data. A consulta de leitura continuou aberta.

| Projeto | Corrigido e verificado | Pendência |
|---|---|---|
| Gaming Room | Um banco bloqueado podia deixar o cliente atingir seu timeout e exibir “Sala fechada”. A API agora responde 503, e o hub distingue erro de indisponibilidade do processo. Uma sessão de 30 minutos na virada do ano foi contada uma vez na cópia e repartida em 20 e 10 minutos por ano. Commit `1580e79`. | Índice offline completo e cadastro por foto ou código de barras. Faltam testes com NVDA, zoom nativo, controle físico, contas reais e instalação limpa do Windows. |
| Reading Room | Uma data legada impossível de converter para o fuso derrubava o resumo inteiro. A data afetada passa a ficar desconhecida e os demais livros permanecem disponíveis. Releituras do mesmo livro no mesmo ano contam uma vez por leitor. Commit `f069dc6`. | Importação persistente de clippings e histórico retroativo com fonte confiável. O envio de livros ao Kindle ainda precisa de implementação e de teste no aparelho. |
| TomorrowPath | Produtores, consumidor e cache verificados com os processos reais. Corrigidas as instruções do Fechamento, do histórico, dos links de loopback e da retenção do texto mascarado da IA. | Perfis bancários prontos, PDFs além dos layouts suportados, widget do Windows e bot de mensagens. O uso real de Google, Tailscale, notificações e fontes de investimento exige contas ou dispositivos do dono. |

No Gaming Room, as recomendações usam pontuação local em SQL. No Reading Room, usam dados locais de livros, séries, autores e assuntos. Nenhum dos dois fluxos consome OpenAI. Os arquivos `.env` das salas não precisaram receber a chave.

O plano original do Gaming Room condicionava o índice offline a uma avaliação da busca com IGDB desligado. Quando o usuário incluiu o catálogo na continuação, uma primeira amostra de vinte consultas retornou sugestões para dezessete. Entre as ausências estavam Hollow Knight e Skyrim. A extração exigia um rótulo em inglês e ignorava títulos internacionais com idioma `mul`. Aceitando ambos, o índice passou a conter 6.123 jogos distintos em oito plataformas. Na mesma amostra, as vinte consultas passaram a retornar sugestões. O arquivo SQLite ocupa 628 KiB e passou na verificação de integridade. A amostra mede a presença de sugestões e não estima a cobertura de todo o mercado. No navegador, o cadastro mostrou as duas edições de Bomberman 64 e preservou o identificador da edição escolhida. O catálogo entrou na `main` em `a79f394`. O cadastro por foto ou código de barras permanece reservado para uma versão com câmera ou celular.

No Reading Room, a confirmação grava os trechos escolhidos para um leitor e uma edição. Um vínculo faltante impede a gravação do lote, e reimportar a mesma seleção preserva a contagem. A ficha mostra os trechos do leitor selecionado. Se um trecho ficar na edição errada, é possível confirmar a remoção daquele vínculo e reimportá-lo na edição correta. Os vínculos dos outros leitores e edições são preservados. Para confirmar compatibilidade com o Kindle do dono, falta validar formato e datas com uma amostra do aparelho. O histórico de sessões também depende de uma fonte que relacione cada posição a uma data e a um ciclo de leitura.

## Verificações da auditoria inicial

- **TomorrowPath, backend.** A coleta final encontrou 3.604 testes em 151 arquivos. Os três grupos executados com os arquivos finais passaram (1.202, 1.201 e 1.201), incluindo privacidade, importação e integração. Ruff, formatação, mypy e geração do OpenAPI também passaram.
- **TomorrowPath, frontend e Electron.** O build de produção, a correspondência entre os tipos e o OpenAPI, o lint, os 429 testes do frontend e os 34 testes da aplicação desktop passaram.
- **TomorrowPath, navegador.** A suíte final de desktop passou com 594 aprovações e nove omissões previstas. No celular, o Chromium ficou sem buffer ao carregar o JavaScript no teste de estorno; o caso passou isolado. Na repetição da suíte móvel, 586 passaram, 16 foram omitidos e um falhou: o teste do Last.fm simulava a gravação das credenciais, mas a consulta seguinte sempre devolvia “desconectado”. Corrigida a simulação para manter o estado salvo, o cenário passou três vezes em cada largura. A suíte móvel inteira não foi repetida após o ajuste no teste.
- **Execução do gate.** A primeira execução de `scripts/check.ps1` começou antes de a planilha de teste ganhar centavos e de entrar o sexto layout. O pytest carregou as expectativas antigas e terminou com cinco falhas no avaliador. Por isso as verificações finais foram executadas por etapa, com os arquivos finais. O bloco do gate de uma única execução não ficou verde nesta rodada.
- **Gaming Room.** 228 testes selecionados de backend e 18 cenários Chromium passaram. O worker também conferiu o contrato, os tipos, a formatação, o build e os links dos documentos atuais. A suíte integral de jogos não foi executada.
- **Reading Room.** 950 testes de backend e os 40 cenários Chromium passaram. O teste com acervo pessoal exige ativação explícita e foi omitido. O build passou com aviso de tamanho do pacote JavaScript.
- **Documentação.** Os guias de uso, decisões e contratos foram confrontados com as rotas, os componentes e os testes das áreas acima. Em 689 arquivos Markdown dos três repositórios, foram conferidos 688 destinos relativos de links e imagens e 18 âncoras locais. A contagem exclui exemplos de código e endereços externos. Foram corrigidos uma âncora no guia de ilustrações e dois links de especificações do Reading Room. A revisão de conteúdo se concentrou na documentação vigente.

## Ambiente local

Os testes reutilizaram os ambientes Python e as dependências Node já instalados. As três entregas foram feitas nas branches `main` locais, sem worktree auxiliar. O ensaio HTTP encerrou os três processos próprios e removeu suas bases. Nenhum teste criou recurso Docker. O engine local estava indisponível para inventário.

Uma coleta interrompida ao paginar a lista de testes deixou a pasta vazia `X:/dev-tmp/tomorrow-path/pytest/session-n5b3v34s`. A revisão automática bloqueou sua exclusão com `blocked by policy`. A pasta pertence a esta auditoria do TomorrowPath e pode ser removida na próxima limpeza autorizada. As capturas e amostras de outras rodadas foram preservadas.

## Verificações da continuação

- **TomorrowPath.** O gate completo passou em uma execução iniciada na `main` limpa em `f41773f`. Foram 3.607 testes de backend, 429 testes unitários de frontend, 602 cenários Chromium no desktop e 595 no celular. Os projetos de navegador omitiram, respectivamente, nove e dezesseis casos conforme as condições dos testes. Os 34 testes da aplicação Electron passaram em uma execução separada.
- **Transporte no Windows.** A primeira rodada integral do hub registrou `ERR_NO_BUFFER_SPACE` ao abrir a Semana no celular. O caso passou cinco vezes isolado. Na execução integral seguinte, com um worker de navegador, todas as etapas passaram sem retries. Na medição posterior à falha havia 1.160 conexões em `TIME_WAIT` e 16.384 portas dinâmicas. A causa do erro intermitente permanece indeterminada.
- **Gaming Room.** O gate na `main` integrada passou no backend (3.237 testes), nos testes unitários de interface (2.368), no build e na validação do contrato. Onze testes de desempenho do Python ficam fora do gate normal. A primeira rodada de navegador aprovou 373 de 374 cenários. Falhou ao carregar um módulo na revisão de ROMs. Em uma nova rodada, o problema reapareceu na Biblioteca: o HTML devolveu 200, mas a nova conexão para o arquivo JavaScript falhou antes de qualquer resposta HTTP. O NetLog registrou `-176` em `TCP_CONNECT`. A aplicação servia os arquivos em loopback e o arquivo existia no build.
- **Diagnóstico isolado do Gaming Room.** Na rodada serial, passaram 372 de 374 cenários. Além de Biblioteca, falhou também a revisão de ROMs, desta vez ao buscar outro arquivo JavaScript. O NetLog dessa conexão trouxe o erro nativo do Winsock `10055` no evento `TCP_CONNECT_ATTEMPT` para `127.0.0.1`. Os dois casos passaram isoladamente na mesma porta, com os mesmos arquivos de produção e todas as asserções. Esse diagnóstico localiza o erro de conexão e deixa em aberto qual recurso do Windows se esgotou.
- **Gate do Gaming Room em 19 de novembro.** Na `main` em `a79f394`, o gate percorreu 19 grupos de navegador em série. A lista de resultados coincidiu com as 374 identidades oficiais, uma execução por identidade. Passaram 373. A Triagem em tema claro recebeu o HTML e falhou ao abrir uma conexão TCP para o módulo `useAjustes`, com o erro nativo 10055. O gate terminou com código 1. Entre as três rodadas e as verificações isoladas, todos os 374 cenários passaram ao menos uma vez. O commit documental `bbd71c4` do Gaming Room registra o diagnóstico e os identificadores do build e da lista de testes.
- **Reading Room.** As duas entregas entraram na `main` em `04234ee` e `b56e418`. Passaram 961 testes de backend, 1.196 de frontend e 42 cenários Chromium, além do lint e da compilação. O teste optativo que lê uma biblioteca pessoal ficou desativado.
- **Integração final.** Os três servidores executaram o código de `74a5a00` (TomorrowPath), `b56e418` (Reading Room) e `a79f394` (Gaming Room), com bases sintéticas. Antes, durante e depois da importação e remoção de um trecho, o resumo de leitura manteve os mesmos dois livros em andamento, dois concluídos e 261 páginas estimadas. O texto do trecho ficou fora do resumo. Um jogo escolhido pelo catálogo offline entrou na biblioteca e voltou a aparecer na busca; o hub continuou recebendo o resumo de jogos.
- **Documentação.** A conferência dos 689 arquivos Markdown encontrou 691 destinos relativos e 21 âncoras locais válidas. Os guias das três aplicações e os contratos alterados foram revisados depois das correções.
- **Recuperação no Gaming Room.** Em `5e43cc6` foi corrigido o aviso que atribuía qualquer falha ao carregar uma tela a uma atualização do aplicativo. No build de produção, o Chromium interrompeu uma transferência do módulo de Adicionar jogo. O novo botão **Recarregar a página** recuperou a busca. Passaram o lint dos arquivos alterados, a compilação de tipos, o build, o limite de tamanho do bundle e os 2.368 testes de interface. A verificação integral de 374 cenários descrita acima antecede esta correção.

## Resultado do Gaming Room em 20 de novembro

O commit local `95f6878` corrigiu a configuração de conexões dos testes de navegador. O Chromium abria uma conexão TCP por requisição. Num ensaio controlado, com esse comportamento, houve falha em cinco de cinco rodadas. Com a reutilização das conexões, as cinco passaram. As mudanças ficaram restritas ao ambiente de testes. O worker confirmou o uso de `claude-opus-5-5` nos metadados da sessão.

Após a correção das conexões, o gate integral passou duas vezes seguidas. Cada execução terminou com código zero, com 3.237 testes de backend, 2.368 de frontend e 374 de navegador aprovados.

A investigação também identificou que a Sala movia o foco para **Jogar** mesmo depois de a pessoa escolher outro controle. O Claude Opus 5.5 corrigiu o comportamento no commit local `409a0c8`. Quando os jogos parecidos terminam de carregar, a Sala preserva o foco escolhido. Ao abrir o detalhe sem interação, o foco inicial continua em **Jogar**. Os testes reproduziram a falha com teclado e controle na versão anterior.

Uma execução foi interrompida pela suspensão do Windows. Nas duas execuções integrais seguintes, passaram 3.237 testes de backend, 2.371 de frontend e os 377 cenários de navegador, sem repetição automática nem novos casos omitidos. O guia do usuário e a documentação da Sala foram atualizados. A pasta temporária exclusiva desta correção foi removida.

## Encerramento do ambiente

As mudanças estão nas três branches `main` locais. Após a integração, a branch e o worktree temporários `catalogo-offline` do Gaming Room foram removidos. Cada repositório ficou com um único worktree. Foram removidos bases sintéticas, logs de rede e diretórios de teste desta continuação. A pasta vazia da auditoria inicial indicada em **Ambiente local** continua sob responsabilidade da coordenação do TomorrowPath.

Os ambientes Python e as instalações Node preexistentes foram preservados para uso dos projetos. Os testes desta auditoria rodaram diretamente no Windows. O serviço Docker estava indisponível nas conferências de containers e imagens. A auditoria não criou recursos Docker. Após a limpeza, havia 87,4 GiB livres em C, 603,1 GiB em D, 241,3 GiB em E e 350,2 GiB em X.
