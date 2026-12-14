import { authFetch } from '../utils/api'
import { api, BASE_URL } from '../utils/api'

const BASE = '/catalogo/admin'

export const STOCK_MIN = 3

function imagenUrl(ruta) {
  if (!ruta) return ''
  if (/^https?:/.test(ruta)) return ruta
  return BASE_URL.replace(/\/$/, '') + ruta
}

function adaptarProducto(p) {
  const imagenes = [...(p.imagenes || [])]
    .sort((a, b) => a.orden - b.orden)

  const images = imagenes.map(i => imagenUrl(i.url))

  return {
    ...p,
    name: p.nombre,
    price: Number(p.precio),
    category: p.categoria,
    description: p.descripcion,
    images,
    image: images[0],
    sizes: (p.variantes || [])
      .filter(v => v.activo)
      .map(v => v.talla),
    variantes: (p.variantes || [])
      .filter(v => v.activo)
      .map(v => ({
        ...v,
        stock: Number(v.stock),
      })),
  }
}

export async function getAdminProducts() {
  const productos = await api.get(`${BASE}/productos`)
  return productos.map(adaptarProducto)
}

export async function getAdminProductById(id) {
  return adaptarProducto(
    await api.get(`${BASE}/productos/${id}`)
  )
}

export async function getAdminSizes() {
  return api.get(`${BASE}/tallas`)
}

export async function createSize(nombre, orden) {
  return api.post(`${BASE}/tallas`, {
    nombre: nombre.trim(),
    orden: Number(orden),
    activo: true,
  })
}

export async function updateSize(id, data) {
  return api.patch(`${BASE}/tallas/${id}`, {
    nombre: data.nombre,
    orden: Number(data.orden),
    activo: data.activo,
  })
}

async function guardarImagen(imagen) {
  if (!imagen.startsWith('data:')) {
    throw new Error('La imagen nueva debe seleccionarse desde un archivo')
  }

  const blob = await authFetch(imagen).then(r => r.blob())

  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')

  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d').drawImage(bitmap, 0, 0)
  bitmap.close()

  const png = await new Promise(resolve =>
    canvas.toBlob(resolve, 'image/png')
  )

  if (!png) throw new Error('No se pudo convertir la imagen')

  const datos = new FormData()
  datos.append('archivo', png, 'producto.png')

  const respuesta = await authFetch(
    BASE_URL.replace(/\/$/, '') + '/archivos/productos',
    {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + localStorage.getItem('colmena_token'),
      },
      body: datos,
    }
  )

  const resultado = await respuesta.json()

  if (!respuesta.ok) {
    throw new Error(resultado.message || 'Error al subir imagen')
  }

  return resultado.url
}

async function prepararImagenes(imagenes, actual) {
  const existentes = new Map(
    (actual?.imagenes || []).map(i => [
      imagenUrl(i.url),
      i.url,
    ])
  )

  const resultado = []

  for (const imagen of imagenes) {
    resultado.push(
      existentes.has(imagen)
        ? existentes.get(imagen)
        : await guardarImagen(imagen)
    )
  }

  return resultado
}

async function prepararProducto(data, actual = null) {
  const categorias = await api.get(`${BASE}/categorias`)

  const categoria = categorias.find(c =>
    c.nombre === data.category
  )

  if (!categoria) throw new Error('Selecciona una categoría válida')

  const nombre = data.name.trim()
  const descripcion = data.description.trim()
  const precio = Number(data.price)

  if (!nombre || !descripcion) {
    throw new Error('El nombre y la descripción son obligatorios')
  }

  if (!Number.isFinite(precio) || precio <= 0) {
    throw new Error('Precio inválido')
  }

  if (!data.images.length || data.images.length > 5) {
    throw new Error('El producto necesita entre 1 y 5 imágenes')
  }

  if (!data.variantes.length) {
    throw new Error('Agrega al menos una talla')
  }

  const tallas = await getAdminSizes()
  const variantes = []

  for (const v of data.variantes) {
    const talla = tallas.find(t => t.nombre === v.talla)
    const stock = Number(v.stock)

    if (!talla) {
      throw new Error(`Talla inexistente: ${v.talla}`)
    }

    if (!Number.isInteger(stock) || stock < 0) {
      throw new Error(`Stock inválido: ${v.talla}`)
    }

    variantes.push({
      talla_id: talla.id,
      stock,
      activo: true,
    })
  }

  const imagenes = await prepararImagenes(data.images, actual)

  const payload = {
    categoria_id: categoria.id,
    nombre,
    descripcion,
    precio,
    precio_oferta: actual?.precio_oferta ?? null,
    es_nuevo: actual?.es_nuevo ?? true,
    destacado: actual?.destacado ?? false,
    activo: actual?.activo ?? true,
    imagenes,
  }

  return { payload, variantes }
}

export async function createProduct(data) {
  const { payload, variantes } = await prepararProducto(data)

  const producto = await api.post(`${BASE}/productos`, {
    ...payload,
    variantes,
  })

  return adaptarProducto(producto)
}

export async function updateProduct(id, data) {
  const actual = await api.get(`${BASE}/productos/${id}`)

  const { payload, variantes } = await prepararProducto(data, actual)

  const anteriores = actual.variantes || []

  const ajustes = variantes.flatMap(v => {
    const anterior = anteriores.find(
      a => a.talla_id === v.talla_id
    )

    if (!anterior) return []

    const diferencia = v.stock - Number(anterior.stock)

    return diferencia === 0
      ? []
      : [{ anterior, diferencia }]
  })

  let motivo = null

  if (ajustes.length) {
    motivo = window.prompt(
      'Introduce el motivo del ajuste de inventario:'
    )?.trim()

    if (!motivo) {
      throw new Error('El motivo del ajuste es obligatorio')
    }
  }

  // Actualizar los datos principales
  await api.patch(`${BASE}/productos/${id}`, payload)

  // Crear o reactivar variantes
  for (const v of variantes) {
    const anterior = anteriores.find(
      a => a.talla_id === v.talla_id
    )

    if (!anterior) {
      await api.post(`${BASE}/productos/${id}/variantes`, v)
    } else if (!anterior.activo) {
      await api.patch(`${BASE}/variantes/${anterior.id}`, {
        activo: true,
      })
    }
  }

  // Registrar ajustes de stock
  for (const { anterior, diferencia } of ajustes) {
    await api.post('/inventario/ajustes', {
      variante_id: anterior.id,
      tipo: diferencia > 0
        ? 'AJUSTE_POSITIVO'
        : 'AJUSTE_NEGATIVO',
      cantidad: Math.abs(diferencia),
      motivo,
    })
  }

  // Desactivar las tallas retiradas sin eliminar su historial
  for (const anterior of anteriores) {
    if (
      anterior.activo &&
      !variantes.some(v => v.talla_id === anterior.talla_id)
    ) {
      await api.patch(`${BASE}/variantes/${anterior.id}`, {
        activo: false,
      })
    }
  }

  return getAdminProductById(id)
}

export async function setProductActive(id, activo) {
  const p = await api.get(`${BASE}/productos/${id}`)

  await api.patch(`${BASE}/productos/${id}`, {
    categoria_id: p.categoria_id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: Number(p.precio),
    precio_oferta: p.precio_oferta,
    es_nuevo: p.es_nuevo,
    destacado: p.destacado,
    activo,
  })

  return getAdminProductById(id)
}

// PostgreSQL relaciona las categorías mediante sus IDs.
export async function renameProductCategory() {
  // No hace falta actualizar productos individualmente.
}
