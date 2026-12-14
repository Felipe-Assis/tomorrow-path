# TomorrowPath desktop (Electron)

## Instalar no Windows

Execute **TomorrowPath Setup 0.2.0.exe**. Na tela **Escolha os aplicativos**, selecione **TomorrowPath completo** para instalar os três. Para usar só as salas, escolha **Reading Room**, **Gaming Room** ou **Reading Room e Gaming Room**. Cada aplicativo selecionado ganha seu próprio atalho no menu Iniciar. Para acrescentar outra sala, execute o instalador novamente.

O primeiro acesso a uma sala oferece **Criar acervo vazio** ou **Importar acervo existente**. Para importar, feche o serviço de origem e escolha o seu `app.db`. A cópia inclui a pasta `cache` ao lado do banco e, para jogos, também a pasta `backups`. Quem usa pastas personalizadas deve conferir onde estão seus arquivos auxiliares antes de copiar. A sala instala seus dados em `%LOCALAPPDATA%\ReadingRoom\data` ou `%LOCALAPPDATA%\GamingRoom\data`. No Reading Room, selecione a biblioteca Calibre correspondente ao acervo em Ajustes. Os livros, jogos e ROMs continuam nas pastas de origem.

No TomorrowPath, abra **Salas** e escolha a aplicação. O mesmo atalho no menu Iniciar traz a janela aberta para a frente. No menu da bandeja, **Continuar rastreando jogos ao fechar a janela** mantém o serviço de jogos ativo. Ao fechar a janela de livros durante uma aquisição, o serviço continua até ela terminar. Use **Sair** na bandeja para encerrar a família.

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

O build usa Git, Node, Python, uv e os clones irmãos de `reading-room` e `gaming-room`. As revisões das salas estão em [rooms.lock.json](rooms.lock.json). Para clones em outras pastas, use `./build.ps1 -ReadingRepo <caminho> -GamingRepo <caminho>`. A saída fica em `X:\releases\TomorrowPath\<versão>-<commit>\`. O arquivo `release.json` identifica as revisões e o SHA-256 do instalador, e `win-unpacked` contém a versão portátil completa. O pacote usa uma cópia do Electron e inicia o Python de cada produto sob demanda.

A casca Electron (`desktop/`) sai do commit em `HEAD`, não dos arquivos alterados no checkout. Faça o commit de `desktop/` antes de gerar: uma mudança só no working tree fica de fora do `app.asar`, mesmo que o script de build já seja o novo.

Para abrir a versão portátil em uma sala específica, execute `TomorrowPath.exe --product=reading` ou `TomorrowPath.exe --product=gaming`. Mantenha o executável junto à pasta `resources` e aos demais arquivos da distribuição. O instalador por usuário é distribuído localmente sem assinatura.

### Portátil com Watch, Social, Content e Finance

```powershell
python desktop/build_family.py --output <pasta-nova> --portable-room watch=<sha-completo> --portable-room finance=<sha-completo>
```

Cada sala vem do commit indicado no clone vizinho (`../watch-room`, por exemplo) e fica só em `win-unpacked`; o instalador continua com TomorrowPath, Reading e Gaming. O `release.json` registra em `portableRooms` o commit, o tamanho e um SHA-256 de cada sala, calculado sobre os caminhos e o conteúdo dos arquivos. O inspetor recalcula esse valor e confere os três arquivos sem os quais a sala some da bandeja (`app/run.py`, `python/python.exe` e `app/frontend/dist/index.html`). O build para logo no início se o launcher do `HEAD` ainda não abre salas no portátil.

Esse portátil traz `resources/portable-shell.txt` e, por causa dele, tem perfil e instância próprios. Existem então dois perfis da casca:

| Casca | Perfil (janelas, preferências da bandeja, cache) |
|---|---|
| Instalada, ou portátil sem salas | `%APPDATA%\tomorrowpath-desktop` |
| Portátil com salas | `%APPDATA%\tomorrowpath-desktop-portable` |

Com perfis separados, `TomorrowPath.exe --product=watch` abre a sala pelo portátil mesmo com o TomorrowPath instalado na bandeja, e os atalhos do menu Iniciar continuam abrindo a instalação. Cada casca mostra o próprio ícone na bandeja; o do portátil diz "(portátil)". Os dados dos produtos não mudam de lugar: ficam em `%LOCALAPPDATA%\<Produto>` e são os mesmos nas duas cascas. Por isso um produto roda em uma casca por vez; a segunda avisa que a porta está em uso. `--user-data-dir=<pasta>` continua valendo e tem precedência sobre o perfil do portátil.

## Teste de fumaça

```powershell
python desktop/tests/family-smoke.py "X:/caminho/win-unpacked/TomorrowPath.exe" --temp-root X:/dev-tmp/tomorrow-path
```

Execute a partir da raiz do repositório, com as portas 8788, 8790, 8792 e 8794 livres. O teste cria um perfil e bancos sintéticos, verifica a abertura das três aplicações e confere a liberação das portas ao sair.

Sem `--products`, o teste abre só TomorrowPath, Reading e Gaming. Em um portátil com salas, liste os produtos e peça também a prova de convivência com a instalação:

```powershell
python desktop/tests/family-smoke.py "X:/caminho/win-unpacked/TomorrowPath.exe" --temp-root X:/dev-tmp/tomorrow-path `
  --products hub reading gaming watch social content finance --side-by-side watch
```

- `--products`: produtos a abrir, cada um pelo payload do próprio portátil. As salas usam as portas 8791 (Watch), 8793 (Content), 8795 (Social) e 8796 (Finance), que também precisam estar livres.
- `--side-by-side <sala>`: abre o hub em uma casca no perfil padrão, como a instalação faria, e depois a sala pelo portátil sem `--user-data-dir`. Passa quando a sala abre em instância própria, no perfil `tomorrowpath-desktop-portable`. Nada é instalado no Windows. Exige o executável empacotado (não funciona com `--app`).
- `--installed-shell <exe>`: usa outro `TomorrowPath.exe` sem salas (o `win-unpacked` de uma release anterior, por exemplo) no papel da instalação. Sem a opção, o próprio portátil faz esse papel com `--user-data-dir` apontado para o perfil padrão.
- `--lifecycle`, `--check-picker` e `--conflict` valem só para TomorrowPath, Reading e Gaming.

As aberturas de `--products` usam `--user-data-dir` em uma pasta temporária, então não tocam em nenhum dos dois perfis. Para comparar tempo até a primeira tela, memória e funcionamento combinado, execute `node desktop/tests/measure-family.cjs <caminho-do-exe>` em uma máquina com as dependências de desenvolvimento do frontend.

Para comparar os arquivos do instalador com o portátil, execute `python desktop/tests/inspect-installer.py <pasta-da-release>` com 7-Zip instalado. Para testar também os atalhos do menu Iniciar, o registro, a atualização e a desinstalação, use o PowerShell em uma conta Windows descartável, com a rede desligada:

```powershell
./desktop/tests/installer-acceptance.ps1 -DisposableProfile -Installer "<instalador 0.2.0>" -LegacyInstaller "<instalador 0.1.0>"
```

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
