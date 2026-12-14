export type CiudadEnvio = 'LA_PAZ' | 'EL_ALTO';

export interface DireccionDatos {
  alias: string | null;
  destinatario: string;
  telefono: string;
  ciudad: CiudadEnvio;
  zona: string;
  direccion: string;
  referencia: string | null;
}

export interface Direccion extends DireccionDatos {
  id: number;
  usuario_id: number;
  departamento: string;
  predeterminada: boolean;
  activo: boolean;
  fecha_creacion: Date;
  fecha_actualizacion: Date;
}
