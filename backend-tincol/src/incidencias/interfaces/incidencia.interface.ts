export const TIPOS_INCIDENCIA_PAGO = [
  'PAGO_INSUFICIENTE',
  'PAGO_EXCEDENTE',
  'PAGO_DUPLICADO',
  'PAGO_POSTERIOR_CANCELACION',
  'PAGO_NO_IDENTIFICADO',
  'OTRO',
] as const;

export type TipoIncidenciaPago = (typeof TIPOS_INCIDENCIA_PAGO)[number];

export type EstadoIncidenciaPago = 'pendiente' | 'en_resolucion' | 'resuelta';

export interface IncidenciaPago {
  id: number;
  pedido_id: number;
  codigo_pedido: string;
  pago_id: number | null;
  metodo_pago_id: number;
  usuario_registro_id: number;
  usuario_resolutor_id: number | null;
  tipo: TipoIncidenciaPago;
  estado: EstadoIncidenciaPago;
  monto_recibido: number;
  monto_a_devolver: number | null;
  referencia_transaccion: string | null;
  clave_transferencia: string | null;
  evidencia_url: string | null;
  descripcion: string;
  resolucion: string | null;
  fecha_transaccion: Date | null;
  fecha_verificacion: Date | null;
  fecha_registro: Date;
  fecha_resolucion: Date | null;
}

export interface IncidenciaAutorizada {
  incidencia: IncidenciaPago;
  reembolso_id: number | null;
}
