import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { InventarioController } from './inventario.controller';
import { InventarioService } from './inventario.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [InventarioController],
  providers: [InventarioService],
})
export class InventarioModule {}
