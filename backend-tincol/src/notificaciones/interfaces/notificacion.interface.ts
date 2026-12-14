export type EstadoNotificacion =
  'pendiente' | 'procesando' | 'enviada' | 'fallida' | 'expirada' | 'cancelada';

export interface Notificacion {
  id: string;
  usuario_id: number;
  pedido_id: number | null;
  tipo: string;
  estado: EstadoNotificacion;
  fecha_creacion: Date;
  fecha_envio: Date | null;
  fecha_actualizacion: Date;
}

export interface NotificacionAdmin extends Notificacion {
  intentos: number;
  max_intentos: number;
  intentos_ciclo: number;
  ultimo_error: string | null;
  fecha_disponible: Date;
  fecha_expiracion: Date | null;
  fecha_ultimo_intento: Date | null;
  reactivaciones: number;
  usuario_reactivador_id: number | null;
  fecha_reactivacion: Date | null;
  motivo_reactivacion: string | null;
}

export interface ResumenNotificacion {
  estado: EstadoNotificacion;
  cantidad: number;
}
