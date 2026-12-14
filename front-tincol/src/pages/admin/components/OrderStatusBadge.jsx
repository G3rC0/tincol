// Mismos colores que el gráfico "Pedidos por estado" del dashboard
const COLORS = {
  Pendiente: 'yellow',
  Pagado:    'blue',
  Enviado:   'purple',
  Entregado: 'green',
  Cancelado: 'coral',
}

export default function OrderStatusBadge({ estado }) {
  return <span className={`badge badge-${COLORS[estado] ?? 'dark'}`}>{estado}</span>
}