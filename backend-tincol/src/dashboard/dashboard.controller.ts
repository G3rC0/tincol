import { ApiResponse } from '@nestjs/swagger';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import { Controller, Get, Req, UseGuards } from '@nestjs/common';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { DashboardService } from './dashboard.service';

@ApiTags('22. Dashboard')
@Controller('admin/dashboard')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
@ApiExtension('x-roles', ['admin', 'vendedor'])
@Roles('admin', 'vendedor')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({
    summary: 'Consultar los indicadores del panel administrativo',
  })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get()
  obtener(@Req() request: AuthRequest) {
    return this.dashboardService.obtener(request.user.rol === 'admin');
  }
}
