// Sobe e derruba o backend Python do TomorrowPath (docs/plan/10-app-desktop-electron.md, fase 1).
const { spawn, execFile } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const PORTS = { pc: 8792, mobile: 8794 };
const HEALTH_TIMEOUT_MS = 60_000;
const LOG_ROTATE_BYTES = 5 * 1024 * 1024;

const dataDir = path.join(process.env.LOCALAPPDATA || require("node:os").homedir(), "TomorrowPath");
const logDir = path.join(dataDir, "logs");

function layout(isPackaged, resourcesPath, repoRoot) {
  if (isPackaged) {
    return { python: path.join(resourcesPath, "python", "python.exe"), cwd: path.join(resourcesPath, "app") };
  }
  const venv = path.join(repoRoot, ".venv", "Scripts", "python.exe");
  return { python: venv, cwd: repoRoot };
}

function get(port, route, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: route, timeout: timeoutMs }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode, body }));
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(null));
  });
}

async function isHealthy(port = PORTS.pc) {
  const res = await get(port, "/api/health");
  return res !== null && res.status === 200 && res.body.includes('"ok"');
}

async function portInUse(port) {
  return (await get(port, "/")) !== null;
}

function openLog() {
  fs.mkdirSync(logDir, { recursive: true });
  const file = path.join(logDir, "backend.log");
  try {
    if (fs.statSync(file).size > LOG_ROTATE_BYTES) fs.renameSync(file, `${file}.1`);
  } catch {
    // Sem log anterior: nada a girar.
  }
  return fs.openSync(file, "a");
}

class Backend {
  constructor(options) {
    this.options = options;
    this.child = null;
  }

  // Devolve "reused" se já havia um backend saudável (não é nosso, não derrubamos) ou "started".
  async start() {
    // Só o modo de desenvolvimento reaproveita um backend já no ar. No pacote, qualquer coisa na
    // porta é recusada: o /api/health não prova quem está do outro lado.
    if (!this.options.isPackaged && (await isHealthy())) return "reused";
    if (await portInUse(PORTS.pc)) {
      throw new Error(`A porta ${PORTS.pc} está ocupada. Feche o programa que a usa (ou um TomorrowPath que ficou aberto) e tente de novo.`);
    }
    const { python, cwd } = layout(this.options.isPackaged, this.options.resourcesPath, this.options.repoRoot);
    if (!fs.existsSync(python)) throw new Error(`Python não encontrado em ${python}.`);
    const env = { ...process.env, PYTHONUTF8: "1", PYTHONUNBUFFERED: "1" };
    delete env.VIRTUAL_ENV;
    const log = openLog();
    this.child = spawn(python, ["run.py"], { cwd, env, windowsHide: true, stdio: ["ignore", log, log] });
    fs.closeSync(log);
    let exited = null;
    this.child.on("exit", (code) => (exited = code));
    const deadline = Date.now() + HEALTH_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (exited !== null) {
        this.child = null;
        throw new Error(`O backend encerrou na partida (código ${exited}). Veja ${path.join(logDir, "backend.log")}.`);
      }
      if (await isHealthy()) return "started";
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    await this.stop();
    throw new Error("O backend não respondeu em 60 segundos.");
  }

  // Mata a árvore inteira e confere que as duas portas ficaram livres.
  async stop() {
    const child = this.child;
    this.child = null;
    if (!child || child.exitCode !== null) return true;
    await new Promise((resolve) => {
      execFile("taskkill", ["/PID", String(child.pid), "/T", "/F"], () => resolve());
    });
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (!(await portInUse(PORTS.pc)) && !(await portInUse(PORTS.mobile))) return true;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return false;
  }
}

module.exports = { Backend, PORTS, dataDir, logDir, get };
