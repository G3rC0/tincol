import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ArchivosModule } from '../archivos/archivos.module';
import { CatalogoController } from './catalogo.controller';
import { CatalogoAdminController } from './catalogo-admin.controller';
import { CatalogoService } from './catalogo.service';

@Module({
  imports: [DatabaseModule, AuthModule, ArchivosModule],
  controllers: [CatalogoController, CatalogoAdminController],
  providers: [CatalogoService],
})
export class CatalogoModule {}
