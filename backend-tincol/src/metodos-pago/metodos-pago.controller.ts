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

import { MetodosPagoService } from './metodos-pago.service';

import { CrearMetodoPagoDto } from './dto/crear-metodo-pago.dto';
import { EstadoMetodoPagoDto } from './dto/estado-metodo-pago.dto';

@ApiTags('14. Métodos de pago')
@Controller('metodos-pago')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
@ApiExtension('x-roles', ['admin'])
@Roles('admin')
export class MetodosPagoController {
  constructor(private readonly metodosPago: MetodosPagoService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Listar los métodos de pago' })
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
  listar() {
    return this.metodosPago.listar();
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
  @ApiOperation({ summary: 'Consultar un método de pago' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.metodosPago.obtener(id);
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
  @ApiOperation({ summary: 'Registrar un método de pago' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post()
  crear(@Req() request: AuthRequest, @Body() dto: CrearMetodoPagoDto) {
    return this.metodosPago.crear(request.user, dto);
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
  @ApiOperation({ summary: 'Actualizar el estado de un método de pago' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch(':id/estado')
  cambiarEstado(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoMetodoPagoDto,
  ) {
    return this.metodosPago.cambiarEstado(request.user, id, dto);
  }
}
