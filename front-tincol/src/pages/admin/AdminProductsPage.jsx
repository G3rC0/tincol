import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { Search, EyeOff, Eye, Plus, Pencil } from 'lucide-react'
import { getAdminProducts, setProductActive, STOCK_MIN } from '../../services/adminProductService'
import { formatPrice } from '../../utils/formatPrice'

const totalStock = (p) => p.variantes.reduce((sum, v) => sum + v.stock, 0)
const hasLowStock = (p) => p.variantes.some((v) => v.stock <= STOCK_MIN)

export default function AdminProductsPage() {
  const [list, setList]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')
  const [busyId, setBusyId]   = useState(null)   // producto que se está actualizando

  // Filtros
  const [search, setSearch]     = useState('')
  const [category, setCategory] = useState('Todos')
  const [estado, setEstado]     = useState('todos')   // todos | activos | inactivos

  useEffect(() => {
    getAdminProducts()
      .then(setList)
      .catch(() => setError('No se pudieron cargar los productos'))
      .finally(() => setLoading(false))
  }, [])

  // Se recalcula solo cuando cambian la lista o los filtros
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q)) return false
      if (category !== 'Todos' && p.category !== category) return false
      if (estado === 'activos' && !p.activo) return false
      if (estado === 'inactivos' && p.activo) return false
      return true
    })
  }, [list, search, category, estado])

  const categories = useMemo(
  () => ['Todos', ...new Set(list.map((p) => p.category))],
  [list]
)

  const handleToggle = async (product) => {
    setBusyId(product.id)
    setError('')
    try {
      const updated = await setProductActive(product.id, !product.activo)
      // Reemplazamos solo ese producto en la lista local
      setList((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    } catch {
      setError('No se pudo cambiar el estado del producto')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <p className="text-muted">Cargando productos...</p>

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Productos</h1>
        <span className="admin-count">{filtered.length} de {list.length}</span>
        <Link to="/admin/productos/nuevo" className="btn btn-primary btn-sm">
          <Plus size={14} /> Nuevo producto
        </Link>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* ── Filtros ── */}
      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            className="input"
            type="text"
            placeholder="Buscar por nombre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select className="input admin-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <select className="input admin-select" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="todos">Todos los estados</option>
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
        </select>
      </div>

      {/* ── Tabla ── */}
      <div className="admin-card">
        {filtered.length === 0 ? (
          <p className="text-muted">Ningún producto coincide con los filtros.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Categoría</th>
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className={p.activo ? '' : 'row-inactive'}>
                    <td>
                      <div className="product-cell">
                        <img className="product-thumb" src={p.image} alt={p.name} />
                        <span className="product-cell-name">{p.name}</span>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td className="text-mono">{formatPrice(p.price)}</td>
                    <td>
                      <span className={`badge ${hasLowStock(p) ? 'badge-coral' : 'badge-green'}`}>
                        {totalStock(p)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${p.activo ? 'badge-green' : 'badge-muted'}`}>
                        {p.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link to={`/admin/productos/${p.id}/editar`} className="btn btn-white btn-sm">
                          <Pencil size={14} /> Editar
                        </Link>
                        <button
                          className="btn btn-white btn-sm"
                          onClick={() => handleToggle(p)}
                          disabled={busyId === p.id}
                        >
                          {p.activo
                            ? <><EyeOff size={14} /> Desactivar</>
                            : <><Eye size={14} /> Activar</>}
                        </button>
                      </div>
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