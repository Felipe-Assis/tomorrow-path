const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const { products } = require("../rooms");

const root = path.resolve("synthetic-trial");
const appData = path.join(root, "AppData", "Roaming");
const standard = path.join(appData, require("../package.json").name);

async function run(args, launch, { env = {}, modules = {}, file = "family-lifecycle.cjs" } = {}) {
  const process = { argv: ["node", file, ...args], env: { APPDATA: appData, ...env } };
  const errors = [];
  let now = 0;
  const doubles = {
    "./family-launch.cjs": { trialRoot: () => root, ...launch },
    "node:fs": {
      existsSync: (name) => name.endsWith("app.db"),
      mkdirSync: () => {},
      realpathSync: { native: (name) => name },
      lstatSync: () => undefined,
    },
    "node:sqlite": {},
    "node:timers/promises": { setTimeout: async () => { now += 10_001; } },
    ...modules,
  };
  await runInNewContext(fs.readFileSync(path.join(__dirname, file), "utf8"), {
    require: (name) => doubles[name] ?? require(name),
    console: { error: (error) => errors.push(error), log: () => {} },
    performance: { now: () => now },
    Date: { now: () => now },
    process,
    Set,
    URL,
  });
  assert.equal(process.exitCode, errors.length ? 1 : undefined);
  return errors.map(({ message }) => message);
}

test("Reading must release its listener before the shell closes, even when health is lost", async () => {
  for (const keepListening of [false, true]) {
    const events = [];
    let acquired = false;
    let closed = false;
    class DatabaseSync {
      exec(sql) { if (sql.startsWith("UPDATE")) acquired = true; }
      close() {}
    }
    const errors = await run(["fake.exe", "reading"], {
      healthy: async () => !acquired,
      localFetch: async () => ({ json: async () => [{ requested_title: "Fixture de aquisição" }] }),
      launch: async () => ({
        firstWindow: async () => ({ waitForURL: async () => {}, evaluate: async () => "undefined" }),
        evaluate: async () => {},
        windows: () => acquired || events.includes("window closed") ? [] : [{}],
        browserWindow: async () => ({ evaluate: async () => events.push("window closed") }),
        close: async () => { closed = true; events.push("shell closed"); },
      }),
      listening: (ports) => {
        assert(acquired);
        assert.deepEqual(ports, products.reading.ports);
        events.push(closed ? "listener after close" : "listener before close");
        return new Set(keepListening && !closed ? ports : []);
      },
      secondClick: async () => {},
    }, { modules: { "node:sqlite": { DatabaseSync } } });
    assert.equal(events[1], "listener before close");
    if (keepListening) {
      assert.deepEqual(errors, ["Leitura continuou escutando após a aquisição."]);
      assert.equal(events.at(-1), "shell closed");
    } else {
      assert.deepEqual(errors, []);
      assert.deepEqual(events.slice(-2), ["shell closed", "listener after close"]);
    }
  }
});

test("Hub rejects a mobile listener left behind after its shell closes", async () => {
  let visible = true;
  let closed = false;
  const errors = await run(["fake.exe", "hub"], {
    healthy: async () => true,
    launch: async () => ({
      firstWindow: async () => ({ waitForURL: async () => {} }),
      evaluate: async () => {},
      windows: () => [{}],
      browserWindow: async () => ({ evaluate: async (call) => call({
        close: () => { visible = false; }, isVisible: () => visible,
      }) }),
      close: async () => { closed = true; },
    }),
    listening: (ports) => {
      assert(closed);
      assert.deepEqual(ports, products.hub.ports);
      return new Set([products.hub.ports[1]]);
    },
    secondClick: async () => { visible = true; },
  });
  assert.deepEqual(errors, ["O serviço continuou escutando após encerrar o aplicativo."]);
});

