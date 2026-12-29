'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ajdIntro', Object.freeze({
  finish: (remember) => {
    if (location.protocol === 'file:') ipcRenderer.send('ajd:intro-done', remember === true);
  }
}));
contextBridge.exposeInMainWorld('ajdDesktop', Object.freeze({
  version: (process.argv.find(arg => arg.startsWith('--ajd-version=')) || '').slice(14),
  platform: process.platform,
  installUpdate: () => ipcRenderer.send('ajd:update-install'),
  onUpdateStatus: (listener) => ipcRenderer.on('ajd:update-status', (_event, status) => listener(status))
}));
