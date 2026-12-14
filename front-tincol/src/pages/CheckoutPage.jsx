import ImagenQr from '../components/ImagenQr'
import { authFetch } from '../utils/api'
import './checkout.css'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

import { api, BASE_URL } from '../utils/api'
import { formatPrice } from '../utils/formatPrice'

const direccionInicial = {
  destinatario: '',
  telefono: '',
  ciudad: 'EL_ALTO',
  zona: '',
  direccion: '',
  referencia: '',
}

function ImagenPrivada({ url }) {
  const [imagen, setImagen] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let activa = true
    let temporal

    setImagen('')
    setError('')

    async function cargar() {
      try {
        const response = await authFetch(`${BASE_URL}${url}`, {
          headers: {
            Authorization:
              `Bearer ${localStorage.getItem('colmena_token')}`,
          },
        })

        if (!response.ok) {
          throw new Error('No se pudo cargar la imagen.')
        }

        temporal = URL.createObjectURL(await response.blob())

        if (activa) {
          setImagen(temporal)
        } else {
          URL.revokeObjectURL(temporal)
        }
      } catch (e) {
        if (activa) setError(e.message)
      }
    }

    if (url) cargar()

    return () => {
      activa = false
      if (temporal) URL.revokeObjectURL(temporal)
    }
  }, [url])

  if (error) return <p>{error}</p>
  if (!imagen) return <p>Cargando imagen...</p>

  return (
    <img
      src={imagen}
      alt="Imagen del método de pago"
      style={{
        width: '100%',
        maxWidth: 260,
        borderRadius: 8,
        margin: '16px auto',
        display: 'block',
      }}
    />
  )
}

