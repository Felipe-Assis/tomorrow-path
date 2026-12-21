const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setImmediate: nextTurn, setTimeout: delay } = require("node:timers/promises");
const vm = require("node:vm");
const { test } = require("node:test");
const { createContentSave } = require("../content-save");
const { origin } = require("../rooms");

const contentOrigin = origin("content");
// Cabeçalho EBML sintético com DocType WebM e bytes fictícios após o cabeçalho.
const webm = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0x87, 0x42, 0x82, 0x84, 119, 101, 98, 109, 1, 2]);
const ok = { ok: true };
const error = (code) => ({ ok: false, error: code });

function fixture(t, options = {}) {
  const root = path.resolve(process.env.TP_CONTENT_SAVE_TEST_ROOT || os.tmpdir());
  const folder = fs.mkdtempSync(path.join(root, "webm-"));
  const other = folder + "-moved";
  let current = new EventEmitter();
  const window = current;
  const contents = Object.assign(new EventEmitter(), {
    mainFrame: { url: contentOrigin + "/render", origin: contentOrigin },
    getURL() { return this.mainFrame.url; },
    isDestroyed: () => false,
    isLoadingMainFrame: () => false,
  });
  Object.assign(window, { isDestroyed: () => false, webContents: contents });
  const event = { sender: contents, senderFrame: contents.mainFrame };
  const receipts = [];
  const ui = {
    pick: () => ({ canceled: false, filePaths: [folder] }),
    confirm: () => ({ response: 1 }),
    receipt: () => ({ response: 0 }),
  };
  const host = createContentSave({
    contentWindow: () => current,
    chooseDirectory: (...args) => ui.pick(...args),
    showMessageBox(parent, options) {
      if (options.type !== "info") return ui.confirm(parent, options);
      receipts.push({ parent, options });
      return ui.receipt(parent, options);
    },
    isLocal: () => true,
    ...options,
  });
  const resumeAbortedVisit = host.attach(window);
  contents.emit("did-navigate", {}, contents.mainFrame.url);
  t.after(async () => {
    await host.stop();
    for (const dir of [folder, other]) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, name));
      fs.rmdirSync(dir);
    }
  });

  const callFrom = (sender, method, ...args) => host.handlers["content:" + method](sender, ...args);
  const call = (method, ...args) => callFrom(event, method, ...args);
  async function choose() {
    const result = await call("chooseFolder", webm.length);
    assert.deepEqual(Object.keys(result).sort(), ["folderToken", "ok"]);
    return result.folderToken;
  }
  async function begin(token, filename = "video.webm") {
    const result = await call("beginSave", token, filename, webm.length);
    assert.deepEqual(Object.keys(result).sort(), ["ok", "saveId"]);
    return result.saveId;
  }
  return { folder, other, window, contents, event, ui, receipts, callFrom, call, choose, begin, host, resumeAbortedVisit,
    unsetWindow() { current = undefined; } };
}

test("escolhe e confere espaço, pede consentimento e publica as fatias sem expor o caminho", async (t) => {
  const f = fixture(t, process.platform === "win32" ? { isLocal: undefined } : {});
  let confirmations = 0;
  f.ui.confirm = (_window, options) => {
    confirmations++;
    assert.equal(options.defaultId, options.cancelId);
    assert.equal(options.checkboxLabel, "Mostrar nome e pasta após salvar");
    assert.equal(options.checkboxChecked, false);
    assert.ok(options.detail.includes("video.webm"));
    assert.ok(options.detail.includes(f.folder));
    return { response: 1 };
  };
  assert.deepEqual(await f.call("beginSave", "guessed", "video.webm", webm.length), error("invalid-folder"));
  const token = await f.choose();
  assert.deepEqual(await f.call("checkSpace", token, webm.length), ok);
  assert.equal(confirmations, 0);
  const id = await f.begin(token);
  assert.equal(confirmations, 1);
  assert.deepEqual(await f.call("beginSave", token, "outro.webm", webm.length), error("busy"));
  assert.deepEqual(await f.call("writeChunk", id, webm.slice(0, 1).buffer), ok);
  assert.deepEqual(await f.call("writeChunk", id, webm.slice(1).buffer), ok);
  assert.deepEqual(await f.call("finishSave", id), ok);
  assert.deepEqual(fs.readdirSync(f.folder), ["video.webm"]);
  assert.deepEqual(fs.readFileSync(path.join(f.folder, "video.webm")), Buffer.from(webm));
  await nextTurn();
  assert.deepEqual(f.receipts, []);
});

