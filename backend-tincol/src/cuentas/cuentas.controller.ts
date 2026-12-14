import { ApiResponse } from '@nestjs/swagger';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CuentasService } from './cuentas.service';

import { LimiteCuentasGuard } from './guards/limite-cuentas.guard';

import { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import { SolicitarTokenDto } from './dto/solicitar-token.dto';
import { ConfirmarTokenDto } from './dto/confirmar-token.dto';

@ApiTags('04. Gestión de cuentas')
@Controller('auth')
@UseGuards(LimiteCuentasGuard)
export class CuentasController {
  constructor(private readonly cuentasService: CuentasService) {}

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflicto con el estado actual del recurso',
  })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes alcanzado' })
  @ApiResponse({ status: 500, description: 'Error interno del servidor' })
  @ApiResponse({
    status: 503,
    description: 'Servicio temporalmente no disponible',
  })
  @ApiOperation({ summary: 'Registrar una cuenta de cliente' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('register')
  registrar(@Body() dto: RegistrarClienteDto) {
    return this.cuentasService.registrar(dto);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes alcanzado' })
  @ApiResponse({
    status: 503,
    description: 'Servicio temporalmente no disponible',
  })
  @ApiOperation({ summary: 'Solicitar la verificación del correo electrónico' })
  @ApiResponse({
    status: 202,
    description: 'Solicitud aceptada para procesamiento',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('verificacion/solicitar')
  @HttpCode(HttpStatus.ACCEPTED)
  solicitarVerificacion(@Body() dto: SolicitarTokenDto) {
    return this.cuentasService.solicitarVerificacion(dto);
  }

  @ApiResponse({
    status: 400,
    description: 'Token inválido, expirado o datos incorrectos',
  })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes alcanzado' })
  @ApiOperation({ summary: 'Confirmar la verificación del correo electrónico' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('verificacion/confirmar')
  @HttpCode(HttpStatus.OK)
  confirmarVerificacion(@Body() dto: ConfirmarTokenDto) {
    return this.cuentasService.confirmarVerificacion(dto);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes alcanzado' })
  @ApiResponse({
    status: 503,
    description: 'Servicio temporalmente no disponible',
  })
  @ApiOperation({ summary: 'Solicitar la recuperación de contraseña' })
  @ApiResponse({
    status: 202,
    description: 'Solicitud aceptada para procesamiento',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('recuperacion/solicitar')
  @HttpCode(HttpStatus.ACCEPTED)
  solicitarRecuperacion(@Body() dto: SolicitarTokenDto) {
    return this.cuentasService.solicitarRecuperacion(dto);
  }

  @ApiResponse({
    status: 400,
    description: 'Token inválido, expirado o datos incorrectos',
  })
  @ApiResponse({ status: 429, description: 'Límite de solicitudes alcanzado' })
  @ApiOperation({ summary: 'Restablecer la contraseña mediante un token' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('recuperacion/confirmar')
  @HttpCode(HttpStatus.OK)
  confirmarRecuperacion(@Body() dto: ConfirmarTokenDto) {
    return this.cuentasService.confirmarRecuperacion(dto);
  }
}
