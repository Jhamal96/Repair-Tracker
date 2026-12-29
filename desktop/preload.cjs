'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ajdIntro', Object.freeze({
  // The site shows its own loading screen in this version of the app.
  siteLoading: true,
  finish: (remember) => {
    if (location.protocol === 'file:') ipcRenderer.send('ajd:intro-done', remember === true);
  }
}));
