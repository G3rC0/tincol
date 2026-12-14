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

import { FiltroReporteDto } from './dto/filtro-reporte.dto';
import { ReportesService } from './reportes.service';

@ApiTags('23. Reportes')
@Controller('admin/reportes')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de ventas' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('ventas')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  ventas(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.ventas(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el detalle de ventas' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('ventas/detalle')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  detalleVentas(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.detalleVentas(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de ingresos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('ingresos')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  ingresos(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.ingresos(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de inventario' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('inventario')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  inventario(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.inventario(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de stock bajo' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('stock-bajo')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  stockBajo(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.stockBajo(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de movimientos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('movimientos')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  movimientos(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.movimientos(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de pedidos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('pedidos')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  pedidos(@Req() request: AuthRequest, @Query() filtro: FiltroReporteDto) {
    return this.reportesService.pedidos(filtro, request.user.rol === 'admin');
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de pagos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('pagos')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  pagos(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.pagos(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el reporte de reembolsos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('reembolsos')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  reembolsos(@Query() filtro: FiltroReporteDto) {
    return this.reportesService.reembolsos(filtro);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar los productos más vendidos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('mas-vendidos')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  masVendidos(@Req() request: AuthRequest, @Query() filtro: FiltroReporteDto) {
    return this.reportesService.masVendidos(
      filtro,
      request.user.rol === 'admin',
    );
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar los pedidos antiguos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('pedidos-antiguos')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  pedidosAntiguos(
    @Req() request: AuthRequest,
    @Query() filtro: FiltroReporteDto,
  ) {
    return this.reportesService.pedidosAntiguos(
      filtro,
      request.user.rol === 'admin',
    );
  }
}
