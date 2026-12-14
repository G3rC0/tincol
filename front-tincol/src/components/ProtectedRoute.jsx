import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Protege un grupo de rutas.
 * @param {string[]} allow - roles que pueden entrar
 */
export default function ProtectedRoute({ allow }) {
  const { isAuthenticated, role } = useAuth()
  const location = useLocation()

  // Sin sesión: al login
  if (!isAuthenticated) {
    return <Navigate to="/auth?mode=login" replace state={{ from: location }} />
  }
  // Con sesión pero sin permiso: a la tienda
  if (!allow.includes(role)) {
    return <Navigate to="/" replace />
  }
  // Todo bien: renderiza las rutas hijas
  return <Outlet />
}