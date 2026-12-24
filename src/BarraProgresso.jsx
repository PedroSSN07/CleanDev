import { useEffect, useState } from 'react'

function BarraProgresso() {
  const [valor, setValor] = useState(0)

  useEffect(() => window.limpador.aoProgredir(setValor), [])

  return (
    <div className="carregando">
      <div className={valor === 0 ? 'barra esperando' : 'barra'}>
        <div style={{ width: valor === 0 ? '30%' : `${valor}%` }} />
      </div>
      <p>CARREGANDO..... {valor > 0 && `${valor}%`}</p>
    </div>
  )
}

export default BarraProgresso