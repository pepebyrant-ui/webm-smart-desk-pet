const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zhc_petAPI', {
  zhc_onOpenSettings: (callback) => ipcRenderer.on('zhc_open-settings', () => callback()),
  zhc_onLoadConfig: (callback) => ipcRenderer.on('zhc_load-config', (event, config) => callback(config)),
  zhc_saveConfig: (config) => ipcRenderer.invoke('zhc_save-config', config),
  zhc_moveWindow: (dx, dy) => ipcRenderer.send('zhc_move-window', dx, dy)
});