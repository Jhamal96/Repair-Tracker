"use strict";
const { app, BrowserWindow, shell, session, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path=require('node:path');
const fs=require('node:fs');

const APP_URL = "https://repair.ajdapp.org/";
const ORIGIN = new URL(APP_URL).origin;
let mainWindow;

function allowHostedURL(raw) {
  try {const url = new URL(raw);return url.protocol === "https:" && url.origin === ORIGIN;} catch (_) {return false;}
}
function openSafeExternal(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "mailto:" || u.protocol === "tel:" || u.protocol === "sms:") {
      shell.openExternal(u.href).catch(() => {});
    }
  } catch (_) {}
}

const INTRO_MARKER=path.join(app.getPath('userData'),'intro-seen-v2');
function startBrandedApp(win){return win.loadFile(path.join(__dirname,'intro.html'),{query:{first:fs.existsSync(INTRO_MARKER)?'0':'1'}});}
ipcMain.on('ajd:intro-done',(event,remember)=>{if(!event.senderFrame?.url.startsWith('file://'))return;const win=BrowserWindow.fromWebContents(event.sender);if(!win||win.isDestroyed())return;if(remember===true){try{fs.mkdirSync(path.dirname(INTRO_MARKER),{recursive:true});fs.writeFileSync(INTRO_MARKER,'1');}catch(_){}}win.loadURL(APP_URL);});

// Windows replaces itself with the newest installer. macOS only allows that for apps signed with
// an Apple developer certificate, so the Mac app opens the download instead (see ajd-updates.js).
let updating = false;
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
function updateStatus(state, percent = 0, message = '') {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ajd:update-status', {state, percent, message});
}
autoUpdater.on('error', () => {}); // Failures are reported below, where the download is awaited.
autoUpdater.on('download-progress', ({percent}) => updateStatus('downloading', Math.round(percent)));
ipcMain.on('ajd:update-install', async (event) => {
  if (!allowHostedURL(event.senderFrame?.url) || process.platform !== 'win32' || updating) return;
  updating = true;
  try {
    updateStatus('downloading');
    const found = await autoUpdater.checkForUpdates();
    if (!found?.isUpdateAvailable) { updateStatus('error', 0, 'This is already the newest version.'); return; }
    await autoUpdater.downloadUpdate();
    updateStatus('installing', 100);
    // Installs without the setup wizard, then opens the app again.
    setTimeout(() => autoUpdater.quitAndInstall(true, true), 800);
  } catch (_) {
    updateStatus('error', 0, 'The update did not download. Check your connection and try again.');
  } finally { updating = false; }
});
function buildWindow() {
  const win = new BrowserWindow({
    title: "AJD's Wireless Repairs",
    width: 1280, height: 860, minWidth: 840, minHeight: 650,
    backgroundColor: "#111c28",
    show: false,
    icon:path.join(__dirname,'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload:path.join(__dirname,'preload.cjs'),
      additionalArguments:['--ajd-version='+app.getVersion()],
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });
  mainWindow = win;
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({url}) => {
    // Open all new windows in a normal browser, not a privileged shell.
    openSafeExternal(url);
    return {action: "deny"};
  });
  win.webContents.on("will-navigate", (event,url) => {
    if (allowHostedURL(url)) return;
    event.preventDefault();
    openSafeExternal(url);
  });
  win.webContents.on("will-redirect", (event,url) => {
    if (allowHostedURL(url)) return;
    event.preventDefault();
    openSafeExternal(url);
  });
  win.webContents.on("did-finish-load", () => {
    if (!allowHostedURL(win.webContents.getURL())) return;
    // Hide browser/PWA install promotion inside an already installed desktop app.
    win.webContents.insertCSS('[data-admin-install-button], #install-app-shortcut { display:none!important; }')
      .catch(() => {});
  });
  startBrandedApp(win);
}

app.whenReady().then(() => {
  const trusted = (raw) => {
    try {return new URL(raw).origin === ORIGIN;} catch (_) {return false;}
  };
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin) => {
    return trusted(origin) && ["notifications","fullscreen","media"].includes(permission);
  });
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const requestingURL = (details && details.requestingUrl) || wc.getURL();
    const okay = trusted(requestingURL) && (
      permission === "notifications" || permission === "fullscreen" ||
      (permission === "media" && (!details || !details.mediaTypes || !details.mediaTypes.includes("audio")))
    );
    callback(okay);
  });
  buildWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) buildWindow();
  });
});
app.on("window-all-closed", () => {if (process.platform !== "darwin") app.quit();});
