const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lzApp', {
  version: () => ipcRenderer.invoke('lz-version'),
  check: () => ipcRenderer.invoke('lz-check'),
  install: () => ipcRenderer.invoke('lz-install'),
  state: () => ipcRenderer.invoke('lz-state'),
  retry: () => ipcRenderer.invoke('lz-retry'),
  onStatus: (cb) => { ipcRenderer.on('lz-upd', (e, s) => cb(s)); ipcRenderer.invoke('lz-state').then(s => { if (s && s.state) cb(s); }); }
});
