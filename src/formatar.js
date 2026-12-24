const UNIDADES = ['KB', 'MB', 'GB', 'TB']

export function formatar(bytes) {
  let valor = bytes / 1024
  let i = 0
  while (valor >= 1024 && i < UNIDADES.length - 1) {
    valor = valor / 1024
    i++
  }
  const casas = i === 0 ? 0 : 1
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: casas })} ${UNIDADES[i]}`
}