// Executado por family-smoke.py, com acervo, serviços e perfil sintéticos.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { setTimeout: wait } = require("node:timers/promises");
const { healthy, launch, listening, localFetch, secondClick, trialRoot } = require("./family-launch.cjs");
const { origin, products } = require("../rooms");

async function until(check, message) {
  const end = Date.now() + 20000;
  while (!await check()) {
    if (Date.now() > end) throw new Error(message);
    await wait(100);
  }
}

function waitForClosedPorts(ports, message) {
  return until(() => listening(ports).size === 0, message);
}

async function portConflict(exe, root, appArgs) {
  const listener = http.createServer((_req, res) => res.end("synthetic listener"));
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(8788, "127.0.0.1", resolve);
  });
  const args = [...appArgs, "--user-data-dir=" + path.join(root, "conflict-chromium")];
  try {
    const app = await launch(exe, root, [...args, "--product=hub"]);
    try {
      const hub = await app.firstWindow();
      await hub.waitForURL("http://127.0.0.1:8792/**");
      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = async (_parent, options) => {
          globalThis.conflictMessage = options.message;
          return { response: options.cancelId };
        };
      });
      await secondClick(exe, root, [...args, "--product=reading"]);
      await until(() => app.evaluate(() => globalThis.conflictMessage?.includes("8788")), "Conflito de leitura ausente.");
      const next = app.waitForEvent("window");
      await secondClick(exe, root, [...args, "--product=gaming"]);
      await (await next).waitForURL("http://127.0.0.1:8790/**");
      assert(await healthy(8792));
      assert(await healthy(8790));
    } finally {
      await app.close();
    }
    await waitForClosedPorts([...products.hub.ports, ...products.gaming.ports],
      "O hub ou Jogos continuou escutando após encerrar o aplicativo.");
    assert.equal(await (await localFetch(8788, "/")).text(), "synthetic listener");
    console.log("Conflito na leitura preservou hub, jogos e o servidor independente.");
  } finally {
    await new Promise((resolve) => listener.close(resolve));
  }
}

// Uma casca no perfil padrão faz o papel da instalação: nada é instalado no Windows.
async function sideBySide(exe, root, room, installedExe) {
  const appData = path.join(root, "AppData", "Roaming");
  assert(process.env.APPDATA, "APPDATA sintético ausente.");
  assert.equal(path.resolve(process.env.APPDATA).toLowerCase(), appData.toLowerCase(),
    "APPDATA deve apontar para o perfil sintético do ensaio.");
  assert.equal(fs.realpathSync.native(appData).toLowerCase(), appData.toLowerCase(),
    "APPDATA deve permanecer dentro da pasta do ensaio.");
  const standard = path.join(appData, require("../package.json").name);
  const portableProfile = standard + "-portable";
  const roomArgs = ["--product=" + room];
  const checkAppData = async (app, profile) => {
    const [roaming, userData] = await app.evaluate(({ app }) => [app.getPath("appData"), app.getPath("userData")]);
    assert.equal(path.resolve(userData), path.resolve(profile));
    assert.equal(path.resolve(roaming).toLowerCase(), appData.toLowerCase(),
      "O Electron precisa resolver appData para o perfil sintético antes de abrir o portátil sem --user-data-dir.");
  };
  const installed = await launch(installedExe, root, ["--product=hub", "--user-data-dir=" + standard]);
  let portable;
  try {
    await (await installed.firstWindow()).waitForURL(origin("hub") + "/**");
    await checkAppData(installed, standard);
    await installed.evaluate(({ dialog }) => {
      dialog.showErrorBox = (_title, message) => { globalThis.forwarded = message; };
    });
    // O runner Python resolve os dois caminhos antes de chamar este cenário.
    if (exe !== installedExe) {
      const probeProfile = path.join(root, "portable-probe-chromium");
      const probe = await launch(exe, root, [...roomArgs, "--user-data-dir=" + probeProfile]);
      try {
        await checkAppData(probe, probeProfile);
        await (await probe.firstWindow()).waitForURL(origin(room) + "/**");
      } finally {
        await probe.close();
      }
      // Os dados da sala ficam no LOCALAPPDATA sintético; a próxima abertura inicia outro listener.
      await waitForClosedPorts(products[room].ports, "A sondagem do portátil deixou a sala escutando.");
    }
    assert(!fs.lstatSync(portableProfile, { throwIfNoEntry: false }),
      "O perfil do portátil deve estar ausente antes da segunda abertura.");
    try {
      portable = await launch(exe, root, roomArgs);
      await (await portable.firstWindow()).waitForURL(origin(room) + "/**");
    } catch (error) {
      const forwarded = await installed.evaluate(() => globalThis.forwarded);
      throw new Error("O portátil não abriu a sala em instância própria." +
        (forwarded ? " A outra casca recebeu o atalho e respondeu: " + forwarded : ""), { cause: error });
    }
    assert.equal(await portable.evaluate(({ app }) => app.getPath("userData")), portableProfile);
    assert.equal(installed.windows().length, 1);
    assert(await healthy(8792));
  } finally {
    try { await portable?.close(); } finally { await installed.close(); }
  }
  await waitForClosedPorts([...products[room].ports, ...products.hub.ports],
    "A sala ou o hub continuou escutando após o encerramento.");
  console.log(room + ": o portátil abriu ao lado da casca no perfil padrão, com instância própria.");
}

