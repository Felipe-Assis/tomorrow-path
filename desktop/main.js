// Fase 0: abre uma janela no app que já está rodando em 127.0.0.1:8792.
// Subir e derrubar o backend entra na fase 1 (docs/plan/10-app-desktop-electron.md).
const { app, BrowserWindow } = require("electron");

const APP_URL = "http://127.0.0.1:8792";

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 480,
    minHeight: 600,
    autoHideMenuBar: true,
    title: "TomorrowPath",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL(APP_URL);
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
