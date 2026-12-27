// What the game may ask of the app: see `desktop` in js/main.js.
const { contextBridge, ipcRenderer } = require('electron');
const { saved = '', filled = true } = ipcRenderer.sendSync('start') || {};
contextBridge.exposeInMainWorld('desktop', {
  saved, filled,
  save: s => ipcRenderer.send('save', s),
  quit: () => ipcRenderer.send('quit'),
  fill: on => ipcRenderer.invoke('fill', on),
  onfill: f => { ipcRenderer.on('filled', (_, on) => f(on)); },
});
