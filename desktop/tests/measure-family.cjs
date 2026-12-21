// Uso: node desktop/tests/measure-family.cjs <TomorrowPath.exe> --isolated-host [modos]
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");
const { launch, listening, trialRoot } = require("./family-launch.cjs");
const { origin, products } = require("../rooms");

const roomIds = Object.keys(products).filter((id) => id !== "hub");
const suites = { suite: ["reading", "gaming"], "full-suite": roomIds };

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
  const powershell = path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const bytes = Number(execFileSync(powershell, ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8", timeout: 20000, windowsHide: true,
  }).trim());
  assert(bytes > 0);
  return Math.round(bytes / 1048576);
}

async function ready(page, id) {
  await page.waitForURL((url) => url.origin === origin(id), { timeout: 45000 });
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

async function measure(exe, mode, directory, checkSettings) {
  const rooms = Object.hasOwn(suites, mode) ? suites[mode] : null;
  const product = rooms ? "hub" : mode;
  const gamingPort = products.gaming.ports[0];
  const openRoom = async (app, hub, id) => {
    const next = app.waitForEvent("window");
    await hub.locator(`a[href="${origin(id)}/"]`).click();
    const page = await next;
    await ready(page, id);
    return page;
  };
  assert.equal(listening().size, 0, "Porta da família em uso antes da medição.");
  const started = performance.now();
  const app = await launch(exe, directory, [
    "--product=" + product, "--user-data-dir=" + path.join(directory, "chromium"),
  ]);
  let result;
  try {
    const first = await app.firstWindow();
    await ready(first, product);
    const firstWindowMs = Math.round(performance.now() - started);
    const opened = new Map();
    let allWindowsMs = null;
    if (rooms) {
      const doors = first.waitForResponse((response) => response.url() === `${origin("hub")}/api/rooms`);
      await first.goto(`${origin("hub")}/salas`);
      const states = await (await doors).json();
      assert.deepEqual(new Set(states.map(({ room }) => room)), new Set(roomIds));
      assert(states.every(({ state }) => state === "closed"));
      assert.deepEqual(listening(), new Set(products.hub.ports));
      for (const id of rooms) {
        opened.set(id, await openRoom(app, first, id));
      }
      allWindowsMs = Math.round(performance.now() - started);
    }
    const pid = await app.evaluate(() => process.pid);
    const activePorts = new Set([product, ...opened.keys()].flatMap((id) => products[id].ports));
    assert.deepEqual(listening(), activePorts);
    const memory = privateMiB(pid);
    let afterClosingGaming = null;
    if (opened.has("gaming")) {
      const browserWindow = await app.browserWindow(opened.get("gaming"));
      await browserWindow.evaluate((window) => window.close());
      await waitUntil(() => !listening([gamingPort]).has(gamingPort), "Jogos continuou ativo.");
      // O Chromium pode liberar o renderer um pouco depois de o Python devolver a porta.
      await wait(2000);
      activePorts.delete(gamingPort);
      assert.deepEqual(listening(), activePorts, "As demais portas devem continuar ativas após fechar Jogos.");
      afterClosingGaming = privateMiB(pid);
    }
    if (checkSettings && rooms) {
      await checkRoomSettings(opened.get("reading"), "reading");
      await checkRoomSettings(await openRoom(app, first, "gaming"), "gaming");
    } else if (checkSettings && (mode === "reading" || mode === "gaming")) {
      await checkRoomSettings(first, mode);
    }
    result = {
      mode,
      ms: allWindowsMs ?? firstWindowMs,
      firstWindowMs,
      allWindowsMs,
      privateMiB: memory,
      afterClosingGaming,
    };
  } finally {
    await app.close();
  }
  await waitUntil(() => listening().size === 0, "Porta da família ainda em uso após encerrar o aplicativo.");
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] !== "--isolated-measure") {
    const command = ["-E", "-s", "-B", path.join(__dirname, "family_fixture.py"), ...args];
    let child = spawnSync("py.exe", ["-3", ...command], { stdio: "inherit", windowsHide: true });
    if (child.error?.code === "ENOENT") {
      child = spawnSync("python.exe", command, { stdio: "inherit", windowsHide: true });
    }
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
    return;
  }
  const root = trialRoot();
  const [, exe, mode, repetition] = args;
  assert(["hub", "reading", "gaming", ...Object.keys(suites)].includes(mode));
  const run = Number(repetition);
  assert([1, 2, 3].includes(run));
  const result = await measure(exe, mode, root, run === 1);
  await fs.writeFile(path.join(root, "measurement.json"), JSON.stringify({ run, ...result }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