export default function CheckoutPage() {
  const { user, role } = useAuth()
  const { refreshCart, items } = useCart()

  const [paso, setPaso] = useState(1)
  const [tipoEntrega, setTipoEntrega] =
    useState('RECOJO_TIENDA')

  const [direcciones, setDirecciones] = useState([])
  const [direccionId, setDireccionId] = useState('')
  const [nuevaDireccion, setNuevaDireccion] =
    useState(direccionInicial)

  const [mostrarDireccion, setMostrarDireccion] =
    useState(false)

  const [resumen, setResumen] = useState(null)
  const [pedido, setPedido] = useState(null)
  const [pedidos, setPedidos] = useState([])

  const [metodos, setMetodos] = useState([])
  const [metodoId, setMetodoId] = useState('')

  const [pago, setPago] = useState(null)
  const [ultimoIntentoId, setUltimoIntentoId] =
    useState(null)

  const [archivo, setArchivo] = useState(null)
  const [referencia, setReferencia] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const metodo = metodos.find(
    (m) => m.id === Number(metodoId)
  )

  async function cargarDatos() {
    const [listaDirecciones, listaMetodos, listaPedidos] =
      await Promise.all([
        api.get('/direcciones'),
        api.get('/pagos/metodos'),
        api.get('/pedidos'),
      ])

    const activas = listaDirecciones.filter(
      (d) => d.activo
    )

    setDirecciones(activas)
    setMetodos(listaMetodos)
    setPedidos(listaPedidos)

    const principal = activas.find(
      (d) => d.predeterminada
    ) ?? activas[0]

    if (principal) {
      setDireccionId(String(principal.id))
    }

    if (listaMetodos.length) {
      setMetodoId(String(listaMetodos[0].id))
    }
  }

  useEffect(() => {
    if (user && role === 'cliente') {
      cargarDatos().catch((e) => setError(e.message))
    }
  }, [user?.id, role])

  async function ejecutar(operacion) {
    setLoading(true)
    setError('')
    setMensaje('')

    try {
      await operacion()
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function cambiarDireccion(campo, valor) {
    setNuevaDireccion((anterior) => ({
      ...anterior,
      [campo]: valor,
    }))
  }

  async function guardarDireccion(e) {
    e.preventDefault()

    await ejecutar(async () => {
      const guardada = await api.post('/direcciones', {
        ...nuevaDireccion,
        referencia: nuevaDireccion.referencia || null,
      })

      const lista = await api.get('/direcciones')

      setDirecciones(lista.filter((d) => d.activo))
      setDireccionId(String(guardada.id))
      setMostrarDireccion(false)
      setNuevaDireccion(direccionInicial)

      setMensaje('Dirección registrada correctamente.')
    })
  }

  async function prepararResumen() {
    await ejecutar(async () => {
      if (
        tipoEntrega === 'DOMICILIO' &&
        !direccionId
      ) {
        throw new Error('Selecciona una dirección.')
      }

      const datos = await api.post(
        '/pedidos/checkout/resumen',
        {
          tipo_entrega: tipoEntrega,
          direccion_id:
            tipoEntrega === 'DOMICILIO'
              ? Number(direccionId)
              : null,
        }
      )

      setResumen(datos)
      setPaso(2)
    })
  }

  async function confirmarPedido() {
    await ejecutar(async () => {
      const resultado = await api.post(
        '/pedidos/checkout/confirmar',
        {
          clave_idempotencia: resumen.clave_idempotencia,
          tipo_entrega: resumen.tipo_entrega,
          direccion_id: resumen.direccion_id,
          direccion_aceptada: resumen.direccion_aceptada,
          lineas: resumen.lineas,
        }
      )

      setPedido(resultado)
      setPago(null)
      setUltimoIntentoId(null)
      setPaso(3)

      refreshCart().catch(console.error)
      api.get('/pedidos').then(setPedidos).catch(console.error)
    })
  }

  async function iniciarPago() {
    await ejecutar(async () => {
      if (!metodoId) {
        throw new Error('Selecciona un método de pago.')
      }

      const resultado = await api.post('/pagos/iniciar', {
        pedido_id: pedido.id,
        metodo_pago_id: Number(metodoId),
        ultimo_intento_id: ultimoIntentoId,
      })

      setPago(resultado)
      setUltimoIntentoId(resultado.id)
      setPaso(4)
    })
  }

  async function presentarPago(e) {
    e.preventDefault()

    await ejecutar(async () => {
      if (!archivo) {
        throw new Error('Selecciona un comprobante.')
      }

      const subida = await api.upload(
        '/archivos/comprobantes',
        archivo
      )

      const resultado = await api.patch(
        `/pagos/${pago.id}/presentar`,
        {
          monto_declarado: Number(pago.monto_esperado),
          comprobante_url: subida.url,
          referencia_transaccion: referencia.trim() || null,
        }
      )

      setPago(resultado)
      setArchivo(null)
      setReferencia('')
      setPaso(5)
    })
  }

  async function abrirPedido(registro) {
    await ejecutar(async () => {
      const detalle = await api.get(
        `/pedidos/${registro.id}`
      )

      const intentos = await api.get(
        `/pagos/pedido/${registro.id}`
      )

      const ultimo = [...intentos].sort(
        (a, b) => b.id - a.id
      )[0]

      setPedido(detalle)
      setPago(ultimo ?? null)
      setUltimoIntentoId(ultimo?.id ?? null)
      setArchivo(null)
      setReferencia('')

      if (
        detalle.estado !== 'pendiente' ||
        ultimo?.estado === 'en_revision' ||
        ultimo?.estado === 'aprobado'
      ) {
        setPaso(5)
      } else {
        if (
          ultimo?.estado === 'pendiente' &&
          metodos.some((m) => m.id === ultimo.metodo_pago_id)
        ) {
          setMetodoId(String(ultimo.metodo_pago_id))
          setPaso(4)
        } else {
          setPaso(3)
        }
      }
    })
  }

  async function actualizarPedidos() {
    await ejecutar(async () => {
      const lista = await api.get('/pedidos')
      setPedidos(lista)
    })
  }

  const estiloInput = {
    width: '100%',
    padding: 12,
    border: '1px solid #aaa',
    borderRadius: 6,
    margin: '6px 0 12px',
  }

  if (!user || role !== 'cliente') {
    return (
      <div className="container" style={{ padding: 40 }}>
        <h2>Inicia sesión como cliente</h2>
        <Link to="/auth" className="btn btn-primary">
          Iniciar sesión
        </Link>
      </div>
    )
  }

  return (
    <div className="checkout-page">
      <div
        className="container"
        style={{ maxWidth: 850, paddingBottom: 50 }}
      >
        <h1 className="section-title">
          Finalizar compra
        </h1>

        <p style={{ margin: '15px 0' }}>
          Paso {paso} de 5
        </p>

        {error && (
          <p role="alert" style={{ color: '#dc2626' }}>
            {error}
          </p>
        )}

        {mensaje && (
          <p style={{ color: '#15803d' }}>{mensaje}</p>
        )}

        {loading && <p>Procesando...</p>}

        {/* PASO 1: MODALIDAD DE ENTREGA */}

        {paso === 1 && (
          <section className="checkout-panel">
            <h2>Modalidad de entrega</h2>

            <label style={{ display: 'block', padding: 12 }}>
              <input
                type="radio"
                checked={tipoEntrega === 'RECOJO_TIENDA'}
                onChange={() =>
                  setTipoEntrega('RECOJO_TIENDA')
                }
              />
              {' '}Recojo en tienda — Gratis
            </label>

            <label style={{ display: 'block', padding: 12 }}>
              <input
                type="radio"
                checked={tipoEntrega === 'DOMICILIO'}
                onChange={() =>
                  setTipoEntrega('DOMICILIO')
                }
              />
              {' '}Envío a domicilio
            </label>

            {tipoEntrega === 'DOMICILIO' && (
              <>
                <label>Dirección de entrega</label>

                <select
                  style={estiloInput}
                  value={direccionId}
                  onChange={(e) =>
                    setDireccionId(e.target.value)
                  }
                >
                  <option value="">
                    Selecciona una dirección
                  </option>

                  {direcciones.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.destinatario} — {d.zona} — {d.direccion}
                    </option>
                  ))}
                </select>

                <button
                  className="btn btn-white"
                  onClick={() =>
                    setMostrarDireccion(!mostrarDireccion)
                  }
                >
                  Nueva dirección
                </button>

                {mostrarDireccion && (
                  <form
                    onSubmit={guardarDireccion}
                    style={{ marginTop: 20 }}
                  >
                    {[
                      ['destinatario', 'Destinatario'],
                      ['telefono', 'Teléfono'],
                      ['zona', 'Zona'],
                      ['direccion', 'Dirección'],
                      ['referencia', 'Referencia (opcional)'],
                    ].map(([campo, etiqueta]) => (
                      <label
                        key={campo}
                        style={{ display: 'block' }}
                      >
                        {etiqueta}

                        <input
                          style={estiloInput}
                          required={campo !== 'referencia'}
                          value={nuevaDireccion[campo]}
                          onChange={(e) =>
                            cambiarDireccion(
                              campo,
                              e.target.value
                            )
                          }
                        />
                      </label>
                    ))}

                    <label>Ciudad</label>

                    <select
                      style={estiloInput}
                      value={nuevaDireccion.ciudad}
                      onChange={(e) =>
                        cambiarDireccion(
                          'ciudad',
                          e.target.value
                        )
                      }
                    >
                      <option value="EL_ALTO">
                        El Alto
                      </option>

                      <option value="LA_PAZ">
                        La Paz
                      </option>
                    </select>

                    <button
                      className="btn btn-primary"
                      disabled={loading}
                    >
                      Guardar dirección
                    </button>
                  </form>
                )}
              </>
            )}

            <button
              className="btn btn-primary btn-full"
              style={{ marginTop: 20 }}
              disabled={loading || items.length === 0}
              onClick={prepararResumen}
            >
              Revisar pedido
            </button>

            {items.length === 0 && (
              <Link
                to="/catalogo"
                className="btn btn-white"
              >
                Explorar catálogo
              </Link>
            )}
          </section>
        )}

        {/* PASO 2: CONFIRMACION */}

        {paso === 2 && resumen && (
          <section className="checkout-panel">
            <h2>Confirmar pedido</h2>

            {resumen.lineas.map((linea) => (
              <div
                key={linea.variante_id}
                className="cart-summary-row"
              >
                <span>
                  {linea.nombre_producto}
                  {' · '}
                  {linea.talla}
                  {' × '}
                  {linea.cantidad}
                </span>

                <strong>
                  {formatPrice(
                    linea.precio_unitario * linea.cantidad
                  )}
                </strong>
              </div>
            ))}

            <div className="cart-summary-row">
              <span>Subtotal</span>
              <strong>{formatPrice(resumen.subtotal)}</strong>
            </div>

            <div className="cart-summary-row">
              <span>Envío</span>
              <strong>{formatPrice(resumen.costo_envio)}</strong>
            </div>

            <div className="cart-summary-row total">
              <span>Total</span>
              <strong>{formatPrice(resumen.total)}</strong>
            </div>

            <button
              className="btn btn-primary btn-full"
              disabled={loading}
              onClick={confirmarPedido}
            >
              Confirmar pedido
            </button>

            <button
              className="btn btn-white"
              disabled={loading}
              onClick={() => setPaso(1)}
            >
              Volver
            </button>
          </section>
        )}

        {/* PASO 3: METODO DE PAGO */}

        {paso === 3 && pedido && (
          <section className="checkout-panel">
            <h2>Seleccionar método de pago</h2>

            <p>Pedido: {pedido.codigo}</p>

            <h3>{formatPrice(pedido.total)}</h3>

            <select
              style={estiloInput}
              value={metodoId}
              onChange={(e) =>
                setMetodoId(e.target.value)
              }
            >
              <option value="">
                Selecciona un método
              </option>

              {metodos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>

            {metodo && (
              <div style={{ margin: '16px 0' }}>
                <p>Titular: {metodo.titular}</p>
                {metodo.banco && (
                  <p>Banco: {metodo.banco}</p>
                )}
                {metodo.numero_cuenta && (
                  <p>Cuenta: {metodo.numero_cuenta}</p>
                )}
                <p>{metodo.instrucciones}</p>

                {metodo.tipo === 'QR' && metodo.imagen_qr && (
                  <ImagenQr url={metodo.imagen_qr} />
                )}
              </div>
            )}

            <button
              className="btn btn-primary btn-full"
              disabled={loading || !metodoId}
              onClick={iniciarPago}
            >
              Continuar con el pago
            </button>
          </section>
        )}

        {/* PASO 4: COMPROBANTE */}

        {paso === 4 && pago && (
          <section className="checkout-panel">
            <h2>Presentar comprobante</h2>

            <p>Pedido: {pedido.codigo}</p>

            <p>Método: {pago.metodo_pago_nombre}</p>

            <h3>
              {formatPrice(pago.monto_esperado)}
            </h3>

            {metodo && (
              <div style={{ padding: '12px 0' }}>
                <p>Titular: {metodo.titular}</p>
                <p>{metodo.banco}</p>
                <p>{metodo.numero_cuenta}</p>

                {metodo.tipo === 'QR' && metodo.imagen_qr && (
                  <ImagenQr url={metodo.imagen_qr} />
                )}
              </div>
            )}

            <form onSubmit={presentarPago}>
              <label>
                Comprobante de pago

                <input
                  style={estiloInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  required
                  onChange={(e) =>
                    setArchivo(e.target.files?.[0])
                  }
                />
              </label>

              <label>
                Referencia de transacción (opcional)

                <input
                  style={estiloInput}
                  value={referencia}
                  onChange={(e) =>
                    setReferencia(e.target.value)
                  }
                />
              </label>

              <button
                className="btn btn-primary btn-full"
                disabled={loading || !archivo}
              >
                Enviar comprobante
              </button>
            </form>

            <button
              className="btn btn-white"
              disabled={loading}
              onClick={() => setPaso(3)}
            >
              Cambiar método de pago
            </button>
          </section>
        )}

        {/* PASO 5: RESULTADO */}

        {paso === 5 && pedido && (
          <section className="checkout-panel">
            <h2>
              {pago?.estado === 'en_revision'
                ? '¡Comprobante enviado!'
                : 'Estado de tu pedido'}
            </h2>

            <p>Pedido: {pedido.codigo}</p>
            <p>Estado del pedido: {pedido.estado}</p>
            <p>Estado del pago: {pago?.estado ?? 'Sin pago'}</p>
            <h3>{formatPrice(pedido.total)}</h3>

            {pago?.estado === 'en_revision' && (
              <p>
                El administrador o vendedor revisará
                tu comprobante.
              </p>
            )}

            {pago?.motivo_rechazo && (
              <p>Motivo: {pago.motivo_rechazo}</p>
            )}

            <button
              className="btn btn-primary"
              disabled={loading}
              onClick={() => abrirPedido(pedido)}
            >
              Consultar estado actualizado
            </button>

            <Link to="/catalogo" className="btn btn-white">
              Volver al catálogo
            </Link>
          </section>
        )}

        {/* HISTORIAL DE PEDIDOS */}

        <section
          className="checkout-panel"
          style={{ marginTop: 25 }}
        >
          <h2>Mis pedidos</h2>

          <button
            className="btn btn-white"
            disabled={loading}
            onClick={actualizarPedidos}
          >
            Actualizar
          </button>

          {pedidos.length === 0 && (
            <p>Todavía no tienes pedidos.</p>
          )}

          {pedidos.map((p) => (
            <div
              key={p.id}
              className="cart-summary-row"
              style={{ padding: 12, gap: 10 }}
            >
              <div>
                <strong>{p.codigo}</strong>
                <p>{p.estado}</p>
                <p>{formatPrice(p.total)}</p>
              </div>

              <button
                className="btn btn-white"
                disabled={loading}
                onClick={() => abrirPedido(p)}
              >
                Ver pedido
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}