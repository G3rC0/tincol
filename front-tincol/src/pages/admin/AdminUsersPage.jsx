import PasswordStrength from '../../components/PasswordStrength'
import { createStaff } from '../../services/userService'
import { useEffect, useMemo, useState } from 'react'
import { Search, Ban, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getUsers, changeUserRole, setUserActive, ROLES } from '../../services/userService'

const ROLE_COLOR = { admin: 'purple', vendedor: 'blue', cliente: 'yellow' }

function AdminUsersPage() {
  const { user: me } = useAuth()

  const [list, setList]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')
  const [busyId, setBusyId]   = useState(null)

  const [search, setSearch] = useState('')
  const [role, setRole]     = useState('todos')

  useEffect(() => {
    getUsers()
      .then(setList)
      .catch(() => setError('No se pudieron cargar los usuarios'))
      .finally(() => setLoading(false))
  }, [])

  const counts = useMemo(
    () => ROLES.reduce((acc, r) => ({ ...acc, [r]: list.filter((u) => u.role === r).length }), {}),
    [list]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((u) => {
      if (role !== 'todos' && u.role !== role) return false
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, search, role])

  // Aplica un cambio y reemplaza solo ese usuario en la lista
  const apply = async (userId, action) => {
    setBusyId(userId)
    setError('')
    try {
      const updated = await action()
      setList((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleRole   = (u, newRole) => apply(u.id, () => changeUserRole(u.id, newRole, me.id))
  const handleToggle = (u)          => apply(u.id, () => setUserActive(u.id, !u.activo, me.id))

  if (loading) return <p className="text-muted">Cargando usuarios...</p>

  const blocked = list.filter((u) => !u.activo).length

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Usuarios</h1>
        <span className="admin-count">
          {filtered.length} de {list.length}{blocked > 0 && ` · ${blocked} bloqueado${blocked !== 1 ? 's' : ''}`}
        </span>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* ── Filtro por rol ── */}
      <div className="size-chips" style={{ marginBottom: 14 }}>
        {['todos', ...ROLES].map((r) => (
          <button
            key={r}
            type="button"
            className={`size-chip ${role === r ? 'selected' : ''}`}
            onClick={() => setRole(r)}
          >
            {r === 'todos' ? `Todos (${list.length})` : `${r} (${counts[r]})`}
          </button>
        ))}
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            className="input"
            type="text"
            placeholder="Buscar por nombre o email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ── Tabla ── */}
      <div className="admin-card">
        {filtered.length === 0 ? (
          <p className="text-muted">Ningún usuario coincide con los filtros.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const isMe = u.id === me.id
                  return (
                    <tr key={u.id} className={u.activo ? '' : 'row-inactive'}>
                      <td>
                        <span className="product-cell-name">{u.name}</span>
                        {isMe && <span className="badge badge-dark" style={{ marginLeft: 8 }}>Tú</span>}
                        <br />
                        <span className="text-muted" style={{ fontSize: '0.78rem' }}>{u.email}</span>
                      </td>
                      <td>
                        <select
                          className="input role-select"
                          value={u.role}
                          disabled={isMe || busyId === u.id}
                          title={isMe ? 'No puedes cambiar tu propio rol' : ''}
                          aria-label={`Rol de ${u.name}`}
                          onChange={(e) => handleRole(u, e.target.value)}
                        >
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td>
                        <span className={`badge ${u.activo ? 'badge-green' : 'badge-coral'}`}>
                          {u.activo ? 'Activo' : 'Bloqueado'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-white btn-sm"
                          disabled={isMe || busyId === u.id}
                          title={isMe ? 'No puedes bloquearte a ti mismo' : ''}
                          onClick={() => handleToggle(u)}
                        >
                          {u.activo
                            ? <><Ban size={14} /> Bloquear</>
                            : <><CheckCircle2 size={14} /> Desbloquear</>}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
function CrearPersonalPanel() {
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    password: '',
    rol: 'vendedor',
  })

  const [busy, setBusy] = useState(false)
  const [mensaje, setMensaje] = useState('')

  const guardar = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMensaje('')

    try {
      await createStaff(form)
      setForm({
        nombre: '',
        email: '',
        password: '',
        rol: 'vendedor',
      })
      window.location.reload()
    } catch (error) {
      setMensaje(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="admin-card" onSubmit={guardar}
      style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
      <h2 className="admin-card-title">Crear personal</h2>

      {mensaje && <p className="auth-error">{mensaje}</p>}

      {[
        ['nombre', 'Nombre completo', 'text'],
        ['email', 'Correo electrónico', 'email'],
        ['password', 'Contraseña', 'password'],
      ].map(([campo, etiqueta, tipo]) => (
        <div className="input-group" key={campo}>
          <label className="input-label">{etiqueta}</label>
          <input required className="input" type={tipo}
            minLength={campo === 'password' ? 12 : undefined}
            value={form[campo]}
            onChange={e => setForm(f => ({
              ...f, [campo]: e.target.value,
            }))}
          />
          {campo === 'password' && (
            <PasswordStrength password={form.password} />
          )}
        </div>
      ))}

      <label>Rol</label>
      <select className="input" value={form.rol}
        onChange={e => setForm(f => ({ ...f, rol: e.target.value }))}>
        <option value="vendedor">Vendedor</option>
        <option value="admin">Administrador</option>
      </select>

      <button className="btn btn-primary" disabled={busy}>
        Crear usuario
      </button>
    </form>
  )
}

export default function AdminUsersPageCompleta() {
  return (
    <div>
      <CrearPersonalPanel />
      <AdminUsersPage />
    </div>
  )
}
