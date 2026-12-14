import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Trash2,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'

import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../utils/formatPrice'

export default function CartPage() {
  const { user, role } = useAuth()

  const {
    items,
    removeItem,
    updateQuantity,
    refreshCart,
    subtotal,
    itemCount,
    loading,
    puedeComprar,
  } = useCart()

  const [actualizando, setActualizando] = useState(false)
  const [error, setError] = useState('')

  const ocupado = loading || actualizando

  async function actualizarCarrito() {
    setActualizando(true)
    setError('')

    try {
      await refreshCart()
    } catch (e) {
      setError(e.message)
    } finally {
      setActualizando(false)
    }
  }

  if (!user || role !== 'cliente') {
    return (
      <div className="cart-page">
        <div className="container">
          <div className="cart-empty">
            <ShoppingBag size={64} />

            <h2>Inicia sesión como cliente</h2>

            <Link to="/auth" className="btn btn-primary">
              Iniciar sesión
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="cart-page">
      <div className="container">

        <Link
          to="/checkout"
          className="btn btn-white"
          style={{ marginBottom: 16 }}
        >
          Mis pedidos
        </Link>

        <div className="section-header">
          <h1 className="section-title">
            Mi carrito

            <span className="cart-count-pill">
              {itemCount} ítems
            </span>
          </h1>

          <button
            className="btn btn-white btn-sm"
            disabled={ocupado}
            onClick={actualizarCarrito}
          >
            <RefreshCw size={16} />

            {actualizando
              ? 'Actualizando...'
              : 'Actualizar carrito'}
          </button>
        </div>

        {error && (
          <p role="alert" style={{ color: '#dc2626' }}>
            {error}
          </p>
        )}

        {items.length === 0 ? (
          <div className="cart-empty">
            <div className="cart-empty-icon">
              <ShoppingBag size={64} strokeWidth={1.5} />
            </div>

            <h2 className="cart-empty-title">
              Tu carrito está vacío
            </h2>

            <p className="cart-empty-desc">
              Agrega productos desde el catálogo.
            </p>

            <Link
              to="/catalogo"
              className="btn btn-primary btn-lg"
            >
              <ShoppingBag size={18} />
              Explorar catálogo
            </Link>
          </div>
        ) : (
          <div className="cart-layout">

            <div className="cart-items">

              {items.map((item) => (
                <div
                  key={`${item.id}-${item.size}`}
                  className="cart-item-card"
                >
                  <div className="cart-item-img">
                    <img
                      src={item.image}
                      alt={item.name}
                    />
                  </div>

                  <div className="cart-item-info">
                    <p className="cart-item-name">
                      {item.name}
                    </p>

                    <p className="cart-item-meta">
                      Talla: <strong>{item.size}</strong>
                      {' · '}
                      {formatPrice(item.price)} c/u
                    </p>

                    <p className="cart-item-meta">
                      Stock disponible: {item.stock}
                    </p>

                    {!item.disponible && (
                      <p style={{ color: '#dc2626' }}>
                        Producto no disponible
                      </p>
                    )}

                    <div className="cart-item-controls">
                      <div className="qty-controls">

                        <button
                          className="qty-btn"
                          disabled={ocupado}
                          onClick={() =>
                            updateQuantity(
                              item.id,
                              item.size,
                              item.quantity - 1
                            )
                          }
                        >
                          −
                        </button>

                        <span className="qty-value">
                          {item.quantity}
                        </span>

                        <button
                          className="qty-btn"
                          disabled={
                            ocupado ||
                            !item.disponible ||
                            item.quantity >= item.stock
                          }
                          onClick={() =>
                            updateQuantity(
                              item.id,
                              item.size,
                              item.quantity + 1
                            )
                          }
                        >
                          +
                        </button>

                      </div>

                      <div className="cart-item-actions">
                        <span className="cart-item-subtotal">
                          {formatPrice(
                            item.price * item.quantity
                          )}
                        </span>

                        <button
                          className="cart-remove-btn"
                          disabled={ocupado}
                          onClick={() =>
                            removeItem(item.id, item.size)
                          }
                          aria-label="Eliminar producto"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <Link
                to="/catalogo"
                className="btn btn-white btn-sm cart-back-link"
              >
                <ArrowLeft size={15} />
                Seguir comprando
              </Link>

            </div>

            <div className="cart-summary-box">
              <h2 className="cart-summary-title">
                Resumen de orden
              </h2>

              <div className="cart-summary-row">
                <span>Subtotal ({itemCount} ítems)</span>

                <span className="mono-bold">
                  {formatPrice(subtotal)}
                </span>
              </div>

              <div className="cart-summary-row">
                <span>Envío</span>
                <span>Calculado al confirmar</span>
              </div>

              <div className="cart-summary-row total">
                <span>Subtotal de productos</span>

                <span className="text-mono">
                  {formatPrice(subtotal)}
                </span>
              </div>

              {!puedeComprar && (
                <p style={{ color: '#dc2626' }}>
                  Revisa los productos no disponibles
                  antes de continuar.
                </p>
              )}

              {puedeComprar && !ocupado ? (
                <Link
                  to="/checkout"
                  className="btn btn-primary btn-full btn-lg cart-checkout-btn"
                >
                  Proceder al pago
                  <ArrowRight size={18} />
                </Link>
              ) : (
                <button
                  className="btn btn-primary btn-full btn-lg"
                  disabled
                >
                  {ocupado
                    ? 'Actualizando carrito...'
                    : 'Carrito no disponible'}
                </button>
              )}

              <p className="cart-secure-note">
                Los precios y existencias se verifican
                desde el servidor.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}