import { useState } from 'react'
import BarraProgresso from './BarraProgresso'
import { formatar } from './formatar'

function ArquivosGrandes() {
  const [lista, setLista] = useState([])
  const [status, setStatus] = useState('')
  const [procurando, setProcurando] = useState(false)

  async function procurar() {
    setProcurando(true)
    setStatus('Procurando...')
    try {
      const achados = await window.limpador.grandes()
      setLista(achados)
      setStatus(`${achados.length} arquivo(s) encontrados`)
    } catch {
      setStatus('Não foi possível procurar')
    } finally {
      setProcurando(false)
    }
  }

  return (
    <section>
      <h2>Arquivos grandes</h2>
      <button onClick={procurar} disabled={procurando}>Procurar</button>
      <p>{status}</p>
      {procurando && <BarraProgresso />}
      <ul>
        {lista.map((a) => (
          <li key={a.caminho}>
            <strong>{a.nome}</strong> ({formatar(a.tamanho)})
            <small>{a.caminho}</small>
            <button onClick={() => window.limpador.mostrar(a.caminho)}>
              Mostrar na pasta
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ArquivosGrandes