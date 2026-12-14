export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
}

export interface Talla {
  id: number;
  nombre: string;
  orden: number;
}

export interface ProductoImagen {
  id: number;
  url: string;
  orden: number;
}

export interface ProductoVariante {
  id: number;
  sku: string;
  talla_id: number;
  talla: string;
  stock: number;
  disponible: boolean;
}

export interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  precio_oferta: number | null;
  precio_efectivo: number;
  es_nuevo: boolean;
  destacado: boolean;
  categoria_id: number;
  categoria: string;
  imagenes: ProductoImagen[];
  variantes: ProductoVariante[];
}

export interface CategoriaAdmin extends Categoria {
  activo: boolean;
}

export interface TallaAdmin extends Talla {
  activo: boolean;
}

export interface RegistroId {
  id: number;
}

export interface ProductoVarianteAdmin extends ProductoVariante {
  activo: boolean;
}

export interface ProductoAdmin extends Producto {
  activo: boolean;
  variantes: ProductoVarianteAdmin[];
  fecha_creacion: Date;
  fecha_actualizacion: Date;
}

export interface VarianteAdmin extends ProductoVarianteAdmin {
  producto_id: number;
}
