export interface VentaDia {
  clave: string;
  dia: string;
  total: number;
}

export interface PedidoEstado {
  estado: string;
  cantidad: number;
}

export interface ProductoVendido {
  nombre: string;
  vendidos: number;
}

export interface AlertaStock {
  id: number;
  producto: string;
  sku: string;
  talla: string;
  stock: number;
}

export interface ActividadPedido {
  id: number;
  codigo: string;
  estado: string;
  fecha_pedido: string;
  fecha_actualizacion: string;
}

export interface DashboardOperativo {
  pedidosMes: number;
  pedidosPendientes: number;
  pedidosAntiguos: number;
  publicacionesActivas: number;
  variantesActivas: number;
  unidadesStock: number;
  sinStock: number;
  pedidosPorEstado: PedidoEstado[];
  topProductos: ProductoVendido[];
  stockBajo: AlertaStock[];
  actividadReciente: ActividadPedido[];
}

export interface DashboardFinanciero {
  ventasMes: number;
  ventasProductosMes: number;
  ventasEnviosMes: number;
  ingresosVerificadosMes: number;
  ventasPorDia: VentaDia[];
  reembolsosConfirmadosMes: number;
  reembolsosPorEstado: {
    estado: string;
    cantidad: number;
    monto: number;
  }[];
}

export type Dashboard =
  | (DashboardOperativo & {
      accesoFinanciero: false;
    })
  | (DashboardOperativo &
      DashboardFinanciero & {
        accesoFinanciero: true;
      });
