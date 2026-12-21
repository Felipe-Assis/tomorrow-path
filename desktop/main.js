// Uma instância do Electron atende os atalhos dos produtos instalados.
const { app, BrowserWindow, Menu, Tray, dialog, globalShortcut, ipcMain, nativeImage, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { Backend, PORTS, get, portInUse, confirmRoomIdentity } = require("./backend");
const { products, destination, installedProducts, isPortableShell, origin, navigation, createFolderChooser, isLocalFolder } = require("./rooms");
const { prepareRoomData } = require("./room-data");
const { startNotifier } = require("./notifications");
const { createCaptureHost, isAppPage } = require("./capture-core");
const { createContentSave } = require("./content-save");
const { appUrl } = require("./reminders-core");

const APP_URL = origin("hub");
const CAPTURE_SHORTCUT = "Control+Alt+T";
const repoRoot = path.resolve(__dirname, "..");
// A trava de instância única segue o userData; troque-o antes de pedi-la.
const portable = isPortableShell({
  isPackaged: app.isPackaged, resourcesPath: process.resourcesPath,
  userDataSwitch: app.commandLine.hasSwitch("user-data-dir"),
});
if (portable) {
  // Consulte appData só aqui: um perfil de teste com --user-data-dir pode não ter essa pasta.
  const shellProfile = path.join(app.getPath("appData"), "tomorrowpath-desktop-portable");
  fs.mkdirSync(shellProfile, { recursive: true });
  app.setPath("userData", shellProfile);
}
const options = {
  isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, repoRoot,
  prepare: (id, python) => prepareRoomData(id, windows.get(id) || null, { python }),
  quitting: () => quitting,
  onExit: (id) => {
    if (quitting) return;
    if (id === "hub") {
      globalShortcut.unregister(CAPTURE_SHORTCUT);
      stopNotifier?.();
      stopNotifier = null;
      refreshTray();
    }
    const window = windows.get(id);
    if (window && !window.isDestroyed()) void window.loadFile(path.join(__dirname, "status.html"), {
      search: "msg=" + encodeURIComponent("O serviço encerrou. Abra o produto pela bandeja para tentar de novo."),
    });
  },
};
const installed = installedProducts(options);
const windows = new Map();
const contentSave = createContentSave({
  contentWindow: () => windows.get("content"),
  chooseDirectory: (window, options) => dialog.showOpenDialog(window, options),
  showMessageBox: (window, options) => dialog.showMessageBox(window, options),
});
const services = new Map(installed.map((id) => [id, new Backend(id, options)]));
const queues = new Map();
const profile = app.getPath("userData");
const gamingPref = path.join(profile, "gaming-background.json");
let backgroundGaming = readJson(gamingPref, false) === true;
let win = null;
let tray;
let quitting = false;
let lastProduct;
let stopNotifier;
let readingTimer;
const smokeIndex = process.argv.indexOf("--smoke");
const smokeFile = smokeIndex > 0 ? process.argv[smokeIndex + 1] : null;
const smoke = {};

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}

function enqueue(id, work) {
  const next = (queues.get(id) || Promise.resolve()).catch(() => {}).then(work);
  queues.set(id, next);
  return next;
}

