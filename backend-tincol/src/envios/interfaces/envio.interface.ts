export type TipoEntrega = 'DOMICILIO' | 'RECOJO_TIENDA';

export type EstadoEnvio =
  | 'en_transito'
  | 'entregado'
  | 'retorno_pendiente'
  | 'retornado'
  | 'perdida_confirmada';

export interface Envio {
  id: number;
  pedido_id: number;
  transportista: string;
  numero_seguimiento: string | null;
  estado: EstadoEnvio;
  observaciones: string | null;
  evidencia_entrega_url: string | null;
  evidencia_retorno_url: string | null;
  observaciones_retorno: string | null;
  usuario_despacho_id: number;
  usuario_entrega_id: number | null;
  usuario_retorno_id: number | null;
  fecha_despacho: Date;
  fecha_entrega: Date | null;
  fecha_retorno: Date | null;
  fecha_actualizacion: Date;
  inspeccion_retorno: unknown;
}

export interface EnvioCliente {
  id: number;
  codigo: string;
  estado: string;
  tipo_entrega: TipoEntrega;
  envio_id: number | null;
  estado_envio: EstadoEnvio | null;
  transportista: string | null;
  numero_seguimiento: string | null;
  fecha_despacho: Date | null;
  fecha_entrega: Date | null;
}

export interface EnvioAdministrativo extends EnvioCliente {
  usuario_id: number;
}

export interface DatosEntrega {
  version: number;
  tipo_entrega: TipoEntrega;
  transportista: string | null;
  numero_seguimiento: string | null;
  observaciones: string | null;
}

export type EstadoIntentoEntrega =
  'en_ejecucion' | 'incierto' | 'confirmado' | 'no_ejecutado';

export interface IntentoEntrega {
  id: string;
  pedido_id: number;
  usuario_inicio_id: number;
  usuario_resolutor_id: number | null;
  estado: EstadoIntentoEntrega;
  datos_entrega: DatosEntrega;
  fecha_inicio: Date;
  fecha_incertidumbre: Date | null;
  motivo_incertidumbre: string | null;
  fecha_resolucion: Date | null;
  evidencia_url: string | null;
  motivo_resolucion: string | null;
}

export interface AutorizacionEntrega {
  id: string;
  nueva_autorizacion: boolean;
  estado: EstadoIntentoEntrega;
}

export const TIPOS_INCIDENCIA = [
  'DESTINATARIO_AUSENTE',
  'DIRECCION_NO_LOCALIZADA',
  'CONTACTO_NO_DISPONIBLE',
  'RETRASO_TRANSPORTISTA',
  'RECHAZO_RECEPCION',
  'MERCADERIA_DANADA',
  'EXTRAVIO_MERCADERIA',
  'OTRO',
] as const;

export type TipoIncidencia = (typeof TIPOS_INCIDENCIA)[number];

export type EstadoIncidencia = 'pendiente' | 'en_gestion' | 'resuelta';

export interface IncidenciaEnvio {
  id: string;
  envio_id: number;
  usuario_registro_id: number;
  usuario_resolutor_id: number | null;
  tipo: TipoIncidencia;
  estado: EstadoIncidencia;
  descripcion: string;
  resolucion: string | null;
  evidencia_url: string | null;
  fecha_incidente: Date;
  fecha_registro: Date;
  fecha_reintento: Date | null;
  fecha_resolucion: Date | null;
}

export interface DetalleEnvioAdministrativo {
  pedido: EnvioAdministrativo;
  envio: Envio | null;
  intentos: IntentoEntrega[];
  incidencias: IncidenciaEnvio[];
}
