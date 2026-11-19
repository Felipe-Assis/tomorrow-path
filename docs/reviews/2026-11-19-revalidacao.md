# Revalidação de importação, interface e salas

O [plano da rodada](../superpowers/plans/2026-11-19-revalidacao.md) parte da [auditoria anterior](2026-11-19-integracao.md). As verificações de integração usaram os três aplicativos com bancos sintéticos. A avaliação da OpenAI usou a chave local em memória.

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

## Contrato e pendências das salas

Com os dois servidores ativos, o hub consultou cada um por HTTP no loopback. O Reading Room em 8788 retornou dois livros em andamento e quatro medidas anuais. O Gaming Room em 8790 retornou a biblioteca vazia e cinco medidas anuais. Na repetição após os commits das salas, o bloqueio exclusivo do banco de jogos produziu HTTP 503 com `no-store`; o hub marcou erro e conservou o resumo. Liberar o banco restaurou o estado aberto. Encerrar o processo produziu o estado “Sala fechada”, com o último resumo e sua data. A consulta de leitura continuou aberta.

| Projeto | Corrigido e verificado | Pendência |
|---|---|---|
| Gaming Room | Um banco bloqueado podia deixar o cliente atingir seu timeout e exibir “Sala fechada”. A API agora responde 503, e o hub distingue erro de indisponibilidade do processo. Uma sessão de 30 minutos na virada do ano foi contada uma vez na cópia e repartida em 20 e 10 minutos por ano. Commit `1580e79`. | Índice offline completo e cadastro por foto ou código de barras. Faltam testes com NVDA, zoom nativo, controle físico, contas reais e instalação limpa do Windows. |
| Reading Room | Uma data legada impossível de converter para o fuso derrubava o resumo inteiro. A data afetada passa a ficar desconhecida e os demais livros permanecem disponíveis. Releituras do mesmo livro no mesmo ano contam uma vez por leitor. Commit `f069dc6`. | Importação persistente de clippings e histórico retroativo com fonte confiável. O envio de livros ao Kindle ainda precisa de implementação e de teste no aparelho. |
| TomorrowPath | Produtores, consumidor e cache verificados com os processos reais. Corrigidas as instruções do Fechamento, do histórico, dos links de loopback e da retenção do texto mascarado da IA. | Perfis bancários prontos, PDFs além dos layouts suportados, widget do Windows e bot de mensagens. O uso real de Google, Tailscale, notificações e fontes de investimento exige contas ou dispositivos do dono. |

No Gaming Room, as recomendações usam pontuação local em SQL. No Reading Room, usam dados locais de livros, séries, autores e assuntos. Nenhum dos dois fluxos consome OpenAI. Os arquivos `.env` das salas não precisaram receber a chave.

## Verificações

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
