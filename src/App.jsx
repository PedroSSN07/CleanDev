import { useEffect, useState } from 'react'
import ArquivosGrandes from './ArquivosGrandes'
import icone from './assets/icon.png'

const ABAS = ['Limpeza', 'Arquivos grandes', 'Histórico']

function emMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1)
}

function App() {
  const [aba, setAba] = useState('Limpeza')
  const [mensagem, setMensagem] = useState('Pronto para analisar')
  const [arquivos, setArquivos] = useState([])
  const [marcados, setMarcados] = useState([])
  const [ocupado, setOcupado] = useState(false)
  const [dias, setDias] = useState(7)
  const [historico, setHistorico] = useState([])

  useEffect(() => {
    window.limpador.historico().then(setHistorico)
  }, [])

  const conjunto = new Set(marcados)
  const todosMarcados = arquivos.length > 0 && marcados.length === arquivos.length
  const resumo = {}
  let tamanhoMarcado = 0
  for (const a of arquivos) {
    resumo[a.categoria] = (resumo[a.categoria] || 0) + a.tamanho
    if (conjunto.has(a.caminho)) tamanhoMarcado += a.tamanho
  }

  async function analisar() {
    setOcupado(true)
    setMensagem('Analisando, aguarde...')
    try {
      const lista = await window.limpador.analisar(dias)
      lista.sort((a, b) => b.tamanho - a.tamanho)
      const total = lista.reduce((s, a) => s + a.tamanho, 0)
      setArquivos(lista)
      setMarcados([])
      setMensagem(`${lista.length} arquivos, ${emMB(total)} MB`)
    } catch {
      setMensagem('Não foi possível analisar')
    } finally {
      setOcupado(false)
    }
  }

  async function limpar() {
    setOcupado(true)
    setMensagem('Limpando, aguarde...')
    try {
      const removidos = new Set(await window.limpador.limpar(marcados))
      setArquivos(arquivos.filter((a) => !removidos.has(a.caminho)))
      setMarcados([])
      setMensagem(`${removidos.size} arquivo(s) enviados para a lixeira`)
      setHistorico(await window.limpador.historico())
    } catch {
      setMensagem('Não foi possível limpar')
    } finally {
      setOcupado(false)
    }
  }

  async function esvaziarLixeira() {
    setOcupado(true)
    const resultado = await window.limpador.esvaziar()
    if (resultado === 'ok') setMensagem('Lixeira esvaziada')
    if (resultado === 'erro') setMensagem('Não foi possível esvaziar (ou já está vazia)')
    setOcupado(false)
  }

  function marcar(caminho) {
    setMarcados(
      conjunto.has(caminho)
        ? marcados.filter((c) => c !== caminho)
        : [...marcados, caminho]
    )
  }

  return (
    <main>
      <header>
        <img src={icone} alt="" />
        <h1>CleanDev</h1>
      </header>

      <nav>
        {ABAS.map((nome) => (
          <button
            key={nome}
            className={aba === nome ? 'aba ativa' : 'aba'}
            onClick={() => setAba(nome)}
          >
            {nome}
          </button>
        ))}
      </nav>

      <div hidden={aba !== 'Limpeza'}>
        <p className="status">{mensagem}</p>

        <label>
          Arquivos com mais de{' '}
          <select
            value={dias}
            disabled={ocupado}
            onChange={(e) => {
              setDias(Number(e.target.value))
              setArquivos([])
              setMarcados([])
              setMensagem('Clique em Analisar')
            }}
          >
            <option value={7}>7 dias</option>
            <option value={15}>15 dias</option>
            <option value={30}>30 dias</option>
          </select>
        </label>

        <div className="acoes">
          <button onClick={esvaziarLixeira} disabled={ocupado}>
            Esvaziar lixeira
          </button>
          <button onClick={() => window.limpador.armazenamento()}>
            Armazenamento do Windows
          </button>
          <button onClick={analisar} disabled={ocupado}>Analisar</button>
          <button
            disabled={ocupado || arquivos.length === 0}
            onClick={() => setMarcados(todosMarcados ? [] : arquivos.map((a) => a.caminho))}
          >
            {todosMarcados ? 'Desmarcar todos' : 'Marcar todos'}
          </button>
          <button onClick={limpar} disabled={ocupado || marcados.length === 0}>
            Limpar {marcados.length} ({emMB(tamanhoMarcado)} MB)
          </button>
        </div>

        {Object.entries(resumo).map(([categoria, tamanho]) => (
          <p key={categoria}>
            {categoria}: {emMB(tamanho)} MB{' '}
            <button
              disabled={ocupado}
              onClick={() =>
                setMarcados(
                  arquivos.filter((a) => a.categoria === categoria).map((a) => a.caminho)
                )
              }
            >
              Marcar só esta
            </button>
          </p>
        ))}

        {arquivos.length > 200 && (
          <p>Mostrando os 200 maiores de {arquivos.length}. Marcar inclui todos.</p>
        )}

        <ul>
          {arquivos.slice(0, 200).map((a) => (
            <li key={a.caminho}>
              <label className="item">
                <input
                  type="checkbox"
                  disabled={ocupado}
                  checked={conjunto.has(a.caminho)}
                  onChange={() => marcar(a.caminho)}
                />
                <div>
                  <strong>{a.nome}</strong>
                  <small>
                    {a.categoria}, {new Date(a.data).toLocaleDateString('pt-BR')},{' '}
                    {(a.tamanho / 1024).toFixed(0)} KB
                  </small>
                  <small>{a.caminho}</small>
                </div>
              </label>
              <button onClick={() => window.limpador.mostrar(a.caminho)}>
                Mostrar na pasta
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div hidden={aba !== 'Arquivos grandes'}>
        <ArquivosGrandes />
      </div>

      <div hidden={aba !== 'Histórico'}>
        <p className="status">
          Total enviado para a lixeira: {emMB(historico.reduce((s, h) => s + h.bytes, 0))} MB
        </p>
        {historico.slice(-20).reverse().map((h) => (
          <p key={h.data}>
            {new Date(h.data).toLocaleString('pt-BR')}: {h.quantidade} arquivo(s), {emMB(h.bytes)} MB
          </p>
        ))}
      </div>
    </main>
  )
}

export default App