test("side-by-side requires synthetic appData before starting the unpinned portable shell", async () => {
  const outside = path.join(path.dirname(root), "outside-roaming");
  const probeProfile = path.join(root, "portable-probe-chromium");
  const portableExe = "portable.exe";
  const alternateExe = "installed.exe";
  for (const [installedExe, environmentAppData, installedAppData, probeAppData, expected, probeLingers] of [
    [alternateExe, outside, appData, appData, []],
    [alternateExe, appData, outside, appData, ["installed"]],
    [alternateExe, appData, appData, outside, ["installed", "probe"]],
    [alternateExe, appData, appData, appData, ["installed", "probe"], true],
    [alternateExe, appData, appData, appData, ["installed", "probe", "portable"]],
    [portableExe, appData, appData, appData, ["installed", "portable"]],
  ]) {
    const launches = [];
    const closed = [];
    let probePortChecked = false;
    const errors = await run([portableExe, "side-by-side", "watch", installedExe], {
      healthy: async () => true,
      launch: async (exe, cwd, args) => {
        const pinned = args.find((arg) => arg.startsWith("--user-data-dir="));
        const instance = args.includes("--product=hub") ? "installed" : pinned ? "probe" : "portable";
        assert.equal(cwd, root);
        assert.equal(exe, instance === "installed" ? installedExe : portableExe);
        if (instance === "probe") assert.equal(pinned, "--user-data-dir=" + probeProfile);
        if (instance === "portable") {
          assert.deepEqual(Array.from(args), ["--product=watch"]);
          assert.equal(probePortChecked, installedExe !== portableExe);
        }
        launches.push(instance);
        const userData = pinned ? pinned.slice("--user-data-dir=".length) : standard + "-portable";
        const electronAppData = instance === "probe" ? probeAppData : installedAppData;
        return {
          firstWindow: async () => ({ waitForURL: async () => {} }),
          evaluate: async (call) => call({
            app: { getPath: (kind) => kind === "appData" ? electronAppData : userData }, dialog: {},
          }),
          windows: () => [{}],
          close: async () => closed.push(instance),
        };
      },
      listening: (ports) => {
        if (launches.at(-1) === "probe") {
          assert.deepEqual(closed, ["probe"]);
          assert.deepEqual(ports, products.watch.ports);
          probePortChecked = true;
          if (probeLingers) return new Set(ports);
        } else {
          assert.deepEqual(closed.slice(-2), ["portable", "installed"]);
          assert.deepEqual(Array.from(ports), [...products.watch.ports, ...products.hub.ports]);
        }
        return new Set();
      },
    }, { env: { APPDATA: environmentAppData } });
    assert.deepEqual(launches, expected);
    if (expected.includes("portable")) {
      assert.deepEqual(errors, []);
    } else {
      assert.match(errors[0], probeLingers ? /sondagem do portátil deixou a sala escutando/ : /appData|APPDATA/);
      assert.deepEqual(closed, expected.toReversed());
    }
  }
});

test("measurement fails if the listener persists after closing the application", async () => {
  let phase = "initial";
  const errors = await run(["--isolated-measure", "fake.exe", "reading", "2"], {
    launch: async () => {
      phase = "open";
      return {
        firstWindow: async () => ({
          waitForURL: async () => {},
          getByRole: () => ({ first: () => ({ waitFor: async () => {} }) }),
        }),
        evaluate: async () => 123,
        close: async () => { phase = "closed"; },
      };
    },
    listening: () => new Set(phase === "initial" ? [] : products.reading.ports),
  }, {
    env: { SystemRoot: root },
    file: "measure-family.cjs",
    modules: {
      "node:child_process": { execFileSync: () => "1048576" },
      "node:fs/promises": { writeFile: async () => assert.fail("A failed measurement must not write a report") },
    },
  });
  assert.equal(phase, "closed");
  assert.deepEqual(errors, ["Porta da família ainda em uso após encerrar o aplicativo."]);
});

test("measurement samples memory after closing Gaming only if the other rooms still listen", async () => {
  for (const readingRemains of [true, false]) {
    const ports = new Set();
    const roomsToOpen = ["reading", "gaming"];
    let samples = 0;
    let report;
    const page = {
      waitForURL: async () => {},
      getByRole: () => ({ first: () => ({ waitFor: async () => {} }) }),
      waitForResponse: async () => ({ json: async () => Object.keys(products)
        .filter((room) => room !== "hub").map((room) => ({ room, state: "closed" })) }),
      goto: async () => {},
      locator: () => ({ click: async () => {
        for (const port of products[roomsToOpen.shift()].ports) ports.add(port);
      } }),
    };
    const errors = await run(["--isolated-measure", "fake.exe", "suite", "2"], {
      launch: async () => {
        for (const port of products.hub.ports) ports.add(port);
        return {
          firstWindow: async () => page,
          waitForEvent: async () => page,
          evaluate: async () => 123,
          browserWindow: async () => ({ evaluate: async (call) => call({ close: () => {
            ports.delete(products.gaming.ports[0]);
            if (!readingRemains) ports.delete(products.reading.ports[0]);
          } }) }),
          close: async () => ports.clear(),
        };
      },
      listening: (selected = [...ports]) => new Set(selected.filter((port) => ports.has(port))),
    }, {
      env: { SystemRoot: root },
      file: "measure-family.cjs",
      modules: {
        "node:child_process": { execFileSync: () => String(++samples * 1048576) },
        "node:fs/promises": { writeFile: async (_file, data) => { report = JSON.parse(data); } },
      },
    });
    assert.equal(ports.size, 0);
    assert.equal(samples, readingRemains ? 2 : 1);
    if (readingRemains) {
      assert.deepEqual(errors, []);
      assert.equal(report.afterClosingGaming, 2);
    } else {
      assert.match(errors[0], /demais portas devem continuar ativas/);
      assert.equal(report, undefined);
    }
  }
});
