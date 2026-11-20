const path = require("node:path");
const fs = require("node:fs/promises");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");

const run = promisify(execFile);
const names = { reading: "Reading Room", gaming: "Gaming Room" };

function roomEnvironment(product, directory) {
  const db = path.join(directory, "app.db");
  if (product === "reading") {
    return { APP_DB_PATH: db, INCOMING_PATH: path.join(directory, "incoming") };
  }
  if (product !== "gaming") throw new Error("Sala desconhecida.");
  return {
    GAMING_ROOM_APP_DB_PATH: db,
    GAMING_ROOM_CACHE_DIR: path.join(directory, "cache"),
    GAMING_ROOM_BACKUPS_DIR: path.join(directory, "backups"),
  };
}

async function prepareRoomData(product, parentWindow, { python } = {}) {
  const { app, dialog } = require("electron");
  const title = names[product];
  if (!title) throw new Error("Sala desconhecida.");
  const root = path.join(process.env.LOCALAPPDATA, title.replace(" ", ""));
  const directory = path.join(root, "data");
  const env = roomEnvironment(product, directory);
  async function readyEnvironment() {
    // O formulário de biblioteca exige uma pasta de entrada existente, inclusive após importar.
    await fs.mkdir(product === "reading" ? env.INCOMING_PATH : directory, { recursive: true });
    return env;
  }
  try {
    if ((await fs.stat(directory)).isDirectory()) return readyEnvironment();
    throw new Error("O caminho do perfil da sala precisa ser uma pasta.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const parent = parentWindow ? [parentWindow] : [];
  if (process.env.TOMORROW_PATH_FRESH_PROFILE !== "1") {
    const { response } = await dialog.showMessageBox(...parent, {
      type: "question", title, message: "Como quer começar?",
      detail: "Se você já usa a sala no navegador, pode trazer o acervo para o aplicativo.",
      buttons: ["Criar acervo vazio", "Importar acervo existente", "Cancelar"],
      defaultId: 0, cancelId: 2,
    });
    if (response === 2) throw new Error("Abertura cancelada.");
    if (response === 1) {
      const selected = await dialog.showOpenDialog(...parent, {
        title: "Selecionar o banco da sala de origem", properties: ["openFile"],
        filters: [{ name: "Banco SQLite", extensions: ["db", "sqlite", "sqlite3"] }],
      });
      if (selected.canceled) throw new Error("Importação cancelada.");
      const source = selected.filePaths[0];
      const decision = await dialog.showMessageBox(...parent, {
        type: "question", title, message: "Copiar este acervo para o aplicativo?",
        detail: `Feche a sala de origem antes de continuar. O banco e a pasta cache${product === "gaming" ? " e os backups" : ""} ao lado dele serão copiados. Os originais ficam onde estão.\n\nOrigem: ${source}\nDestino: ${directory}`,
        buttons: ["Copiar acervo", "Cancelar"], defaultId: 1, cancelId: 1,
      });
      if (decision.response !== 0) throw new Error("Importação cancelada.");
      const helper = path.join(app.isPackaged ? process.resourcesPath : __dirname, "import-room-data.py");
      try {
        await run(python, ["-I", "-X", "utf8", helper, product, source, directory], { windowsHide: true });
      } catch (error) {
        throw new Error(error.stderr?.trim() || "Não foi possível importar o acervo.");
      }
      return readyEnvironment();
    }
  }
  return readyEnvironment();
}

module.exports = { prepareRoomData, roomEnvironment };
