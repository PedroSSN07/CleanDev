import { useEffect, useState } from 'react'
import ArquivosGrandes from './ArquivosGrandes'
import BarraProgresso from './BarraProgresso'
import { formatar } from './formatar'
import icone from './assets/icon.png'

const ABAS = ['Limpeza', 'Arquivos grandes', 'Histórico', 'Ferramentas']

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
  const todos = arquivos.length > 0 && marcados.length === arquivos.length
  const resumo = {}
  let tamanhoMarcado = 0
  for (const a of arquivos) {
    resumo[a.categoria] = (resumo[a.categoria] || 0) + a.tamanho
    if (conjunto.has(a.caminho)) tamanhoMarcado += a.tamanho
  }
  const totalHistorico = historico.reduce((s, h) => s + h.bytes, 0)

  async function executar(aviso, tarefa) {
    setOcupado(true)
    setMensagem(aviso)
    try {
      await tarefa()
    } catch {
      setMensagem('Algo deu errado. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }

  const analisar = () =>
    executar('Analisando...', async () => {
      const lista = await window.limpador.analisar(dias)
      lista.sort((a, b) => b.tamanho - a.tamanho)
      setArquivos(lista)
      setMarcados([])
      const total = lista.reduce((s, a) => s + a.tamanho, 0)
      setMensagem(`${lista.length} arquivos, ${formatar(total)}`)
    })

  const limpar = () =>
    executar('Limpando...', async () => {
      const removidos = new Set(await window.limpador.limpar(marcados))
      setArquivos(arquivos.filter((a) => !removidos.has(a.caminho)))
      setMarcados([])
      setMensagem(`${removidos.size} arquivo(s) enviados para a lixeira`)
      setHistorico(await window.limpador.historico())
    })

  const esvaziar = () =>
    executar('Aguardando...', async () => {
      const r = await window.limpador.esvaziar()
      if (r === 'ok') setMensagem('Lixeira esvaziada')
      else if (r === 'erro') setMensagem('Não foi possível esvaziar (ou já está vazia)')
      else setMensagem('Cancelado')
    })

  const marcar = (caminho) =>
    setMarcados(
      conjunto.has(caminho)
        ? marcados.filter((c) => c !== caminho)
        : [...marcados, caminho]
    )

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

      {(aba === 'Limpeza' || aba === 'Ferramentas') && (
        <>
          <p className="status">{mensagem}</p>
          {ocupado && <BarraProgresso />}
        </>
      )}

      <div hidden={aba !== 'Limpeza'}>
        <div className="linha">
          <label>
            Mais de{' '}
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
          <button className="principal" onClick={analisar} disabled={ocupado}>
            Analisar
          </button>
        </div>

        <div className="cartoes">
          {Object.entries(resumo).map(([categoria, tamanho]) => (
            <button
              key={categoria}
              disabled={ocupado}
              title="Marcar só esta categoria"
              onClick={() =>
                setMarcados(
                  arquivos.filter((a) => a.categoria === categoria).map((a) => a.caminho)
                )
              }
            >
              {categoria}
              <strong>{formatar(tamanho)}</strong>
            </button>
          ))}
        </div>

        {arquivos.length > 200 && (
          <small>Mostrando os 200 maiores de {arquivos.length}. Marcar inclui todos.</small>
        )}

        <ul>
          {arquivos.slice(0, 200).map((a) => (
            <li key={a.caminho}>
              <label className="item" title={a.caminho}>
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
                    {formatar(a.tamanho)}
                  </small>
                </div>
              </label>
              <button onClick={() => window.limpador.mostrar(a.caminho)}>Abrir pasta</button>
            </li>
          ))}
        </ul>

        {arquivos.length > 0 && (
          <div className="linha rodape">
            <button
              disabled={ocupado}
              onClick={() => setMarcados(todos ? [] : arquivos.map((a) => a.caminho))}
            >
              {todos ? 'Desmarcar todos' : 'Marcar todos'}
            </button>
            <button
              className="principal"
              onClick={limpar}
              disabled={ocupado || marcados.length === 0}
            >
              Limpar {marcados.length} ({formatar(tamanhoMarcado)})
            </button>
          </div>
        )}
      </div>

      <div hidden={aba !== 'Arquivos grandes'}>
        <ArquivosGrandes />
      </div>

      <div hidden={aba !== 'Histórico'}>
        <p className="status">Total: {formatar(totalHistorico)}</p>
        {historico.slice(-20).reverse().map((h) => (
          <p key={h.data}>
            {new Date(h.data).toLocaleString('pt-BR')}: {h.quantidade} arquivo(s),{' '}
            {formatar(h.bytes)}
          </p>
        ))}
      </div>

      <div hidden={aba !== 'Ferramentas'}>
        <div className="linha">
          <button onClick={() => window.limpador.armazenamento()}>
            Armazenamento do Windows
          </button>
          <button onClick={esvaziar} disabled={ocupado}>
            Esvaziar lixeira
          </button>
        </div>
      </div>
    </main>
  )
}

export default App