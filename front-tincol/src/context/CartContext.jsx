import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react'

import { useAuth } from './AuthContext'
import { api, archivoUrl } from '../utils/api'

const CartContext = createContext(null)

const carritoVacio = {
  items: [],
  total_unidades: 0,
  subtotal: 0,
  puede_comprar: false,
}

export function CartProvider({ children }) {
  const { user, role, isAuthenticated } = useAuth()

  const [carrito, setCarrito] = useState(carritoVacio)
  const [loading, setLoading] = useState(false)

  const procesando = useRef(false)
  const sesionActual = useRef(user?.id)

  sesionActual.current = user?.id

  const esCliente =
    isAuthenticated && role === 'cliente'

  const refreshCart = useCallback(async () => {
    if (!esCliente) {
      setCarrito(carritoVacio)
      return
    }

    const usuarioId = user.id
    const datos = await api.get('/carrito')

    if (sesionActual.current === usuarioId) {
      setCarrito(datos)
    }

    return datos
  }, [esCliente, user?.id])

  useEffect(() => {
    setCarrito(carritoVacio)

    if (esCliente) {
      refreshCart().catch(console.error)
    }
  }, [refreshCart, esCliente])

  async function ejecutar(operacion) {
    if (!esCliente) {
      alert('Debes iniciar sesión como cliente.')
      return false
    }

    if (procesando.current) return false

    const usuarioId = user.id

    procesando.current = true
    setLoading(true)

    try {
      const resultado = await operacion()

      if (sesionActual.current === usuarioId) {
        setCarrito(resultado)
      }

      return true
    } catch (error) {
      alert(error.message)
      return false
    } finally {
      procesando.current = false
      setLoading(false)
    }
  }

  const items = (carrito.items ?? []).map((item) => ({
    id: Number(item.producto_id),
    varianteId: Number(item.variante_id),

    name: item.nombre,
    size: item.talla,
    image: archivoUrl(item.imagen),

    price: Number(item.precio_efectivo),
    cantidad: Number(item.cantidad),
    quantity: Number(item.cantidad),

    stock: Number(item.stock),
    maxQuantity: Number(item.stock),

    sku: item.sku,
    disponible: item.disponible,
  }))

  function buscarItem(productId, size) {
    return items.find(
      (item) =>
        item.id === Number(productId) &&
        item.size === size
    )
  }

  async function addItem(product, size, quantity = 1) {
    if (!esCliente) {
      alert('Debes iniciar sesión como cliente.')
      return false
    }

    const variantes =
      product.variants ?? product.variantes ?? []

    const variante = variantes.find(
      (v) => (v.size ?? v.talla) === size
    )

    if (!variante) {
      alert('No se encontró la variante seleccionada.')
      return false
    }

    return ejecutar(() =>
      api.post('/carrito/items', {
        variante_id: Number(variante.id),
        cantidad: Number(quantity),
      })
    )
  }

  async function removeItem(productId, size) {
    const item = buscarItem(productId, size)

    if (!item) return false

    return ejecutar(() =>
      api.delete(`/carrito/items/${item.varianteId}`)
    )
  }

  async function updateQuantity(
    productId,
    size,
    quantity
  ) {
    const item = buscarItem(productId, size)

    if (!item) return false

    if (quantity <= 0) {
      return removeItem(productId, size)
    }

    if (quantity > item.stock) {
      alert('No hay suficiente stock disponible.')
      return false
    }

    return ejecutar(() =>
      api.patch(`/carrito/items/${item.varianteId}`, {
        cantidad: Number(quantity),
      })
    )
  }

  async function clearCart() {
    return ejecutar(() => api.delete('/carrito'))
  }

  function getItemQuantity(productId, size) {
    return buscarItem(productId, size)?.quantity ?? 0
  }

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        refreshCart,
        getItemQuantity,

        loading,
        puedeComprar: carrito.puede_comprar,

        itemCount: Number(carrito.total_unidades),
        subtotal: Number(carrito.subtotal),
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)