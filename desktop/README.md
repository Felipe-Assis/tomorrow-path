# TomorrowPath desktop (Electron)

## Instalar no Windows

Execute **TomorrowPath Setup 0.4.0.exe**. Na tela **Escolha os aplicativos**, marque o que quer instalar: o TomorrowPath, uma sala sozinha ou qualquer combinação. Na primeira instalação, TomorrowPath, Reading Room e Gaming Room já vêm marcados; desmarque o que não quiser. Cada aplicativo ganha seu próprio atalho no menu Iniciar. Para acrescentar outra sala, execute o instalador novamente: os aplicativos que você já tem aparecem marcados como **(instalado)** e são atualizados. Os dados de cada aplicativo ficam em `%LOCALAPPDATA%`, fora da pasta do programa, e não mudam de lugar.

O instalador lista as salas fixadas em [rooms.lock.json](rooms.lock.json) na hora do build. Se faltar no instalador uma sala que você já tem, ele se encerra sem alterar nada, porque a atualização a removeria. O instalador 0.2.0 não tem essa proteção: não o execute por cima de uma instalação com Watch, Social, Content ou Finance.

Para instalar sem a janela, use `/S` e liste os aplicativos em `/PRODUCTS`. No PowerShell, mantenha as aspas:

```powershell
$p = Start-Process "./TomorrowPath Setup 0.4.0.exe" '/S', '/PRODUCTS=hub,watch' -Wait -PassThru
$p.ExitCode
```

`Start-Process -Wait` espera a instalação terminar. Com `&`, o PowerShell segue sem esperar e não mostra o código de saída.

Os nomes são `hub`, `reading`, `gaming`, `watch`, `social`, `content` e `finance`. `all` instala tudo o que o instalador traz. `rooms` (Reading e Gaming) e `full` (TomorrowPath, Reading e Gaming) valem o mesmo que na 0.2.0. Sem `/PRODUCTS`, a atualização mantém os aplicativos instalados. Escreva a opção com `=` e sem espaços.

| Código | Significado |
|---|---|
| 0 | Instalação concluída |
| 1 | Falha ao instalar um aplicativo |
| 2 | Opção `/PRODUCTS` malformada, nome desconhecido ou ausente do instalador (nada muda), ou versão anterior que não pôde ser removida |
| 3 | Falta no instalador um aplicativo já instalado (nada muda) |

Se a instalação falhar no meio, execute o instalador de novo: ele mantém os aplicativos que você já tinha, e os novos precisam ser escolhidos outra vez. A exceção é uma falha antes de copiar o TomorrowPath numa pasta escolhida por você: nesse caso, repita com `/D=<pasta>` no fim do comando ou marque também os que já tinha.

No primeiro acesso ao **Reading Room** ou ao **Gaming Room**, escolha **Criar acervo vazio** ou **Importar acervo existente**. Para importar, feche o serviço de origem e escolha o seu `app.db`. A cópia inclui a pasta `cache` ao lado do banco e, para jogos, também a pasta `backups`. Quem usa pastas personalizadas deve conferir onde estão seus arquivos auxiliares antes de copiar. A sala instala seus dados em `%LOCALAPPDATA%\ReadingRoom\data` ou `%LOCALAPPDATA%\GamingRoom\data`. No Reading Room, selecione a biblioteca Calibre correspondente ao acervo em Ajustes. Os livros, jogos e ROMs continuam nas pastas de origem.

**Watch, Social e Content** abrem diretamente. Cada sala cuida da própria base local e oferece sua própria recuperação. O **Finance** abre dados de demonstração. A instalação preserva a gestão de dinheiro do TomorrowPath.

No TomorrowPath, abra **Salas** ou use uma sala fixada em **Hoje**. O aplicativo mostra o que está instalado antes de verificar quais salas já estão abertas. **Abrir** inicia uma sala instalada mesmo quando ela está fechada. Ver os cartões deixa os serviços parados. Para acrescentar uma sala de **Fora desta instalação**, volte ao instalador e marque o componente. Uma sala avulsa já aberta também aparece quando o hub reconhece o serviço local. Pelo navegador, abra a sala antes de usar o atalho.

O atalho no menu Iniciar traz a janela aberta para a frente. No menu da bandeja, **Continuar rastreando jogos ao fechar a janela** mantém o serviço de jogos ativo. Ao fechar a janela de livros durante uma aquisição, o serviço continua até ela terminar. Use **Sair** na bandeja para encerrar a família.

## Usar sem instalar (desenvolvimento)

