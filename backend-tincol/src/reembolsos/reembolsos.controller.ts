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

import { ReembolsosService } from './reembolsos.service';

import { IniciarReembolsoDto } from './dto/iniciar-reembolso.dto';
import { ResolverReembolsoDto } from './dto/resolver-reembolso.dto';

@ApiTags('18. Reembolsos')
@Controller('reembolsos')
@ApiBearerAuth('jwt-auth')
@UseGuards(JwtGuard, RolesGuard)
export class ReembolsosController {
  constructor(private readonly reembolsosService: ReembolsosService) {}

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Consultar los reembolsos del cliente' })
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
    return this.reembolsosService.listar(request.user);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Listar reembolsos administrativamente' })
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
  listarAdmin() {
    return this.reembolsosService.listarAdmin();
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
  @ApiOperation({
    summary: 'Consultar el detalle administrativo de un reembolso',
  })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('admin/:id')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  obtenerAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.reembolsosService.obtenerAdmin(id);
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
  @ApiOperation({ summary: 'Consultar el detalle de un reembolso del cliente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get(':id')
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  obtener(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.reembolsosService.obtener(request.user, id);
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
  @ApiOperation({ summary: 'Iniciar un proceso de reembolso' })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('admin/iniciar')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  iniciar(@Req() request: AuthRequest, @Body() dto: IniciarReembolsoDto) {
    return this.reembolsosService.iniciar(request.user, dto);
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
  @ApiOperation({ summary: 'Resolver un intento de reembolso' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Patch('admin/intentos/:id/resolver')
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  resolver(
    @Req() request: AuthRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: ResolverReembolsoDto,
  ) {
    return this.reembolsosService.resolver(request.user, id, dto);
  }
}
