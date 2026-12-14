import ImagenQr from '../../components/ImagenQr'
import { useEffect, useState } from 'react'
import { api, archivoUrl } from '../../utils/api'
import { exportToExcel, exportToPdf } from '../../utils/exportReport'

const EMPTY = {
  tipo: 'TRANSFERENCIA',
  nombre: '',
  titular: '',
  banco: '',
  numero_cuenta: '',
  instrucciones: '',
}

const FORM = {
  display: 'grid',
  gap: 12,
  marginBottom: 20,
}

const TABS = [
  ['metodos', 'Métodos de pago'],
  ['tallas', 'Tallas'],
  ['movimientos', 'Inventario'],
  ['promociones', 'Promociones'],
]

function Campo({ label, ...props }) {
  return (
    <label className="input-group">
      <span className="input-label">{label}</span>
      <input className="input" {...props} />
    </label>
  )
}

export default function AdminSettingsPage() {
  const [tab, setTab] = useState('metodos')
  const [metodos, setMetodos] = useState([])
  const [tallas, setTallas] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [productos, setProductos] = useState([])

  const [form, setForm] = useState(EMPTY)
  const [qr, setQr] = useState(null)

  const [talla, setTalla] = useState({
    nombre: '',
    orden: '0',
  })

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  async function cargar() {
    const resultados = await Promise.allSettled([
      api.get('/metodos-pago'),
      api.get('/catalogo/admin/tallas'),
      api.get('/inventario/movimientos'),
      api.get('/catalogo/admin/productos'),
    ])

    const setters = [
      setMetodos,
      setTallas,
      setMovimientos,
      setProductos,
    ]

    resultados.forEach((resultado, indice) => {
      if (resultado.status === 'fulfilled') {
        setters[indice](resultado.value)
      }
    })

    const fallidos = resultados.filter(
      resultado => resultado.status === 'rejected'
    )

    if (fallidos.length) {
      throw new Error(
        fallidos.map(r => r.reason.message).join('. ')
      )
    }
  }

  useEffect(() => {
    setBusy(true)

    cargar()
      .catch(e => setError(e.message))
      .finally(() => setBusy(false))
  }, [])

  async function ejecutar(accion) {
    setBusy(true)
    setError('')
    setMensaje('')

    try {
      await accion()
      await cargar()
      setMensaje('Operación realizada correctamente')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const modificar = (campo, valor) =>
    setForm(f => ({ ...f, [campo]: valor }))

  function guardarMetodo(e) {
    e.preventDefault()

    ejecutar(async () => {
      let imagen_qr = null

      if (form.tipo === 'QR') {
        if (!qr) throw new Error('Selecciona la imagen QR')

        const resultado = await api.upload('/archivos/qr', qr)

        imagen_qr = resultado.url
      }

      await api.post('/metodos-pago', {
        tipo: form.tipo,
        nombre: form.nombre.trim(),
        titular: form.titular.trim(),

        banco: form.tipo === 'TRANSFERENCIA'
          ? form.banco.trim()
          : null,

        numero_cuenta: form.tipo === 'TRANSFERENCIA'
          ? form.numero_cuenta.trim()
          : null,

        imagen_qr,
        instrucciones: form.instrucciones.trim() || null,
        activo: false,
      })

      setForm(EMPTY)
      setQr(null)
    })
  }

  function guardarTalla(e) {
    e.preventDefault()

    ejecutar(async () => {
      await api.post('/catalogo/admin/tallas', {
        nombre: talla.nombre.trim(),
        orden: Number(talla.orden),
        activo: true,
      })

      setTalla({ nombre: '', orden: '0' })
    })
  }

  function promocion(p) {
    const valor = window.prompt(
      'Precio de oferta. Deja vacío para quitarla:',
      p.precio_oferta ?? ''
    )

    if (valor === null) return

    const oferta = valor.trim() === ''
      ? null
      : Number(valor)

    if (
      oferta !== null &&
      (!Number.isFinite(oferta) ||
        oferta <= 0 ||
        oferta >= Number(p.precio))
    ) {
      setError('El precio de oferta debe ser menor al normal')
      return
    }

    const destacado = window.confirm(
      '¿Mostrar como producto destacado?'
    )

    const es_nuevo = window.confirm(
      '¿Mostrar como producto nuevo?'
    )

    ejecutar(() =>
      api.patch(`/catalogo/admin/productos/${p.id}`, {
        categoria_id: p.categoria_id,
        nombre: p.nombre,
        descripcion: p.descripcion,
        precio: Number(p.precio),
        precio_oferta: oferta,
        destacado,
        es_nuevo,
        activo: p.activo,
      })
    )
  }

  const columnasMovimientos = [
    ['id', 'ID'],
    ['sku', 'SKU'],
    ['tipo', 'Tipo'],
    ['cantidad', 'Cantidad'],
    ['stock_anterior', 'Anterior'],
    ['stock_posterior', 'Posterior'],
    ['motivo', 'Motivo'],
    ['usuario_id', 'Usuario'],
    ['pedido_id', 'Pedido'],
    ['fecha', 'Fecha'],
  ]

  async function exportar(tipo) {
    setBusy(true)
    setError('')

    try {
      const opciones = {
        fileName: 'tincol-movimientos',
        sheetName: 'Movimientos',
        title: 'TINCOL - Movimientos de inventario',
        subtitle: 'Registros de PostgreSQL',
        summary: [],
        columns: columnasMovimientos.map(([key, header]) => ({
          key,
          header,
          width: 20,
        })),
        rows: movimientos,
      }

      if (tipo === 'xlsx') {
        await exportToExcel(opciones)
      } else {
        await exportToPdf(opciones)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Configuración</h1>

        <button
          className="btn btn-white btn-sm"
          disabled={busy}
          onClick={() => ejecutar(async () => {})}
        >
          Actualizar
        </button>
      </div>

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 24,
      }}>
        {TABS.map(([id, label]) => (
          <button
            key={id}
            className={
              tab === id
                ? 'btn btn-yellow btn-sm'
                : 'btn btn-white btn-sm'
            }
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="auth-error">{error}</p>}

      {mensaje && (
        <p style={{ color: 'green', marginBottom: 16 }}>
          {mensaje}
        </p>
      )}

      {busy && <p>Cargando...</p>}

      {tab === 'metodos' && (
        <>
          <div className="admin-card" style={{ marginBottom: 20 }}>
            <h2 className="admin-card-title">
              Nuevo método de pago
            </h2>

            <form style={FORM} onSubmit={guardarMetodo}>
              <label>
                Tipo de método
                <select
                  className="input"
                  value={form.tipo}
                  onChange={e => modificar('tipo', e.target.value)}
                >
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="QR">Código QR</option>
                </select>
              </label>

              <Campo
                label="Nombre"
                required
                value={form.nombre}
                onChange={e => modificar('nombre', e.target.value)}
              />

              <Campo
                label="Titular"
                required
                value={form.titular}
                onChange={e => modificar('titular', e.target.value)}
              />

              {form.tipo === 'TRANSFERENCIA' && (
                <>
                  <Campo
                    label="Banco"
                    required
                    value={form.banco}
                    onChange={e => modificar('banco', e.target.value)}
                  />

                  <Campo
                    label="Número de cuenta"
                    required
                    value={form.numero_cuenta}
                    onChange={e => modificar('numero_cuenta', e.target.value)}
                  />
                </>
              )}

              {form.tipo === 'QR' && (
                <Campo
                  key="qr"
                  label="Imagen QR"
                  type="file"
                  accept="image/png,image/jpeg"
                  required
                  onChange={e => setQr(e.target.files[0])}
                />
              )}

              <Campo
                label="Instrucciones"
                value={form.instrucciones}
                onChange={e => modificar('instrucciones', e.target.value)}
              />

              <button className="btn btn-yellow" disabled={busy}>
                Crear método
              </button>
            </form>
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">
              Métodos registrados
            </h2>

            {metodos.map(m => (
              <div key={m.id} style={{
                padding: '16px 0',
                borderBottom: '1px solid #ddd',
              }}>
                <strong>{m.nombre}</strong>

                <p>{m.tipo} · {m.titular}</p>
                <p>{m.banco} {m.numero_cuenta}</p>
                <p>{m.activo ? 'Activo' : 'Inactivo'}</p>

                {m.imagen_qr && (
                  <ImagenQr
                    alt="Código QR"
                    url={m.imagen_qr}
                    style={{
                      width: 120,
                      display: 'block',
                      margin: '10px 0',
                    }}
                  />
                )}

                <button
                  className="btn btn-white btn-sm"
                  disabled={busy}
                  onClick={() => ejecutar(() =>
                    api.patch(`/metodos-pago/${m.id}/estado`, {
                      activo: !m.activo,
                    })
                  )}
                >
                  {m.activo ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'tallas' && (
        <>
          <div className="admin-card" style={{ marginBottom: 20 }}>
            <h2 className="admin-card-title">Nueva talla</h2>

            <form style={FORM} onSubmit={guardarTalla}>
              <Campo
                label="Nombre"
                required
                value={talla.nombre}
                onChange={e => setTalla({
                  ...talla,
                  nombre: e.target.value,
                })}
              />

              <Campo
                label="Orden"
                type="number"
                min="0"
                required
                value={talla.orden}
                onChange={e => setTalla({
                  ...talla,
                  orden: e.target.value,
                })}
              />

              <button className="btn btn-yellow" disabled={busy}>
                Crear talla
              </button>
            </form>
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Tallas registradas</h2>

            {tallas.map(t => (
              <div key={t.id} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 14,
                borderBottom: '1px solid #ddd',
              }}>
                <span>
                  {t.nombre} · Orden {t.orden}
                  {' · '}
                  {t.activo ? 'Activa' : 'Inactiva'}
                </span>

                <button
                  className="btn btn-white btn-sm"
                  disabled={busy}
                  onClick={() => ejecutar(() =>
                    api.patch(`/catalogo/admin/tallas/${t.id}`, {
                      nombre: t.nombre,
                      orden: t.orden,
                      activo: !t.activo,
                    })
                  )}
                >
                  {t.activo ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'movimientos' && (
        <div className="admin-card">
          <h2 className="admin-card-title">
            Movimientos de inventario
          </h2>

          <div style={{
            display: 'flex',
            gap: 10,
            margin: '16px 0',
          }}>
            <button
              className="btn btn-white"
              disabled={busy || !movimientos.length}
              onClick={() => exportar('xlsx')}
            >
              Excel
            </button>

            <button
              className="btn btn-white"
              disabled={busy || !movimientos.length}
              onClick={() => exportar('pdf')}
            >
              PDF
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  {columnasMovimientos.map(([key, label]) => (
                    <th key={key}>{label}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {movimientos.map(fila => (
                  <tr key={fila.id}>
                    {columnasMovimientos.map(([key]) => (
                      <td key={key}>{fila[key] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {!movimientos.length && (
              <p>No hay movimientos registrados.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'promociones' && (
        <div className="admin-card">
          <h2 className="admin-card-title">
            Ofertas y productos destacados
          </h2>

          {productos.map(p => (
            <div key={p.id} style={{
              padding: '16px 0',
              borderBottom: '1px solid #ddd',
            }}>
              <strong>{p.nombre}</strong>

              <p>Precio: Bs. {Number(p.precio).toFixed(2)}</p>

              <p>
                Oferta: {
                  p.precio_oferta == null
                    ? 'Sin oferta'
                    : `Bs. ${Number(p.precio_oferta).toFixed(2)}`
                }
              </p>

              <p>Destacado: {p.destacado ? 'Sí' : 'No'}</p>
              <p>Nuevo: {p.es_nuevo ? 'Sí' : 'No'}</p>

              <button
                className="btn btn-white btn-sm"
                disabled={busy}
                onClick={() => promocion(p)}
              >
                Configurar promoción
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
