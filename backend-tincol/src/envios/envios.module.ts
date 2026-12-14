import { Module } from '@nestjs/common';

import { ArchivosModule } from '../archivos/archivos.module';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

import { EnviosController } from './envios.controller';
import { EnviosService } from './envios.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [EnviosController],
  providers: [EnviosService],
})
export class EnviosModule {}
