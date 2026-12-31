const {
  app,
  BrowserWindow,
  ipcMain,
  Tray,
  Menu,
  nativeImage,
  Notification,
} = require("electron");
const path = require("path");
const fs = require("fs");

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || null;
const DB_FILE = () => path.join(app.getPath("userData"), "medicine-tracker.db");

let mainWindow = null;
let tray = null;
// When closing via the window X, hide to tray so reminders keep running (§6.4).
let quitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 420,
    minHeight: 500,
    title: "Medicine Tracker",
    icon: path.join(__dirname, "resources", "icon.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  // Keep the document title set in index.html.
  mainWindow.on("page-title-updated", (event) => event.preventDefault());

  // Hide to tray instead of quitting so scheduled reminders continue (§6.4).
  mainWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  if (DEV_SERVER_URL) {
    mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "www", "index.html"));
  }
}

function showMainWindow() {
  if (!mainWindow) createWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  const iconPath = path.join(__dirname, "resources", "icon.png");
  const image = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(image);
  tray.setToolTip("Medicine Tracker - reminders active");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Medicine Tracker", click: showMainWindow },
      { type: "separator" },
      {
        label: "Quit",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", showMainWindow);
}

// ---------- SQLite persistence over IPC (§8) ----------

ipcMain.handle("db:read", async () => {
  try {
    if (!fs.existsSync(DB_FILE())) return null;
    const buffer = fs.readFileSync(DB_FILE());
    return new Uint8Array(buffer);
  } catch (error) {
    console.error("[db] read failed", error);
    return null;
  }
});

ipcMain.handle("db:write", async (_event, bytes) => {
  try {
    fs.writeFileSync(DB_FILE(), Buffer.from(bytes));
    return true;
  } catch (error) {
    console.error("[db] write failed", error);
    return false;
  }
});

ipcMain.handle("app:focus-window", () => {
  showMainWindow();
  return true;
});

// Focus the window when the user clicks a reminder notification.
ipcMain.on("notification-clicked", () => {
  showMainWindow();
});

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", showMainWindow);

  app.whenReady().then(() => {
    createWindow();
    createTray();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      } else {
        showMainWindow();
      }
    });
  });

  app.on("before-quit", () => {
    quitting = true;
  });

  app.on("window-all-closed", () => {
    // Tray keeps the app alive on all platforms except macOS conventions.
    if (process.platform === "darwin") {
      app.quit();
    }
  });
}