function showWindow(window = win) {
  if (!window || window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

function openFromReminder(route) {
  showWindow();
  const url = appUrl(APP_URL, route);
  if (url && win && !win.isDestroyed()) void win.loadURL(url);
}

async function openStandaloneRoom(id, window) {
  const confirmed = await confirmRoomIdentity(id);
  if (quitting || window.isDestroyed()) return;
  if (confirmed) {
    await shell.openExternal(origin(id) + "/");
    return;
  }
  await dialog.showMessageBox(window, {
    type: "warning",
    title: products[id].name,
    message: "Não foi possível confirmar a identidade da sala avulsa.",
    detail: "Abra a sala pelo atalho próprio. Se estiver usando uma versão anterior, atualize a sala para abrir pelo TomorrowPath.",
  });
}

function routeWindow(id, window, url, popup) {
  const action = navigation(id, window.webContents.getURL(), url);
  if (action === "self") {
    if (popup) void window.loadURL(url);
    return true;
  }
  if (installed.includes(action)) void openProduct(action);
  else if (action === "external") void shell.openExternal(url);
  else if (Object.hasOwn(products, action)) {
    void openStandaloneRoom(action, window).catch((error) => console.error("Falha ao abrir a sala avulsa", error));
  }
  return false;
}

function roomWindow(id) {
  const stateFile = path.join(profile, id === "hub" ? "window-state.json" : id + "-window.json");
  const { maximized, ...bounds } = readJson(stateFile, { width: 1280, height: 860 });
  const icon = path.join(process.resourcesPath, "icons", id + ".ico");
  const window = new BrowserWindow({
    ...bounds, minWidth: 480, minHeight: 600, show: false, autoHideMenuBar: true,
    title: products[id].name, icon: fs.existsSync(icon) ? icon : path.join(__dirname, "icons", "app.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true,
      ...(id === "hub" ? {
        preload: path.join(__dirname, "hub-preload.js"),
        additionalArguments: ["--tp-hub-rooms=" + JSON.stringify(installed.filter((room) => room !== "hub"))],
      } : {}),
      ...(id === "reading" ? { preload: path.join(__dirname, "reading-preload.js") } : {}),
      ...(id === "content" ? {
        preload: path.join(__dirname, "content-preload.js"),
        additionalArguments: ["--tp-content-origin=" + origin(id)],
      } : {}) },
  });
  windows.set(id, window);
  const resumeContentVisit = id === "content" ? contentSave.attach(window) : null;
  if (id === "hub") win = window;
  if (maximized) window.maximize();
  window.webContents.setWindowOpenHandler(({ url }) => {
    routeWindow(id, window, url, true);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!routeWindow(id, window, url, false)) {
      event.preventDefault();
      resumeContentVisit?.(true);
    }
  });
  window.webContents.on("will-redirect", (event, url) => {
    if (navigation(id, window.webContents.getURL(), url) !== "self") {
      event.preventDefault();
      resumeContentVisit?.(event.isMainFrame);
    }
  });
  window.on("focus", () => { lastProduct = id; });
  window.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    fs.mkdirSync(profile, { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify({ ...window.getNormalBounds(), maximized: window.isMaximized() }));
    if (id === "hub") window.hide();
    else void enqueue(id, () => closeRoom(id, window));
  });
  window.on("closed", () => { if (windows.get(id) === window) windows.delete(id); });
  return window;
}

async function acquiring() {
  // Uma aquisição pode passar de pending para running entre as duas leituras.
  for (const status of ["pending", "running"]) {
    const res = await get(products.reading.ports[0], "/api/acquisitions?limit=1&status=" + status);
    try {
      if (res?.status !== 200 || JSON.parse(res.body).length !== 0) return true;
    } catch { return true; }
  }
  return false;
}

async function closeRoom(id, window) {
  if (window.isDestroyed() || quitting) return;
  window.destroy();
  if (id === "gaming" && backgroundGaming) return;
  if (id === "reading" && services.get(id).ready && await acquiring()) {
    clearInterval(readingTimer);
    readingTimer = setInterval(() => void enqueue(id, async () => {
      if (!windows.has(id) && !await acquiring()) {
        clearInterval(readingTimer);
        await services.get(id).stop();
      }
    }), 5000);
    return;
  }
  await services.get(id).stop();
}

async function openProduct(id) {
  return enqueue(id, async () => {
    if (quitting) return;
    lastProduct = id;
    if (id === "reading") clearInterval(readingTimer);
    const service = services.get(id);
    let window = windows.get(id);
    const recheck = service.ready && products[id].standalone && !service.child;
    if (service.ready && window && !recheck) { showWindow(window); return; }
    window ||= roomWindow(id);
    try {
      if (!service.ready || recheck) {
        smoke.backend = await service.start();
        if (recheck && smoke.backend === "reused") { showWindow(window); return; }
      }
      await window.loadURL(origin(id));
      showWindow(window);
      if (id === "hub" && !stopNotifier) {
        globalShortcut.register(CAPTURE_SHORTCUT, openCapture);
        stopNotifier = startNotifier({ stateFile: path.join(profile, "notified.json"), onClick: openFromReminder });
        refreshTray();
      }
      smoke.title = window.getTitle();
    } catch (error) {
      if (products[id].standalone) await service.stop();
      if (quitting) return;
      smoke.error = error.message;
      await window.loadFile(path.join(__dirname, "status.html"), { search: "msg=" + encodeURIComponent(error.message) });
      showWindow(window);
      if (!smokeFile) {
        const buttons = ["Tentar de novo", "Fechar"];
        const answer = await dialog.showMessageBox(window, { type: "warning", title: products[id].name, message: error.message, buttons, cancelId: buttons.length - 1 });
        if (answer.response === 0) void openProduct(id);
        else window.close();
      }
    }
  });
}

