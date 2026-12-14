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
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { CancelacionesService } from './cancelaciones.service';
import { SolicitarCancelacionDto } from './dto/solicitar-cancelacion.dto';
import { RechazarCancelacionDto } from './dto/rechazar-cancelacion.dto';
import { CancelarPedidoDto } from './dto/cancelar-pedido.dto';

@ApiTags('16. Cancelaciones')
@Controller('cancelaciones')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
export class CancelacionesController {
  constructor(private readonly cancelacionesService: CancelacionesService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({
    summary: 'Listar las solicitudes de cancelación del cliente',
  })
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
    return this.cancelacionesService.listar(request.user);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar las cancelaciones administrativamente' })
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
    return this.cancelacionesService.listarAdmin();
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
  @ApiOperation({ summary: 'Consultar una solicitud de cancelación' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get(':id')
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  obtener(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.cancelacionesService.obtener(request.user, id);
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
  @ApiOperation({ summary: 'Solicitar la cancelación de un pedido' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post()
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  solicitar(@Req() request: AuthRequest, @Body() dto: SolicitarCancelacionDto) {
    return this.cancelacionesService.solicitar(request.user, dto);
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
  @ApiOperation({ summary: 'Rechazar una solicitud de cancelación' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/:id/rechazar')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  rechazar(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RechazarCancelacionDto,
  ) {
    return this.cancelacionesService.rechazar(request.user, id, dto);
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
  @ApiOperation({ summary: 'Cancelar un pedido administrativamente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/pedido/:id/cancelar')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  cancelar(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelarPedidoDto,
  ) {
    return this.cancelacionesService.cancelar(request.user, id, dto);
  }
}
