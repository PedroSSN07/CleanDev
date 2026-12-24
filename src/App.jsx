import { useEffect, useState } from 'react'
import ArquivosGrandes from './ArquivosGrandes'

function emMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1)
}

function App() {
  const [mensagem, setMensagem] = useState('Pronto para analisar')
  const [arquivos, setArquivos] = useState([])
  const [marcados, setMarcados] = useState([])
  const [historico, setHistorico] = useState([])
  const [dias, setDias] = useState(7)

  useEffect(() => {
    window.limpador.analisar(dias)
  }, [])
  const [ocupado, setOcupado] = useState(false)

  const todosMarcados = arquivos.length > 0 && marcados.length === arquivos.length
  const conjunto = new Set(marcados)
  const tamanhoMarcado = arquivos
    .filter((a) => conjunto.has(a.caminho))
    .reduce((soma, a) => soma + a.tamanho, 0)

  async function analisar() {
    setOcupado(true)
    setMensagem('Analisando, aguarde...')
    try {
      const lista = await window.limpador.analisar()
      lista.sort((a, b) => b.tamanho - a.tamanho)
      const total = lista.reduce((soma, a) => soma + a.tamanho, 0)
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
    setHistorico(await window.limpador.historico())
    try {
      const removidos = await window.limpador.limpar(marcados)
      setArquivos(arquivos.filter((a) => !removidos.includes(a.caminho)))
      setMarcados([])
      setMensagem(`${removidos.length} arquivo(s) enviados para a lixeira`)
    } catch {
      setMensagem('Não foi possível limpar')
    } finally {
      setOcupado(false)
    }
  }

  function marcar(caminho) {
    setMarcados(
      marcados.includes(caminho)
        ? marcados.filter((c) => c !== caminho)
        : [...marcados, caminho]
    )
  }

  function marcarTodos() {
    setMarcados(todosMarcados ? [] : arquivos.map((a) => a.caminho))
  }

  const resumo = {}
  for (const a of arquivos) {
    resumo[a.categoria] = (resumo[a.categoria] || 0) + a.tamanho
  }

  function marcarCategoria(categoria) {
    setMarcados(
      arquivos.filter((a) => a.categoria === categoria).map((a) => a.caminho)
    )
  }

  return (
    <main>
      <h1>CleanDev</h1>
      <p>{mensagem}</p>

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
        </select>{' '}
      </label>

      <button onClick={analisar} disabled={ocupado}>
        Analisar
      </button>
      <button onClick={marcarTodos} disabled={ocupado || arquivos.length === 0}>
        {todosMarcados ? 'Desmarcar todos' : 'Marcar todos'}
      </button>
      <button onClick={limpar} disabled={ocupado || marcados.length === 0}>
        Limpar {marcados.length} ({emMB(tamanhoMarcado)} MB)
      </button>

      <div>
        {Object.entries(resumo).map(([categoria, tamanho]) => (
          <p key={categoria}>
            {categoria}: {emMB(tamanho)} MB{' '}
            <button disabled={ocupado} onClick={() => marcarCategoria(categoria)}>
              Marcar só esta
            </button>
          </p>
        ))}
      </div>

      {arquivos.length > 200 && (
        <p>Mostrando os 200 maiores de {arquivos.length} arquivos. Os botões de marcar incluem todos.</p>
      )}

      <ul>
        {arquivos.slice(0, 200).map((a) => (
          <li key={a.caminho}>
            <label className="item">
              <input
                type="checkbox"
                disabled={ocupado}
                checked={marcados.includes(a.caminho)}
                onChange={() => marcar(a.caminho)}
              />
              <div>
                <strong>{a.nome}</strong>
                <small>{a.categoria}</small>
                <small>
                  Modificado em {new Date(a.data).toLocaleDateString('pt-BR')} ·{' '}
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
      <h2>Histórico</h2>
      <p>Total enviado para a lixeira: {emMB(historico.reduce((s, h) => s + h.bytes, 0))} MB</p>
      {historico.slice(-5).reverse().map((h) => (
        <p key={h.data}>
          {new Date(h.data).toLocaleString('pt-BR')}: {h.quantidade} arquivo(s), {emMB(h.bytes)} MB
        </p>
      ))}
      <ArquivosGrandes />
    </main>
  )
}

export default App