const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('limpador', {
  analisar: () => ipcRenderer.invoke('analisar'),
  limpar: (caminhos) => ipcRenderer.invoke('limpar', caminhos),
  mostrar: (caminho) => ipcRenderer.invoke('mostrar', caminho),
  historico: () => ipcRenderer.invoke('historico'),
  grandes: () => ipcRenderer.invoke('grandes'),
})