import { Module } from '@nestjs/common';

import { ArchivosModule } from '../archivos/archivos.module';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

import { CancelacionesController } from './cancelaciones.controller';
import { CancelacionesService } from './cancelaciones.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [CancelacionesController],
  providers: [CancelacionesService],
})
export class CancelacionesModule {}
