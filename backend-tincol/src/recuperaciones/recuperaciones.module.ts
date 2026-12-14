import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { ArchivosModule } from '../archivos/archivos.module';

import { RecuperacionesController } from './recuperaciones.controller';
import { RecuperacionesService } from './recuperaciones.service';

@Module({
  imports: [AuthModule, DatabaseModule, ArchivosModule],
  controllers: [RecuperacionesController],
  providers: [RecuperacionesService],
})
export class RecuperacionesModule {}
