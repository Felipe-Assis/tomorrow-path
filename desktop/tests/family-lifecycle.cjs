// Executado por family-smoke.py, com acervo, serviços e perfil sintéticos.
const assert = require("node:assert/strict");
const fs = require("node:fs");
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

async function main() {
  const [exe, product, ...appArgs] = process.argv.slice(2);
  assert.equal(process.env.TOMORROW_PATH_FRESH_PROFILE, "1");
  const root = fs.realpathSync(process.env.LOCALAPPDATA);
  assert.equal(fs.readFileSync(path.join(root, "lifecycle-fixture"), "utf8"), "synthetic");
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
  console.log(product + ": retomada pelo atalho e atividade em segundo plano verificadas.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
