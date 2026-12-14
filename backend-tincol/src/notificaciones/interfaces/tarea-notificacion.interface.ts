export interface DatosNotificacion {
  version: number;
  codigo_pedido?: string;
  moneda?: string;
  total?: string;
  pago_id?: number;
  reembolso_id?: number;
  monto?: string;
}

export interface TareaNotificacion {
  id: string;
  usuario_id: number;
  token_usuario_id: string | null;
  contenido_secreto_cifrado: Buffer | null;
  tipo: string;
  destinatario: string;
  datos: DatosNotificacion;
  bloqueo_id: string;
  clave_idempotencia: string;
  intentos_ciclo: number;
  fecha_expiracion: Date | null;
}

export type EstadoResultadoEnvio =
  | 'aceptado'
  | 'transitorio_no_aceptado'
  | 'permanente_no_aceptado'
  | 'incierto';

export interface ResultadoEnvio {
  estado: EstadoResultadoEnvio;
  error: string | null;
  proveedor_id: string | null;
}
