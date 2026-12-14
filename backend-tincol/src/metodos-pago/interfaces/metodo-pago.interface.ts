export type TipoMetodoPago = 'QR' | 'TRANSFERENCIA';

export interface MetodoPago {
  id: number;
  nombre: string;
  tipo: TipoMetodoPago;
  banco: string | null;
  titular: string;
  numero_cuenta: string | null;
  imagen_qr: string | null;
  instrucciones: string | null;
  activo: boolean;
  fecha_creacion: Date;
  fecha_actualizacion: Date;
}
