import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';

import { CuentasController } from './cuentas.controller';
import { CuentasService } from './cuentas.service';

import { LimiteCuentasGuard } from './guards/limite-cuentas.guard';

@Module({
  imports: [DatabaseModule],
  controllers: [CuentasController],
  providers: [CuentasService, LimiteCuentasGuard],
})
export class CuentasModule {}