test("comprovante optado usa o nome e a pasta da publicação sem consultar o caminho ou esperar o diálogo", async (t) => {
  let published = false;
  const io = {
    ...fs,
    lstatSync(filename, options) {
      assert.ok(!published || filename !== path.join(f.other, "video-v2.webm"));
      return fs.lstatSync(filename, options);
    },
    linkSync(source, destination) {
      fs.linkSync(source, destination);
      published = true;
    },
  };
  const f = fixture(t, { io });
  await f.choose();
  fs.mkdirSync(f.other);
  f.ui.pick = () => ({ canceled: false, filePaths: [f.other] });
  f.ui.confirm = () => ({ response: 1, checkboxChecked: true });
  f.ui.receipt = () => new Promise(() => {});
  const id = await f.begin(await f.choose(), "video-v2.webm");
  await f.call("writeChunk", id, webm.buffer);
  assert.deepEqual(f.receipts, []);
  assert.deepEqual(await f.call("finishSave", id), ok);
  assert.deepEqual(fs.readFileSync(path.join(f.other, "video-v2.webm")), Buffer.from(webm));
  await nextTurn();
  assert.equal(f.receipts.length, 1);
  const { parent, options } = f.receipts[0];
  assert.equal(parent, f.window);
  assert.equal(options.detail, "video-v2.webm\n" + f.other);
  assert.deepEqual(options.buttons, ["Fechar"]);
  assert.equal(options.signal.aborted, false);
  f.contents.emit("did-start-navigation", { isMainFrame: true });
  assert.equal(options.signal.aborted, true);
});

test("fechar, navegar ou trocar de janela descarta o comprovante agendado", async (t) => {
  for (const reason of ["close", "navigation", "replacement"]) {
    const f = fixture(t);
    f.ui.confirm = () => ({ response: 1, checkboxChecked: true });
    const id = await f.begin(await f.choose());
    await f.call("writeChunk", id, webm.buffer);
    assert.deepEqual(await f.call("finishSave", id), ok);
    if (reason === "close") f.window.emit("close");
    else if (reason === "navigation") {
      f.contents.emit("did-start-navigation", { isMainFrame: true });
      f.contents.emit("did-navigate", {}, f.contents.getURL());
    } else f.unsetWindow();
    await nextTurn();
    assert.deepEqual(f.receipts, []);
  }
});

test("falhas síncrona e assíncrona do comprovante preservam o sucesso da gravação", async (t) => {
  const f = fixture(t);
  f.ui.confirm = () => ({ response: 1, checkboxChecked: true });
  const token = await f.choose();
  const message = new Error("caminho: " + f.folder);
  for (const [filename, mock] of [
    ["video.webm", () => { throw message; }],
    ["outro.webm", () => Promise.reject(message)],
  ]) {
    f.ui.receipt = mock;
    const id = await f.begin(token, filename);
    await f.call("writeChunk", id, webm.buffer);
    assert.deepEqual(await f.call("finishSave", id), ok);
    await nextTurn();
    assert.deepEqual(fs.readFileSync(path.join(f.folder, filename)), Buffer.from(webm));
  }
  assert.equal(f.receipts.length, 2);
});

