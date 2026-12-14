import { Module } from '@nestjs/common';

import { ArchivosModule } from '../archivos/archivos.module';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

import { ReembolsosController } from './reembolsos.controller';
import { ReembolsosService } from './reembolsos.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [ReembolsosController],
  providers: [ReembolsosService],
})
export class ReembolsosModule {}
