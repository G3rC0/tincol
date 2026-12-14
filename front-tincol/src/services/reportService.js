import { api } from '../utils/api'
import { STOCK_MIN } from './adminProductService'

export const PERIODOS = [
  { id: 'hoy', label: 'Hoy' },
  { id: '7d', label: 'Últimos 7 días' },
  { id: '30d', label: 'Últimos 30 días' },
  { id: 'mes', label: 'Este mes' },
  { id: 'anio', label: 'Este año' },
]

export const dayKey = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function getPeriodRange(periodo) {
  const hasta = new Date()
  hasta.setHours(0, 0, 0, 0)

  const desde = new Date(hasta)

  if (periodo === '7d') desde.setDate(desde.getDate() - 6)
  if (periodo === '30d') desde.setDate(desde.getDate() - 29)
  if (periodo === 'mes') desde.setDate(1)
  if (periodo === 'anio') desde.setMonth(0, 1)

  return { desde, hasta }
}

const capitalizar = texto =>
  texto ? texto[0].toUpperCase() + texto.slice(1) : ''

async function obtenerPaginado(ruta, parametros = '') {
  const limite = 500
  let offset = 0
  let inicial = null
  const filas = []

  while (true) {
    const separador = parametros ? '&' : ''

    const respuesta = await api.get(
      `${ruta}?${parametros}${separador}limite=${limite}&offset=${offset}`
    )

    if (!inicial) inicial = respuesta

    const pagina = respuesta.filas || []

    filas.push(...pagina)

    if (pagina.length < limite) break

    offset += limite
  }

  return { ...inicial, filas }
}

export async function getSalesReport(periodo) {
  const respuesta = await obtenerPaginado(
    '/admin/reportes/ventas',
    `periodo=${encodeURIComponent(periodo)}`
  )

  return {
    ...respuesta,

    periodo: {
      ...respuesta.periodo,
      desde: new Date(respuesta.periodo.desde + 'T00:00:00'),
      hasta: new Date(respuesta.periodo.hasta + 'T00:00:00'),
    },

    filas: respuesta.filas.map(f => ({
      ...f,
      estado: capitalizar(f.estado),
      total: Number(f.total),
    })),
  }
}

export const stockStatus = stock =>
  stock === 0
    ? 'Sin stock'
    : stock <= STOCK_MIN
      ? 'Bajo'
      : 'Normal'

export async function getInventoryReport() {
  return obtenerPaginado('/admin/reportes/inventario')
}
