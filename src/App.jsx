import { useState } from 'react'

function emMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1)
}

function App() {
  const [mensagem, setMensagem] = useState('Pronto para analisar')
  const [arquivos, setArquivos] = useState([])
  const [marcados, setMarcados] = useState([])
  const [ocupado, setOcupado] = useState(false)

  const todosMarcados = arquivos.length > 0 && marcados.length === arquivos.length
  const tamanhoMarcado = arquivos
    .filter((a) => marcados.includes(a.caminho))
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
      <h1>Meu Limpador</h1>
      <p>{mensagem}</p>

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

      <ul>
        {arquivos.map((a) => (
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
    </main>
  )
}

export default App