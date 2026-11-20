const assert = require("node:assert/strict");
const test = require("node:test");
const net = require("node:net");
const http = require("node:http");
const { navigation, destination, origin } = require("../rooms");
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
  assert.equal(navigation("gaming", origin("gaming"), room + "/"), "external");
  assert.equal(navigation("hub", "file:///status.html", room + "/"), "external");
  assert.equal(navigation("hub", hub, room + "/api/health"), "external");
  assert.equal(navigation("reading", room, room + "/books/1"), "self");
  for (const url of ["javascript:alert(1)", "file:///tmp/status.html", "https://user:pass@example.com/"]) {
    assert.equal(navigation("hub", hub, url), "deny");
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

test("hub de desenvolvimento reutiliza o serviço saudável e preserva seu processo", async () => {
  const { products } = require("../rooms");
  const server = http.createServer((_req, res) => res.end(JSON.stringify({ status: "ok" })));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const previous = products.hub.ports;
  products.hub.ports = [server.address().port];
  try {
    const service = new Backend("hub", { repoRoot: __dirname, resourcesPath: __dirname, isPackaged: false });
    assert.equal(await service.start(), "reused");
    assert.equal(service.child, null);
    await service.stop();
    assert.equal(server.listening, true);
    const packaged = new Backend("hub", { repoRoot: __dirname, resourcesPath: __dirname, isPackaged: true });
    await assert.rejects(packaged.start(), { code: "PORT_BUSY" });
  } finally {
    products.hub.ports = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});
