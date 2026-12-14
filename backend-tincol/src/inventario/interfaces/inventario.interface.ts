export interface Existencia {
  variante_id: number;
  producto_id: number;
  producto: string;
  categoria: string;
  talla: string;
  sku: string;
  stock: number;
  activo: boolean;
  producto_activo: boolean;
  talla_activa: boolean;
  categoria_activa: boolean;
  disponible: boolean;
  estado_stock: 'agotado' | 'bajo' | 'normal';
}

export interface MovimientoInventario {
  id: string;
  variante_id: number;
  sku: string;
  usuario_id: number;
  pedido_id: number | null;
  tipo: string;
  cantidad: number;
  stock_anterior: number;
  stock_posterior: number;
  motivo: string | null;
  fecha: Date;
  recuperacion_id: string | null;
}

export interface MovimientoId {
  id: string;
}
