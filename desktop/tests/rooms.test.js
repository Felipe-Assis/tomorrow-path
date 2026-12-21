const assert = require("node:assert/strict");
const test = require("node:test");
const net = require("node:net");
const http = require("node:http");
const path = require("node:path");
const { existsSync } = require("node:fs");
const { navigation, destination, installedProducts, isPortableShell, layout, origin } = require("../rooms");
const { Backend } = require("../backend");

test("atalho aceita um único produto instalado e escolhe a primeira sala em instalação avulsa", () => {
  for (const flags of [["--product=../game"], ["--product=hub"], ["--product=reading", "--product=gaming"], ["--product"]]) {
    assert.throws(() => destination(flags, ["reading", "gaming"]));
  }
  assert.equal(destination([], ["gaming"]), "gaming");
  assert.equal(destination(["--product=reading"], ["gaming", "reading"]), "reading");
});

test("apenas o hub abre o destino exato de uma sala dentro da casca", () => {
  const hub = origin("hub");
  const room = origin("reading");
  assert.equal(navigation("hub", hub + "/salas", room + "/"), "reading");
  assert.equal(navigation("hub", hub + "/salas", origin("watch") + "/"), "watch");
  assert.equal(navigation("gaming", origin("gaming"), room + "/"), "external");
  assert.equal(navigation("hub", "file:///status.html", room + "/"), "external");
  assert.equal(navigation("hub", hub, room + "/api/health"), "external");
  assert.equal(navigation("reading", room, room + "/books/1"), "self");
  for (const url of ["javascript:alert(1)", "file:///tmp/status.html", "https://user:pass@example.com/"]) {
    assert.equal(navigation("hub", hub, url), "deny");
  }
});

test("novas salas entram no menu de desenvolvimento depois do preparo local", () => {
  const options = { repoRoot: __dirname, resourcesPath: __dirname, isPackaged: false };
  const watch = layout("watch", options);
  const content = layout("content", options);
  const files = new Set([
    path.join(watch.cwd, "run.py"), watch.python, path.join(watch.cwd, "frontend", "dist", "index.html"),
    path.join(content.cwd, "run.py"), content.python,
  ]);
  assert.deepEqual(installedProducts(options, (file) => files.has(file)), ["watch"]);
});

test("o portátil abre só as salas novas que têm o próprio payload em resources", () => {
  const options = { repoRoot: __dirname, resourcesPath: path.join(__dirname, "resources"), isPackaged: true };
  const files = new Set(["hub", "reading", "gaming"].map((id) => path.join(layout(id, options).cwd, "run.py")));
  const installed = () => installedProducts(options, (file) => files.has(file));
  assert.deepEqual(installed(), ["hub", "reading", "gaming"]);

  for (const id of ["watch", "social", "content", "finance"]) {
    const { cwd, python } = layout(id, options);
    assert.equal(cwd, path.join(options.resourcesPath, id, "app"));
    assert.equal(python, path.join(options.resourcesPath, id, "python", "python.exe"));
    files.add(path.join(cwd, "run.py"));
    files.add(python);
    files.add(path.join(cwd, "frontend", "dist", "index.html"));
  }
  files.delete(layout("social", options).python);
  files.delete(path.join(layout("content", options).cwd, "frontend", "dist", "index.html"));
  assert.deepEqual(installed(), ["hub", "reading", "gaming", "watch", "finance"]);
  assert.equal(destination(["--product=finance"], installed()), "finance");
  assert.throws(() => destination(["--product=content"], installed()));
});

test("cada sala instalada sozinha abre sem o hub e tem ícone próprio para a bandeja", () => {
  const options = { repoRoot: __dirname, resourcesPath: path.join(__dirname, "resources"), isPackaged: true };
  for (const id of ["reading", "gaming", "watch", "social", "content", "finance"]) {
    const installed = installedProducts(options, (file) => file.startsWith(layout(id, options).cwd) ||
      file === layout(id, options).python);
    assert.deepEqual(installed, [id]);
    assert.equal(destination([], installed), id);
    assert.equal(destination(["--product=" + id], installed), id);
    assert.ok(existsSync(path.join(__dirname, "..", "icons", id + ".ico")));
  }
});

test("só o portátil com marcador troca o perfil da casca, e o perfil de teste prevalece", () => {
  const resourcesPath = path.join(__dirname, "resources");
  const marker = path.join(resourcesPath, "portable-shell.txt");
  const shell = { isPackaged: true, resourcesPath, userDataSwitch: false };
  const portable = (options, files = [marker]) => isPortableShell(options, (file) => files.includes(file));
  assert.equal(portable(shell), true);
  // A instalação NSIS não traz o marcador e mantém o perfil padrão.
  assert.equal(portable(shell, []), false);
  assert.equal(portable({ ...shell, userDataSwitch: true }), false);
  assert.equal(portable({ ...shell, isPackaged: false }), false);
});

