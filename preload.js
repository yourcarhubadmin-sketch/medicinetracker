const { contextBridge, ipcRenderer } = require("electron");

/**
 * Isolated bridge between the renderer (React app) and the main process.
 * The desktop SQLite database file is read/written through this bridge
 * (DevDocument.md §8); window focus is requested when the user taps a
 * reminder notification (§6.4).
 */
contextBridge.exposeInMainWorld("medicineTrackerDb", {
  read: () => ipcRenderer.invoke("db:read"),
  write: (bytes) => ipcRenderer.invoke("db:write", bytes),
  focusWindow: () => ipcRenderer.invoke("app:focus-window"),
});
