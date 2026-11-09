// Casca Electron do TomorrowPath (docs/plan/10-app-desktop-electron.md).
// Sobe o backend Python, abre a janela, fica na bandeja e avisa pelo Windows.
const { app, BrowserWindow, Menu, Tray, dialog, globalShortcut, ipcMain, nativeImage, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { Backend, PORTS, dataDir, logDir, get } = require("./backend");
const { startNotifier } = require("./notifications");
const { createCaptureHost, isAppPage } = require("./capture-core");
const { appUrl } = require("./reminders-core");

const APP_URL = `http://127.0.0.1:${PORTS.pc}`;
const CAPTURE_SHORTCUT = "Control+Alt+T";
const repoRoot = path.resolve(__dirname, "..");
const stateFile = path.join(app.getPath("userData"), "window-state.json");

const backend = new Backend({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, repoRoot });
let win = null;
let tray = null;
let quitting = false;
// --smoke <arquivo>: abre, esconde, confere as portas, sai e grava o resultado (teste do pacote).
const smokeIndex = process.argv.indexOf("--smoke");
const smokeFile = smokeIndex > 0 ? process.argv[smokeIndex + 1] : null;
const smoke = {};

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch {
    return { width: 1280, height: 860 };
  }
}

function saveState() {
  if (!win || win.isDestroyed() || win.isMinimized()) return;
  const { x, y, width, height } = win.getNormalBounds();
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify({ x, y, width, height, maximized: win.isMaximized() }));
}

// Compara a origem já interpretada; startsWith aceitaria http://127.0.0.1:8792@outro-host.
function isInternalUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === "file:") return parsed.pathname.endsWith("/status.html");
    return parsed.origin === APP_URL;
  } catch {
    return false;
  }
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// Clique num lembrete: mostra a janela e abre a tela dele; sem rota, só mostra a janela.
function openFromReminder(route) {
  showWindow();
  const url = appUrl(APP_URL, route);
  if (url && win && !win.isDestroyed()) void win.loadURL(url);
}

function createWindow() {
  const { maximized, ...bounds } = loadState();
  win = new BrowserWindow({
    ...bounds,
    minWidth: 480,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: "TomorrowPath",
    icon: path.join(__dirname, "icons", "app.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.on("close", (event) => {
    saveState();
    if (!quitting) {
      event.preventDefault();
      win.hide();
    }
  });
  // Links externos abrem no navegador; a janela só navega dentro do app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!isInternalUrl(url)) {
      event.preventDefault();
      if (/^https?:/.test(url)) void shell.openExternal(url);
    }
  });
  void win.loadFile(path.join(__dirname, "status.html"));
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "icons", "tray.png")));
  tray.setToolTip("TomorrowPath");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Abrir", click: showWindow },
      { label: "Nova tarefa (Ctrl+Alt+T)", click: openCapture },
      { type: "separator" },
      { label: "Abrir pasta de dados", click: () => void shell.openPath(dataDir) },
      { label: "Ver logs", click: () => void shell.openPath(logDir) },
      { type: "separator" },
      { label: "Sair", click: () => app.quit() },
    ]),
  );
  tray.on("click", showWindow);
}

// Cada janela de captura tem o seu estado em capture-core; aqui só entram o Electron e o fetch.
const captureHost = createCaptureHost({
  createWindow: ({ onBlur }) => {
    const captureWin = new BrowserWindow({
      width: 460,
      height: 150,
      frame: false,
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
    });
    // Perder o foco só esconde; Esc ou salvar fecham de vez e descartam o rascunho.
    captureWin.on("blur", onBlur);
    void captureWin.loadFile(path.join(__dirname, "capture.html"));
    return captureWin;
  },
  // A captura grava pelo processo principal, com os cabeçalhos que o backend exige nas mudanças.
  post: async (request) => {
    const res = await fetch(`${APP_URL}/api/time/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: APP_URL, "X-TomorrowPath": "1" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(15000), // sem resposta vira "não respondeu" e o campo volta a ficar editável
    });
    return res.status;
  },
  onSaved: notifyTasksChanged,
});

function openCapture() {
  captureHost.open();
}

// Avisa a janela principal para recarregar as tarefas, se ela estiver no app.
function notifyTasksChanged() {
  if (!win || win.isDestroyed() || !isAppPage(win.webContents.getURL(), APP_URL)) return;
  void win.webContents
    .executeJavaScript('window.dispatchEvent(new Event("tp:tarefas-mudaram"))')
    .catch(() => {});
}

ipcMain.handle("capture:send", (event, title) => captureHost.send(event.sender, title));
ipcMain.on("capture:close", (event) => captureHost.close(event.sender));

async function boot() {
  try {
    smoke.backend = await backend.start();
    await win.loadURL(APP_URL);
    smoke.title = win.getTitle();
  } catch (error) {
    smoke.error = String(error.message ?? error);
    const message = encodeURIComponent(smoke.error);
    await win.loadFile(path.join(__dirname, "status.html"), { search: `msg=${message}` });
  }
  if (smokeFile) await runSmoke();
}

async function runSmoke() {
  win.close();
  await new Promise((resolve) => setTimeout(resolve, 500));
  smoke.hiddenOnClose = !win.isVisible();
  smoke.healthyAfterClose = (await get(PORTS.pc, "/api/health")) !== null;
  const foreign = await new Promise((resolve) => {
    require("node:http")
      .get({ host: "127.0.0.1", port: PORTS.mobile, path: "/api/health", headers: { Host: "evil.example" } }, (res) => resolve(res.statusCode))
      .on("error", () => resolve(null));
  });
  smoke.mobileForeignHost = foreign;
  app.quit();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", showWindow);
  app.whenReady().then(() => {
    createWindow();
    createTray();
    if (!globalShortcut.register(CAPTURE_SHORTCUT, openCapture)) {
      console.warn(`Atalho ${CAPTURE_SHORTCUT} já está em uso.`);
    }
    startNotifier({ stateFile: path.join(app.getPath("userData"), "notified.json"), onClick: openFromReminder });
    void boot();
  });
  // A janela escondida na bandeja não encerra o app; só o item Sair.
  app.on("window-all-closed", () => {});
  app.on("before-quit", (event) => {
    if (quitting) return;
    quitting = true;
    event.preventDefault();
    globalShortcut.unregisterAll();
    backend.stop().then((freed) => {
      if (smokeFile) {
        smoke.portsFreedOnQuit = freed;
        fs.writeFileSync(smokeFile, JSON.stringify(smoke));
      }
      if (!freed) dialog.showErrorBox("TomorrowPath", "As portas 8792 e 8794 não ficaram livres ao sair.");
      app.exit(0);
    });
  });
}
