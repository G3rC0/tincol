import { useEffect, useState } from 'react'
import { Plus, Pencil, EyeOff, Eye, X } from 'lucide-react'
import { getAdminProducts } from '../../services/adminProductService'
import {
  getCategories, createCategory, updateCategory, setCategoryActive,
} from '../../services/categoryService'

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [products, setProducts]     = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState('')

  const [nombre, setNombre]   = useState('')
  const [editing, setEditing] = useState(null)   // null = creando, objeto = editando
  const [saving, setSaving]   = useState(false)
  const [busyId, setBusyId]   = useState(null)

  // Recarga categorías y productos (los productos se usan para contar)
  const reload = async () => {
    const [cats, prods] = await Promise.all([getCategories(), getAdminProducts()])
    setCategories(cats)
    setProducts(prods)
  }

  useEffect(() => {
    reload()
      .catch(() => setError('No se pudieron cargar las categorías'))
      .finally(() => setLoading(false))
  }, [])

  const countProducts = (cat) => products.filter((p) => p.category === cat.nombre).length

  const startEdit = (cat) => {
    setEditing(cat)
    setNombre(cat.nombre)
    setError('')
  }

  const cancelEdit = () => {
    setEditing(null)
    setNombre('')
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      if (editing) await updateCategory(editing.id, nombre)
      else await createCategory(nombre)
      cancelEdit()
      await reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (cat) => {
    setBusyId(cat.id)
    setError('')
    try {
      await setCategoryActive(cat.id, !cat.activo)
      await reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <p className="text-muted">Cargando categorías...</p>

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Categorías</h1>
        <span className="admin-count">{categories.length} en total</span>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* ── Formulario: crear o editar ── */}
      <form className="admin-card category-form" onSubmit={handleSubmit} noValidate>
        <div className="input-group" style={{ flex: 1, minWidth: 220 }}>
          <label className="input-label" htmlFor="cat-nombre">
            {editing ? `Renombrar "${editing.nombre}"` : 'Nueva categoría'}
          </label>
          <input
            id="cat-nombre"
            className="input"
            type="text"
            placeholder="Ej: Sudaderas"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {editing ? <><Pencil size={15} /> Guardar cambios</> : <><Plus size={15} /> Crear categoría</>}
        </button>

        {editing && (
          <button type="button" className="btn btn-white" onClick={cancelEdit}>
            <X size={15} /> Cancelar
          </button>
        )}
      </form>

      {/* ── Tabla ── */}
      <div className="admin-card" style={{ marginTop: 18 }}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Productos</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className={c.activo ? '' : 'row-inactive'}>
                  <td className="product-cell-name">{c.nombre}</td>
                  <td className="text-mono">{countProducts(c)}</td>
                  <td>
                    <span className={`badge ${c.activo ? 'badge-green' : 'badge-muted'}`}>
                      {c.activo ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="btn btn-white btn-sm" onClick={() => startEdit(c)}>
                        <Pencil size={14} /> Editar
                      </button>
                      <button
                        className="btn btn-white btn-sm"
                        onClick={() => handleToggle(c)}
                        disabled={busyId === c.id}
                      >
                        {c.activo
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
      </div>
    </div>
  )
}