test("uma colisão na publicação preserva o arquivo alheio e permite salvar o mesmo vídeo com outro nome", async (t) => {
  const f = fixture(t);
  const token = await f.choose();
  const id = await f.begin(token);
  await f.call("writeChunk", id, webm.buffer);
  const existing = path.join(f.folder, "video.webm");
  fs.writeFileSync(existing, "anterior");
  assert.deepEqual(await f.call("finishSave", id), error("file-exists"));
  assert.deepEqual(fs.readdirSync(f.folder), ["video.webm"]);
  assert.equal(fs.readFileSync(existing, "utf8"), "anterior");
  assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("file-exists"));
  const retry = await f.begin(token, "video-2.webm");
  await f.call("writeChunk", retry, webm.buffer);
  assert.deepEqual(await f.call("finishSave", retry), ok);
  assert.deepEqual(fs.readdirSync(f.folder), ["video-2.webm", "video.webm"]);
});

test("estima espaço disponível em bytes e remove o parcial quando o disco enche durante a escrita", async (t) => {
  let writable = true;
  let availableBlocks = 1n;
  const io = {
    ...fs,
    statfsSync: () => ({ bavail: availableBlocks, bsize: BigInt(webm.length) }),
    writeFile(fd, buffer, callback) {
      if (writable) return fs.writeFile(fd, buffer, callback);
      fs.writeFile(fd, buffer.subarray(0, 1), (error) =>
        callback(error ?? Object.assign(new Error("caminho privado"), { code: "ENOSPC" })));
    },
  };
  const f = fixture(t, { io });
  const token = await f.choose();
  availableBlocks = 0n;
  assert.deepEqual(await f.call("checkSpace", token, 1), error("no-space"));
  assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("no-space"));
  availableBlocks = 1n;
  const id = await f.begin(token);
  writable = false;
  assert.deepEqual(await f.call("writeChunk", id, webm.buffer), error("no-space"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
  writable = true;
  const retry = await f.begin(token);
  await f.call("writeChunk", retry, webm.buffer);
  assert.deepEqual(await f.call("finishSave", retry), ok);
});

test("sem hard link remove o parcial, retorna erro estável e permite escolher outra pasta", async (t) => {
  const io = { ...fs, linkSync(partial, final) {
    if (path.dirname(final) === f.folder) throw Object.assign(new Error("X:\\privado"), { code: "ENOTSUP" });
    fs.linkSync(partial, final);
  } };
  const f = fixture(t, { io });
  f.ui.confirm = () => ({ response: 1, checkboxChecked: true });
  const id = await f.begin(await f.choose());
  await f.call("writeChunk", id, webm.buffer);
  assert.deepEqual(await f.call("finishSave", id), error("write-failed"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
  await nextTurn();
  assert.deepEqual(f.receipts, []);
  fs.mkdirSync(f.other);
  f.ui.pick = () => ({ canceled: false, filePaths: [f.other] });
  const retry = await f.begin(await f.choose());
  await f.call("writeChunk", retry, webm.buffer);
  assert.deepEqual(await f.call("finishSave", retry), ok);
  assert.deepEqual(fs.readdirSync(f.other), ["video.webm"]);
});

test("uma falha inicial de fstat preserva o erro de preparação e a limpeza identifica o parcial", async (t) => {
  let first = true;
  const io = { ...fs, fstatSync(fd, options) {
    if (!first) return fs.fstatSync(fd, options);
    first = false;
    throw Object.assign(new Error("X:\\privado"), { code: "EIO" });
  } };
  const f = fixture(t, { io });
  const token = await f.choose();
  assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("write-failed"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
  assert.ok(await f.begin(token));
});

test("o WebM publicado é sucesso mesmo quando o nome parcial precisa de nova tentativa de remoção", async (t) => {
  let blocked = true;
  const io = { ...fs, unlinkSync(partial) {
    if (blocked) throw Object.assign(new Error("X:\\privado"), { code: "EPERM" });
    fs.unlinkSync(partial);
  } };
  const f = fixture(t, { io });
  const id = await f.begin(await f.choose());
  await f.call("writeChunk", id, webm.buffer);
  assert.deepEqual(await f.call("finishSave", id), ok);
  assert.equal(fs.readdirSync(f.folder).length, 2);
  assert.deepEqual(fs.readFileSync(path.join(f.folder, "video.webm")), Buffer.from(webm));
  blocked = false;
  await delay(300);
  assert.deepEqual(fs.readdirSync(f.folder), ["video.webm"]);
});

test("trocar a pasta enquanto o diálogo está aberto exige nova escolha e não grava em nenhuma delas", async (t) => {
  const f = fixture(t);
  const token = await f.choose();
  f.ui.confirm = () => {
    fs.renameSync(f.folder, f.other);
    fs.mkdirSync(f.folder);
    return { response: 1 };
  };
  assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("folder-changed"));
  assert.deepEqual(await f.call("checkSpace", token, 1), error("folder-changed"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
  assert.deepEqual(fs.readdirSync(f.other), []);
  const replacement = await f.choose();
  assert.notEqual(replacement, token);
  f.ui.confirm = () => ({ response: 1 });
  assert.ok(await f.begin(replacement));
});

test("só aceita a janela Content, o frame principal e a origem efetiva exata da visita", async (t) => {
  const f = fixture(t);
  const wrongWindow = { sender: { ...f.contents }, senderFrame: f.event.senderFrame };
  const childFrame = { ...f.event, senderFrame: { ...f.event.senderFrame } };
  for (const wrong of [wrongWindow, childFrame]) {
    assert.deepEqual(await f.callFrom(wrong, "chooseFolder", 1), error("forbidden"));
  }
  f.contents.mainFrame.origin = "null";
  assert.deepEqual(await f.call("chooseFolder", 1), error("forbidden"));
  f.contents.mainFrame.origin = contentOrigin;
  for (const url of [contentOrigin + "/other", "http://localhost:8793/render", "http://127.0.0.1:8794", "about:blank",
    "blob:" + contentOrigin + "/opaque", contentOrigin.replace("127.", "user@127.")]) {
    f.contents.mainFrame.url = url;
    assert.deepEqual(await f.call("chooseFolder", 1), error("forbidden"));
  }
  f.contents.mainFrame.url = contentOrigin + "/render";
  const token = await f.choose();
  const id = await f.begin(token);
  f.contents.emit("did-start-navigation", { isMainFrame: false });
  assert.deepEqual(await f.call("writeChunk", id, webm.buffer), ok);
  f.contents.emit("did-start-navigation", { isMainFrame: true, isSameDocument: true });
  assert.deepEqual(await f.call("finishSave", id), error("forbidden"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
  f.contents.mainFrame.url = contentOrigin + "/other";
  f.contents.emit("did-navigate-in-page", {}, f.contents.mainFrame.url, true);
  assert.deepEqual(await f.call("checkSpace", token, 1), error("invalid-folder"));
  assert.deepEqual(await f.call("finishSave", id), error("invalid-request"));
  await f.choose();
  f.unsetWindow();
  assert.deepEqual(await f.call("chooseFolder", 1), error("forbidden"));
});

test("descarta a escolha depois de navegar e aborta a confirmação depois de fechar", async (t) => {
  const f = fixture(t);
  let pick;
  f.ui.pick = () => new Promise((resolve) => { pick = resolve; });
  const old = f.call("chooseFolder", 1);
  f.contents.emit("did-start-navigation", { isMainFrame: true });
  f.contents.emit("did-navigate-in-page", {}, contentOrigin + "/other", true);
  assert.deepEqual(await f.call("chooseFolder", 1), error("forbidden"));
  f.contents.emit("did-navigate", {}, f.contents.getURL());
  pick({ canceled: false, filePaths: [f.folder] });
  assert.deepEqual(await old, error("forbidden"));

  f.ui.pick = () => ({ canceled: false, filePaths: [f.folder] });
  const token = await f.choose();
  let confirmed;
  const prompt = new Promise((resolve) => { confirmed = resolve; });
  f.ui.confirm = (_window, { signal }) => {
    confirmed(signal);
    return new Promise((resolve) => signal.addEventListener("abort", () => resolve({ response: 1 }), { once: true }));
  };
  const save = f.call("beginSave", token, "video.webm", webm.length);
  const signal = await prompt;
  f.window.emit("close");
  assert.equal(signal.aborted, true);
  assert.deepEqual(await save, error("forbidden"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
});

test("iframe bloqueado conserva a gravação e navegação abortada do frame principal abre visita sem token", async (t) => {
  const f = fixture(t);
  const token = await f.choose();
  const id = await f.begin(token);
  f.contents.emit("did-start-navigation", { isMainFrame: false });
  f.resumeAbortedVisit(false);
  f.contents.emit("did-stop-loading");
  assert.deepEqual(await f.call("writeChunk", id, webm.buffer), ok);
  assert.deepEqual(await f.call("finishSave", id), ok);

  f.contents.emit("did-start-navigation", { isMainFrame: true });
  f.contents.isLoadingMainFrame = () => true;
  f.contents.emit("did-stop-loading");
  assert.deepEqual(await f.call("checkSpace", token, 1), error("forbidden"));
  f.contents.isLoadingMainFrame = () => false;
  f.contents.emit("did-stop-loading");
  assert.deepEqual(await f.call("checkSpace", token, 1), error("invalid-folder"));
  assert.notEqual(await f.choose(), token);

  f.contents.emit("did-start-navigation", { isMainFrame: true });
  f.window.emit("close");
  f.contents.emit("did-stop-loading");
  assert.deepEqual(await f.call("chooseFolder", 1), error("forbidden"));
});

test("cancelar um diálogo ou a gravação permite repetir com o mesmo token e os mesmos dados", async (t) => {
  const f = fixture(t);
  const token = await f.choose();
  f.ui.pick = () => ({ canceled: true, filePaths: [] });
  assert.deepEqual(await f.call("chooseFolder", 1), error("cancelled"));
  f.ui.confirm = () => ({ response: 0 });
  assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("cancelled"));
  f.ui.confirm = () => ({ response: 1 });
  const id = await f.begin(token);
  await f.call("writeChunk", id, webm.buffer);
  assert.deepEqual(await f.call("cancelSave", id), ok);
  assert.deepEqual(fs.readdirSync(f.folder), []);
  const retry = await f.begin(token);
  assert.notEqual(retry, id);
  await f.call("writeChunk", retry, webm.buffer);
  assert.deepEqual(await f.call("finishSave", retry), ok);
});

test("uma navegação enquanto o fsync aguarda revoga a gravação antes de publicar", async (t) => {
  let completeSync;
  const f = fixture(t, { io: { ...fs, fsync(_fd, callback) { completeSync = callback; } } });
  const token = await f.choose();
  const id = await f.begin(token);
  await f.call("writeChunk", id, webm.buffer);
  const finish = f.call("finishSave", id);
  f.contents.emit("did-start-navigation", { isMainFrame: true });
  f.contents.emit("did-navigate", {}, f.contents.getURL());
  completeSync(null);
  assert.deepEqual(await finish, error("forbidden"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
});

test("cancelSave durante o fsync espera pelo descritor, remove o parcial e impede a publicação", async (t) => {
  let completeSync;
  const f = fixture(t, { io: { ...fs, fsync(_fd, callback) { completeSync = callback; } } });
  f.ui.confirm = () => ({ response: 1, checkboxChecked: true });
  const id = await f.begin(await f.choose());
  await f.call("writeChunk", id, webm.buffer);
  const finish = f.call("finishSave", id);
  const cancelled = f.call("cancelSave", id);
  assert.match(fs.readdirSync(f.folder)[0], /\.part$/);
  completeSync(null);
  assert.deepEqual(await finish, error("cancelled"));
  assert.deepEqual(await cancelled, ok);
  assert.deepEqual(fs.readdirSync(f.folder), []);
  await nextTurn();
  assert.deepEqual(f.receipts, []);
});

for (const blockedCleanup of [false, true]) {
  const title = blockedCleanup ? "cancelamento com remoção bloqueada retorna erro e preserva a falha primária"
    : "cancelar enquanto uma escrita aguarda fecha o parcial antes de liberar a próxima gravação";
  test(title, async (t) => {
    let completeWrite;
    let blocked = blockedCleanup;
    const io = {
      ...fs,
      writeFile(fd, bytes, callback) {
        completeWrite = blockedCleanup ? () => callback(Object.assign(new Error(), { code: "ENOSPC" }))
          : () => fs.writeFile(fd, bytes, callback);
      },
      unlinkSync(file) {
        if (blocked) throw Object.assign(new Error("X:\\privado"), { code: "EPERM" });
        fs.unlinkSync(file);
      },
    };
    const f = fixture(t, { io });
    const token = await f.choose();
    const id = await f.begin(token);
    const pending = f.call("writeChunk", id, webm.buffer);
    const cancelled = f.call("cancelSave", id);
    assert.deepEqual(await f.call("beginSave", token, "video.webm", webm.length), error("busy"));
    completeWrite();
    assert.deepEqual(await pending, error(blockedCleanup ? "no-space" : "cancelled"));
    assert.deepEqual(await cancelled, blockedCleanup ? error("write-failed") : ok);
    if (blockedCleanup) {
      assert.match(fs.readdirSync(f.folder)[0], /\.part$/);
      blocked = false;
      await delay(300);
    }
    assert.deepEqual(fs.readdirSync(f.folder), []);
    assert.ok(await f.begin(token));
  });
}

test("recusa nomes inválidos, excesso de bytes, gravação incompleta e DocType alheio ao WebM", async (t) => {
  const f = fixture(t);
  const token = await f.choose();
  for (const name of ["../video.webm", "NUL.webm", "share:video.webm", "video.mp4", "video.webm\n"]) {
    assert.deepEqual(await f.call("beginSave", token, name, 1), error("invalid-request"));
  }
  const oversized = await f.begin(token);
  assert.deepEqual(await f.call("writeChunk", oversized, new ArrayBuffer(1024 * 1024 + 1)), error("invalid-request"));
  assert.deepEqual(await f.call("finishSave", await f.begin(token)), error("invalid-request"));
  const id = await f.begin(token);
  const invalid = webm.slice();
  invalid[8] = 0;
  await f.call("writeChunk", id, invalid.buffer);
  assert.deepEqual(await f.call("finishSave", id), error("invalid-request"));
  assert.deepEqual(fs.readdirSync(f.folder), []);
});

test("o preload só expõe operações fixas no frame principal da origem recebida do Electron", async () => {
  const source = fs.readFileSync(require.resolve("../content-preload"), "utf8");
  function preload(isMainFrame, rendererOrigin, protocol = "http:") {
    let bridge;
    vm.runInNewContext(source, {
      ArrayBuffer,
      process: { isMainFrame, argv: ["--tp-content-origin=" + contentOrigin] },
      location: { origin: rendererOrigin, protocol },
      require: (name) => {
        assert.equal(name, "electron");
        return {
          contextBridge: { exposeInMainWorld(key, value) { assert.equal(key, "contentDesktop"); bridge = value; } },
          ipcRenderer: { invoke: async (...args) => args },
        };
      },
    });
    return bridge;
  }
  assert.equal(preload(false, contentOrigin), undefined);
  assert.equal(preload(true, "null"), undefined);
  assert.equal(preload(true, contentOrigin, "blob:"), undefined);
  const api = preload(true, contentOrigin);
  assert.deepEqual(Object.keys(api), ["chooseFolder", "checkSpace", "beginSave", "writeChunk", "finishSave", "cancelSave"]);
  const chunk = new ArrayBuffer(1024 * 1024);
  assert.deepEqual(await api.writeChunk("opaque", chunk), ["content:writeChunk", "opaque", chunk]);
  assert.deepEqual(await api.writeChunk("opaque", new ArrayBuffer(chunk.byteLength + 1)), ["content:writeChunk", "opaque", null]);
});