```powershell
cd desktop
npm ci
node node_modules/electron/install.js   # baixa o binário se o npm ci não baixou
npm start
```

Usa o `.venv` da raiz. Se o app já estiver rodando na 8792, a janela reaproveita esse backend e
não o derruba ao sair.

## Gerar o instalador

```powershell
cd desktop
npm ci
npm run dist
```

O build usa Git, Node, Python, uv e os clones irmãos das salas. Entram no instalador o TomorrowPath e as salas de [rooms.lock.json](rooms.lock.json). A configuração atual inclui as seis salas. O build exige Reading e Gaming. Para distribuir uma seleção menor, retire do arquivo só as entradas opcionais que deseja omitir. Para atualizar uma sala, confira o nome do repositório em `repository` e fixe o SHA completo em `commit`. A pessoa que instala escolhe os componentes. Para clones em outras pastas, use `./build.ps1 -ReadingRepo <caminho> -GamingRepo <caminho>`. A saída fica em `X:\releases\TomorrowPath\<versão>-<commit>\`. O arquivo `release.json` identifica as revisões e o SHA-256 do instalador, e `win-unpacked` contém a versão portátil completa. O pacote usa uma cópia do Electron e inicia o Python de cada produto sob demanda.

A casca Electron (`desktop/`) sai do commit em `HEAD`, não dos arquivos alterados no checkout. Faça o commit de `desktop/` antes de gerar: uma mudança só no working tree fica de fora do `app.asar`, mesmo que o script de build já seja o novo.

Para abrir a versão portátil em uma sala específica, execute `TomorrowPath.exe --product=reading` ou `TomorrowPath.exe --product=gaming`. Mantenha o executável junto à pasta `resources` e aos demais arquivos da distribuição. O instalador por usuário é distribuído localmente sem assinatura.

### Salas só no portátil

```powershell
python desktop/build_family.py --output <pasta-nova> --portable-room watch=<sha-completo> --portable-room finance=<sha-completo>
```

Cada sala vem do commit indicado no clone vizinho (`../watch-room`, por exemplo) e fica só em `win-unpacked`. O exemplo exige uma seleção sem Watch ou Finance em `rooms.lock.json`. Com as seis salas já incluídas, omita `--portable-room`. O build recusa entradas repetidas. O `release.json` registra em `products` o que o instalador oferece e em `portableRooms` o que só o portátil tem. Nos dois casos, Watch, Social, Content e Finance levam o commit, o tamanho e um SHA-256 de cada sala, calculado sobre os caminhos e o conteúdo dos arquivos. O inspetor recalcula esse valor e confere os três arquivos sem os quais a sala some da bandeja (`app/run.py`, `python/python.exe` e `app/frontend/dist/index.html`). O build para logo no início se o launcher do `HEAD` ainda não abre salas no portátil.

O portátil com alguma dessas quatro salas, fixada ou só portátil, traz `resources/portable-shell.txt` e, por causa dele, tem perfil e instância próprios. Existem então dois perfis da casca:

| Casca | Perfil (janelas, preferências da bandeja, cache) |
|---|---|
| Instalada, ou portátil sem salas | `%APPDATA%\tomorrowpath-desktop` |
| Portátil com salas | `%APPDATA%\tomorrowpath-desktop-portable` |

Com perfis separados, `TomorrowPath.exe --product=watch` abre a sala pelo portátil mesmo com o TomorrowPath instalado na bandeja, e os atalhos do menu Iniciar continuam abrindo a instalação. Cada casca mostra o próprio ícone na bandeja; o do portátil diz "(portátil)". Os dados dos produtos não mudam de lugar: ficam em `%LOCALAPPDATA%\<Produto>` e são os mesmos nas duas cascas. Por isso um produto roda em uma casca por vez; a segunda avisa que a porta está em uso. `--user-data-dir=<pasta>` continua valendo e tem precedência sobre o perfil do portátil.

## Teste de fumaça

Confira primeiro o pacote com 7-Zip. O inspetor confere o SHA-256 do instalador, as revisões das salas no `rooms.lock.json` do commit da versão e compara a casca e os aplicativos com o portátil, sem abrir nada. Ele precisa desse commit no repositório local.

```powershell
python desktop/tests/inspect-installer.py "<release>" --temp-root X:/dev-tmp/tomorrow-path/inspecao
```

**Para abrir os executáveis, prepare um Windows descartável, sem rede externa nem acesso aos recursos do computador anfitrião.** Leve os arquivos e as dependências de desenvolvimento do frontend antes de desligar a rede. Reserve uma unidade X: dentro desse ambiente. A opção `--isolated-host` confirma essa preparação. Ela não cria o isolamento. Os perfis de teste separam os bancos e as janelas, mas o aplicativo também usa recursos do Windows, como atalhos globais e o cofre de credenciais.

Execute os comandos da raiz do repositório. Deixe livres as portas 8788, 8790 a 8796. O teste encerra os processos que iniciou, confere a liberação das portas e identifica os serviços esperados. Sem `--products`, abre TomorrowPath, Reading e Gaming.

```powershell
$exe = "<release>/win-unpacked/TomorrowPath.exe"
python desktop/tests/family-smoke.py $exe --isolated-host --temp-root X:/dev-tmp/tomorrow-path/abertura `
  --products hub reading gaming watch social content finance --side-by-side watch
```

