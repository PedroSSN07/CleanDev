const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron')
const fs = require('fs/promises')
const path = require('path')

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000
const UM_DIA = 24 * 60 * 60 * 1000
let idadeMinima = SETE_DIAS

async function analisarPasta(pasta) {
    let encontrados = []
    let itens
    try {
        itens = await fs.readdir(pasta, { withFileTypes: true })
    } catch {
        return [] // sem permissão: ignora
    }

    for (const item of itens) {
        const caminho = path.join(pasta, item.name)
        if (item.isDirectory()) {
            encontrados = encontrados.concat(await analisarPasta(caminho))
        } else if (item.isFile()) {
            try {
                const info = await fs.stat(caminho)
                if (Date.now() - info.mtimeMs > idadeMinima) {
                    encontrados.push({
                        caminho,
                        nome: item.name,
                        tamanho: info.size,
                        data: info.mtimeMs,
                    })
                }
            } catch {
                // arquivo sumiu ou está bloqueado: ignora
            }
        }
    }
    return encontrados
}

let permitidos = new Set() // só o que a última análise encontrou

const LOCAIS = [
    { categoria: 'Temporários', pasta: app.getPath('temp') },
    {
        categoria: 'Cache do Chrome',
        pasta: path.join(
            process.env.LOCALAPPDATA,
            'Google', 'Chrome', 'User Data', 'Default', 'Cache', 'Cache_Data'
        ),
        filtro: (nome) => nome.startsWith('f_'),
    },
    {
        categoria: 'Cache do Edge',
        pasta: path.join(
            process.env.LOCALAPPDATA,
            'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'Cache_Data'
        ),
        filtro: (nome) => nome.startsWith('f_'),
    },
    {
        categoria: 'Cache do npm',
        pasta: path.join(process.env.LOCALAPPDATA, 'npm-cache', '_cacache'),
    },
    {
        categoria: 'Relatórios de falhas',
        pasta: path.join(process.env.LOCALAPPDATA, 'CrashDumps'),
    },
]

ipcMain.handle('analisar', async (evento, dias) => {
  idadeMinima = Math.max(7, Number(dias) || 7) * UM_DIA
    const lista = []
    for (const local of LOCAIS) {
        const achados = await analisarPasta(local.pasta)
        for (const a of achados) {
            if (!local.filtro || local.filtro(a.nome)) {
                lista.push({ ...a, categoria: local.categoria })
            }
        }
    }
    permitidos = new Set(lista.map((a) => a.caminho))
    return lista
})

ipcMain.handle('limpar', async (evento, caminhos) => {
    const validos = caminhos.filter((c) => permitidos.has(c))
    if (validos.length === 0) return []

    const { response } = await dialog.showMessageBox({
        type: 'warning',
        message: `Mandar ${validos.length} arquivo(s) para a lixeira?`,
        buttons: ['Cancelar', 'Mandar para a lixeira'],
        defaultId: 0,
        cancelId: 0,
    })
    if (response !== 1) return []

    const removidos = []
    let bytes = 0
    for (const caminho of validos) {
        try {
            const info = await fs.lstat(caminho)
            if (info.isFile() && Date.now() - info.mtimeMs > SETE_DIAS) {
                await shell.trashItem(caminho)
                removidos.push(caminho)
                bytes += info.size
            }
        } catch {
            // em uso ou bloqueado: deixa como está
        }
    }
    if (removidos.length > 0) {
        try {
            const historico = await lerHistorico()
            historico.push({ data: Date.now(), quantidade: removidos.length, bytes })
            await fs.writeFile(arquivoHistorico(), JSON.stringify(historico))
        } catch {
            // se não salvar o histórico, a limpeza continua valendo
        }
    }
    return removidos
})

function criarJanela() {
    const janela = new BrowserWindow({
        width: 900,
        height: 600,
        webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
    })
    if (app.isPackaged) {
        janela.loadFile(path.join(__dirname, '../dist/index.html'))
    } else {
        janela.loadURL('http://localhost:5173')
    }
}

app.whenReady().then(criarJanela)
app.on('window-all-closed', () => app.quit())

ipcMain.handle('mostrar', (evento, caminho) => {
    if (permitidos.has(caminho) || grandes.has(caminho)) shell.showItemInFolder(caminho)
})

function arquivoHistorico() {
    return path.join(app.getPath('userData'), 'historico.json')
}

async function lerHistorico() {
    try {
        return JSON.parse(await fs.readFile(arquivoHistorico(), 'utf8'))
    } catch {
        return [] // ainda não existe
    }
}

ipcMain.handle('historico', lerHistorico)

let grandes = new Set() // só podem ser mostrados, nunca apagados

async function procurarGrandes(pasta) {
    let achados = []
    let itens
    try {
        itens = await fs.readdir(pasta, { withFileTypes: true })
    } catch {
        return []
    }
    for (const item of itens) {
        const caminho = path.join(pasta, item.name)
        if (item.isDirectory()) {
            achados = achados.concat(await procurarGrandes(caminho))
        } else if (item.isFile()) {
            try {
                const info = await fs.stat(caminho)
                if (info.size >= 50 * 1024 * 1024) {
                    achados.push({ caminho, nome: item.name, tamanho: info.size })
                }
            } catch {
                // bloqueado: ignora
            }
        }
    }
    return achados
}

ipcMain.handle('grandes', async () => {
    const lista = [
        ...(await procurarGrandes(app.getPath('downloads'))),
        ...(await procurarGrandes(app.getPath('videos'))),
    ]
    lista.sort((a, b) => b.tamanho - a.tamanho)
    const maiores = lista.slice(0, 30)
    grandes = new Set(maiores.map((a) => a.caminho))
    return maiores
})