// The mini player may only receive what is playing and send these few commands back.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sovrn', { now: f => ipcRenderer.on('now', (e, n) => f(n)), cmd: (c, v) => ipcRenderer.send('mini-cmd', c, v) });
