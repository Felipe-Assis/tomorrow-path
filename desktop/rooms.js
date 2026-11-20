const path = require("node:path");

const products = Object.freeze({
  hub: { name: "TomorrowPath", ports: [8792, 8794], folder: "TomorrowPath" },
  reading: { name: "Reading Room", ports: [8788], folder: "ReadingRoom" },
  gaming: { name: "Gaming Room", ports: [8790], folder: "GamingRoom" },
});

function destination(args, installed) {
  const flags = args.filter((arg) => arg === "--product" || arg.startsWith("--product="));
  if (!flags.length) return installed[0];
  const id = flags[0].slice("--product=".length);
  if (flags.length === 1 && installed.includes(id)) return id;
  throw new Error("Destino inválido ou produto ausente. Use o atalho de um produto instalado.");
}

function layout(product, { isPackaged, resourcesPath, repoRoot }) {
  const root = product === "hub" ? resourcesPath : path.join(resourcesPath, product);
  if (isPackaged) return { python: path.join(root, "python", "python.exe"), cwd: path.join(root, "app") };
  const cwd = product === "hub" ? repoRoot : path.resolve(repoRoot, "..", product + "-room");
  return { python: path.join(cwd, ".venv", "Scripts", "python.exe"), cwd };
}

function origin(product) {
  return "http://127.0.0.1:" + products[product].ports[0];
}

function navigation(product, source, target) {
  try {
    const url = new URL(target);
    if (url.username || url.password || !["http:", "https:"].includes(url.protocol)) return "deny";
    if (url.origin === origin(product)) return "self";
    if (product === "hub" && new URL(source).origin === origin("hub")) {
      for (const room of ["reading", "gaming"]) {
        if (url.href === origin(room) + "/") return room;
      }
    }
    return "external";
  } catch { return "deny"; }
}

module.exports = { products, destination, layout, origin, navigation };
