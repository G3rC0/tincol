
import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../context/CartContext'
import Modal from './ui/Modal'
import Button from './ui/Button'
import { formatPrice } from '../utils/formatPrice'

import {
  getProductVariants,
  isSizeAvailable,
  hasAvailableStock,
} from '../utils/stock'

export default function SizePickerModal({
  product,
  onClose,
  onAdded
}) {
  const [selectedSize, setSelectedSize] = useState(null)

  const { addItem } = useCart()

  const variants = getProductVariants(product)

  const available = hasAvailableStock(product)

  const selectedAvailable = isSizeAvailable(
    product,
    selectedSize
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  
  const handleAdd = async () => {
    if (!selectedAvailable || busy) return

    setError('')
    setBusy(true)

    try {
      const result = await addItem(
        product,
        selectedSize
      )

      if (!result.ok) {
        setError(result.message)
        return
      }

      onAdded?.()
      onClose()

    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      onClose={onClose}
      eyebrow="Selecciona una talla"
      title={product.name}
    >
      <p className="modal-price">
        {formatPrice(product.price)}
      </p>

      <div className="size-chips size-chips--spaced">
        {variants.map(({ talla, stock }) => (
          <div
            key={talla}
            className="size-stock-option"
          >
            <button
              type="button"
              className={`size-chip ${
                selectedSize === talla && stock > 0
                  ? 'selected'
                  : ''
              }`}
              disabled={stock === 0 || !available}
              aria-pressed={
                selectedSize === talla && stock > 0
              }
              onClick={() => {
                setSelectedSize(talla)
                setError('')
              }}
            >
              {talla}
            </button>

            <span
              className={`size-stock-label ${
                stock === 0
                  ? 'size-stock-label--empty'
                  : ''
              }`}
            >
              {stock === 0
                ? 'Agotado'
                : `${stock} disponibles`}
            </span>
          </div>
        ))}
      </div>

      {!available ? (
        <p className="modal-hint">
          Producto agotado
        </p>
      ) : !selectedAvailable && (
        <p className="modal-hint">
          Elige una talla disponible para continuar
        </p>
      )}

      {error && (
        <p className="cart-stock-error" role="alert">
          {error}
        </p>
      )}

      <Button
        size="lg"
        full
        onClick={handleAdd}
          disabled={!selectedAvailable || busy}
      >
        <ShoppingCart size={18} />

        {busy
          ? 'Comprobando stock...'
          : !available
            ? 'Producto agotado'
            : selectedAvailable
              ? `Añadir talla ${selectedSize}`
              : 'Selecciona una talla'}
      </Button>
    </Modal>
  )
}
