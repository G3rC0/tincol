import { createContext, useContext, useEffect, useState } from 'react'
import { api, guardarTokens, eliminarTokens } from '../utils/api'

const AuthContext = createContext(null)

function normalizarUsuario(usuario) {
  return {
    ...usuario,
    name: usuario.nombre,
    role: usuario.rol,
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  function limpiarSesion() {
    eliminarTokens()
    setUser(null)
  }

  useEffect(() => {
    async function restaurarSesion() {
      try {
        localStorage.removeItem('colmena_users')
        localStorage.removeItem('colmena_user')

        const token = localStorage.getItem('colmena_token')

        if (token) {
          const usuario = await api.get('/auth/me')
          setUser(normalizarUsuario(usuario))
        }
      } catch {
        limpiarSesion()
      } finally {
        setLoading(false)
      }
    }

    window.addEventListener(
      'colmena:sesion-expirada',
      limpiarSesion
    )

    restaurarSesion()

    return () => {
      window.removeEventListener(
        'colmena:sesion-expirada',
        limpiarSesion
      )
    }
  }, [])

  const login = async (email, password, captchaToken) => {
    try {
      const respuesta = await api.post('/auth/login', {
        email,
        password,
        captcha_token: captchaToken,
      })

      guardarTokens(respuesta)

      const usuario = await api.get('/auth/me')

      setUser(normalizarUsuario(usuario))

      return { success: true }
    } catch (error) {
      limpiarSesion()

      return {
        success: false,
        error: error.message,
        status: error.status,
        codigo: error.data?.codigo,
        retryAfter: error.data?.retry_after,
        bloqueadoHasta: error.data?.bloqueado_hasta,
        intentosRestantes: error.data?.intentos_restantes,
      }
    }
  }

  const register = async (name, email, password, captchaToken) => {
    try {
      await api.post('/auth/register', {
        nombre: name,
        email,
        password,
      })

      const result = await login(email, password, captchaToken)

      return {
        ...result,
        registered: true,
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        status: error.status,
        codigo: error.data?.codigo,
        retryAfter: error.data?.retry_after,
        bloqueadoHasta: error.data?.bloqueado_hasta,
        intentosRestantes: error.data?.intentos_restantes,
      }
    }
  }

  const logout = async () => {
    try {
      if (localStorage.getItem('colmena_token')) {
        await api.post('/auth/logout', {})
      }
    } finally {
      limpiarSesion()
    }
  }

  const role = user?.role || 'cliente'

  if (loading) {
    return <div>Cargando sesión...</div>
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        loading,
        role,
        isAuthenticated: Boolean(user),
        isAdmin: role === 'admin',
        isStaff: role === 'admin' || role === 'vendedor',
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)