const { contextBridge, ipcRenderer } = require("electron");

if (process.isMainFrame && location.protocol === "http:" &&
    process.argv.includes("--tp-content-origin=" + location.origin)) {
  function invoke(method, ...args) {
    return ipcRenderer.invoke("content:" + method, ...args)
      .catch(() => ({ ok: false, error: "write-failed" }));
  }

  const text = (value, max) => typeof value === "string" && value.length <= max ? value : null;
  const token = (value) => text(value, 36);
  const size = (value) => Number.isSafeInteger(value) ? value : null;

  contextBridge.exposeInMainWorld("contentDesktop", {
    chooseFolder: (bytes) => invoke("chooseFolder", size(bytes)),
    checkSpace: (folderToken, bytes) => invoke("checkSpace", token(folderToken), size(bytes)),
    beginSave: (folderToken, filename, bytes) =>
      invoke("beginSave", token(folderToken), text(filename, 85), size(bytes)),
    writeChunk: (saveId, chunk) => invoke("writeChunk", token(saveId),
      chunk instanceof ArrayBuffer && chunk.byteLength <= 1024 * 1024 ? chunk : null),
    finishSave: (saveId) => invoke("finishSave", token(saveId)),
    cancelSave: (saveId) => invoke("cancelSave", token(saveId)),
  });
}
