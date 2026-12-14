import { authFetch } from '../../utils/api'
import { useEffect, useState } from 'react'
import { api, BASE_URL } from '../../utils/api'

const dinero = (valor) =>
  valor == null ? '—' : `Bs. ${Number(valor).toFixed(2)}`

const etiquetas = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
}

const colores = {
  pendiente: 'badge-yellow',
  en_revision: 'badge-yellow',
  aprobado: 'badge-green',
  rechazado: 'badge-coral',
}

export default function AdminPaymentsPage() {
  const [pagos, setPagos] = useState([])
  const [filtro, setFiltro] = useState('todos')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [seleccionado, setSeleccionado] = useState(null)
  const [comprobante, setComprobante] = useState('')
  const [form, setForm] = useState({})

  const cargar = async () => {
    setLoading(true)
    setError('')

    try {
      const respuesta = await api.get('/pagos/admin/listado')
      setPagos(respuesta)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  useEffect(() => {
    return () => {
      if (comprobante) URL.revokeObjectURL(comprobante)
    }
  }, [comprobante])

  const seleccionar = async (pago) => {
    setBusy(true)
    setError('')
    setMensaje('')
    setComprobante('')

    try {
      const detalle = await api.get(`/pagos/admin/${pago.id}`)

      setSeleccionado(detalle)

      setForm({
        monto_recibido: detalle.monto_declarado ?? detalle.monto_esperado,
        banco_codigo: '',
        cuenta_destino: '',
        ambito_operacion: '',
        numero_operacion: detalle.referencia_transaccion || '',
        fecha_transaccion: '',
        motivo: '',
      })

      if (detalle.comprobante_url) {
        const token = localStorage.getItem('colmena_token')

        const respuesta = await authFetch(
          BASE_URL.replace(/\/$/, '') + detalle.comprobante_url,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!respuesta.ok) {
          throw new Error('No se pudo descargar el comprobante')
        }

        setComprobante(
          URL.createObjectURL(await respuesta.blob())
        )
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const modificar = (campo, valor) => {
    setForm(actual => ({ ...actual, [campo]: valor }))
  }

  const verificar = async (e) => {
    e.preventDefault()
    setError('')

    const monto = Number(form.monto_recibido)

    if (!Number.isFinite(monto) || monto <= 0) {
      setError('Introduce un monto recibido válido')
      return
    }

    if (!window.confirm('¿Confirmar la verificación del pago?')) {
      return
    }

    setBusy(true)

    try {
      const resultado = await api.patch(
        `/pagos/admin/${seleccionado.id}/verificar`,
        {
          monto_recibido: monto,
          banco_codigo: form.banco_codigo.trim().toUpperCase(),
          cuenta_destino: form.cuenta_destino.trim(),
          ambito_operacion: form.ambito_operacion.trim(),
          numero_operacion: form.numero_operacion.trim(),
          fecha_transaccion: new Date(
            form.fecha_transaccion
          ).toISOString(),
          ...(form.motivo.trim()
            ? { motivo: form.motivo.trim() }
            : {}),
        }
      )

      setSeleccionado(null)
      setComprobante('')
      setMensaje(`Pago procesado: ${resultado.estado}`)
      await cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const rechazar = async () => {
    const motivo = form.motivo.trim()

    if (!motivo) {
      setError('Introduce el motivo del rechazo')
      return
    }

    if (!window.confirm('¿Rechazar este pago?')) return

    setBusy(true)
    setError('')

    try {
      await api.patch(
        `/pagos/admin/${seleccionado.id}/rechazar`,
        { motivo }
      )

      setSeleccionado(null)
      setComprobante('')
      setMensaje('Pago rechazado correctamente')
      await cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const visibles = pagos.filter(
    p => filtro === 'todos' || p.estado === filtro
  )

  const campos = [
    ['monto_recibido', 'Monto recibido', 'number'],
    ['banco_codigo', 'Código del banco', 'text'],
    ['cuenta_destino', 'Cuenta de destino', 'text'],
    ['ambito_operacion', 'Ámbito de operación', 'text'],
    ['numero_operacion', 'Número de operación', 'text'],
    ['fecha_transaccion', 'Fecha de transacción', 'datetime-local'],
  ]

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Pagos</h1>

        <button
          className="btn btn-white"
          onClick={cargar}
          disabled={loading || busy}
        >
          Actualizar
        </button>
      </div>

      {error && <p className="auth-error">{error}</p>}

      {mensaje && (
        <p style={{
          color: '#15803d',
          marginBottom: 16,
        }}>
          {mensaje}
        </p>
      )}

      <div className="admin-card" style={{ marginBottom: 20 }}>
        <label>Filtrar por estado</label>

        <select
          className="input"
          value={filtro}
          onChange={e => setFiltro(e.target.value)}
        >
          <option value="todos">Todos</option>

          {Object.entries(etiquetas).map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </div>

      <div className="admin-card">
        {loading ? (
          <p>Cargando pagos...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Pedido</th>
                  <th>Método</th>
                  <th>Esperado</th>
                  <th>Declarado</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {visibles.map(p => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.codigo_pedido}</td>
                    <td>{p.metodo_pago_nombre}</td>
                    <td>{dinero(p.monto_esperado)}</td>
                    <td>{dinero(p.monto_declarado)}</td>
                    <td>
                      <span className={
                        `badge ${colores[p.estado] || ''}`
                      }>
                        {etiquetas[p.estado] || p.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-white btn-sm"
                        disabled={busy}
                        onClick={() => seleccionar(p)}
                      >
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!visibles.length && (
              <p>No hay pagos para este filtro.</p>
            )}
          </div>
        )}
      </div>

      {seleccionado && (
        <div
          className="admin-card"
          style={{ marginTop: 24 }}
        >
          <div className="section-header">
            <h2>Detalle del pago #{seleccionado.id}</h2>

            <button
              className="btn btn-white"
              disabled={busy}
              onClick={() => {
                setSeleccionado(null)
                setComprobante('')
                setError('')
              }}
            >
              Cerrar
            </button>
          </div>

          <p>Pedido: {seleccionado.codigo_pedido}</p>
          <p>Estado: {etiquetas[seleccionado.estado]}</p>
          <p>Esperado: {dinero(seleccionado.monto_esperado)}</p>
          <p>Declarado: {dinero(seleccionado.monto_declarado)}</p>
          <p>Verificado: {dinero(seleccionado.monto_verificado)}</p>
          <p>Referencia: {seleccionado.referencia_transaccion || '—'}</p>

          {seleccionado.motivo_rechazo && (
            <p>Motivo: {seleccionado.motivo_rechazo}</p>
          )}

          <h3 style={{ marginTop: 20 }}>Comprobante</h3>

          {comprobante ? (
            <a
              href={comprobante}
              target="_blank"
              rel="noreferrer"
            >
              <img
                src={comprobante}
                alt="Comprobante de pago"
                style={{
                  maxWidth: '100%',
                  maxHeight: 420,
                  objectFit: 'contain',
                  margin: '16px 0',
                }}
              />
            </a>
          ) : (
            <p>No hay comprobante disponible para visualizar.</p>
          )}

          {seleccionado.estado === 'en_revision' && (
            <form
              onSubmit={verificar}
              style={{
                display: 'grid',
                gap: 14,
                marginTop: 20,
              }}
            >
              <h3>Verificación del pago</h3>

              {campos.map(([campo, etiqueta, tipo]) => (
                <div className="input-group" key={campo}>
                  <label className="input-label">
                    {etiqueta}
                  </label>

                  <input
                    className="input"
                    type={tipo}
                    required
                    disabled={busy}
                    min={tipo === 'number' ? '0.01' : undefined}
                    step={tipo === 'number' ? '0.01' : undefined}
                    value={form[campo] ?? ''}
                    onChange={e => modificar(campo, e.target.value)}
                  />
                </div>
              ))}

              <label className="input-label">
                Observación o motivo de rechazo
              </label>

              <textarea
                className="input"
                rows={3}
                value={form.motivo || ''}
                onChange={e => modificar('motivo', e.target.value)}
              />

              <div style={{
                display: 'flex',
                gap: 12,
                flexWrap: 'wrap',
              }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !comprobante}
                >
                  Verificar pago
                </button>

                <button
                  type="button"
                  className="btn btn-white"
                  disabled={busy}
                  onClick={rechazar}
                >
                  Rechazar pago
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
