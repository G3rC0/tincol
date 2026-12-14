import { ApiResponse } from '@nestjs/swagger';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import { RefreshDto } from './dto/refresh.dto';
import type { Request } from 'express';
import { obtenerClientInfo } from './utils/client-info';
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtGuard } from './guards/jwt.guard';
import type { AuthRequest } from './guards/jwt.guard';

@ApiTags('03. Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'CAPTCHA inválido o expirado' })
  @ApiResponse({ status: 429, description: 'Cuenta bloqueada temporalmente' })
  @ApiResponse({ status: 503, description: 'Servicio CAPTCHA no disponible' })
  @ApiOperation({ summary: 'Iniciar sesión con credenciales y CAPTCHA' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.auth.login(dto, obtenerClientInfo(request));
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiOperation({ summary: 'Renovar los tokens de sesión' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refresh_token);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiOperation({ summary: 'Consultar el usuario autenticado' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('me')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard)
  me(@Req() request: AuthRequest) {
    return this.auth.me(request.user);
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiOperation({ summary: 'Cerrar la sesión y registrar la salida' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard)
  logout(@Req() request: AuthRequest) {
    return this.auth.logout(request.user, obtenerClientInfo(request));
  }
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Comprobar permisos de administrador' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('test/admin')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  testAdmin() {
    return { mensaje: 'Acceso autorizado como administrador' };
  }

  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Comprobar permisos del personal' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('test/staff')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  testStaff() {
    return { mensaje: 'Acceso autorizado como personal' };
  }
  @ApiResponse({
    status: 401,
    description: 'Credenciales, token o sesión inválidos',
  })
  @ApiResponse({ status: 403, description: 'Operación no autorizada' })
  @ApiOperation({ summary: 'Comprobar permisos de cliente' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
  })
  @Get('test/cliente')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  testCliente() {
    return { mensaje: 'Acceso autorizado como cliente' };
  }
}
