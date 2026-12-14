export interface ItemCarrito {
  id: number;
  variante_id: number;
  producto_id: number;
  nombre: string;
  sku: string;
  talla: string;
  imagen: string | null;
  cantidad: number;
  stock: number;
  precio: number;
  precio_oferta: number | null;
  precio_efectivo: number;
  subtotal: number;
  disponible: boolean;
}

export interface Carrito {
  id: number | null;
  usuario_id: number;
  items: ItemCarrito[];
  total_items: number;
  total_unidades: number;
  subtotal: number;
  puede_comprar: boolean;
}
