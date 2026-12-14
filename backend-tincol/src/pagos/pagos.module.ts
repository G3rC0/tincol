import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';
import { ArchivosModule } from '../archivos/archivos.module';
import { AuthModule } from '../auth/auth.module';

import { PagosController } from './pagos.controller';
import { PagosService } from './pagos.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [PagosController],
  providers: [PagosService],
})
export class PagosModule {}
