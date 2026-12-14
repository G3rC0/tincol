export const BASE_URL =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000'

const ACCESS_KEY = 'colmena_token'
const REFRESH_KEY = 'colmena_refresh_token'

let renovacionPendiente = null

export function guardarTokens(data) {
  localStorage.setItem(REFRESH_KEY, data.refresh_token)
  localStorage.setItem(ACCESS_KEY, data.access_token)
}

export function eliminarTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem('colmena_user')
}

function sesionExpirada() {
  eliminarTokens()
  window.dispatchEvent(new Event('colmena:sesion-expirada'))
}

async function renovarToken(tokenAnterior) {
  if (renovacionPendiente) return renovacionPendiente

  async function renovar() {
    const tokenActual = localStorage.getItem(ACCESS_KEY)

    // Otra petición o pestaña pudo renovar el token.
    if (tokenActual && tokenActual !== tokenAnterior) {
      return tokenActual
    }

    const refresh = localStorage.getItem(REFRESH_KEY)

    if (!refresh) {
      sesionExpirada()
      throw new Error('Tu sesión ha expirado')
    }

    const response = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh_token: refresh,
      }),
    })

    if (!response.ok) {
      if (response.status === 401 || response.status === 400) {
        if (localStorage.getItem(REFRESH_KEY) === refresh) {
          sesionExpirada()
        }

        throw new Error('Tu sesión ha expirado')
      }

      throw new Error('No se pudo renovar la sesión')
    }

    const data = await response.json()

    if (!data.access_token || !data.refresh_token) {
      throw new Error('Respuesta de renovación inválida')
    }

    // Evita restaurar una sesión cerrada durante la renovación.
    if (localStorage.getItem(REFRESH_KEY) !== refresh) {
      throw new Error('La sesión ha cambiado')
    }

    guardarTokens(data)

    return data.access_token
  }

  renovacionPendiente = (
    navigator.locks
      ? navigator.locks.request('colmena-refresh', renovar)
      : renovar()
  ).finally(() => {
    renovacionPendiente = null
  })

  return renovacionPendiente
}

export async function authFetch(url, options = {}) {
  const destino = new URL(url, window.location.href)
  const servidor = new URL(BASE_URL, window.location.origin)

  const prefijo = servidor.pathname.replace(/\/+$/, '')

  // Nunca enviar credenciales de Tincol a servidores externos.
  if (
    destino.origin !== servidor.origin ||
    (prefijo &&
      destino.pathname !== prefijo &&
      !destino.pathname.startsWith(`${prefijo}/`))
  ) {
    const headers = new Headers(options.headers)
    headers.delete('Authorization')

    return fetch(url, {
      ...options,
      headers,
    })
  }

const endpoint = destino.pathname.slice(prefijo.length) || '/'

  const publica = [
    '/auth/login',
    '/auth/register',
    '/auth/refresh',
    '/auth/verificacion/solicitar',
    '/auth/verificacion/confirmar',
    '/auth/recuperacion/solicitar',
    '/auth/recuperacion/confirmar',
  ].includes(endpoint)

  const token = localStorage.getItem(ACCESS_KEY)

  function enviar(accessToken) {
    const headers = new Headers(options.headers)

    headers.delete('Authorization')

    if (!publica && accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`)
    }

    return fetch(url, {
      ...options,
      headers,
    })
  }

  let response = await enviar(token)

  if (response.status !== 401 || publica || !token) {
    return response
  }

  // Renovar y repetir la petición una sola vez.
  const nuevoToken = await renovarToken(token)
  response = await enviar(nuevoToken)

  if (
    response.status === 401 &&
    localStorage.getItem(ACCESS_KEY) === nuevoToken
  ) {
    sesionExpirada()
  }

  return response
}

async function request(endpoint, options = {}) {
  const multipart = options.body instanceof FormData

  const response = await authFetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(!multipart && {
        'Content-Type': 'application/json',
      }),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))

    const message = Array.isArray(data.message)
      ? data.message.join('. ')
      : data.message

    const error = new Error(
      message || `Error HTTP ${response.status}`
    )

    error.status = response.status
    error.data = data

    throw error
  }

  if (response.status === 204) return null

  return response.json()
}

export const api = {
  get: (endpoint) =>
    request(endpoint, { method: 'GET' }),

  post: (endpoint, body) =>
    request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  put: (endpoint, body) =>
    request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  patch: (endpoint, body) =>
    request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delete: (endpoint) =>
    request(endpoint, { method: 'DELETE' }),

  upload: (endpoint, archivo) => {
    const form = new FormData()
    form.append('archivo', archivo)

    return request(endpoint, {
      method: 'POST',
      body: form,
    })
  },
}

export function archivoUrl(url) {
  if (!url) return ''
  return url.startsWith('/') ? `${BASE_URL}${url}` : url
}
