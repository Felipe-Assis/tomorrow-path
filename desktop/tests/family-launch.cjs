const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { createRequire } = require("node:module");
const { products } = require("../rooms");

const familyPorts = Object.values(products).flatMap(({ ports }) => ports);

function listening(ports = familyPorts) {
  // Inspect the listener table without opening TCP connections to absent or foreign rooms.
  return new Set(JSON.parse(execFileSync(process.env.TP_FAMILY_PYTHON, [
    "-E", "-S", "-B", path.join(__dirname, "local_network.py"), String(process.pid), ...ports.map(String),
  ], { encoding: "utf8", timeout: 5000, windowsHide: true })));
}

function trialRoot() {
  assert.equal(process.env.TOMORROW_PATH_FRESH_PROFILE, "1");
  assert(process.env.TP_FAMILY_JOB, "Use the Python desktop trial runner.");
  const root = fs.realpathSync(process.env.TP_FAMILY_ROOT);
  for (const value of [process.cwd(), process.env.LOCALAPPDATA, process.env.USERPROFILE, process.env.TEMP]) {
    assert.equal(fs.realpathSync(value), root);
  }
  listening([]); // Authenticate this controller's membership before it can launch Electron.
  return root;
}

function chromiumArgs(args) {
  const flags = JSON.parse(process.env.TP_FAMILY_CHROMIUM);
  assert(flags.some((flag) => flag.startsWith("--proxy-server=http://127.0.0.1:")));
  return [...args, ...flags];
}

async function launch(executablePath, root, args) {
  const { _electron } = createRequire(path.resolve(__dirname, "../../frontend/package.json"))("playwright");
  const app = await _electron.launch({ executablePath, cwd: root, args: chromiumArgs(args) });
  try {
    await app.evaluate(({ shell }) => {
      shell.openExternal = async () => {
        const fs = process.getBuiltinModule("fs");
        const path = process.getBuiltinModule("path");
        fs.writeFileSync(path.join(process.env.TP_FAMILY_ROOT, "external-open"), "blocked\n");
      };
    });
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}

async function secondClick(exe, root, args) {
  const proc = spawn(exe, chromiumArgs(args), { cwd: root, windowsHide: true, stdio: "ignore" });
  await new Promise((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code) => code === 0 ? resolve() : reject(new Error("Segunda instância: " + code)));
  });
}

async function localFetch(port, route) {
  if (!listening([port]).has(port)) return null;
  return fetch(`http://127.0.0.1:${port}${route}`, {
    redirect: "error", signal: AbortSignal.timeout(1000),
  });
}

async function healthy(port) {
  try {
    const response = await localFetch(port, "/api/health");
    return !!response?.ok && (await response.json()).status === "ok";
  } catch (error) {
    if (error instanceof TypeError || error.name === "TimeoutError") return false;
    throw error;
  }
}

module.exports = { healthy, launch, listening, localFetch, secondClick, trialRoot };
