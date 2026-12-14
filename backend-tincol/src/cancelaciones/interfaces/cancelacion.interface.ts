export type EstadoSolicitudCancelacion = 'pendiente' | 'aprobada' | 'rechazada';

export interface SolicitudCancelacion {
  id: number;
  pedido_id: number;
  codigo_pedido: string;
  usuario_id: number;
  motivo: string;
  estado: EstadoSolicitudCancelacion;
  usuario_resolutor_id: number | null;
  motivo_resolucion: string | null;
  fecha_solicitud: Date;
  fecha_resolucion: Date | null;
}

export interface PedidoCancelado {
  id: number;
  codigo: string;
  estado: string;
  total: number;
  fecha_actualizacion: Date;
}
