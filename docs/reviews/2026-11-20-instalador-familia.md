# Família TomorrowPath no Windows

## Decisões da versão 0.2.0

Um instalador offline atende quatro escolhas. Quem instala só uma sala recebe o atalho e os arquivos daquele aplicativo. Quem já usa uma sala pode executar o instalador de novo para acrescentar a outra ou instalar o conjunto completo. As três aplicações usam uma única cópia do Electron, com um processo Python por produto em uso. Os dados ficam em pastas próprias do perfil Windows.

Os três projetos mantêm seus repositórios. O build extrai os commits indicados em `desktop/rooms.lock.json` e o commit do hub. O manifesto `release.json` registra as dependências resolvidas e o SHA-256 do instalador. Cada sala conserva sua interface web. No desktop, os links de Salas abrem as mesmas interfaces em janelas próprias.

## Pacote gerado

A distribuição está em `X:\releases\TomorrowPath\0.2.0-fcac765\`. A casca usa Electron 45.2.0 e os três ambientes usam Python 3.12.10. O SHA-256 conferido diretamente no executável foi `f8843b8237e18a4444f2101d5e6681b9095bed3f6dca6a3317c9d412e40bf1e9`.

| Produto | Commit empacotado |
|---|---|
| TomorrowPath | `fcac765d5a421d3eb085facc350c220f08d53ead` |
| Reading Room | `7be6217d0fb03b573e3138c1a56fa6fb2761b4e2` |
| Gaming Room | `76d1b3876e7275abfac7e253a3c26ef66ab069da` |

| Conteúdo | Bytes |
|---|---:|
| Instalador offline 0.2.0 | 244.936.281 |
| Instalador anterior do hub 0.1.0 | 172.024.932 |
| Arquivos comuns aos produtos | 376.730.135 |
| Arquivos instaláveis para Reading Room avulso | 459.989.210 |
| Arquivos instaláveis para Gaming Room avulso | 482.028.911 |
| Arquivos instaláveis para as duas salas | 565.287.986 |
| Suíte portátil completa | 696.758.582 |

Os tamanhos instaláveis somam os arquivos do portátil correspondentes à seleção. O espaço alocado pelo NTFS, o desinstalador e os dados criados pelo usuário variam. O download cresceu 72.911.349 bytes em relação à versão que só trazia o hub. A escolha de produtos controla quanto será instalado.

Os três ambientes Python contêm 140.472.694 bytes repetidos com o mesmo caminho relativo e SHA-256. Excluindo `Lib/site-packages` e `Scripts`, o interpretador e a biblioteca padrão representam 90.461.218 bytes, cerca de 13% da suíte completa. São limites superiores para a economia em disco. Decidimos manter ambientes independentes nesta versão. Para reduzir o tamanho em uma próxima revisão, a primeira experiência a medir é compartilhar o interpretador e a biblioteca padrão e conservar as dependências privadas de cada sala.

## Abertura e memória

Três partidas por cenário no mesmo PC, com perfil novo e banco sintético a cada execução. O tempo vai da abertura do processo até o primeiro título visível na interface. Na suíte, inclui abrir as duas salas sucessivamente pelos links do hub e esperar a última tela. A memória privada soma toda a árvore de processos, em MiB, pelo contador `PrivatePageCount` do Windows.

| Cenário | Mediana de abertura | Mediana de memória privada |
|---|---:|---:|
| Hub 0.1.0, referência anterior | 4,792 s | 368 MiB |
| Hub 0.2.0, salas fechadas | 4,681 s | 360 MiB |
| Reading Room avulso | 2,068 s | 331 MiB |
| Gaming Room avulso | 2,945 s | 412 MiB |
| Hub e duas salas abertas | 9,507 s | 811 MiB |
| Após fechar a janela de jogos na suíte | — | 672 MiB |

A última leitura foi feita dois segundos depois de a porta de Gaming ficar livre, com o rastreamento em segundo plano desligado. Nos cenários avulsos, somente a porta do produto aberto respondeu entre os três serviços. O ensaio também abriu Ajustes em cada sala nas modalidades avulsa e completa e verificou o foco no campo inválido da biblioteca.

## Dados e operação

- A importação de acervo faz um backup SQLite sob reserva de escrita. A cópia inclui dados ainda no WAL e só é ativada depois da verificação de integridade e da cópia das pastas auxiliares. Abrir um banco de outra sala ou selecionar um banco com escrita concorrente deixa o destino livre para tentar novamente.
- As portas são 8788 para Reading, 8790 para Gaming e 8792/8794 para TomorrowPath. A casca aguarda a confirmação do processo que ela iniciou. Uma porta ocupada por outra instância oferece a opção de abrir essa instância no navegador.
- O serviço de leitura continua durante uma aquisição. O Gaming Room mantém o rastreamento em segundo plano quando essa opção está marcada. Fechar a família preserva os jogos lançados separadamente.
- Cada biblioteca Calibre atribui seus próprios IDs aos livros. O Reading Room grava o UUID da biblioteca para permitir sua mudança de pasta e recusar que notas, trechos e progresso sejam associados por engano a outro catálogo. Ao importar um acervo antigo, a primeira escolha deve ser a biblioteca original. Ajustes informa qual campo precisa de correção.

No portátil final copiamos os componentes para uma pasta de teste com espaços e aplicamos uma ACL do Windows que negava criação e alteração de arquivos. No Reading Room, um trecho que estava no WAL de 16.512 bytes reapareceu depois de reiniciar e na cópia feita com o importador distribuído. As duas pastas configuradas foram preservadas e os 4.433 arquivos do programa mantiveram seus hashes. No Gaming Room, a busca por Mario devolveu 12 resultados do catálogo offline. O jogo salvo reapareceu após o reinício, com um WAL de 61.832 bytes e todos os 5.342 arquivos do programa inalterados.

## Verificações de instalação no Windows

O teste da página NSIS usou um desktop Win32 isolado. A seleção pelos controles reais passou nos quatro perfis, na reinstalação e ao acrescentar uma sala. A extração com o plugin de produção verificou o conjunto de arquivos, tamanho, CRC, importação de módulos nativos e os destinos, argumentos e ícones dos atalhos. Os testes usaram diretórios com espaços e um menu Iniciar temporário no X:.

No executável final, 15.799 arquivos dos três produtos coincidiram com os arquivos embutidos no instalador. A extração pelo plugin NSIS em desktop isolado passou para Reading Room avulso e para a suíte completa. No portátil, os três títulos de janela corresponderam ao produto, o seletor de pastas funcionou pelo canal nativo e a segunda abertura focou a janela existente. Uma porta reservada por um serviço independente impediu a abertura do Reading sem afetar o hub ou o Gaming. Ao sair, o serviço independente continuou ativo.

A atualização e a desinstalação registradas no Windows exigem uma conta descartável para completar o aceite. Neste PC, Windows Sandbox estava indisponível e não havia VM Windows utilizável. O roteiro executável está em [installer-acceptance.ps1](../../desktop/tests/installer-acceptance.ps1).

## Interface e testes dos repositórios

O ícone do hub usa a porta com o caminho e o sol. Nas salas, o interior da mesma porta mostra lombadas de livros ou os comandos de um controle. Os ícones aparecem no menu, nos atalhos, em Ajustes e nos cartões do hub, inclusive com o acervo vazio. Cada aplicativo conserva sua tipografia e suas cores. A [comparação das três telas](../../assets/brand/familia/comparacao-escuro.png) mostra a aplicação em cor e em cinza.

| Produto | Testes de interface aprovados | Percursos selecionados no navegador |
|---|---:|---|
| TomorrowPath | 429 de unidade e 87 de navegador | Salas e Ajustes › Sobre |
| Reading Room | 1.204 de unidade e 4 de navegador | Configuração da biblioteca e indicação do campo inválido |
| Gaming Room | 2.371 de unidade e 87 de navegador | Navegação da Mesa e da Sala, estado vazio e foco com controle simulado |

Os testes de interface usaram perfis sintéticos, temas claro e escuro, teclado e largura equivalente a zoom de 200%. A suíte completa do backend de leitura passou no commit empacotado, com 966 testes aprovados e um omitido. As tarefas de interface rodaram em `claude-opus-5-5`, e os três workers de empacotamento, execução e dados rodaram em `gpt-6.2-astra`. Os identificadores foram conferidos nos registros das sessões.

A primeira montagem ainda mostrava “Stacks Library” no título da janela de leitura. Corrigimos o título inicial, os títulos por página, o nome público da API e a ajuda do comando. Os 59 testes de título de página, detalhe de livro e leitor passaram na revisão corrigida. O README do Reading Room também passou a usar o nome atual.

A suíte Python completa do TomorrowPath passou com 3.610 testes em 35 minutos e 51 segundos. Os 39 testes Node do desktop passaram. O ensaio com um processo de jogo sintético confirmou que o encerramento do servidor preservou o jogo.

## Ocorrência na validação

Na primeira execução de um teste desktop, o Python importou o backend real do hub e abriu o banco do perfil Windows em uso. A data de modificação do banco coincidiu com o teste. O conteúdo não foi inspecionado e o efeito sobre os registros é desconhecido. O processo encerrou. A correção fixa o pacote Python de teste e fornece ao subprocesso um ambiente explícito com banco, pastas de perfil e cofre de credenciais de teste. Os testes posteriores usaram dados sintéticos.

## Fechamento local

As mudanças foram integradas à `main` de cada projeto. Os três repositórios ficaram com um único checkout da principal. O trabalho utilizou processos nativos do Windows. Nenhum recurso Docker foi criado e o motor do Docker Desktop estava indisponível para inventário. A versão anterior do hub em `X:\releases\TomorrowPath\0.1.0-f0b9f6c` foi preservada para comparação e para o teste de atualização.

Os 705 destinos relativos verificados em 692 documentos Markdown dos três projetos existiam ao encerrar a revisão. O cache compartilhado do uv ficou disponível para os próximos builds. Ao final, havia 75,3 GiB livres no C:, 603,1 GiB no D:, 241,3 GiB no E: e 342,7 GiB no X:.

A revisão automática bloqueou a exclusão dos seguintes resíduos do trabalho de empacotamento. A responsabilidade de limpeza fica com a coordenação local. O instalador a usar termina em `fcac765`.

| Caminho preservado | Conteúdo |
|---|---|
| `X:\releases\TomorrowPath\0.2.0-56e0d22` | Primeira montagem com o título antigo. 941.875.381 bytes. |
| `X:\dev-tmp\tomorrow-path\family-validation-20261120` | Prévia de teste. 965.959.715 bytes. |
| `X:\dev-tmp\tomorrow-path\family-runtime` | Pasta vazia dos testes de execução. |
| `X:\dev-tmp\tomorrow-path\pytest\session-n5b3v34s` | Pasta vazia da rodada de auditoria anterior, com bloqueio de limpeza já registrado. |
