// Uso: node desktop/tests/measure-family.cjs <TomorrowPath.exe empacotado>
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const net = require("node:net");
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const { setTimeout: wait } = require("node:timers/promises");
const { _electron } = createRequire(path.resolve(__dirname, "../../frontend/package.json"))("playwright");

const ports = { hub: 8792, reading: 8788, gaming: 8790 };
const tempRoot = "X:/dev-tmp/tomorrow-path";

function listening(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", (err) => resolve(err.code !== "ECONNREFUSED"));
  });
}

async function waitUntil(check, description) {
  const deadline = Date.now() + 30000;
  do {
    if (await check()) return;
    await wait(100);
  } while (Date.now() < deadline);
  throw new Error(description);
}

function privateMiB(pid) {
  // PrivatePageCount inclui a memória privada comprometida, mesmo fora do working set.
  assert(Number.isInteger(pid) && pid > 0);
  const script = `$rows=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,PrivatePageCount
$ids=@(${pid})
$sum=[long]0
while ($ids.Count) {
  foreach($id in $ids){$sum+=[long](($rows | Where-Object ProcessId -eq $id).PrivatePageCount)}
  $ids=@($rows | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object ProcessId)
}
$sum`;
  const bytes = Number(execFileSync("powershell.exe", ["-NoProfile", "-Command", script], { encoding: "utf8" }).trim());
  assert(bytes > 0);
  return Math.round(bytes / 1048576);
}

async function ready(page, id) {
  await page.waitForURL((url) => url.origin === `http://127.0.0.1:${ports[id]}`, { timeout: 45000 });
  await page.getByRole("heading").first().waitFor({ state: "visible", timeout: 30000 });
}

async function checkRoomSettings(page, product) {
  const settings = page.getByRole("link", { name: "Ajustes", exact: true }).first();
  await settings.click();
  if (product === "reading") {
    const field = page.getByRole("textbox", { name: "Biblioteca Calibre", exact: true });
    await field.fill("");
    await page.getByRole("form", { name: "Pastas da biblioteca" }).getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByText("Informe a pasta da biblioteca Calibre.", { exact: true }).waitFor();
    assert(await field.evaluate((input) => input === document.activeElement));
    assert.equal(await page.getByRole("button", { name: "Escolher pasta", exact: true }).count(), 2);
  } else {
    await page.locator("#sistema .sistema__product").getByText("Gaming Room", { exact: true }).waitFor();
  }
}

async function measure(executablePath, mode, directory, checkSettings) {
  const product = mode === "suite" ? "hub" : mode;
  const systemVariables = new Set([
    "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "PATH", "PATHEXT", "COMSPEC", "PROCESSOR_ARCHITECTURE",
    "NUMBER_OF_PROCESSORS", "OS", "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMW6432",
  ]);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => systemVariables.has(key.toUpperCase())));
  for (const [key, folder] of Object.entries({ TEMP: "tmp", TMP: "tmp", APPDATA: "roaming", LOCALAPPDATA: "local", USERPROFILE: "user" })) {
    env[key] = path.join(directory, folder);
    await fs.mkdir(env[key], { recursive: true });
  }
  Object.assign(env, {
    HOME: env.USERPROFILE,
    TOMORROW_PATH_FRESH_PROFILE: "1", TOMORROW_PATH_APP_DB_PATH: path.join(directory, "hub.db"),
    PYTHON_KEYRING_BACKEND: "keyring.backends.null.Keyring", PYTHONDONTWRITEBYTECODE: "1",
    CALIBRE_LIBRARY_PATH: path.join(directory, "calibre"), CALIBREDB_PATH: path.join(directory, "absent.exe"),
    GAMING_ROOM_TRACKER_ENABLED: "false", GAMING_ROOM_SCHEDULER_ENABLED: "false",
    GAMING_ROOM_STEAM_ROOT: path.join(directory, "steam"), GAMING_ROOM_GOG_DB_PATH: path.join(directory, "gog.db"),
    GAMING_ROOM_EPIC_MANIFESTS_PATH: path.join(directory, "epic"),
  });
  const started = performance.now();
  const app = await _electron.launch({ executablePath, env, cwd: directory, args: [
    "--product=" + product, "--user-data-dir=" + path.join(directory, "chromium"),
    "--disable-background-networking", "--no-proxy-server",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
  ] });
  try {
    const first = await app.firstWindow();
    await ready(first, product);
    for (const [id, port] of Object.entries(ports)) assert.equal(await listening(port), id === product);
    let gamingWindow;
    let readingWindow;
    if (mode === "suite") {
      await first.goto("http://127.0.0.1:8792/salas");
      for (const id of ["reading", "gaming"]) {
        const next = app.waitForEvent("window");
        await first.locator(`a[href="http://127.0.0.1:${ports[id]}/"]`).click();
        const page = await next;
        await ready(page, id);
        if (id === "gaming") gamingWindow = page;
        if (id === "reading") readingWindow = page;
      }
    }
    const ms = Math.round(performance.now() - started);
    const memory = privateMiB(app.process().pid);
    let afterClosingGaming = null;
    if (gamingWindow) {
      const browserWindow = await app.browserWindow(gamingWindow);
      await browserWindow.evaluate((window) => window.close());
      await waitUntil(async () => !(await listening(ports.gaming)), "Jogos continuou ativo.");
      // O Chromium pode liberar o renderer um pouco depois de o Python devolver a porta.
      await wait(2000);
      afterClosingGaming = privateMiB(app.process().pid);
    }
    if (checkSettings && mode === "suite") {
      await checkRoomSettings(readingWindow, "reading");
      const next = app.waitForEvent("window");
      await first.locator(`a[href="http://127.0.0.1:${ports.gaming}/"]`).click();
      const reopened = await next;
      await ready(reopened, "gaming");
      await checkRoomSettings(reopened, "gaming");
    } else if (checkSettings && (mode === "reading" || mode === "gaming")) {
      await checkRoomSettings(first, mode);
    }
    return { mode, ms, privateMiB: memory, afterClosingGaming };
  } finally {
    await app.close();
    for (const port of [...Object.values(ports), 8794]) {
      await waitUntil(async () => !(await listening(port)), "Porta ainda em uso: " + port);
    }
  }
}

async function main() {
  const exe = path.resolve(process.argv[2]);
  const modes = process.argv.length > 3 ? process.argv.slice(3) : ["hub", "reading", "gaming", "suite"];
  assert(modes.every((mode) => ["hub", "reading", "gaming", "suite"].includes(mode)));
  await fs.access(exe);
  for (const port of [...Object.values(ports), 8794]) assert.equal(await listening(port), false, "Porta em uso: " + port);
  await fs.mkdir(tempRoot, { recursive: true });
  const scratch = await fs.mkdtemp(path.join(tempRoot, "family-metrics-"));
  try {
    for (let run = 1; run <= 3; run++) {
      for (const mode of modes) {
        const result = await measure(exe, mode, path.join(scratch, run + "-" + mode), run === 1);
        console.log(JSON.stringify({ run, ...result }));
      }
    }
  } finally {
    assert.equal(path.dirname(await fs.realpath(scratch)), await fs.realpath(tempRoot));
    await fs.rm(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
