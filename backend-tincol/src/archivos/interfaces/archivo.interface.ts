export type TipoArchivo = 'productos' | 'qr' | 'comprobantes' | 'evidencias';

export interface ArchivoGuardado {
  nombre: string;
  url: string;
  tipo: TipoArchivo;
  mime: 'image/png';
  tamanio: number;
}
