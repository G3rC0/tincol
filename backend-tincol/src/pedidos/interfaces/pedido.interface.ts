export type TipoEntrega = 'DOMICILIO' | 'RECOJO_TIENDA';

export type EstadoPedido =
  'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado';

export interface LineaCheckout {
  variante_id: number;
  cantidad: number;
  precio_unitario: number;
  precio_normal_unitario: number;
  categoria_id: number;
  sku: string;
  nombre_producto: string;
  talla: string;
  nombre_categoria: string;
}

export interface LineaDisponible extends LineaCheckout {
  stock: number;
  disponible: boolean;
}

export interface DireccionCheckout {
  id: number;
  destinatario: string;
  telefono: string;
  departamento: string;
  ciudad: string;
  zona: string;
  direccion: string;
  referencia: string | null;
}

export interface ResumenCheckout {
  clave_idempotencia: string;
  tipo_entrega: TipoEntrega;
  direccion_id: number | null;
  direccion_aceptada: DireccionCheckout | null;
  lineas: LineaCheckout[];
  subtotal: number;
  costo_envio: number;
  total: number;
}

export interface Pedido {
  id: number;
  codigo: string;
  usuario_id: number;
  estado: EstadoPedido;
  subtotal: number;
  costo_envio: number;
  total: number;
  tipo_entrega: TipoEntrega;
  direccion_id: number | null;
  destinatario_envio: string | null;
  telefono_envio: string | null;
  departamento_envio: string | null;
  ciudad_envio: string | null;
  zona_envio: string | null;
  direccion_entrega: string | null;
  referencia_envio: string | null;
  observaciones: string | null;
  fecha_pedido: Date;
  fecha_actualizacion: Date;
}

export interface DetallePedido extends LineaCheckout {
  id: number;
  pedido_id: number;
  subtotal: number;
}

export interface HistorialPedido {
  id: string;
  pedido_id: number;
  usuario_id: number;
  estado_anterior: EstadoPedido | null;
  estado_nuevo: EstadoPedido;
  motivo: string | null;
  fecha: Date;
}

export interface PedidoCompleto extends Pedido {
  detalles: DetallePedido[];
  historial: HistorialPedido[];
}
