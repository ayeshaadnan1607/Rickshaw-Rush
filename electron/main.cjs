/**
 * Electron wrapper for the Windows desktop build.
 * It opens the game in a normal resizable window. The game itself is still
 * plain HTML, CSS and JavaScript; this file only gives it a desktop window.
 *
 * The game files are served over a small app:// protocol instead of file://,
 * because browsers block ES modules on file:// URLs.
 */
const { app, BrowserWindow, protocol, net, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

/** The folder that holds index.html, css, js and assets. */
const ROOT = path.join(__dirname, "..");

/** The default and smallest window sizes. The window stays resizable. */
const WINDOW = {
  width: 1280,
  height: 720,
  minWidth: 800,
  minHeight: 600,
};

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

/** Serve a file from the project folder, and nothing outside it. */
function serveFile(request) {
  const url = new URL(request.url);
  const filePath = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(ROOT + path.sep)) {
    return new Response("Not found", { status: 404 });
  }
  return net.fetch(pathToFileURL(filePath).toString());
}

function createWindow() {
  const win = new BrowserWindow({
    ...WINDOW,
    resizable: true,
    backgroundColor: "#10131a",
    autoHideMenuBar: true,
    icon: path.join(ROOT, "assets", "icons", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadURL("app://game/index.html");

  // Any outside link opens in the normal browser, not inside the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  protocol.handle("app", serveFile);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
