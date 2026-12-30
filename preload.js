const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('pc', {
  win: a => ipcRenderer.send('win', a),
  cle: k => ipcRenderer.invoke('cle', k),
  tmdb: (p, q) => ipcRenderer.invoke('tmdb', p, q),
  rss: u => ipcRenderer.invoke('rss', u),
  zip: f => ipcRenderer.invoke('zip', f ? webUtils.getPathForFile(f) : '')
});