- `--products` seleciona os componentes disponíveis. Cada produto abre com perfil e base de teste.
- `--side-by-side watch` testa o portátil ao lado de uma instância que representa a instalação. A prova verifica os perfis de cada executável antes de abrir a sala sem passar `--user-data-dir`. Exige o marcador do portátil. Também aceita Social, Content ou Finance em minúsculas.
- `--installed-shell <exe>` escolhe o executável de outra versão para representar a instalação. Sem essa opção, o teste usa o próprio executável com o perfil padrão sintético.
- `--lifecycle` testa fechamento e reabertura no hub, Reading e Gaming. `--check-picker` testa a escolha de pasta de Reading e `--conflict` simula a porta de Reading em uso.

No mesmo ambiente descartável, compare o hub sozinho, cada uma das duas salas originais, as três aplicações juntas e a família completa.

```powershell
node desktop/tests/measure-family.cjs $exe hub reading gaming suite full-suite `
  --isolated-host --temp-root X:/dev-tmp/tomorrow-path/medicao
```

Cada modo roda três vezes. `firstWindowMs` mede a chegada à primeira tela. Nos modos conjuntos, `allWindowsMs` inclui a abertura das salas pelos atalhos. Antes do primeiro clique, a prova exige todas as salas fechadas e só as portas do hub ativas. `privateMiB` é uma amostra da memória privada da árvore de processos. A segunda amostra, `afterClosingGaming`, exige que Jogos tenha encerrado e os demais serviços continuem ativos. Os identificadores em `guardPids` ajudam a conferir quais serviços participaram.

Para verificar atalhos, registro, atualização e desinstalação, use uma conta nova nesse Windows descartável. O ensaio altera a instalação dessa conta.

```powershell
./desktop/tests/installer-acceptance.ps1 -DisposableProfile -Installer "<instalador 0.4.0>" -LegacyInstaller "<instalador 0.1.0>"
```

Se o instalador não trouxer as quatro salas novas, informe as que ele traz em `-ExtraRooms` (por exemplo, `-ExtraRooms watch,finance`, ou `-ExtraRooms @()` se não trouxer nenhuma).

Para testar só a seleção, sem instalar nada no Windows, rode `installer_components.py` com o `makensis.exe` e a pasta de plugins Unicode do cache do electron-builder. Ele usa pacotes sintéticos, pasta e menu Iniciar temporários no X:. `--interactive` clica na página real em um desktop invisível.

## O que o app faz

- Fechar a janela do TomorrowPath mantém o hub na bandeja. **Sair** encerra os serviços iniciados pelo aplicativo e libera suas portas. O aplicativo abre quando você usa um atalho.
- **Ctrl+Alt+T** abre a captura rápida de tarefa (vai para hoje, no fuso de São Paulo; até 500 caracteres).
  Enter envia uma vez só (o campo fica só leitura até a resposta), mostra "Tarefa guardada." e fecha; Esc
  fecha e descarta; perder o foco só esconde a janela e o texto volta ao reabrir. Se a resposta se perder,
  repetir o mesmo texto reenvia o pedido original (mesmo `client_id`, sem duplicar); mudar o texto vira uma
  tarefa nova e a janela avisa que a primeira pode ter sido guardada.
- Testes da captura: `npm test` em `desktop/`, ou `node --test desktop/tests/*.test.js` na raiz do repositório
  (`node --test desktop/tests`, sem o glob, não funciona no Node 22).
- Avisos do Windows: evento que começa em até 10 minutos e fatura que vence hoje.
- Dados em `%LOCALAPPDATA%\TomorrowPath` (banco e `logs\backend.log`). Desinstalar não apaga.

Atualizar = gerar e rodar o instalador novo por cima.
