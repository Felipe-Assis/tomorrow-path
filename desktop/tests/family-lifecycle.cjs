// Executado por family-smoke.py, com acervo, serviços e perfil sintéticos.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const { setTimeout: wait } = require("node:timers/promises");
const { createRequire } = require("node:module");
const { _electron } = createRequire(path.resolve(__dirname, "../../frontend/package.json"))("playwright");

async function until(check, message) {
  const end = Date.now() + 20000;
  while (!await check()) {
    if (Date.now() > end) throw new Error(message);
    await wait(100);
  }
}

async function healthy(port) {
  try {
    const res = await fetch("http://127.0.0.1:" + port + "/api/health", { signal: AbortSignal.timeout(1000) });
    return res.ok && (await res.json()).status === "ok";
  } catch { return false; }
}

async function secondClick(exe, args) {
  const proc = spawn(exe, args, { windowsHide: true, stdio: "ignore" });
  await new Promise((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code) => code === 0 ? resolve() : reject(new Error("Segunda instância: " + code)));
  });
}

async function portConflict(exe, root, appArgs) {
  const listener = http.createServer((_req, res) => res.end("synthetic listener"));
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(8788, "127.0.0.1", resolve);
  });
  const args = [...appArgs, "--user-data-dir=" + path.join(root, "conflict-chromium")];
  try {
    const app = await _electron.launch({ executablePath: exe, args: [...args, "--product=hub"], cwd: root });
    try {
      const hub = await app.firstWindow();
      await hub.waitForURL("http://127.0.0.1:8792/**");
      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = async (_parent, options) => {
          globalThis.conflictMessage = options.message;
          return { response: options.cancelId };
        };
      });
      await secondClick(exe, [...args, "--product=reading"]);
      await until(() => app.evaluate(() => globalThis.conflictMessage?.includes("8788")), "Conflito de leitura ausente.");
      const next = app.waitForEvent("window");
      await secondClick(exe, [...args, "--product=gaming"]);
      await (await next).waitForURL("http://127.0.0.1:8790/**");
      assert(await healthy(8792));
      assert(await healthy(8790));
    } finally {
      await app.close();
    }
    assert.equal(await (await fetch("http://127.0.0.1:8788")).text(), "synthetic listener");
    assert(!await healthy(8790));
    assert(!await healthy(8792));
    console.log("Conflito na leitura preservou hub, jogos e o servidor independente.");
  } finally {
    await new Promise((resolve) => listener.close(resolve));
  }
}

// Uma casca no perfil padrão faz o papel da instalação: nada é instalado no Windows.
async function sideBySide(exe, root, room, installedExe) {
  const { origin } = require("../rooms");
  // O Electron resolve appData pelo perfil do Windows, que aqui segue o USERPROFILE sintético.
  const appData = path.join(process.env.USERPROFILE, "AppData", "Roaming");
  const standard = path.join(appData, require("../package.json").name);
  assert(!fs.existsSync(standard + "-portable"), "Um teste com --user-data-dir usou o perfil do portátil.");
  fs.mkdirSync(appData, { recursive: true });
  // Outra casca sem marcador já usa o perfil padrão; a do próprio portátil precisa recebê-lo.
  const installed = await _electron.launch({
    executablePath: installedExe, cwd: root,
    args: ["--product=hub", ...(installedExe === exe ? ["--user-data-dir=" + standard] : [])],
  });
  let portable;
  try {
    await (await installed.firstWindow()).waitForURL(origin("hub") + "/**");
    assert.deepEqual(await installed.evaluate(({ app }) => [app.getPath("appData"), app.getPath("userData")]), [appData, standard]);
    await installed.evaluate(({ dialog }) => {
      dialog.showErrorBox = (_title, message) => { globalThis.forwarded = message; };
    });
    try {
      portable = await _electron.launch({ executablePath: exe, args: ["--product=" + room], cwd: root });
      await (await portable.firstWindow()).waitForURL(origin(room) + "/**");
    } catch (error) {
      const forwarded = await installed.evaluate(() => globalThis.forwarded);
      throw new Error("O portátil não abriu a sala em instância própria." +
        (forwarded ? " A outra casca recebeu o atalho e respondeu: " + forwarded : ""), { cause: error });
    }
    assert.equal(await portable.evaluate(({ app }) => app.getPath("userData")), standard + "-portable");
    assert.equal(installed.windows().length, 1);
    assert(await healthy(8792));
  } finally {
    await portable?.close();
    await installed.close();
  }
  const port = Number(new URL(origin(room)).port);
  await until(async () => !await healthy(port) && !await healthy(8792), "Os serviços não encerraram.");
  console.log(room + ": o portátil abriu ao lado da casca no perfil padrão, com instância própria.");
}

