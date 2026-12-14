import { useEffect, useState } from 'react'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, Legend,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { Wallet, ShoppingBag, Clock, AlertTriangle } from 'lucide-react'
import { getDashboardData } from '../../services/dashboardService'
import { formatPrice } from '../../utils/formatPrice'
import StatCard from './components/StatCard'

// Recharts necesita colores reales (no acepta var(--...) en todos los casos)
const INK = '#121212'
const ESTADO_COLORS = {
  Pendiente: '#FFDE59',
  Pagado:    '#38BDF8',
  Enviado:   '#C084FC',
  Entregado: '#4ADE80',
  Cancelado: '#FF6B6B',
}

const TOOLTIP_STYLE = {
  background: '#fff',
  border: `2px solid ${INK}`,
  borderRadius: 8,
  boxShadow: `3px 3px 0 ${INK}`,
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: 12,
}

export default function AdminDashboardPage() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  useEffect(() => {
    getDashboardData()
      .then(setData)
      .catch(() => setError('No se pudieron cargar los datos del dashboard'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className="text-muted">Cargando dashboard...</p>
  if (error)   return <p className="auth-error">{error}</p>

  return (
    <div>
      <h1 className="section-title" style={{ marginBottom: 24 }}>Dashboard</h1>

      {/* ── KPIs ── */}
      <div className="stat-grid">
        {data.accesoFinanciero && <StatCard icon={Wallet}        label="Ventas del mes"      value={formatPrice(data.ventasMes)} color="green" />}
        <StatCard icon={ShoppingBag}   label="Pedidos del mes"     value={data.pedidosMes}             color="blue" />
        <StatCard icon={Clock}         label="Pedidos pendientes"  value={data.pedidosPendientes}      color="yellow" />
        <StatCard icon={AlertTriangle} label="Stock bajo"          value={data.stockBajo.length}       color="coral" />
      </div>

      {/* ── Gráficos ── */}
      <div className="chart-grid">
        {data.accesoFinanciero && (<div className="admin-card">
          <h2 className="admin-card-title">Ventas de los últimos 7 días</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.ventasPorDia}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ddd" />
                <XAxis dataKey="dia" stroke={INK} />
                <YAxis stroke={INK} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatPrice(v)} />
                <Line type="monotone" dataKey="total" name="Ventas"
                      stroke={INK} strokeWidth={3}
                      dot={{ r: 5, fill: '#FFDE59', stroke: INK, strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>)}

        <div className="admin-card">
          <h2 className="admin-card-title">Pedidos por estado</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.pedidosPorEstado} dataKey="cantidad" nameKey="estado"
                     innerRadius={55} outerRadius={90} stroke={INK} strokeWidth={2}>
                  {data.pedidosPorEstado.map((e) => (
                    <Cell key={e.estado} fill={ESTADO_COLORS[e.estado]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="admin-card">
          <h2 className="admin-card-title">Productos más vendidos</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topProductos} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ddd" />
                <XAxis type="number" stroke={INK} />
                <YAxis type="category" dataKey="nombre" width={130} stroke={INK} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="vendidos" name="Unidades" fill="#FFDE59" stroke={INK} strokeWidth={2} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Tabla de stock bajo ── */}
        <div className="admin-card">
          <h2 className="admin-card-title">Stock bajo</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Producto</th><th>Talla</th><th>Stock</th></tr>
              </thead>
              <tbody>
                {data.stockBajo.map((s) => (
                  <tr key={s.id}>
                    <td>{s.producto}</td>
                    <td>{s.talla}</td>
                    <td><span className="badge badge-coral">{s.stock}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}