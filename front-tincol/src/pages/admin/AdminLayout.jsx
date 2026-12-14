import { Suspense } from 'react'
import AdminLoading from '../../components/AdminLoading'
import { NavLink, Outlet, Link } from 'react-router-dom'
import {
  LayoutDashboard, Package, Tags, ClipboardList,
  Users, BarChart3, Store, ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

// Cada ítem declara qué roles lo ven
const MENU = [
  {
    to: '/admin/auditoria',
    label: 'Auditoría',
    icon: ShieldCheck,
    roles: ['admin'],
  },
  { to: '/admin',            label: 'Dashboard',  icon: LayoutDashboard, roles: ['admin', 'vendedor'], end: true },
  { to: '/admin/productos',  label: 'Productos',  icon: Package,         roles: ['admin'] },
  { to: '/admin/categorias', label: 'Categorías', icon: Tags,            roles: ['admin'] },
  { to: '/admin/pedidos',    label: 'Pedidos',    icon: ClipboardList,   roles: ['admin', 'vendedor'] },
  { to: '/admin/pagos', label: 'Pagos', icon: ClipboardList, roles: ['admin', 'vendedor'] },
  { to: '/admin/usuarios',   label: 'Usuarios',   icon: Users,           roles: ['admin'] },
  { to: '/admin/reportes',   label: 'Reportes',   icon: BarChart3,       roles: ['admin'] },
  { to: '/admin/configuracion', label: 'Configuración', icon: Tags, roles: ['admin'] },
]

export default function AdminLayout() {
  const { user, role } = useAuth()
  const items = MENU.filter((m) => m.roles.includes(role))

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <p className="admin-sidebar-title">Panel</p>
        <span className="badge badge-yellow">{role}</span>

        <nav className="admin-nav">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="btn btn-white btn-sm admin-back">
          <Store size={15} /> Volver a la tienda
        </Link>
      </aside>

      <section className="admin-content">
        <p className="admin-greeting">
          Hola, {user.name.split(' ')[0]}
        </p>

        <Suspense fallback={<AdminLoading />}>
          <Outlet />
        </Suspense>     
      </section>
    </div>
  )
}
