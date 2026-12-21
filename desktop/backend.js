const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const readline = require("node:readline");
const { products, layout } = require("./rooms");

const PORTS = { pc: 8792, mobile: 8794 };
const local = process.env.LOCALAPPDATA || require("node:os").homedir();
const dataDir = path.join(local, "TomorrowPath");
const logDir = path.join(dataDir, "logs");
const launcher = fs.readFileSync(path.join(__dirname, "managed-server.py"), "utf8").replace(/^\uFEFF/, "");

function get(port, route, timeoutMs = 1500, maxBytes = 65536, requestOptions = {}) {
  return new Promise((resolve) => {
    const req = http.get({ ...requestOptions, host: "127.0.0.1", port, path: route, timeout: timeoutMs }, (res) => {
      let body = "";
      let size = 0;
      res.on("data", (chunk) => {
        size += chunk.length;
        if (size > maxBytes) {
          res.destroy();
          resolve(null);
        } else body += chunk;
      });
      res.on("error", () => resolve(null));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(null));
  });
}

function identifiesProduct(health, id) {
  if (health?.status !== 200) return false;
  let data;
  try { data = JSON.parse(health.body); } catch { return false; }
  if (data?.status !== "ok") return false;
  return products[id].standalone ? data.room === id : health.headers["x-room-identity"] === id;
}

async function confirmRoomIdentity(id) {
  const timeoutMs = 1500;
  // Uma conexão antiga ainda pode responder depois que outro serviço assume a porta.
  const health = await get(products[id].ports[0], "/api/health", timeoutMs, 1024, {
    agent: false, signal: AbortSignal.timeout(timeoutMs),
  });
  return identifiesProduct(health, id);
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    const finish = (busy) => { socket.destroy(); resolve(busy); };
    socket.once("connect", () => finish(true));
    socket.once("error", (err) => finish(err.code !== "ECONNREFUSED"));
    socket.setTimeout(1500, () => finish(true));
  });
}

class Backend {
  constructor(product, options) {
    this.product = product;
    this.options = options;
    this.child = null;
    this.ready = false;
    this.dir = path.join(local, products[product].folder);
  }

  async start() {
    const { python, cwd } = layout(this.product, this.options);
    const { ports, standalone } = products[this.product];
    if (this.product === "hub" && !this.options.isPackaged) {
      const health = await get(ports[0], "/api/health", 1500, 1024);
      if (identifiesProduct(health, this.product)) {
        for (const port of ports.slice(1)) {
          const response = await get(port, "/api/health", 1500, 1024);
          if ((response?.status !== 403 || response.headers["x-room-identity"] !== "hub") &&
              await portInUse(port)) {
            throw busyPort(port);
          }
        }
        this.ready = true;
        return "reused";
      }
    }
    if (standalone && !this.options.isPackaged) {
      const health = await get(ports[0], "/api/health", 1500, 1024);
      if (identifiesProduct(health, this.product)) {
        const page = await get(ports[0], "/");
        if (page?.status === 200 && /^text\/html\b/i.test(page.headers["content-type"] ?? "")) {
          this.ready = true;
          return "reused";
        }
      }
    }
    for (const port of ports) {
      if (await portInUse(port)) {
        throw busyPort(port);
      }
    }
    if (!fs.existsSync(python)) throw new Error("Python ausente em " + python);
    const overrides = this.product === "hub" || standalone ? {} : await this.options.prepare(this.product, python);
    if (this.options.quitting()) throw new Error("Encerrando o aplicativo.");
    const env = { ...process.env, ...overrides, PYTHONUTF8: "1", PYTHONUNBUFFERED: "1", PYTHONDONTWRITEBYTECODE: "1" };
    delete env.VIRTUAL_ENV;
    const logs = path.join(this.dir, "logs");
    fs.mkdirSync(logs, { recursive: true });
    const file = path.join(logs, "backend.log");
    if (fs.existsSync(file) && fs.statSync(file).size > 5 * 1024 * 1024) fs.renameSync(file, file + ".1");
    const fd = fs.openSync(file, "a");
    let child;
    try {
      child = spawn(python, ["-B", "-u", "-c", launcher, ...ports.map(String)], {
        cwd, env, windowsHide: true, stdio: ["pipe", "pipe", fd],
      });
    } finally { fs.closeSync(fd); }
    this.child = child;
    child.stdin.on("error", () => {});
    this.exited = new Promise((resolve) => child.once("close", () => {
      const unexpected = this.ready && !this.stopping;
      this.ready = false;
      this.child = null;
      if (unexpected) this.options.onExit?.(this.product);
      resolve();
    }));
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Prazo de partida excedido.")), 60000);
        const lines = readline.createInterface({ input: child.stdout });
        lines.on("line", (line) => {
          if (line === "DESKTOP_READY") { clearTimeout(timer); resolve(); }
        });
        child.once("error", (error) => { clearTimeout(timer); reject(error); });
        child.once("close", () => { clearTimeout(timer); reject(new Error("O serviço encerrou. Consulte " + file)); });
      });
      if (!this.child || this.options.quitting()) throw new Error("O serviço encerrou durante a partida.");
      this.ready = true;
      return "started";
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async stop() {
    if (!this.child) {
      this.ready = false;
      return true;
    }
    const child = this.child;
    const exited = this.exited;
    this.stopping = true;
    child.stdin.end();
    const timer = setTimeout(() => child.kill(), 10000);
    try { await exited; } finally { clearTimeout(timer); this.stopping = false; }
    return true;
  }
}

function busyPort(port) {
  const error = new Error("A porta " + port + " está em uso. Feche o serviço para iniciar pelo aplicativo.");
  error.code = "PORT_BUSY";
  return error;
}

module.exports = { Backend, PORTS, dataDir, logDir, get, portInUse, confirmRoomIdentity };
