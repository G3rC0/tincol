import { ApiResponse } from '@nestjs/swagger';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from './database.service';

@ApiTags('02. Base de datos')
@Controller('health')
export class DatabaseController {
  constructor(private readonly database: DatabaseService) {}

  @ApiResponse({
    status: 503,
    description: 'Servicio temporalmente no disponible',
  })
  @ApiOperation({ summary: 'Comprobar la salud del servicio' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get()
  async health() {
    try {
      return await this.database.verificarConexion();
    } catch {
      throw new ServiceUnavailableException('Base de datos no disponible');
    }
  }
}
