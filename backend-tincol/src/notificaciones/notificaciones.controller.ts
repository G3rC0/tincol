import { ApiResponse } from '@nestjs/swagger';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { NotificacionesService } from './notificaciones.service';

import { FiltroNotificacionDto } from './dto/filtro-notificacion.dto';
import { ReactivarNotificacionDto } from './dto/reactivar-notificacion.dto';

@ApiTags('20. Notificaciones')
@Controller('notificaciones')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
export class NotificacionesController {
  constructor(private readonly notificacionesService: NotificacionesService) {}

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar las notificaciones del usuario' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get()
  @ApiExtension('x-roles', ['cliente', 'admin', 'vendedor'])
  @Roles('cliente', 'admin', 'vendedor')
  listar(@Req() request: AuthRequest, @Query() filtro: FiltroNotificacionDto) {
    return this.notificacionesService.listar(request.user, filtro);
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
  @ApiOperation({ summary: 'Listar notificaciones administrativamente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('admin/listado')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  listarAdmin(@Query() filtro: FiltroNotificacionDto) {
    return this.notificacionesService.listarAdmin(filtro);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el resumen de notificaciones' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('admin/resumen')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  resumen() {
    return this.notificacionesService.resumen();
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
  @ApiResponse({ status: 404, description: 'Registro o recurso no encontrado' })
  @ApiOperation({ summary: 'Consultar una notificación administrativamente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('admin/:id')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  obtenerAdmin(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificacionesService.obtenerAdmin(id);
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
  @ApiResponse({ status: 404, description: 'Registro o recurso no encontrado' })
  @ApiOperation({ summary: 'Reactivar una notificación' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/:id/reactivar')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  reactivar(
    @Req() request: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReactivarNotificacionDto,
  ) {
    return this.notificacionesService.reactivar(request.user, id, dto);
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
  @ApiResponse({ status: 404, description: 'Registro o recurso no encontrado' })
  @ApiOperation({ summary: 'Consultar una notificación del usuario' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get(':id')
  @ApiExtension('x-roles', ['cliente', 'admin', 'vendedor'])
  @Roles('cliente', 'admin', 'vendedor')
  obtener(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.notificacionesService.obtener(request.user, id);
  }
}
