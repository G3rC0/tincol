import { api } from '../utils/api'

export const accountService = {
  solicitarRecuperacion(email) {
    return api.post('/auth/recuperacion/solicitar', {
      email: email.trim().toLowerCase(),
    })
  },

  confirmarRecuperacion(token, password) {
    return api.post('/auth/recuperacion/confirmar', {
      token,
      password,
    })
  },

  solicitarVerificacion(email) {
    return api.post('/auth/verificacion/solicitar', {
      email: email.trim().toLowerCase(),
    })
  },

  confirmarVerificacion(token, password) {
    return api.post('/auth/verificacion/confirmar', {
      token,
      password,
    })
  },
}
