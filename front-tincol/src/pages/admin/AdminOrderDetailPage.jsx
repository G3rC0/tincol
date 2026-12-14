import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CreditCard, PackageCheck, Truck, Ban } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {getOrderById, changeOrderStatus, allowedNextStates} from '../../services/orderService'
import { formatPrice } from '../../utils/formatPrice'
import { formatDateTime } from '../../utils/formatDate'
import OrderStatusBadge from './components/OrderStatusBadge'

// Texto e ícono del botón según el estado al que se pasa
const ACTIONS = {
  Pagado:    { label: 'Marcar como pagado',    icon: CreditCard },
  Enviado:   { label: 'Gestionar despacho',   icon: Truck },
  Entregado: { label: 'Gestionar entrega', icon: PackageCheck },
}

export default function AdminOrderDetailPage() {
  const { id } = useParams()
  const { user, role } = useAuth()

  const [order, setOrder]         = useState(null)
  const [loading, setLoading]     = useState(true)
  const [notFound, setNotFound]   = useState(false)
  const [error, setError]         = useState('')
  const [busy, setBusy]           = useState(false)
  const [confirming, setConfirming] = useState(false)   // confirmación para cancelar

  useEffect(() => {
    getOrderById(id)
      .then((o) => (o ? setOrder(o) : setNotFound(true)))
      .catch(() => setError('No se pudo cargar el pedido'))
      .finally(() => setLoading(false))
  }, [id])

  const handleChange = async (nuevoEstado) => {
    setBusy(true)
    setError('')
    try {
      const updated = await changeOrderStatus(order.id, nuevoEstado, user)
      setOrder(updated)
      setConfirming(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="text-muted">Cargando pedido...</p>

  if (notFound || !order) {
    return (
      <div>
        <p className="auth-error">{error || 'El pedido no existe.'}</p>
        <Link to="/admin/pedidos" className="btn btn-white btn-sm" style={{ marginTop: 12 }}>
          <ArrowLeft size={14} /> Volver a pedidos
        </Link>
      </div>
    )
  }

const next = allowedNextStates(order.estado, role, order.tipo_entrega)
const canCancel = next.includes('Cancelado')
const advance = next.filter( (e) => e !== 'Cancelado')

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Pedido {order.codigo || order.id}</h1>
        <OrderStatusBadge estado={order.estado} />
        <Link to="/admin/pedidos" className="btn btn-white btn-sm" style={{ marginLeft: 'auto' }}>
          <ArrowLeft size={14} /> Volver
        </Link>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      <div className="order-grid">
        {/* ── Columna principal ── */}
        <div className="order-side">
          <div className="admin-card">
            <h2 className="admin-card-title">Productos</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Producto</th><th>Talla</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>
                </thead>
                <tbody>
                  {order.items.map((i, idx) => (
                    <tr key={idx}>
                      <td className="product-cell-name">{i.nombre}</td>
                      <td>{i.talla}</td>
                      <td className="text-mono">{i.cantidad}</td>
                      <td className="text-mono">{formatPrice(i.precio)}</td>
                      <td className="text-mono">{formatPrice(i.precio * i.cantidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: 14 }}>
              <div className="cart-summary-row">
                <span>Subtotal</span><span className="text-mono">{formatPrice(order.subtotal)}</span>
              </div>
              <div className="cart-summary-row">
                <span>Envío</span>
                <span className="text-mono">{order.envio === 0 ? 'Gratis' : formatPrice(order.envio)}</span>
              </div>
              <div className="cart-summary-row total">
                <span>Total</span><span className="text-mono">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Historial</h2>
            <ul className="timeline">
              {[...order.historial].reverse().map((h, idx) => (
                <li key={idx}>
                  <span className="timeline-dot" />
                  <div>
                    <OrderStatusBadge estado={h.estado} />
                    <p className="timeline-meta">{formatDateTime(h.fecha)} · {h.por}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Columna lateral ── */}
        <div className="order-side">
          <div className="admin-card">
            <h2 className="admin-card-title">Cambiar estado</h2>
            {role === 'vendedor' &&
                ['Pendiente', 'Pagado'].includes(order.estado) && (
                    <p
                    className="text-muted"
                    style={{
                        fontSize: '0.85rem',
                        marginBottom: 12
                    }}
                    >
                    Solo el administrador puede cancelar pedidos.
                    </p>
                )
            }

            {next.length === 0 ? (
              <p className="text-muted">
                No hay acciones disponibles. Los pagos se gestionan desde la sección Pagos.
              </p>
            ) : (
              <div className="order-actions">
                {advance.map((e) => {
                  const { label, icon: Icon } = ACTIONS[e]
                  return (
                    <button key={e} className="btn btn-primary btn-full" disabled={busy}
                            onClick={() => handleChange(e)}>
                      <Icon size={16} /> {label}
                    </button>
                  )
                })}

                {canCancel && !confirming && (
                  <button className="btn btn-coral btn-full" disabled={busy}
                          onClick={() => setConfirming(true)}>
                    <Ban size={16} /> Cancelar pedido
                  </button>
                )}

                {canCancel && confirming && (
                  <div className="confirm-box">
                    <p><strong>¿Cancelar el pedido #{order.id}?</strong></p>
                    <p className="text-muted" style={{ fontSize: '0.85rem', margin: '4px 0 10px' }}>
                      Esta acción no se puede deshacer.
                    </p>
                    <div className="row-actions">
                      <button className="btn btn-coral btn-sm" disabled={busy}
                              onClick={() => handleChange('Cancelado')}>
                        Sí, cancelar
                      </button>
                      <button className="btn btn-white btn-sm" disabled={busy}
                              onClick={() => setConfirming(false)}>
                        No, volver
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Cliente</h2>
            <p className="info-line"><span>Nombre</span><strong>{order.cliente.nombre}</strong></p>
            <p className="info-line"><span>Email</span><strong>{order.cliente.email}</strong></p>
            <p className="info-line"><span>Teléfono</span><strong>{order.cliente.telefono}</strong></p>
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Envío y pago</h2>
            <p className="info-line"><span>Ciudad</span><strong>{order.cliente.ciudad}</strong></p>
            <p className="info-line"><span>Dirección</span><strong>{order.cliente.direccion}</strong></p>
            <p className="info-line"><span>Pago</span><strong>{order.metodoPago}</strong></p>
            <p className="info-line"><span>Creado</span><strong>{formatDateTime(order.creado)}</strong></p>
          </div>
        </div>
      </div>
    </div>
  )
}
