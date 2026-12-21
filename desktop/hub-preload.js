const { contextBridge } = require("electron");

const hubOrigin = "http://127.0.0.1:8792";
// O sandbox do preload não permite importar o catálogo de rooms.js.
const roomIds = new Set(["reading", "gaming", "watch", "social", "content", "finance"]);

function readInstalledRooms(argv) {
  const flag = "--tp-hub-rooms";
  const prefix = flag + "=";
  const values = argv.filter((arg) => arg === flag || arg.startsWith(prefix));
  if (values.length !== 1 || !values[0].startsWith(prefix)) return null;

  let rooms;
  try { rooms = JSON.parse(values[0].slice(prefix.length)); } catch { return null; }
  if (!Array.isArray(rooms) || !rooms.every((id) => roomIds.has(id)) ||
      new Set(rooms).size !== rooms.length) return null;
  return rooms;
}

if (process.isMainFrame && location.protocol === "http:" &&
    location.origin === hubOrigin && window.origin === hubOrigin) {
  const rooms = readInstalledRooms(process.argv);
  if (rooms) contextBridge.exposeInMainWorld("tomorrowPathDesktop", { rooms });
}