function refreshTray() {
  tray.setContextMenu(Menu.buildFromTemplate([
    ...installed.map((id) => ({ label: products[id].name, click: () => void openProduct(id) })),
    ...(stopNotifier ? [{ label: "Nova tarefa (Ctrl+Alt+T)", click: openCapture }] : []),
    ...(installed.includes("gaming") ? [{
      type: "checkbox", checked: backgroundGaming, label: "Continuar rastreando jogos ao fechar a janela",
      click: (item) => {
        backgroundGaming = item.checked;
        fs.mkdirSync(profile, { recursive: true });
        fs.writeFileSync(gamingPref, JSON.stringify(backgroundGaming));
        if (!backgroundGaming) void enqueue("gaming", () => !windows.has("gaming") && services.get("gaming").stop());
      },
    }] : []),
    { type: "separator" },
    { label: "Abrir pasta de dados", click: () => void shell.openPath(services.get(lastProduct).dir) },
    { label: "Ver logs", click: () => void shell.openPath(path.join(services.get(lastProduct).dir, "logs")) },
    { type: "separator" },
    { label: "Sair", click: () => app.quit() },
  ]));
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
    if (!services.get("hub")?.ready) throw new Error("O TomorrowPath está fechado.");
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

ipcMain.handle("reading:choose-folder", createFolderChooser({
  readingWindow: () => windows.get("reading"),
  showDialog: (window, options) => dialog.showOpenDialog(window, options),
  isLocal: isLocalFolder,
}));
for (const [channel, handler] of Object.entries(contentSave.handlers)) ipcMain.handle(channel, handler);


async function runSmoke(id) {
  const window = windows.get(id);
  if (window) {
    if (!smoke.error) {
      const until = Date.now() + 10000;
      do {
        smoke.rendered = await window.webContents.executeJavaScript(
          'Boolean(document.querySelector("#root")?.innerText.trim())');
        if (!smoke.rendered) await new Promise((resolve) => setTimeout(resolve, 100));
      } while (!smoke.rendered && Date.now() < until);
      await openProduct(id);
      smoke.refocused = windows.get(id) === window;
    }
    window.close();
    await queues.get(id);
    smoke.hiddenOnClose = window.isDestroyed() || !window.isVisible();
    smoke.healthyAfterClose = (await get(products[id].ports[0], "/api/health"))?.status === 200;
  }
  if (id === "hub") {
    smoke.mobileForeignHost = await new Promise((resolve) => {
      require("node:http").get({ host: "127.0.0.1", port: PORTS.mobile, path: "/api/health", headers: { Host: "evil.example" } },
        (res) => { res.resume(); resolve(res.statusCode); }).on("error", () => resolve(null));
    });
  }
  app.quit();
}

let decidingQuit = false;
let finished = false;
async function quit() {
  if (decidingQuit) return;
  decidingQuit = true;
  const reading = services.get("reading");
  if (reading?.ready && !reading.stopping && await acquiring() && reading.ready && !reading.stopping && !smokeFile) {
    const answer = await dialog.showMessageBox({ type: "question", title: "Reading Room",
      message: "Há uma aquisição em andamento ou seu estado não pôde ser consultado. Deseja interrompê-la?",
      buttons: ["Continuar aquisição", "Interromper e sair"], cancelId: 0, defaultId: 0 });
    if (answer.response !== 1) { decidingQuit = false; return; }
  }
  quitting = true;
  clearInterval(readingTimer);
  globalShortcut.unregisterAll();
  stopNotifier?.();
  const ownedPorts = [...services].filter(([, service]) => service.child).flatMap(([id]) => products[id].ports);
  await Promise.all([contentSave.stop(), ...Array.from(services.values(), (service) => service.stop())]);
  if (smokeFile) {
    smoke.portsFreedOnQuit = !(await Promise.all(ownedPorts.map(portInUse))).some(Boolean);
    fs.writeFileSync(smokeFile, JSON.stringify(smoke));
  }
  finished = true;
  app.exit(0);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    void app.whenReady().then(() => {
      try { void openProduct(destination(argv, installed)); }
      catch (error) { dialog.showErrorBox("TomorrowPath", error.message); }
    });
  });
  app.whenReady().then(async () => {
    try {
      const id = destination(process.argv, installed);
      if (!id) throw new Error("Nenhum produto foi instalado.");
      lastProduct = id;
      const hasHub = installed.includes("hub");
      const trayIcon = hasHub ? path.join(__dirname, "icons", "tray.png") :
        path.join(app.isPackaged ? process.resourcesPath : __dirname, "icons", id + ".ico");
      tray = new Tray(nativeImage.createFromPath(trayIcon));
      tray.setToolTip((hasHub ? products.hub.name : installed.map((room) => products[room].name).join(" e ")) +
        (portable ? " (portátil)" : ""));
      refreshTray();
      tray.on("click", () => void openProduct(lastProduct));
      await openProduct(id);
      if (smokeFile) await runSmoke(id);
    } catch (error) {
      if (!smokeFile) dialog.showErrorBox("TomorrowPath", error.message);
      smoke.error = error.message;
      app.quit();
    }
  });
  app.on("window-all-closed", () => {});
  app.on("before-quit", (event) => {
    if (!finished) { event.preventDefault(); void quit(); }
  });
}
