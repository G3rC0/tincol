import { api, archivoUrl } from '../utils/api'

function normalizeProduct(p) {
  const variantes = p.variantes ?? []

  const stockBySize = Object.fromEntries(
    variantes.map((v) => [v.talla, Number(v.stock)])
  )

  return {
    ...p,

    id: Number(p.id),
    name: p.nombre,
    description: p.descripcion,
    category: p.categoria,
    categoryId: p.categoria_id,

    price: Number(p.precio_efectivo),
    originalPrice: Number(p.precio),

    featured: Boolean(p.destacado),

    badge: p.precio_oferta
      ? 'Oferta'
      : p.es_nuevo
        ? 'Nuevo'
        : null,

    badgeColor: p.precio_oferta
      ? 'coral'
      : p.es_nuevo
        ? 'green'
        : null,

    images: (p.imagenes ?? [])
      .slice()
      .sort((a, b) => a.orden - b.orden)
      .map((imagen) => archivoUrl(imagen.url)),

    sizes: variantes.map((v) => v.talla),

    stock: stockBySize,
    stockBySize,

    variants: variantes.map((v) => ({
      ...v,
      id: Number(v.id),
      size: v.talla,
      stock: Number(v.stock),
      available: Boolean(v.disponible),
    })),
  }
}

export async function getProducts() {
  const productos = await api.get('/catalogo/productos')
  return productos.map(normalizeProduct)
}

export async function getProductById(id) {
  const producto = await api.get(`/catalogo/productos/${id}`)
  return normalizeProduct(producto)
}

export async function getFeaturedProducts() {
  const productos = await getProducts()
  return productos.filter((p) => p.featured)
}

export async function getCategories() {
  return api.get('/catalogo/categorias')
}