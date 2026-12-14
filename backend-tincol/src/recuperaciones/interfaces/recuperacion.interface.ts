export interface Recuperacion {
  id: string;
  detalle_pedido_id: number;
  pedido_id: number;
  codigo_pedido: string;
  variante_id: number;
  sku: string;
  nombre_producto: string;
  talla: string;
  usuario_id: number;
  clave_evidencia: string;
  cantidad_recuperada: number;
  cantidad_danada: number;
  cantidad_reincorporada: number;
  evidencia_url: string;
  motivo: string;
  fecha_recuperacion: Date;
  fecha_registro: Date;
}

export interface RecuperacionPendiente {
  pedido_id: number;
  codigo_pedido: string;
  envio_id: number;
  detalle_pedido_id: number;
  variante_id: number;
  sku: string;
  nombre_producto: string;
  talla: string;
  cantidad_original: number;
  cantidad_perdida: number;
  cantidad_recuperada: number;
  cantidad_danada: number;
  cantidad_reincorporada: number;
  cantidad_pendiente: number;
}

export interface MovimientoRecuperacion {
  id: string;
  variante_id: number;
  usuario_id: number;
  pedido_id: number;
  tipo: 'ENTRADA' | 'SALIDA';
  cantidad: number;
  stock_anterior: number;
  stock_posterior: number;
  motivo: string | null;
  fecha: Date;
  recuperacion_id: string;
}

export interface RecuperacionDetalle extends Recuperacion {
  movimientos: MovimientoRecuperacion[];
}