test("uma instância avulsa autorizada pela identidade não vira processo da bandeja", async () => {
  const { products } = require("../rooms");
  let room = "watch";
  let hasInterface = false;
  const server = http.createServer((req, res) => {
    if (req.url === "/api/health") {
      res.end(JSON.stringify({ status: "ok", room }));
    } else {
      res.setHeader("Content-Type", hasInterface ? "text/html; charset=utf-8" : "application/json");
      res.end(hasInterface ? "<!doctype html>" : "{}");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const previous = products.social.ports;
  products.social.ports = [server.address().port];
  try {
    const service = new Backend("social", { repoRoot: __dirname, resourcesPath: __dirname, prepare: assert.fail });
    await assert.rejects(service.start(), { code: "PORT_BUSY" });
    room = "social";
    await assert.rejects(service.start(), { code: "PORT_BUSY" });
    hasInterface = true;
    const portable = new Backend("social", { ...service.options, isPackaged: true });
    await assert.rejects(portable.start(), { code: "PORT_BUSY" });
    assert.equal(await service.start(), "reused");
    assert.equal(service.child, null);
    await service.stop();
    assert.equal(service.ready, false);
    assert.equal(server.listening, true);
  } finally {
    products.social.ports = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("porta ocupada por servidor TCP estrangeiro impede migração e permanece aberta", async () => {
  const { products } = require("../rooms");
  const server = net.createServer((socket) => socket.destroy());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const previous = products.reading.ports;
  products.reading.ports = [server.address().port];
  try {
    const service = new Backend("reading", { repoRoot: __dirname, resourcesPath: __dirname, prepare: assert.fail });
    await assert.rejects(service.start(), { code: "PORT_BUSY" });
    await service.stop();
    assert.equal(server.listening, true);
  } finally {
    products.reading.ports = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("hub reutiliza só a identidade esperada e preserva o processo que ocupa a porta", async () => {
  const { products } = require("../rooms");
  let identity = "social";
  const server = http.createServer((_req, res) => {
    res.setHeader("X-Room-Identity", identity);
    res.end(JSON.stringify({ status: "ok" }));
  });
  let mobileIdentity = "foreign";
  const mobile = http.createServer((_req, res) => {
    res.writeHead(403, { "X-Room-Identity": mobileIdentity });
    res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await new Promise((resolve) => mobile.listen(0, "127.0.0.1", resolve));
  const previous = products.hub.ports;
  products.hub.ports = [server.address().port, mobile.address().port];
  try {
    const service = new Backend("hub", { repoRoot: __dirname, resourcesPath: __dirname, isPackaged: false });
    await assert.rejects(service.start(), { code: "PORT_BUSY" });
    assert.equal(server.listening, true);
    identity = "hub";
    await assert.rejects(service.start(), { code: "PORT_BUSY" });
    assert.equal(mobile.listening, true);
    mobileIdentity = "hub";
    assert.equal(await service.start(), "reused");
    assert.equal(service.child, null);
    await service.stop();
    assert.equal(server.listening, true);
    const packaged = new Backend("hub", { repoRoot: __dirname, resourcesPath: __dirname, isPackaged: true });
    await assert.rejects(packaged.start(), { code: "PORT_BUSY" });
  } finally {
    products.hub.ports = previous;
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => mobile.close(resolve));
  }
});

test("seletor aceita apenas o frame principal do Reading e um diálogo por vez", async () => {
  const { createFolderChooser } = require("../rooms");
  const frame = { url: origin("reading") + "/ajustes" };
  const sender = { mainFrame: frame };
  const event = { senderFrame: frame, sender };
  const room = { webContents: sender, isDestroyed: () => false };
  let finish;
  const chooser = createFolderChooser({
    readingWindow: () => room,
    showDialog: (_parent, options) => {
      assert.deepEqual(options, { title: "Escolher biblioteca Calibre", properties: ["openDirectory"] });
      return new Promise((resolve) => { finish = resolve; });
    },
    isLocal: async (folder) => folder === "X:\\Acervo",
  });
  assert.equal(await chooser({ ...event, sender: {} }, "library"), null);
  assert.equal(await chooser({ ...event, senderFrame: { ...frame } }, "library"), null);
  frame.url = origin("hub");
  assert.equal(await chooser(event, "library"), null);
  frame.url = origin("reading");
  assert.equal(await chooser(event, "__proto__"), null);
  assert.equal(await chooser(event, {}), null);
  const picked = chooser(event, "library");
  assert.equal(await chooser(event, "library"), null);
  finish({ canceled: false, filePaths: ["X:\\Acervo"] });
  assert.equal(await picked, "X:\\Acervo");
  const remote = chooser(event, "library");
  finish({ canceled: false, filePaths: ["\\\\servidor\\acervo"] });
  assert.equal(await remote, null);
});
