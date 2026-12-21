import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync,
} from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const parent = path.dirname(root);
const require = createRequire(path.join(root, "frontend/package.json"));
const loopback = "127.0.0.1";
const mobileApi = "/api/mobile/room-capture";
const stepTimeout = 12_000;
const fixedNow = new Date("2026-12-21T15:00:00Z");
const children = [];
const listeners = [];
const windows = process.platform === "win32";
const run = new AbortController();
let launching;
let applicationProxy;
let sandbox;
let tempBase;
let stage = "pré-requisitos";

class Failure extends Error {}

function check(condition, message) {
  if (!condition) throw new Failure(message);
}

function running() {
  run.signal.throwIfAborted();
}

async function within(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Failure(message)), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

function isWithin(directory, target) {
  const relative = path.relative(directory, target);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." &&
    !relative.startsWith(".." + path.sep));
}

function localPath(value, label) {
  check(!/^[\\/]{2}/.test(value), `${label} precisa ser local`);
  check(existsSync(value), `${label} ausente`);
  const resolved = realpathSync(value);
  check(!/^[\\/]{2}/.test(resolved), `${label} precisa ser local`);
  return resolved;
}

function cleanEnv(home) {
  const names = ["SystemRoot", "WINDIR", "SystemDrive", "LANG", "LC_ALL", "TZ"];
  return {
    ...Object.fromEntries(names.flatMap(name => process.env[name] ? [[name, process.env[name]]] : [])),
    HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home,
    XDG_CONFIG_HOME: home, XDG_CACHE_HOME: home, XDG_DATA_HOME: home,
    TEMP: home, TMP: home, TMPDIR: home, PYTHON_DOTENV_DISABLED: "1",
  };
}

async function boot(service, { source, python }, ports = []) {
  running();
  const home = path.join(sandbox, service);
  mkdirSync(home);
  const child = spawn(python, [
    "-I", "-B", "-u", "-X", "utf8",
    fileURLToPath(new URL("room_capture_server.py", import.meta.url)),
    service, source, home, ...ports.map(String),
  ], {
    cwd: home, env: cleanEnv(home), stdio: ["pipe", "pipe", "ignore"], windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout });
  const exited = new Promise(resolve => {
    child.once("close", resolve);
    child.once("error", () => resolve(-1));
    child.stdin.on("error", () => {}); // O processo pode fechar antes do próximo comando.
  });
  children.push({ service, child, exited });
  const next = async (ms, command) => {
    const abort = new AbortController();
    try {
      const line = once(lines, "line", { signal: abort.signal }).then(([value]) => value);
      if (command) child.stdin.write(command + "\n");
      const row = await within(
        Promise.race([line, exited.then(() => { throw new Failure(`${service} encerrou`); })]),
        ms, `tempo esgotado no processo ${service}`,
      );
      if (/^failure [\p{L}\d ,_-]+$/u.test(row)) throw new Failure(`${service}: ${row.slice(8)}`);
      return row;
    } finally {
      abort.abort();
    }
  };
  const address = await next(50_000);
  const port = Number(/^port (\d+)$/.exec(address)?.[1]);
  check(Number.isInteger(port) && port > 0 && port <= 65535, `${service} não confirmou a porta`);
  const verify = async evidence => {
    running();
    check(await next(stepTimeout, `verify ${evidence}`) === "verified", `${service} não confirmou a verificação`);
  };
  return {
    port,
    url: `http://${loopback}:${port}`,
    verify,
  };
}

async function listen(server) {
  running();
  listeners.push(server);
  const ready = once(server, "listening");
  server.listen({ host: loopback, port: 0, exclusive: true });
  await within(ready, 5_000, "proxy local não abriu");
  return server.address().port;
}

async function browserProxy(origins) {
  const denied = new Set();
  const tunnels = { connect: 0, upgrade: 0 };
  const proxy = http.createServer((request, response) => {
    let target;
    try { target = new URL(request.url); } catch { /* Somente URLs absolutas entram no proxy. */ }
    if (!target || !origins.has(target.origin) || target.username || target.password ||
        request.headers.host !== target.host) {
      denied.add(target?.origin ?? "");
      response.writeHead(403).end();
      return;
    }
    const upstream = http.request({
      hostname: loopback, port: target.port, path: target.pathname + target.search,
      method: request.method, headers: request.headers, agent: false,
      timeout: stepTimeout,
    }, result => {
      response.writeHead(result.statusCode, result.headers);
      result.pipe(response);
    });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => response.destroy());
    response.on("close", () => upstream.destroy());
    request.on("error", () => upstream.destroy());
    request.pipe(upstream);
  });
  // CONNECT e Upgrade não podem criar túneis nem contornar a lista de origens.
  for (const event of ["connect", "upgrade"]) {
    proxy.on(event, (_, socket) => {
      tunnels[event]++;
      socket.destroy();
    });
  }
  return { port: await listen(proxy), denied, tunnels };
}

