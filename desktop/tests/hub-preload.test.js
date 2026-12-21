const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { Script } = require("node:vm");
const rooms = require("../rooms");

const desktop = path.resolve(__dirname, "..");
const hubOrigin = rooms.origin("hub");
const preload = new Script(readFileSync(path.join(desktop, "hub-preload.js"), "utf8"));
const main = new Script(`${readFileSync(path.join(desktop, "main.js"), "utf8")}\n({ roomWindow, queues });`);

function bridge({ url = hubOrigin, isMainFrame = true, documentOrigin, args }) {
  const location = new URL(url);
  const exposed = {};
  preload.runInNewContext({
    require: (name) => {
      assert.equal(name, "electron");
      return { contextBridge: { exposeInMainWorld: (key, api) => { exposed[key] = structuredClone(api); } } };
    },
    location,
    window: { origin: documentOrigin ?? location.origin },
    process: { isMainFrame, argv: ["electron", ...args] },
  });
  return exposed;
}

function fakeMain(installed, confirmRoomIdentity = assert.fail) {
  const openedInBrowser = [];
  const startedProducts = [];
  const messages = [];
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.webContents = {
        getURL: () => this.url,
        setWindowOpenHandler: (handler) => { this.openPopup = handler; },
        on: (event, handler) => { this[event] = handler; },
      };
    }
    on() {}
    loadURL(url) { this.url = url; }
    isDestroyed() { return false; }
    isMinimized() { return false; }
    show() {}
    focus() {}
    getTitle() { return this.options.title; }
  }
  class Backend {
    constructor(id) { this.id = id; }
    async start() { startedProducts.push(this.id); }
  }
  const modules = {
    electron: {
      app: { commandLine: { hasSwitch: () => false }, getPath: () => "profile", requestSingleInstanceLock: () => false, quit() {} },
      BrowserWindow,
      ipcMain: { handle() {}, on() {} },
      dialog: { showMessageBox: async (_window, options) => { messages.push(options); } },
      shell: { openExternal: (url) => { openedInBrowser.push(url); } },
    },
    "node:path": path,
    "node:fs": { readFileSync: () => "{}", existsSync: () => false },
    "./rooms": { ...rooms, installedProducts: () => installed },
    "./backend": { Backend, confirmRoomIdentity },
    "./room-data": {},
    "./notifications": {},
    "./capture-core": { createCaptureHost: () => ({}) },
    "./content-save": { createContentSave: () => ({ handlers: {}, attach() {} }) },
    "./reminders-core": {},
  };
  const { roomWindow, queues } = main.runInNewContext({
    require: (name) => modules[name], __dirname: desktop, process: { argv: [], resourcesPath: "resources" }, clearInterval,
  });
  return { roomWindow, queues, openedInBrowser, startedProducts, messages };
}

test("only the Hub receives the resolved installation list and its packaged preload", () => {
  for (const ids of [[], ["reading", "finance"], Object.keys(rooms.products).filter((id) => id !== "hub")]) {
    const { roomWindow } = fakeMain(["hub", ...ids]);
    const { preload: hubPreload, additionalArguments, ...security } = roomWindow("hub").options.webPreferences;
    assert.equal(hubPreload, path.join(desktop, "hub-preload.js"));
    assert.deepEqual(security, { contextIsolation: true, nodeIntegration: false, sandbox: true });
    assert.equal(additionalArguments.length, 1);
    assert.deepEqual(bridge({ url: hubOrigin + "/salas", args: additionalArguments }), {
      tomorrowPathDesktop: { rooms: ids },
    });
    for (const id of ids) {
      const roomPrefs = roomWindow(id).options.webPreferences;
      assert.notEqual(roomPrefs.preload, hubPreload, id);
      assert.ok(!(roomPrefs.additionalArguments ?? []).some((arg) => arg.startsWith("--tp-hub-rooms")), id);
    }
  }
  assert.ok(require("../package.json").build.files.includes("hub-preload.js"));
});

test("the Hub bridge is absent outside its HTTP top frame", () => {
  for (const frame of [
    { isMainFrame: false },
    { documentOrigin: "null" },
    { url: "about:blank", documentOrigin: hubOrigin },
    { url: `blob:${hubOrigin}/1`, documentOrigin: hubOrigin },
    { url: "file:///status.html" },
    { url: "http://localhost:8792" },
    { url: "https://127.0.0.1:8792" },
    { url: rooms.origin("content") },
  ]) {
    assert.deepEqual(bridge({ ...frame, args: ['--tp-hub-rooms=["reading"]'] }), {}, JSON.stringify(frame));
  }
});

test("the Hub bridge rejects missing, repeated and invalid metadata", () => {
  const flag = "--tp-hub-rooms";
  const valid = `${flag}=["reading"]`;
  for (const args of [[], [flag], [valid, flag], [valid, valid],
    ...["", "[", "null", '"reading"', '["reading",1]', '["reading","hub"]',
      '["unknown"]', '["reading","reading"]', '["http://127.0.0.1:8788/"]'].map((value) => [`${flag}=${value}`]),
  ]) {
    assert.deepEqual(bridge({ args }), {}, JSON.stringify(args));
  }
});

test("Hub links start installed rooms and leave ordinary HTTPS links in the browser", async () => {
  const { roomWindow, queues, openedInBrowser, startedProducts } = fakeMain(["hub", "reading"]);
  const hub = roomWindow("hub");
  hub.loadURL(hubOrigin + "/salas");
  assert.equal(hub.openPopup({ url: rooms.origin("reading") + "/" }).action, "deny");
  await queues.get("reading");
  assert.deepEqual(startedProducts, ["reading"]);
  assert.deepEqual(openedInBrowser, []);

  const external = "https://example.test/";
  assert.equal(hub.openPopup({ url: external }).action, "deny");
  assert.deepEqual(openedInBrowser, [external]);
  assert.deepEqual(startedProducts, ["reading"]);
});

test("each Hub click on an absent room confirms its current identity before opening", async () => {
  let answer;
  const checked = [];
  const { roomWindow, openedInBrowser, startedProducts, messages } = fakeMain(["hub"], (id) => {
    checked.push(id);
    return new Promise((resolve) => { answer = resolve; });
  });
  const hub = roomWindow("hub");
  hub.loadURL(hubOrigin + "/salas");
  const external = rooms.origin("reading") + "/";
  assert.equal(hub.openPopup({ url: external }).action, "deny");
  assert.deepEqual(checked, ["reading"]);
  assert.deepEqual(openedInBrowser, []);
  answer(true);
  await new Promise(setImmediate);
  assert.deepEqual(openedInBrowser, [external]);

  // A porta já confirmada agora pertence a outro serviço.
  let prevented = false;
  hub["will-navigate"]({ preventDefault: () => { prevented = true; } }, external);
  assert.equal(prevented, true);
  assert.deepEqual(checked, ["reading", "reading"]);
  answer(false);
  await new Promise(setImmediate);
  assert.deepEqual(openedInBrowser, [external]);
  assert.deepEqual(startedProducts, []);
  assert.equal(messages.length, 1);
  assert.match(messages[0].message, /identidade da sala avulsa/);
  assert.match(messages[0].detail, /atalho próprio.*versão anterior/);
});
