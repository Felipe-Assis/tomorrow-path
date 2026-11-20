const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("familyDesktop", {
  chooseFolder: (kind) => ipcRenderer.invoke("reading:choose-folder", kind),
});