async function verifyProxy(context, proxy) {
  let reached = false;
  const decoy = http.createServer((_, response) => response.writeHead(200).end());
  decoy.on("connection", () => { reached = true; });
  const otherPort = await listen(decoy);
  const authority = `${loopback}:${otherPort}`;
  const page = await context.newPage();
  try {
    for (const origin of [`http://${authority}`, "http://room-capture.invalid"]) {
      const result = await page.goto(origin);
      check(result?.status() === 403 && proxy.denied.delete(origin), "o navegador não usou a lista do proxy");
    }
    const connectBefore = proxy.tunnels.connect;
    const https = await page.goto(`https://${authority}`).catch(() => null);
    check(https === null && proxy.tunnels.connect === connectBefore + 1, "o navegador não teve o CONNECT recusado");
    proxy.tunnels.connect--;

    const upgradeBefore = proxy.tunnels.upgrade;
    const request = http.request({
      hostname: loopback, port: proxy.port, path: `http://${authority}/`,
      headers: { Host: authority, Connection: "Upgrade", Upgrade: "websocket" },
      signal: AbortSignal.timeout(stepTimeout),
    });
    // Solicite Upgrade ao próprio proxy sem abrir uma conexão WebSocket no sistema.
    const refused = new Promise(resolve => {
      request.once("error", error => resolve(error.code === "ECONNRESET"));
      request.once("response", response => { response.resume(); resolve(false); });
      request.once("upgrade", (_, socket) => { socket.destroy(); resolve(false); });
    });
    request.end();
    check(await refused && proxy.tunnels.upgrade === upgradeBefore + 1, "o proxy não recusou Upgrade");
    proxy.tunnels.upgrade--;
    check(!reached, "o navegador alcançou outro serviço local");
  } finally {
    await page.close();
  }
  console.log("OK proxy recusou outra origem, outra porta, CONNECT e Upgrade");
}

