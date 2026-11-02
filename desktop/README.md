# TomorrowPath desktop (Electron)

Casca do app para Windows: sobe o backend Python, abre a janela, fica na bandeja e avisa pelo
Windows. Plano e decisões em `docs/plan/10-app-desktop-electron.md`.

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
npm run dist
```

Gera em `desktop/dist/`: `TomorrowPath Setup 0.1.0.exe` (instalador por usuário, sem
administrador) e `win-unpacked/` (pasta portátil, é só rodar `TomorrowPath.exe`). O `build.ps1`
monta antes `desktop/build/` com o Python 3.12 portátil, as dependências do `uv.lock`, o código e
o frontend. O instalador não é assinado: o SmartScreen avisa na primeira vez.

## Teste de fumaça

```powershell
$env:TOMORROW_PATH_APP_DB_PATH = "$env:TEMP\tp-smoke.db"   # banco descartável
desktop\dist\win-unpacked\TomorrowPath.exe --smoke "$env:TEMP\smoke.json"
```

O resultado esperado no JSON: `backend: "started"`, `hiddenOnClose`, `healthyAfterClose`,
`mobileForeignHost: 403` e `portsFreedOnQuit: true`.

## O que o app faz

- Fechar a janela esconde na bandeja; **Sair** (menu da bandeja) encerra o backend e libera as
  portas 8792 e 8794. Não inicia com o Windows.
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
