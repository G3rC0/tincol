export type EstadoReembolso = 'pendiente' | 'completado';

export type EstadoIntentoReembolso =
  'en_ejecucion' | 'incierto' | 'confirmado' | 'no_ejecutado';

export interface Reembolso {
  id: number;
  pedido_id: number;
  codigo_pedido: string;
  pago_id: number | null;
  incidencia_pago_id: number | null;
  monto: number;
  motivo: string;
  estado: EstadoReembolso;
  comprobante_url: string | null;
  referencia_transaccion: string | null;
  fecha_creacion: Date;
  fecha_confirmacion: Date | null;
}

export interface ReembolsoAdministrativo extends Reembolso {
  usuario_id: number;
  usuario_registro_id: number;
  usuario_confirmador_id: number | null;
  clave_transferencia: string | null;
}

export interface DatosOperacion {
  version: number;
  moneda: 'BOB';
  monto: string;
  cuenta_origen_ref: string;
  cuenta_destino_ref: string;
}

export interface IntentoReembolso {
  id: string;
  reembolso_id: number;
  usuario_inicio_id: number;
  usuario_resolutor_id: number | null;
  estado: EstadoIntentoReembolso;
  datos_operacion: DatosOperacion;
  fecha_inicio: Date;
  fecha_incertidumbre: Date | null;
  motivo_incertidumbre: string | null;
  fecha_resolucion: Date | null;
  evidencia_url: string | null;
  motivo_resolucion: string | null;
  referencia_transaccion: string | null;
  clave_transferencia: string | null;
}

export interface AutorizacionReembolso {
  id: string;
  nueva_autorizacion: boolean;
  estado: EstadoIntentoReembolso;
}

export interface ResolucionReembolso {
  id: string;
  estado: EstadoIntentoReembolso;
}

export interface DetalleReembolso {
  reembolso: ReembolsoAdministrativo;
  intentos: IntentoReembolso[];
}
