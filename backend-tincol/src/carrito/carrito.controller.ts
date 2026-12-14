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
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { CarritoService } from './carrito.service';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { AgregarItemDto } from './dto/agregar-item.dto';
import { ActualizarCantidadDto } from './dto/actualizar-cantidad.dto';

@ApiTags('09. Carrito')
@Controller('carrito')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
@ApiExtension('x-roles', ['cliente'])
@Roles('cliente')
export class CarritoController {
  constructor(private readonly carritoService: CarritoService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar el carrito del cliente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get()
  obtener(@Req() request: AuthRequest) {
    return this.carritoService.obtener(request.user);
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
  @ApiOperation({ summary: 'Agregar una variante al carrito' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('items')
  agregar(@Req() request: AuthRequest, @Body() dto: AgregarItemDto) {
    return this.carritoService.agregar(request.user, dto);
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
  @ApiOperation({ summary: 'Actualizar la cantidad de una variante' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('items/:varianteId')
  actualizar(
    @Req() request: AuthRequest,
    @Param('varianteId', ParseIntPipe)
    varianteId: number,
    @Body() dto: ActualizarCantidadDto,
  ) {
    return this.carritoService.actualizar(request.user, varianteId, dto);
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
  @ApiOperation({ summary: 'Eliminar un artículo del carrito' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Delete('items/:varianteId')
  eliminar(
    @Req() request: AuthRequest,
    @Param('varianteId', ParseIntPipe)
    varianteId: number,
  ) {
    return this.carritoService.eliminar(request.user, varianteId);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Vaciar el carrito de compras' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Delete()
  vaciar(@Req() request: AuthRequest) {
    return this.carritoService.vaciar(request.user);
  }
}
