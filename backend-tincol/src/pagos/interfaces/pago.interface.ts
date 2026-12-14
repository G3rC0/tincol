import type { TipoMetodoPago } from './metodo-pago.interface';

export type EstadoPago = 'pendiente' | 'en_revision' | 'aprobado' | 'rechazado';

export interface Pago {
  id: number;
  pedido_id: number;
  codigo_pedido: string;
  usuario_id: number;
  metodo_pago_id: number;
  metodo_pago_nombre: string;
  tipo_metodo_pago: TipoMetodoPago;
  monto_esperado: number;
  monto_declarado: number | null;
  monto_verificado: number | null;
  monto_aplicado: number;
  referencia_transaccion: string | null;
  comprobante_url: string | null;
  estado: EstadoPago;
  usuario_verificador_id: number | null;
  motivo_rechazo: string | null;
  fecha_creacion: Date;
  fecha_presentacion: Date | null;
  fecha_revision: Date | null;
  fecha_transaccion: Date | null;
  fecha_verificacion: Date | null;
}

export interface PagoAdministrativo extends Pago {
  clave_transferencia: string | null;
}
