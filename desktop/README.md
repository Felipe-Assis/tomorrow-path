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

Para abrir a versão portátil em uma sala específica, execute `TomorrowPath.exe --product=reading` ou `TomorrowPath.exe --product=gaming`. Mantenha o executável junto à pasta `resources` e aos demais arquivos da distribuição. O instalador por usuário é distribuído localmente sem assinatura.

## Teste de fumaça

```powershell
python desktop/tests/family-smoke.py "X:/caminho/win-unpacked/TomorrowPath.exe" --temp-root X:/dev-tmp/tomorrow-path
```

Execute a partir da raiz do repositório, com as portas 8788, 8790, 8792 e 8794 livres. O teste cria um perfil e bancos sintéticos, verifica a abertura das três aplicações e confere a liberação das portas ao sair. Para comparar tempo até a primeira tela, memória e funcionamento combinado, execute `node desktop/tests/measure-family.cjs <caminho-do-exe>` em uma máquina com as dependências de desenvolvimento do frontend.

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
