import { api } from '../utils/api'

export const auditService = {
  listar(filtros = {}) {
    const params = new URLSearchParams()

    for (const [key, value] of Object.entries(filtros)) {
      if (
        value !== undefined &&
        value !== null &&
        value !== ''
      ) {
        params.set(key, String(value))
      }
    }

    const query = params.toString()

    return api.get(
      '/admin/auditoria/accesos' +
      (query ? '?' + query : '')
    )
  },
}
