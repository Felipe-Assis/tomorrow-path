const path = require("node:path");

const { existsSync } = require("node:fs");
const products = Object.freeze({
  hub: { name: "TomorrowPath", ports: [8792, 8794], folder: "TomorrowPath" },
  reading: { name: "Reading Room", ports: [8788], folder: "ReadingRoom" },
  gaming: { name: "Gaming Room", ports: [8790], folder: "GamingRoom" },
  watch: { name: "Watch Room", ports: [8791], folder: "WatchRoom", standalone: true },
  social: { name: "Social Room", ports: [8795], folder: "SocialRoom", standalone: true },
  content: { name: "Content Room", ports: [8793], folder: "ContentRoom", standalone: true },
  finance: { name: "Finance Room", ports: [8796], folder: "FinanceRoom", standalone: true },
});

function destination(args, installed) {
  const flags = args.filter((arg) => arg === "--product" || arg.startsWith("--product="));
  if (!flags.length) return installed[0];
  const id = flags[0].slice("--product=".length);
  if (flags.length === 1 && installed.includes(id)) return id;
  throw new Error("Destino inválido ou produto ausente. Use o atalho de um produto instalado.");
}

function layout(product, { isPackaged, resourcesPath, repoRoot }) {
  const root = product === "hub" ? resourcesPath : path.join(resourcesPath, product);
  if (isPackaged) return { python: path.join(root, "python", "python.exe"), cwd: path.join(root, "app") };
  const cwd = product === "hub" ? repoRoot : path.resolve(repoRoot, "..", product + "-room");
  return { python: path.join(cwd, ".venv", "Scripts", "python.exe"), cwd };
}

// O build grava este arquivo só no portátil que leva salas; o instalador nunca o recebe.
const PORTABLE_MARKER = "portable-shell.txt";

// Com o marcador, a casca usa perfil e instância próprios e convive com a instalação.
// Os dados de cada produto continuam em %LOCALAPPDATA%; --user-data-dir tem precedência.
function isPortableShell({ isPackaged, resourcesPath, userDataSwitch }, exists = existsSync) {
  return Boolean(isPackaged) && !userDataSwitch && exists(path.join(resourcesPath, PORTABLE_MARKER));
}

function installedProducts(options, exists = existsSync) {
  return Object.keys(products).filter((id) => {
    const { standalone } = products[id];
    const { cwd, python } = layout(id, options);
    return exists(path.join(cwd, "run.py")) && (!standalone ||
      (exists(python) && exists(path.join(cwd, "frontend", "dist", "index.html"))));
  });
}

function origin(product) {
  return "http://127.0.0.1:" + products[product].ports[0];
}

function navigation(product, source, target) {
  try {
    const url = new URL(target);
    if (url.username || url.password || !["http:", "https:"].includes(url.protocol)) return "deny";
    if (url.origin === origin(product)) return "self";
    if (product === "hub" && new URL(source).origin === origin("hub")) {
      for (const room of Object.keys(products)) {
        if (url.href === origin(room) + "/") return room;
      }
    }
    return "external";
  } catch { return "deny"; }
}

function createFolderChooser({ readingWindow, showDialog, isLocal }) {
  const titles = { library: "Escolher biblioteca Calibre", incoming: "Escolher pasta de entrada" };
  let busy = false;
  return async (event, kind) => {
    const window = readingWindow();
    if (!window || window.isDestroyed() || window.webContents !== event.sender ||
        !event.senderFrame || event.senderFrame !== event.sender.mainFrame ||
        navigation("reading", event.senderFrame.url, event.senderFrame.url) !== "self" ||
        typeof kind !== "string" || !Object.hasOwn(titles, kind) || busy) return null;
    busy = true;
    try {
      const result = await showDialog(window, { title: titles[kind], properties: ["openDirectory"] });
      const chosen = result.filePaths[0];
      if (result.canceled || !chosen || !await isLocal(chosen)) return null;
      return chosen;
    } finally { busy = false; }
  };
}

async function isLocalFolder(folder) {
  // Recuse UNC e caminhos de dispositivo antes de consultar o sistema de arquivos.
  if (!/^[A-Za-z]:\\/.test(folder) || path.win32.normalize(folder) !== folder) return false;
  const script = [
    "$ErrorActionPreference='Stop'",
    "$folder=$env:TP_PICKED_DIRECTORY",
    "$root=[IO.Path]::GetPathRoot($folder)",
    "if ([IO.DriveInfo]::new($root).DriveType -notin 'Fixed','Removable','CDRom','Ram') { exit 1 }",
    "$part=$root",
    "foreach ($name in $folder.Substring($root.Length).Split('\\')) {",
    "  if (!$name) { continue }; $part=[IO.Path]::Combine($part,$name)",
    "  if ([IO.File]::GetAttributes($part) -band [IO.FileAttributes]::ReparsePoint) { exit 1 }",
    "}",
    "if (![IO.Directory]::Exists($folder)) { exit 1 }",
  ].join("\n");
  const exe = path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  return new Promise((resolve) => require("node:child_process").execFile(exe,
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, timeout: 5000, env: { ...process.env, TP_PICKED_DIRECTORY: folder } },
    (error) => resolve(!error)));
}

module.exports = { products, destination, layout, installedProducts, isPortableShell, origin, navigation, createFolderChooser, isLocalFolder };