async function main() {
  const [exe, product, ...appArgs] = process.argv.slice(2);
  const root = trialRoot();
  if (product === "conflict") return portConflict(exe, root, appArgs);
  if (product === "side-by-side") return sideBySide(exe, root, ...appArgs);
  assert(["hub", "reading", "gaming"].includes(product));
  const profile = path.join(root, product + "-chromium");
  fs.mkdirSync(profile, { recursive: true });
  if (product === "gaming") fs.writeFileSync(path.join(profile, "gaming-background.json"), "true");
  const args = [...appArgs, "--product=" + product, "--user-data-dir=" + profile];
  const port = Number(new URL(origin(product)).port);
  const app = await launch(exe, root, args);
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
    await secondClick(exe, root, args);
    assert.equal(app.windows().length, 1);
    if (product === "hub") {
      const window = await app.browserWindow(page);
      await window.evaluate((w) => w.close());
      await until(async () => !await window.evaluate((w) => w.isVisible()), "O hub não se ocultou.");
      assert(await healthy(port));
      await secondClick(exe, root, args);
      await until(() => window.evaluate((w) => w.isVisible()), "O hub não retomou a mesma janela.");
      assert.equal(app.windows().length, 1);
    } else {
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
        const rows = await (await localFetch(port, "/api/acquisitions?status=pending&limit=1")).json();
        assert.equal(rows[0].requested_title, "Fixture de aquisição");
      } else assert.equal(await page.evaluate(() => typeof window.familyDesktop), "undefined");
      const window = await app.browserWindow(page);
      await window.evaluate((w) => w.close());
      await until(() => !app.windows().length, "A janela não fechou.");
      await wait(1200);
      assert(await healthy(port), "O serviço deve continuar em segundo plano.");
      if (product === "reading") {
        db.exec("UPDATE acquisitions SET status='done' WHERE requested_title='Fixture de aquisição'");
        await waitForClosedPorts(products.reading.ports, "Leitura continuou escutando após a aquisição.");
      } else {
        const next = app.waitForEvent("window");
        await secondClick(exe, root, args);
        await (await next).waitForURL("http://127.0.0.1:8790/**");
        assert.equal(app.windows().length, 1);
      }
    }
  } finally {
    try { db?.close(); } finally { await app.close(); }
  }
  await waitForClosedPorts(products[product].ports, "O serviço continuou escutando após encerrar o aplicativo.");
  if (product === "hub") {
    console.log("hub: ocultação e retomada da mesma janela verificadas.");
    return;
  }
  assert.equal(fs.existsSync(path.join(root, "unexpected-dialog")), false, "Diálogo inesperado no encerramento.");
  console.log(product + ": retomada pelo atalho e atividade em segundo plano verificadas.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
