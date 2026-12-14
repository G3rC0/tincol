import { useEffect, useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import {
  Wallet, ShoppingBag, Package, Receipt, Boxes, AlertTriangle, PackageX,
  FileSpreadsheet, FileText,
} from 'lucide-react'
import {
  PERIODOS, dayKey, getSalesReport, getInventoryReport,
} from '../../services/reportService'
import { STOCK_MIN } from '../../services/adminProductService'
import { exportToExcel, exportToPdf } from '../../utils/exportReport'
import { formatPrice } from '../../utils/formatPrice'
import { formatDateTime } from '../../utils/formatDate'
import StatCard from './components/StatCard'
import OrderStatusBadge from './components/OrderStatusBadge'

const INK = '#121212'
const TOOLTIP_STYLE = {
  background: '#fff',
  border: `2px solid ${INK}`,
  borderRadius: 8,
  boxShadow: `3px 3px 0 ${INK}`,
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: 12,
}

const STOCK_BADGE = { 'Sin stock': 'badge-coral', Bajo: 'badge-yellow', Normal: 'badge-green' }

const fmtDay = (d) =>
  d.toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric' })

export default function AdminReportsPage() {
  const [tab, setTab]         = useState('ventas')          // ventas | inventario
  const [periodo, setPeriodo] = useState('7d')
  const [stockFilter, setStockFilter] = useState('Todos')   // Todos | Bajo | Sin stock

  const [sales, setSales]         = useState(null)
  const [inventory, setInventory] = useState(null)
  const [loadingSales, setLoadingSales] = useState(true)
  const [loadingInv, setLoadingInv]     = useState(true)
  const [error, setError]         = useState('')
  const [exporting, setExporting] = useState(null)          // null | 'excel' | 'pdf'

  // Ventas: se recarga al cambiar de periodo ("active" evita que una respuesta lenta pise a una más nueva)
  useEffect(() => {
    let active = true
    setLoadingSales(true)
    getSalesReport(periodo)
      .then((d) => active && setSales(d))
      .catch(() => active && setError('No se pudo cargar el reporte de ventas'))
      .finally(() => active && setLoadingSales(false))
    return () => { active = false }
  }, [periodo])

  // Inventario: una sola vez
  useEffect(() => {
    let active = true
    getInventoryReport()
      .then((d) => active && setInventory(d))
      .catch(() => active && setError('No se pudo cargar el reporte de inventario'))
      .finally(() => active && setLoadingInv(false))
    return () => { active = false }
  }, [])

  const inventoryRows = useMemo(() => {
    if (!inventory) return []
    return stockFilter === 'Todos'
      ? inventory.filas
      : inventory.filas.filter((f) => f.estado === stockFilter)
  }, [inventory, stockFilter])

  /* ── Configuración de cada exportación: se exporta lo que se ve en pantalla ── */
  const buildSalesExport = () => {
    const { periodo: p, resumen: r, filas } = sales
    return {
      fileName: `ventas_${p.id}_${dayKey(new Date())}`,
      sheetName: 'Ventas',
      title: 'Reporte de ventas',
      subtitle: `${p.label}: del ${fmtDay(p.desde)} al ${fmtDay(p.hasta)}`,
      summary: [
        { label: 'Ingresos',          value: r.ingresos, type: 'money' },
        { label: 'Pedidos',           value: r.pedidos },
        { label: 'Unidades vendidas', value: r.unidades },
        { label: 'Ticket promedio',   value: r.ticketPromedio, type: 'money' },
      ],
      columns: [
        { header: 'Pedido',   key: 'id',       width: 10 },
        { header: 'Fecha',    key: 'fecha',    width: 22 },
        { header: 'Cliente',  key: 'cliente',  width: 26 },
        { header: 'Estado',   key: 'estado',   width: 12 },
        { header: 'Unidades', key: 'unidades', type: 'int',   width: 10 },
        { header: 'Total',    key: 'total',    type: 'money', width: 14 },
      ],
      rows: filas.map((f) => ({ ...f, id: `#${f.id}`, fecha: formatDateTime(f.fecha) })),
    }
  }

  const buildInventoryExport = () => {
    const r = inventory.resumen
    return {
      fileName: `inventario_${dayKey(new Date())}`,
      sheetName: 'Inventario',
      title: 'Reporte de inventario',
      subtitle: `Productos activos. Stock bajo: ${STOCK_MIN} unidades o menos. Filtro: ${stockFilter}`,
      summary: [
        { label: 'Productos activos',        value: r.productos },
        { label: 'Unidades en stock',        value: r.unidades },
        { label: 'Tallas con stock bajo',    value: r.bajos },
        { label: 'Tallas sin stock',         value: r.sinStock },
      ],
      columns: [
        { header: 'Producto',  key: 'producto',  width: 30 },
        { header: 'Categoría', key: 'categoria', width: 16 },
        { header: 'Talla',     key: 'talla',     width: 10 },
        { header: 'Stock',     key: 'stock',     type: 'int', width: 10 },
        { header: 'Estado',    key: 'estado',    width: 12 },
      ],
      rows: inventoryRows,
    }
  }

  const rowsToExport = tab === 'ventas' ? (sales?.filas.length ?? 0) : inventoryRows.length

  const handleExport = async (kind) => {
    setExporting(kind)
    setError('')
    try {
      const config = tab === 'ventas' ? buildSalesExport() : buildInventoryExport()
      if (kind === 'excel') await exportToExcel(config)
      else await exportToPdf(config)
    } catch {
      setError('No se pudo generar el archivo. Inténtalo de nuevo.')
    } finally {
      setExporting(null)
    }
  }

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Reportes</h1>
      </div>

      {error && <p className="auth-error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* ── Pestañas + exportar ── */}
      <div className="report-bar">
        <div className="size-chips">
          <button type="button" className={`size-chip ${tab === 'ventas' ? 'selected' : ''}`}
                  onClick={() => setTab('ventas')}>
            Ventas
          </button>
          <button type="button" className={`size-chip ${tab === 'inventario' ? 'selected' : ''}`}
                  onClick={() => setTab('inventario')}>
            Inventario
          </button>
        </div>

        <div className="report-exports">
          <button className="btn btn-white btn-sm"
                  disabled={rowsToExport === 0 || exporting !== null}
                  onClick={() => handleExport('excel')}>
            <FileSpreadsheet size={14} /> {exporting === 'excel' ? 'Generando...' : 'Excel'}
          </button>
          <button className="btn btn-white btn-sm"
                  disabled={rowsToExport === 0 || exporting !== null}
                  onClick={() => handleExport('pdf')}>
            <FileText size={14} /> {exporting === 'pdf' ? 'Generando...' : 'PDF'}
          </button>
        </div>
      </div>

      {/* ═════════ VENTAS ═════════ */}
      {tab === 'ventas' && (
        <>
          <div className="size-chips" style={{ marginBottom: 16 }}>
            {PERIODOS.map((p) => (
              <button key={p.id} type="button"
                      className={`size-chip ${periodo === p.id ? 'selected' : ''}`}
                      onClick={() => setPeriodo(p.id)}>
                {p.label}
              </button>
            ))}
          </div>

          {loadingSales && !sales ? (
            <p className="text-muted">Cargando reporte...</p>
          ) : sales && (
            <>
              <p className="text-muted" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
                Del {fmtDay(sales.periodo.desde)} al {fmtDay(sales.periodo.hasta)}.
                Cuenta pedidos pagados, enviados y entregados; los importes incluyen el envío.
              </p>

              <div className="stat-grid">
                <StatCard icon={Wallet}      label="Ingresos"          value={formatPrice(sales.resumen.ingresos)} color="green" />
                <StatCard icon={ShoppingBag} label="Pedidos"           value={sales.resumen.pedidos}               color="blue" />
                <StatCard icon={Package}     label="Unidades vendidas" value={sales.resumen.unidades}              color="yellow" />
                <StatCard icon={Receipt}     label="Ticket promedio"   value={formatPrice(sales.resumen.ticketPromedio)} color="coral" />
              </div>

              {sales.resumen.pedidos === 0 ? (
                <div className="admin-card">
                  <p className="text-muted">No hay ventas en este periodo.</p>
                </div>
              ) : (
                <>
                  <div className="admin-card" style={{ marginBottom: 18 }}>
                    <h2 className="admin-card-title">Ventas por día</h2>
                    <div className="chart-box">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={sales.porDia}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ddd" />
                          <XAxis dataKey="dia" stroke={INK} interval="preserveStartEnd" minTickGap={16} />
                          <YAxis stroke={INK} />
                          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatPrice(v)} />
                          <Bar dataKey="total" name="Ventas" fill="#FFDE59" stroke={INK} strokeWidth={2} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="admin-card">
                    <h2 className="admin-card-title">Detalle de pedidos</h2>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Pedido</th><th>Fecha</th><th>Cliente</th>
                            <th>Estado</th><th>Unid.</th><th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sales.filas.map((f) => (
                            <tr key={f.id}>
                              <td className="text-mono">#{f.id}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(f.fecha)}</td>
                              <td>{f.cliente}</td>
                              <td><OrderStatusBadge estado={f.estado} /></td>
                              <td className="text-mono">{f.unidades}</td>
                              <td className="text-mono">{formatPrice(f.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* ═════════ INVENTARIO ═════════ */}
      {tab === 'inventario' && (
        loadingInv && !inventory ? (
          <p className="text-muted">Cargando reporte...</p>
        ) : inventory && (
          <>
            <p className="text-muted" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
              Solo productos activos. Se considera stock bajo {STOCK_MIN} unidades o menos.
            </p>

            <div className="stat-grid">
              <StatCard icon={Boxes}         label="Productos activos"     value={inventory.resumen.productos} color="blue" />
              <StatCard icon={Package}       label="Unidades en stock"     value={inventory.resumen.unidades}  color="green" />
              <StatCard icon={AlertTriangle} label="Tallas con stock bajo" value={inventory.resumen.bajos}     color="yellow" />
              <StatCard icon={PackageX}      label="Tallas sin stock"      value={inventory.resumen.sinStock}  color="coral" />
            </div>

            <div className="size-chips" style={{ marginBottom: 14 }}>
              {['Todos', 'Bajo', 'Sin stock'].map((f) => (
                <button key={f} type="button"
                        className={`size-chip ${stockFilter === f ? 'selected' : ''}`}
                        onClick={() => setStockFilter(f)}>
                  {f}
                </button>
              ))}
            </div>

            <div className="admin-card">
              {inventoryRows.length === 0 ? (
                <p className="text-muted">Ninguna talla coincide con el filtro.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Producto</th><th>Categoría</th><th>Talla</th><th>Stock</th><th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryRows.map((f) => (
                        <tr key={`${f.producto}-${f.talla}`}>
                          <td className="product-cell-name">{f.producto}</td>
                          <td>{f.categoria}</td>
                          <td className="text-mono">{f.talla}</td>
                          <td className="text-mono">{f.stock}</td>
                          <td><span className={`badge ${STOCK_BADGE[f.estado]}`}>{f.estado}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  )
}