async function exercise({ hub, content, social }, pc, mobile, expect) {
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const operationOf = request => {
    if (request.url() !== hub.url + mobileApi || request.method() !== "POST") return null;
    try { return request.postDataJSON(); } catch { return null; }
  };
  const visible = locator => {
    running();
    return expect(locator).toBeVisible({ timeout: stepTimeout });
  };
  let pageError = false;
  for (const ctx of [pc, mobile]) {
    ctx.setDefaultTimeout(stepTimeout);
    ctx.on("page", page => page.on("pageerror", () => { pageError = true; }));
  }
  await pc.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async value => { window.roomCaptureClipboard = value; },
    } });
  });
  const desk = await pc.newPage();
  await desk.clock.setFixedTime(fixedNow);
  await desk.goto(hub.url + "/salas");
  await desk.getByText("Autorizar o celular no Content ou no Social", { exact: true }).click();

  async function pair(room, name, place, choice) {
    stage = `pareamento de ${name}`;
    const page = await pc.newPage();
    await page.goto(room.url);
    await button(page, "Cópia de segurança").click();
    await button(page, "Conectar salas").click();
    const dialog = page.getByRole("dialog", { name: "Conectar salas" });
    await button(dialog, "Celular").click();
    if (name === "Social") await dialog.getByLabel("Contexto").selectOption("work");
    await button(dialog, "Gerar código para " + place).click();
    await button(dialog, "Copiar código").click();
    await desk.getByRole("radio", { name: choice }).check();
    const code = await page.evaluate(() => {
      const value = window.roomCaptureClipboard;
      delete window.roomCaptureClipboard;
      return value;
    });
    check(/^[a-f0-9]{64}$/.test(code), "a sala não entregou um código sintético");
    await desk.getByLabel(`Código do ${name} Room`).fill(code);
    await button(desk, "Autorizar celular").click();
    await visible(button(desk, `Retirar autorização do ${name} Room`));
    await page.bringToFront();
    await visible(dialog.getByRole("heading", { name: "Acesso autorizado para " + place }));
    return dialog;
  }

  await pair(content, "Content", "Biblioteca local", /Content Room/);
  const socialDialog = await pair(social, "Social", "Trabalho", /Social Room, Trabalho/);
  console.log("OK pareamento pela interface do PC nas duas salas");

  stage = "atalho /m e rascunho offline";
  const page = await mobile.newPage();
  await page.clock.setFixedTime(fixedNow);
  const sends = [];
  let wrongBody = false;
  mobile.on("request", request => {
    if (request.url() !== hub.url + mobileApi || request.method() !== "POST") return;
    const operation = operationOf(request);
    if (!operation || !["save", "destinations"].includes(operation.kind)) wrongBody = true;
    if (operation?.kind === "save") sends.push(operation);
  });
  const area = page.getByRole("region", { name: "Escrever para as salas", exact: true });
  const open = () => button(page, "Escrever nas salas").click();
  const ui = async (name, perform) => {
    try {
      await perform();
    } catch {
      throw new Failure(`controle indisponível (${name})`);
    }
  };
  const act = name => {
    running();
    return ui(name, () => button(area, name).click());
  };
  const select = name => ui(String(name), () => area.getByRole("button", { name }).click());
  const fill = (name, value) => ui(name, () => area.getByLabel(name, { exact: true }).fill(value));
  const status = value => visible(area.getByText(value, { exact: true }));
  const noSends = count => {
    check(!wrongBody, "o celular enviou um corpo inválido");
    check(sends.length === count, "a quantidade de envios divergiu da esperada");
  };
  await page.goto(hub.url + "/m");
  await open();
  await select(/^Pauta/);
  await act("Guardar neste celular");
  await visible(area.getByLabel("Título"));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker?.controller), {
    timeout: stepTimeout,
  }).toBe(true);
  await mobile.setOffline(true);
  await fill("Título", "Pauta sintética");
  await fill("Texto público", "Texto sintético inicial");
  await act("Guardar pauta");
  await status("Ainda não enviada");
  await page.reload({ waitUntil: "domcontentloaded" });
  await open();
  await select(/^Pauta/);
  await status("Pauta sintética");
  await status("Ainda não enviada");
  noSends(0);
  stage = "reconexão sem envio automático";
  await act("Voltar");
  await mobile.setOffline(false);
  await button(page, "Atualizar e enviar pendentes").click();
  await Promise.all([
    page.waitForResponse(response => response.ok() && operationOf(response.request())?.kind === "destinations"),
    act("Conferir de novo"),
  ]);
  await select(/^Pauta/);
  await status("Ainda não enviada");
  noSends(0);
  await Promise.all([content.verify(0), social.verify(0)]);
  console.log("OK rascunho após recarregar offline e reconectar sem envio");

  async function replay(operation, scope = operation.scope) {
    return within(page.evaluate(async ({ route, body, timeout }) => {
      const response = await fetch(route, {
        method: "POST", headers: { "Content-Type": "application/json", "X-TomorrowPath": "1" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) return null;
      const receipt = await response.json();
      return {
        status: receipt.status,
        revision: receipt.revision,
        sameIds: receipt.draft_id === body.draft_id && receipt.request_id === body.request_id,
      };
    }, { route: mobileApi, body: { ...operation, scope }, timeout: stepTimeout }),
    stepTimeout, "tempo esgotado no reenvio de confirmação");
  }

  async function verifyDelivery(room, name, scope, sentStatus, before) {
    await status(sentStatus);
    noSends(before + 1);
    const operation = sends.at(-1);
    check(operation.room === name && operation.scope === scope, "o envio saiu para sala ou escopo incorreto");
    await room.verify(1);
    const duplicate = await replay(operation);
    check(duplicate?.status === "saved" && duplicate.revision === 1 && duplicate.sameIds,
      "o mesmo envio não devolveu o recibo original");
    await room.verify(1);
    return operation;
  }

  stage = "envio explícito e duplicata no Content";
  await act("Enviar pauta");
  await verifyDelivery(content, "content", "default", "Recebida", 0);
  stage = "correção no Content";
  await act("Corrigir pauta");
  await fill("Texto público", "Texto sintético corrigido");
  await act("Guardar correção");
  await act("Enviar correção");
  await status("Recebida");
  noSends(3);
  await content.verify(2);
  await visible(area.getByText(/Peças.*título/iu));
  console.log("OK envio, duplicata e correção em Content / Biblioteca local");

  stage = "envio explícito e duplicata no Social";
  await act("Voltar");
  await select(/^Retorno/);
  await act("Guardar neste celular");
  await fill("Pessoa", "Pessoa sintética");
  await fill("Combinado", "Separar desenhos");
  await act("Em 7 dias");
  await fill("Rascunho", "Retorno sintético inicial");
  await act("Guardar retorno");
  noSends(3);
  await act("Enviar retorno");
  const socialOperation = await verifyDelivery(social, "social", "work", "Recebido", 3);
  const otherScope = await replay(socialOperation, "personal");
  check(otherScope?.status === "unavailable" && otherScope.sameIds, "Social aceitou um escopo diferente");
  await social.verify(1);
  stage = "correção no Social";
  await act("Corrigir retorno");
  check(await area.getByRole("textbox").count() === 1, "a correção liberou campos fixos");
  await fill("Rascunho", "Retorno sintético corrigido");
  await act("Guardar correção");
  await act("Enviar correção");
  await status("Recebido");
  noSends(7);
  await social.verify(2);
  await visible(area.getByText(/Trabalho.*pessoa/iu));
  console.log("OK envio, duplicata, escopo e correção em Social / Trabalho");

  stage = "revogação pelo Social";
  await act("Corrigir retorno");
  await fill("Rascunho", "Texto sintético após revogação");
  await act("Guardar correção");
  await button(socialDialog, "Interromper acesso").click();
  await visible(socialDialog.getByText(/^Acesso interrompido\. Os textos já recebidos continuam na sala\./));
  await act("Enviar correção");
  await visible(area.getByText(/permissão.*Social Room/i).first());
  noSends(7);
  await visible(area.getByText(/Conectar salas.*Celular.*Trabalho.*Salas/iu));
  await content.verify(2);
  await social.verify(2);

  stage = "reencontro das capturas nas telas do PC";
  const pieces = await pc.newPage();
  await pieces.goto(content.url);
  await button(pieces, "Peças").click();
  await pieces.getByRole("searchbox", { name: "Buscar peças" }).fill("Pauta sintética");
  await visible(pieces.getByText("Pauta sintética", { exact: true }).first());
  const followUps = await pc.newPage();
  await followUps.goto(social.url);
  await button(followUps, "Trabalho").click();
  await followUps.getByRole("button", { name: /^Próximos/ }).click();
  await followUps.getByRole("searchbox", { name: "Buscar pessoa ou combinado" }).fill("Pessoa sintética");
  await visible(followUps.getByRole("button", { name: /Pessoa sintética.*Separar desenhos/ }));
  check(!pageError, "uma tela gerou erro de JavaScript");
  console.log("OK revogação sem envio e reencontro em Peças e Próximos");
}

async function cleanup() {
  for (const { child } of children) child.stdin.end("stop\n");
  const browserClosed = launching?.catch(() => null).then(browser => browser?.close());
  const results = await Promise.allSettled([
    within(browserClosed, 45_000, "navegador não encerrou"),
    ...listeners.map(server => within(new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    }), 5_000, "listener não encerrou")),
    ...children.map(async ({ child, exited }) => {
      try {
        return await within(exited, stepTimeout, "processo não encerrou") === 0;
      } catch {
        child.kill("SIGKILL");
        await within(exited, 5_000, "processo permaneceu ativo");
        return false;
      }
    }),
  ]);
  check(results.every(result => result.status === "fulfilled"), "um processo permaneceu ativo");
  if (sandbox) {
    if (realpathSync(sandbox) !== sandbox || lstatSync(sandbox).isSymbolicLink() ||
        path.dirname(sandbox) !== tempBase || !path.basename(sandbox).startsWith("room-capture-")) {
      throw new Failure("diretório de execução mudou");
    }
    rmSync(sandbox, { recursive: true, maxRetries: 4, retryDelay: 150 });
  }
  return results.every(result => result.value !== false);
}

