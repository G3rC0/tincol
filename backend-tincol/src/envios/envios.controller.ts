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
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { EnviosService } from './envios.service';

import { IniciarEntregaDto } from './dto/iniciar-entrega.dto';
import { ResolverEntregaDto } from './dto/resolver-entrega.dto';
import { ConfirmarEntregaDto } from './dto/confirmar-entrega.dto';
import { IncidenciaEnvioDto } from './dto/incidencia-envio.dto';
import { GestionarEnvioDto } from './dto/gestionar-envio.dto';

@ApiTags('15. Envíos y entregas')
@Controller('envios')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
export class EnviosController {
  constructor(private readonly enviosService: EnviosService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar los envíos del cliente' })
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
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  listar(@Req() request: AuthRequest) {
    return this.enviosService.listar(request.user);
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
  @ApiOperation({ summary: 'Consultar el envío de un pedido' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('pedido/:id')
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  obtener(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.enviosService.obtener(request.user, id);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Listar envíos administrativamente' })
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
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  listarAdmin() {
    return this.enviosService.listarAdmin();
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
  @ApiOperation({ summary: 'Consultar el envío administrativo de un pedido' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('admin/pedido/:id')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  obtenerAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.enviosService.obtenerAdmin(id);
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
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiOperation({ summary: 'Iniciar un proceso de entrega' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('admin/iniciar')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  iniciar(@Req() request: AuthRequest, @Body() dto: IniciarEntregaDto) {
    return this.enviosService.iniciar(request.user, dto);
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
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiOperation({ summary: 'Resolver un intento de entrega' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/intentos/:id/resolver')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  resolver(
    @Req() request: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: ResolverEntregaDto,
  ) {
    return this.enviosService.resolver(request.user, id, dto);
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
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiOperation({ summary: 'Confirmar la entrega de un pedido' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/pedido/:id/entregar')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  confirmarEntrega(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmarEntregaDto,
  ) {
    return this.enviosService.confirmarEntrega(request.user, id, dto);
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
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiOperation({ summary: 'Registrar una incidencia de envío' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('admin/pedido/:id/incidencias')
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  registrarIncidencia(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: IncidenciaEnvioDto,
  ) {
    return this.enviosService.registrarIncidencia(request.user, id, dto);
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
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiOperation({ summary: 'Gestionar administrativamente un envío' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/pedido/:id/gestionar')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  gestionar(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GestionarEnvioDto,
  ) {
    return this.enviosService.gestionar(request.user, id, dto);
  }
}
