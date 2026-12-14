import { Module } from '@nestjs/common';

import { CarritoService } from './carrito.service';
import { CarritoController } from './carrito.controller';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [CarritoController],
  providers: [CarritoService],
})
export class CarritoModule {}
