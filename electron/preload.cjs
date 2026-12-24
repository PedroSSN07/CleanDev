const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('limpador', {
  analisar: (dias) => ipcRenderer.invoke('analisar', dias),
  limpar: (caminhos) => ipcRenderer.invoke('limpar', caminhos),
  mostrar: (caminho) => ipcRenderer.invoke('mostrar', caminho),
  historico: () => ipcRenderer.invoke('historico'),
  grandes: () => ipcRenderer.invoke('grandes'),
  armazenamento: () => ipcRenderer.invoke('armazenamento'),
  esvaziar: () => ipcRenderer.invoke('esvaziar'),
})