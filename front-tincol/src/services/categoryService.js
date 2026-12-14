import { api } from '../utils/api'

const BASE = '/catalogo/admin/categorias'

export async function getCategories() {
  return api.get(BASE)
}

export async function createCategory(nombre) {
  return api.post(BASE, {
    nombre: nombre.trim(),
    descripcion: null,
    activo: true,
  })
}

async function modificarCategoria(id, cambios) {
  const categorias = await getCategories()
  const actual = categorias.find(c => Number(c.id) === Number(id))

  if (!actual) throw new Error('Categoría inexistente')

  return api.patch(`${BASE}/${id}`, {
    nombre: actual.nombre,
    descripcion: actual.descripcion,
    activo: actual.activo,
    ...cambios,
  })
}

export async function updateCategory(id, nombre) {
  return modificarCategoria(id, { nombre: nombre.trim() })
}

export async function setCategoryActive(id, activo) {
  return modificarCategoria(id, { activo })
}
