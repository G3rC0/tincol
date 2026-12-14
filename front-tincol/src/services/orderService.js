import { api } from '../utils/api'

export const ESTADOS = [
  'Pendiente',
  'Pagado',
  'Enviado',
  'Entregado',
  'Cancelado',
]

export const TRANSICIONES = {
  Pendiente: ['Cancelado'],
  Pagado: ['Enviado', 'Entregado', 'Cancelado'],
  Enviado: ['Entregado'],
  Entregado: [],
  Cancelado: [],
}

export const nextStates = estado =>
  TRANSICIONES[estado] || []

export function allowedNextStates(estado, role, tipoEntrega) {
  if (!['admin', 'vendedor'].includes(role)) return []

  return nextStates(estado).filter(siguiente => {
    if (siguiente === 'Cancelado') {
      return role === 'admin'
    }

    if (estado === 'Pagado' && tipoEntrega) {
      return tipoEntrega === 'DOMICILIO'
        ? siguiente === 'Enviado'
        : siguiente === 'Entregado'
    }

    return true
  })
}

const capitalizar = texto =>
  texto ? texto[0].toUpperCase() + texto.slice(1) : ''

function adaptarPedido(p) {
  return {
    ...p,
    estado: capitalizar(p.estado),
    creado: p.fecha_pedido,
    subtotal: Number(p.subtotal),
    envio: Number(p.costo_envio),
    total: Number(p.total),

    cliente: {
      nombre: p.destinatario_envio || `Cliente #${p.usuario_id}`,
      email: p.email || '—',
      telefono: p.telefono_envio || '—',
      ciudad: p.ciudad_envio || '—',
      direccion: p.direccion_entrega || 'Recojo en tienda',
    },

    metodoPago: 'Consultar sección Pagos',

    items: (p.detalles || []).map(d => ({
      ...d,
      nombre: d.nombre_producto,
      talla: d.talla,
      cantidad: Number(d.cantidad),
      precio: Number(d.precio_unitario),
    })),

    historial: (p.historial || []).map(h => ({
      ...h,
      estado: capitalizar(h.estado_nuevo),
      fecha: h.fecha,
      por: h.usuario_id
        ? `Usuario #${h.usuario_id}`
        : 'Sistema',
    })),
  }
}

export async function getOrders() {
  const pedidos = await api.get('/pedidos/admin/listado')
  return pedidos.map(adaptarPedido)
}

export async function getOrderById(id) {
  const pedido = await api.get(`/pedidos/admin/${id}`)
  return adaptarPedido(pedido)
}

export async function changeOrderStatus(id, nuevoEstado, usuario) {
  const role = usuario?.role
  const pedido = await getOrderById(id)

  const permitidos = allowedNextStates(
    pedido.estado,
    role,
    pedido.tipo_entrega
  )

  if (!permitidos.includes(nuevoEstado)) {
    throw new Error('Operación no permitida')
  }

  if (nuevoEstado === 'Cancelado') {
    const motivo = window.prompt(
      'Motivo de cancelación:'
    )?.trim()

    if (!motivo) {
      throw new Error('El motivo es obligatorio')
    }

    await api.patch(`/pedidos/admin/${id}/cancelar`, {
      motivo,
    })

    return getOrderById(id)
  }

  if (pedido.estado === 'Pagado') {
    const domicilio = pedido.tipo_entrega === 'DOMICILIO'

    const detalle = await api.get(
      `/envios/admin/pedido/${id}`
    )

    const intento = (detalle.intentos || []).find(
      i => ['en_ejecucion', 'incierto'].includes(i.estado)
    )

    if (intento?.estado === 'incierto') {
      throw new Error(
        'Existe una entrega incierta pendiente de conciliación'
      )
    }

    if (!intento) {
      let transportista = null
      let numero_seguimiento = null

      if (domicilio) {
        transportista = window.prompt(
          'Nombre del transportista:'
        )?.trim()

        if (!transportista) {
          throw new Error('Transportista obligatorio')
        }

        numero_seguimiento = window.prompt(
          'Número de seguimiento (opcional):'
        )?.trim() || null
      }

      if (!window.confirm('¿Iniciar la operación de entrega?')) {
        return pedido
      }

      await api.post('/envios/admin/iniciar', {
        intento_id: crypto.randomUUID(),
        pedido_id: Number(id),
        tipo_entrega: pedido.tipo_entrega,
        transportista,
        numero_seguimiento,
      })

      window.alert(
        'Operación iniciada. Vuelve a pulsar el botón después de realizar la entrega física.'
      )

      return getOrderById(id)
    }

    if (!window.confirm(
      domicilio
        ? '¿El paquete fue entregado al transportista?'
        : '¿El cliente recibió su pedido?'
    )) {
      return pedido
    }

    await api.patch(
      `/envios/admin/intentos/${intento.id}/resolver`,
      {
        resultado: 'confirmado',
        motivo: domicilio
          ? 'Despacho confirmado'
          : 'Recojo confirmado',
        fecha_fisica: new Date().toISOString(),
      }
    )

    return getOrderById(id)
  }

  if (
    pedido.estado === 'Enviado' &&
    nuevoEstado === 'Entregado'
  ) {
    if (!window.confirm('¿El cliente recibió el pedido?')) {
      return pedido
    }

    await api.patch(
      `/envios/admin/pedido/${id}/entregar`,
      {
        fecha_entrega: new Date().toISOString(),
      }
    )

    return getOrderById(id)
  }

  throw new Error('Transición no permitida')
}
