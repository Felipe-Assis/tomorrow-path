const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createServer } = require("node:http");
const test = require("node:test");
const { confirmRoomIdentity } = require("../backend");
const { products } = require("../rooms");

async function serveHealth(t, handle) {
  const server = createServer(handle);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return server.address().port;
}

async function confirmOnPort(id, port) {
  const original = products[id].ports;
  products[id].ports = [port];
  try { return await confirmRoomIdentity(id); }
  finally { products[id].ports = original; }
}

test("the fresh health check accepts each room's identity contract", async (t) => {
  let headers;
  let body;
  const sockets = new Set();
  const requests = [];
  const port = await serveHealth(t, (req, res) => {
    sockets.add(req.socket);
    requests.push([req.method, req.url]);
    res.writeHead(200, headers).end(body);
  });

  for (const id of ["reading", "gaming", "watch", "social", "content", "finance"]) {
    const legacyRoom = id === "reading" || id === "gaming";
    headers = legacyRoom ? { "X-Room-Identity": id } : {};
    body = JSON.stringify(legacyRoom ? { status: "ok" } : { status: "ok", room: id });
    assert.equal(await confirmOnPort(id, port), true, id);
  }

  assert.deepEqual(requests, Array.from({ length: 6 }, () => ["GET", "/api/health"]));
  assert.equal(sockets.size, 6);
});

test("an unconfirmed, redirected or oversized health response is rejected", async (t) => {
  let reply;
  const paths = [];
  const port = await serveHealth(t, (req, res) => {
    paths.push(req.url);
    res.writeHead(reply.status ?? 200, reply.headers).end(reply.body);
  });

  const cases = [
    ["reading", { body: '{"status":"ok"}' }],
    ["gaming", { body: '{"status":"ok","room":"gaming"}' }],
    ["reading", { headers: { "X-Room-Identity": "gaming" }, body: '{"status":"ok"}' }],
    ["watch", { headers: { "X-Room-Identity": "watch" }, body: '{"status":"ok","room":"social"}' }],
    ["watch", { body: '{"status":"starting","room":"watch"}' }],
    ["watch", { body: '{"status":' }],
    ["watch", { status: 302, headers: { Location: "/other" }, body: '{"status":"ok","room":"watch"}' }],
    ["watch", { body: '{"status":"ok","room":"watch"}' + " ".repeat(1024) }],
  ];
  for (const [id, response] of cases) {
    reply = response;
    assert.equal(await confirmOnPort(id, port), false, JSON.stringify(response).slice(0, 130));
  }
  assert.deepEqual(paths, Array(cases.length).fill("/api/health"));
});

test("the health check has a total deadline even while the server sends data", async (t) => {
  const port = await serveHealth(t, (_req, res) => {
    res.write('{"status":"ok","room":"watch"');
    const drip = setInterval(() => res.write(" "), 100);
    const complete = setTimeout(() => res.end("}"), 2300);
    res.once("close", () => {
      clearInterval(drip);
      clearTimeout(complete);
    });
  });
  assert.equal(await confirmOnPort("watch", port), false);
});
