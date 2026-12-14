import { ApiResponse } from '@nestjs/swagger';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { AuditoriaService } from './auditoria.service';
import type { ResultadoAuditoria } from './auditoria.service';
import { ConsultarAccesosDto } from './dto/consultar-accesos.dto';

@ApiTags('24. Auditoría de accesos')
@Controller('admin/auditoria')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
@ApiExtension('x-roles', ['admin'])
@Roles('admin')
export class AuditoriaController {
  constructor(private readonly auditoria: AuditoriaService) {}

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el historial de accesos al sistema' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('accesos')
  listarAccesos(
    @Req() request: AuthRequest,
    @Query() filtros: ConsultarAccesosDto,
  ): Promise<ResultadoAuditoria> {
    return this.auditoria.listarAccesos(request.user, filtros);
  }
}
