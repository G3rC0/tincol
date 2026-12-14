import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

import { PedidosController } from './pedidos.controller';
import { PedidosAdminController } from './pedidos-admin.controller';
import { PedidosService } from './pedidos.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PedidosAdminController, PedidosController],
  providers: [PedidosService],
  exports: [PedidosService],
})
export class PedidosModule {}