async function main() {
  const [exe, product, ...appArgs] = process.argv.slice(2);
  assert.equal(process.env.TOMORROW_PATH_FRESH_PROFILE, "1");
  const root = fs.realpathSync(process.env.LOCALAPPDATA);
  assert.equal(fs.readFileSync(path.join(root, "lifecycle-fixture"), "utf8"), "synthetic");
  if (product === "conflict") return portConflict(exe, root, appArgs);
  if (product === "side-by-side") return sideBySide(exe, root, ...appArgs);
  const profile = path.join(root, product + "-chromium");
  fs.mkdirSync(profile, { recursive: true });
  if (product === "gaming") fs.writeFileSync(path.join(profile, "gaming-background.json"), "true");
  const args = [...appArgs, "--product=" + product, "--user-data-dir=" + profile];
  const port = product === "gaming" ? 8790 : 8788;
  const app = await _electron.launch({ executablePath: exe, args, cwd: root });
  let db;
  try {
    const page = await app.firstWindow();
    await page.waitForURL("http://127.0.0.1:" + port + "/**");
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async (...args) => {
        const options = args.at(-1);
        process.getBuiltinModule("fs").appendFileSync(process.getBuiltinModule("path").join(process.env.LOCALAPPDATA, "unexpected-dialog"), options.message + "\n");
        return { response: options.buttons.length - 1 };
      };
    });
    await until(() => healthy(port), "O serviço não iniciou.");
    await secondClick(exe, args);
    assert.equal(app.windows().length, 1);
    if (product === "reading") {
      assert.equal(await page.evaluate(() => typeof window.capture), "undefined");
      if (process.env.FAMILY_SMOKE_CHECK_PICKER === "1") {
        await app.evaluate(({ dialog }, dir) => {
          dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
        }, root);
        assert.equal(await page.evaluate(() => window.familyDesktop.chooseFolder("library")), root);
      }
      const file = path.join(root, "ReadingRoom", "data", "app.db");
      assert(fs.existsSync(file));
      db = new DatabaseSync(file);
      db.exec("INSERT INTO acquisitions(requested_title,status) VALUES ('Fixture de aquisição','pending')");
      const rows = await (await fetch("http://127.0.0.1:8788/api/acquisitions?status=pending&limit=1")).json();
      assert.equal(rows[0].requested_title, "Fixture de aquisição");
    } else assert.equal(await page.evaluate(() => typeof window.familyDesktop), "undefined");
    const window = await app.browserWindow(page);
    await window.evaluate((w) => w.close());
    await until(() => !app.windows().length, "A janela não fechou.");
    await wait(1200);
    assert(await healthy(port), "O serviço deve continuar em segundo plano.");
    if (product === "reading") {
      db.exec("UPDATE acquisitions SET status='done' WHERE requested_title='Fixture de aquisição'");
      await until(async () => !await healthy(port), "O serviço continuou ativo após a aquisição.");
    } else {
      const next = app.waitForEvent("window");
      await secondClick(exe, args);
      await (await next).waitForURL("http://127.0.0.1:8790/**");
      assert.equal(app.windows().length, 1);
    }
  } finally {
    db?.close();
    await app.close();
  }
  await until(async () => !await healthy(port), "O serviço não encerrou com o aplicativo.");
  assert.equal(fs.existsSync(path.join(root, "unexpected-dialog")), false, "Diálogo inesperado no encerramento.");
  console.log(product + ": retomada pelo atalho e atividade em segundo plano verificadas.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
