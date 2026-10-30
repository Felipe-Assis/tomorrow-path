const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("capture", {
  send: (title) => ipcRenderer.invoke("capture:send", title),
  close: () => ipcRenderer.send("capture:close"),
});