async function main(values) {
  if (values.help) {
    console.log(`Uso: node scripts/test-room-capture.mjs [opções]
Ensaio opcional de captura entre três apps, fora da suíte comum.
Requer Node, o Playwright e Chromium já instalados no ambiente do TomorrowPath,
os três ambientes Python instalados pelo projeto e os três frontend/dist compilados.
Por padrão, Content e Social são os repositórios vizinhos content-room e social-room.
--hub, --content, --social CAMINHO   fontes e build prontos de cada app
--hub-python, --content-python, --social-python CAMINHO   executável Python
  Padrão de Python: .venv do checkout habitual de cada app, inclusive com fontes externas.
--temp CAMINHO   diretório existente fora dos repositórios (padrão: temporários do SO)
--timeout-ms N   prazo total do percurso antes da limpeza (padrão: 240000)
O ensaio grava somente dados sintéticos no diretório descartável e usa portas próprias.`);
    return;
  }
  const defaults = { hub: root, content: path.join(parent, "content-room"), social: path.join(parent, "social-room") };
  const projects = {};
  for (const [service, checkout] of Object.entries(defaults)) {
    const source = localPath(values[service] ?? checkout, `fontes de ${service}`);
    const python = values[`${service}-python`] ??
      path.join(checkout, ".venv", windows ? "Scripts/python.exe" : "bin/python");
    localPath(python, `Python de ${service}`);
    check(existsSync(path.join(source, "frontend/dist/index.html")), `compile frontend/dist de ${service} antes do ensaio`);
    const backend = service === "hub" ? "app/routers/room_capture.py" : "app/mobile_capture.py";
    check(existsSync(path.join(source, backend)), `as fontes de ${service} precisam incluir a captura móvel`);
    // Em POSIX o executável da venv costuma ser um link, cujo caminho preserva a venv.
    projects[service] = { source, python: path.resolve(python) };
  }
  tempBase = localPath(values.temp ?? tmpdir(), "diretório temporário");
  check(![root, ...Object.values(projects).map(project => project.source)].some(source =>
    isWithin(source, tempBase)), "use um diretório temporário fora dos checkouts");
  sandbox = mkdtempSync(path.join(tempBase, "room-capture-"));
  process.env.TEMP = process.env.TMP = process.env.TMPDIR = sandbox;
  for (const key of ["DEBUG", "DEBUG_FILE", "PWDEBUG", "PWDEBUGIMPL", "NODE_DEBUG"]) delete process.env[key];

  let chromium, expect;
  try {
    ({ chromium, expect } = require("@playwright/test"));
    check(existsSync(chromium.executablePath()), "Chromium do Playwright ausente");
  } catch {
    throw new Failure("prepare Playwright e Chromium no ambiente do TomorrowPath");
  }
  stage = "inicialização dos três serviços";
  const content = await boot("content", projects.content);
  const social = await boot("social", projects.social);
  const hub = await boot("hub", projects.hub, [content.port, social.port]);
  stage = "isolamento do navegador";
  const proxy = await browserProxy(new Set([hub.url, content.url, social.url]));
  running();
  const home = path.join(sandbox, "chromium");
  mkdirSync(home);
  launching = chromium.launch({
    headless: true, env: cleanEnv(home), timeout: stepTimeout,
    handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
    args: [
      `--proxy-server=http://${loopback}:${proxy.port}`, "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      "--disable-quic", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
      "--disable-background-networking",
    ],
  });
  const browser = await launching;
  running();
  const options = { locale: "pt-BR", reducedMotion: "reduce", acceptDownloads: false };
  const pc = await browser.newContext({ ...options, viewport: { width: 1280, height: 870 } });
  pc.setDefaultTimeout(stepTimeout);
  await verifyProxy(pc, proxy);
  applicationProxy = proxy;
  const mobile = await browser.newContext({
    ...options, viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true,
  });
  stage = "Salas no PC";
  await exercise({ hub, content, social }, pc, mobile, expect);
  stage = "transporte de captura";
  await hub.verify("sockets");
  console.log("OK auditoria simulada nos três processos e sockets Python para as duas salas");
}

