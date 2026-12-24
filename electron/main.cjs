const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron')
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

async function listarPastas(pasta) {
    try {
        const itens = await fs.readdir(pasta, { withFileTypes: true })
        return itens.filter((i) => i.isDirectory()).map((i) => i.name)
    } catch {
        return [] // o programa não está instalado
    }
}

async function montarLocais() {
    const local = process.env.LOCALAPPDATA
    const locais = [
        { categoria: 'Temporários', pasta: app.getPath('temp') },
        { categoria: 'Cache do npm', pasta: path.join(local, 'npm-cache', '_cacache') },
        { categoria: 'Relatórios de falhas', pasta: path.join(local, 'CrashDumps') },
        { categoria: 'Relatórios de erro do Windows', pasta: path.join(local, 'Microsoft', 'Windows', 'WER') },
        { categoria: 'Cache gráfico (DirectX)', pasta: path.join(local, 'D3DSCache') },
    ]

    const navegadores = [
        ['Cache do Chrome', path.join(local, 'Google', 'Chrome', 'User Data')],
        ['Cache do Edge', path.join(local, 'Microsoft', 'Edge', 'User Data')],
    ]
    for (const [categoria, base] of navegadores) {
        for (const perfil of await listarPastas(base)) {
            if (perfil === 'Default' || perfil.startsWith('Profile ')) {
                locais.push({
                    categoria,
                    pasta: path.join(base, perfil, 'Cache', 'Cache_Data'),
                    filtro: (nome) => nome.startsWith('f_'),
                })
            }
        }
    }

    const firefox = path.join(local, 'Mozilla', 'Firefox', 'Profiles')
    for (const perfil of await listarPastas(firefox)) {
        locais.push({
            categoria: 'Cache do Firefox',
            pasta: path.join(firefox, perfil, 'cache2', 'entries'),
        })
    }

    return locais
}

ipcMain.handle('analisar', async (evento, dias) => {
    idadeMinima = Math.max(7, Number(dias) || 7) * UM_DIA
    const lista = []
    const locais = await montarLocais()
    for (const [i, local] of locais.entries()) {
        evento.sender.send('progresso', Math.round(((i + 1) / locais.length) * 100))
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
    for (const [i, caminho] of validos.entries()) {
        evento.sender.send('progresso', Math.round(((i + 1) / validos.length) * 100))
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

Menu.setApplicationMenu(null)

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

ipcMain.handle('armazenamento', () => shell.openExternal('ms-settings:storagesense'))

const { execFile } = require('child_process')

ipcMain.handle('esvaziar', async () => {
    const { response } = await dialog.showMessageBox({
        type: 'warning',
        title: 'Esvaziar lixeira',
        message: 'Tem certeza?',
        detail: 'TODOS os itens da lixeira serão apagados para sempre.',
        buttons: ['Cancelar', 'Esvaziar lixeira'],
        defaultId: 0,
        cancelId: 0,
    })
    if (response !== 1) return 'cancelado'

    return new Promise((resolver) => {
        execFile(
            'powershell.exe',
            ['-NoProfile', '-Command', 'Clear-RecycleBin -Force -ErrorAction Stop'],
            (erro) => resolver(erro ? 'erro' : 'ok')
        )
    })
})