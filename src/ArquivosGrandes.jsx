import { useState } from 'react'

function ArquivosGrandes() {
  const [lista, setLista] = useState([])
  const [status, setStatus] = useState('')

  async function procurar() {
    setStatus('Procurando...')
    const achados = await window.limpador.grandes()
    setLista(achados)
    setStatus(`${achados.length} arquivo(s) encontrados`)
  }

  return (
    <section>
      <h2>Arquivos grandes</h2>
      <button onClick={procurar}>Procurar</button>
      <p>{status}</p>
      <ul>
        {lista.map((a) => (
          <li key={a.caminho}>
            <strong>{a.nome}</strong> ({(a.tamanho / 1024 / 1024).toFixed(0)} MB)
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