import { api } from '../utils/api'

export const ROLES = ['admin', 'vendedor', 'cliente']

function adaptarUsuario(u) {
  return {
    ...u,
    name: u.nombre,
    role: u.rol,
    activo: u.activo,
  }
}

export async function getUsers() {
  const usuarios = await api.get('/usuarios')
  return usuarios.map(adaptarUsuario)
}

export async function changeUserRole(id, role, actorId) {
  if (Number(id) === Number(actorId)) {
    throw new Error('No puedes modificar tu propio rol')
  }

  const usuario = await api.get(`/usuarios/${id}`)

  const resultado = await api.patch(`/usuarios/${id}`, {
    rol: role,
    activo: usuario.activo,
  })

  return adaptarUsuario(resultado)
}

export async function setUserActive(id, activo, actorId) {
  if (Number(id) === Number(actorId)) {
    throw new Error('No puedes bloquear tu propia cuenta')
  }

  const usuario = await api.get(`/usuarios/${id}`)

  const resultado = await api.patch(`/usuarios/${id}`, {
    rol: usuario.rol,
    activo,
  })

  return adaptarUsuario(resultado)
}

export async function createStaff(data) {
  return adaptarUsuario(
    await api.post('/usuarios/personal', {
      nombre: data.nombre.trim(),
      email: data.email.trim(),
      password: data.password,
      rol: data.rol,
    })
  )
}
