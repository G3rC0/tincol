import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { CatalogoModule } from './catalogo/catalogo.module';
import { InventarioModule } from './inventario/inventario.module';
import { CarritoModule } from './carrito/carrito.module';
import { DireccionesModule } from './direcciones/direcciones.module';
import { PedidosModule } from './pedidos/pedidos.module';
import { PagosModule } from './pagos/pagos.module';
import { EnviosModule } from './envios/envios.module';
import { CancelacionesModule } from './cancelaciones/cancelaciones.module';
import { IncidenciasModule } from './incidencias/incidencias.module';
import { ReembolsosModule } from './reembolsos/reembolsos.module';
import { ReportesModule } from './reportes/reportes.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { CuentasModule } from './cuentas/cuentas.module';
import { ArchivosModule } from './archivos/archivos.module';
import { MetodosPagoModule } from './metodos-pago/metodos-pago.module';
import { RecuperacionesModule } from './recuperaciones/recuperaciones.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    AuthModule,
    AuditoriaModule,
    UsuariosModule,
    CatalogoModule,
    InventarioModule,
    CarritoModule,
    DireccionesModule,
    PedidosModule,
    PagosModule,
    EnviosModule,
    CancelacionesModule,
    IncidenciasModule,
    ReembolsosModule,
    ReportesModule,
    DashboardModule,
    NotificacionesModule,
    CuentasModule,
    ArchivosModule,
    MetodosPagoModule,
    RecuperacionesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
