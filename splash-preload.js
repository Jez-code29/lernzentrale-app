const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('splash', { onMsg: (cb) => ipcRenderer.on('lz-splash', (e, m) => cb(m)) });
