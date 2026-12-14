import { Module } from '@nestjs/common';

import { ArchivosModule } from '../archivos/archivos.module';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

import { IncidenciasController } from './incidencias.controller';
import { IncidenciasService } from './incidencias.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [IncidenciasController],
  providers: [IncidenciasService],
})
export class IncidenciasModule {}