let deadline;
const abort = message => run.abort(new Failure(message));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => abort("execução interrompida"));
}
try {
  const { values } = parseArgs({ options: {
    help: { type: "boolean", short: "h" }, temp: { type: "string" }, "timeout-ms": { type: "string" },
    hub: { type: "string" }, content: { type: "string" }, social: { type: "string" },
    "hub-python": { type: "string" }, "content-python": { type: "string" },
    "social-python": { type: "string" },
  } });
  const limit = Number(values["timeout-ms"] ?? "240000");
  check(Number.isInteger(limit) && limit > 0 && limit <= 2147483647, "prazo total inválido");
  deadline = setTimeout(() => abort("tempo total esgotado"), limit);
  const interrupted = once(run.signal, "abort").then(() => running());
  await Promise.race([interrupted, main(values)]);
  running();
} catch (error) {
  // Erros de Playwright incluem DOM, títulos ou entradas. Registre só a etapa e o tipo.
  const message = error instanceof Failure ? error.message : error.name;
  console.error(`FALHA em ${stage} — ${message}`);
  process.exitCode = 1;
} finally {
  clearTimeout(deadline);
  try {
    if (!await cleanup()) {
      console.error("FALHA no encerramento de um processo do ensaio.");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("FALHA na limpeza do ensaio.", sandbox ?? "", error.code ?? "");
    // Acione também os handlers de saída do Playwright se o encerramento demorar.
    process.exit(1);
  }
  if (applicationProxy) {
    const { denied, tunnels: { connect, upgrade } } = applicationProxy;
    if (denied.size + connect + upgrade > 0) {
      console.error(`FALHA no isolamento do navegador — recusas HTTP ${denied.size}, CONNECT ${connect}, Upgrade ${upgrade}`);
      process.exitCode = 1;
    }
  }
}
