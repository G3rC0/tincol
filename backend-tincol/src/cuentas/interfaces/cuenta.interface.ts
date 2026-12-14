export type TipoToken =
  'RECUPERACION_PASSWORD' | 'VERIFICACION_EMAIL' | 'CAMBIO_EMAIL';

export interface CuentaAutenticacion {
  id: number;
  nombre: string;
  email: string;
  activo: boolean;
  rol: 'admin' | 'vendedor' | 'cliente';
  fecha_verificacion_email: Date | null;
}

export interface CuentaRegistrada {
  id: number;
  nombre: string;
  email: string;
  rol: 'cliente';
  email_verificado: boolean;
}

export interface MensajeCuenta {
  mensaje: string;
}
