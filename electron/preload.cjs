const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('limpador', {
  analisar: (dias) => ipcRenderer.invoke('analisar', dias),
  limpar: (caminhos) => ipcRenderer.invoke('limpar', caminhos),
  mostrar: (caminho) => ipcRenderer.invoke('mostrar', caminho),
  historico: () => ipcRenderer.invoke('historico'),
  grandes: () => ipcRenderer.invoke('grandes'),
  armazenamento: () => ipcRenderer.invoke('armazenamento'),
  esvaziar: () => ipcRenderer.invoke('esvaziar'),
    aoProgredir: (funcao) => {
    const ouvir = (_evento, valor) => funcao(valor)
    ipcRenderer.on('progresso', ouvir)
    return () => ipcRenderer.removeListener('progresso', ouvir)
  },
})