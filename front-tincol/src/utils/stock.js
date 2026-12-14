
/**
 * stock.js
 *
 * Funciones auxiliares para consultar
 * la disponibilidad de productos y variantes.
 */

/**
 * Obtiene todas las variantes de un producto,
 * incluyendo las tallas agotadas.
 */
export function getProductVariants(product) {
  if (!Array.isArray(product?.variantes)) {
    return []
  }

  return product.variantes.map((variant) => {
    const stock = Number(variant.stock)

    return {
      talla: variant.talla,
      stock:
        Number.isInteger(stock) && stock >= 0
          ? stock
          : 0,
    }
  })
}

/**
 * Obtiene el stock de una talla específica.
 */
export function getStockBySize(product, size) {
  const variants = getProductVariants(product)

  const variant = variants.find(
    (v) => v.talla === size
  )

  return variant?.stock ?? 0
}

/**
 * Comprueba si una talla está disponible.
 */
export function isSizeAvailable(product, size) {
  return (
    product?.activo !== false &&
    getStockBySize(product, size) > 0
  )
}

/**
 * Comprueba si existe al menos una talla
 * con stock disponible.
 */
export function hasAvailableStock(product) {
  if (product?.activo === false) {
    return false
  }

  return getProductVariants(product).some(
    (variant) => variant.stock > 0
  )
}
