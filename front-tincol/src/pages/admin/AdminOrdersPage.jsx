import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Eye } from 'lucide-react'
import { getOrders, ESTADOS } from '../../services/orderService'
import { formatPrice } from '../../utils/formatPrice'
import { formatDateTime } from '../../utils/formatDate'
import OrderStatusBadge from './components/OrderStatusBadge'

export default function AdminOrdersPage() {
  const [list, setList]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  const [search, setSearch] = useState('')
  const [estado, setEstado] = useState('Todos')

  useEffect(() => {
    getOrders()
      .then(setList)
      .catch(() => setError('No se pudieron cargar los pedidos'))
      .finally(() => setLoading(false))
  }, [])

  // Cantidad de pedidos por estado, para mostrarla en los filtros
  const counts = useMemo(
    () => ESTADOS.reduce((acc, e) => ({ ...acc, [e]: list.filter((o) => o.estado === e).length }), {}),
    [list]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace('#', '')
    return list.filter((o) => {
      if (estado !== 'Todos' && o.estado !== estado) return false
      if (q && !String(o.codigo || o.id).toLowerCase().includes(q) && !String(o.id).includes(q) && !o.cliente.nombre.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, search, estado])

  if (loading) return <p className="text-muted">Cargando pedidos...</p>

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Pedidos</h1>
        <span className="admin-count">{filtered.length} de {list.length}</span>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* ── Filtro por estado ── */}
      <div className="size-chips" style={{ marginBottom: 14 }}>
        {['Todos', ...ESTADOS].map((e) => (
          <button
            key={e}
            type="button"
            className={`size-chip ${estado === e ? 'selected' : ''}`}
            onClick={() => setEstado(e)}
          >
            {e} ({e === 'Todos' ? list.length : counts[e]})
          </button>
        ))}
      </div>

      {/* ── Búsqueda ── */}
      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            className="input"
            type="text"
            placeholder="Buscar por número (#1004) o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ── Tabla ── */}
      <div className="admin-card">
        {filtered.length === 0 ? (
          <p className="text-muted">Ningún pedido coincide con los filtros.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Fecha</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="text-mono">{o.codigo || o.id}</td>
                    <td>
                      <span className="product-cell-name">{o.cliente.nombre}</span>
                      <br />
                      <span className="text-muted" style={{ fontSize: '0.78rem' }}>{o.cliente.ciudad}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(o.creado)}</td>
                    <td className="text-mono">{formatPrice(o.total)}</td>
                    <td><OrderStatusBadge estado={o.estado} /></td>
                    <td>
                      <Link to={`/admin/pedidos/${o.id}`} className="btn btn-white btn-sm">
                        <Eye size={14} /> Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
