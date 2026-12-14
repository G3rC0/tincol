import { ApiResponse } from '@nestjs/swagger';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiProduces,
  ApiBody,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';

import { JwtGuard } from '../auth/guards/jwt.guard';
import type { AuthRequest } from '../auth/guards/jwt.guard';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { ArchivosService } from './archivos.service';

const OPCIONES_SUBIDA = {
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 2,
  },
};

@ApiTags('21. Archivos')
@Controller('archivos')
export class ArchivosController {
  constructor(private readonly archivos: ArchivosService) {}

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
    status: 413,
    description: 'El archivo supera el tamaño permitido',
  })
  @ApiResponse({ status: 415, description: 'Formato de archivo no admitido' })
  @ApiOperation({ summary: 'Subir una imagen de producto' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    description: 'Un archivo de hasta 5 MiB',
    schema: {
      type: 'object',
      required: ['archivo'],
      properties: {
        archivo: {
          type: 'string',
          format: 'binary',
          description: 'Archivo que se desea subir',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('productos')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  @UseInterceptors(FileInterceptor('archivo', OPCIONES_SUBIDA))
  subirProducto(
    @Req() request: AuthRequest,
    @UploadedFile() archivo: Express.Multer.File | undefined,
  ) {
    return this.archivos.guardar('productos', archivo, request.user.sub);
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
    status: 413,
    description: 'El archivo supera el tamaño permitido',
  })
  @ApiResponse({ status: 415, description: 'Formato de archivo no admitido' })
  @ApiOperation({ summary: 'Subir una imagen de código QR' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    description: 'Un archivo de hasta 5 MiB',
    schema: {
      type: 'object',
      required: ['archivo'],
      properties: {
        archivo: {
          type: 'string',
          format: 'binary',
          description: 'Archivo que se desea subir',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('qr')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin'])
  @Roles('admin')
  @UseInterceptors(FileInterceptor('archivo', OPCIONES_SUBIDA))
  subirQr(
    @Req() request: AuthRequest,
    @UploadedFile() archivo: Express.Multer.File | undefined,
  ) {
    return this.archivos.guardar('qr', archivo, request.user.sub);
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
    status: 413,
    description: 'El archivo supera el tamaño permitido',
  })
  @ApiResponse({ status: 415, description: 'Formato de archivo no admitido' })
  @ApiOperation({ summary: 'Subir un comprobante de pago' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    description: 'Un archivo de hasta 5 MiB',
    schema: {
      type: 'object',
      required: ['archivo'],
      properties: {
        archivo: {
          type: 'string',
          format: 'binary',
          description: 'Archivo que se desea subir',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('comprobantes')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['cliente'])
  @Roles('cliente')
  @UseInterceptors(FileInterceptor('archivo', OPCIONES_SUBIDA))
  subirComprobante(
    @Req() request: AuthRequest,
    @UploadedFile() archivo: Express.Multer.File | undefined,
  ) {
    return this.archivos.guardar('comprobantes', archivo, request.user.sub);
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
    status: 413,
    description: 'El archivo supera el tamaño permitido',
  })
  @ApiResponse({ status: 415, description: 'Formato de archivo no admitido' })
  @ApiOperation({ summary: 'Subir una evidencia' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    description: 'Un archivo de hasta 5 MiB',
    schema: {
      type: 'object',
      required: ['archivo'],
      properties: {
        archivo: {
          type: 'string',
          format: 'binary',
          description: 'Archivo que se desea subir',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Solicitud procesada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Post('evidencias')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  @UseInterceptors(FileInterceptor('archivo', OPCIONES_SUBIDA))
  subirEvidencia(
    @Req() request: AuthRequest,
    @UploadedFile() archivo: Express.Multer.File | undefined,
  ) {
    return this.archivos.guardar('evidencias', archivo, request.user.sub);
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({ status: 404, description: 'Registro o recurso no encontrado' })
  @ApiOperation({ summary: 'Obtener una imagen de producto' })
  @ApiProduces('image/png')
  @ApiOkResponse({
    description: 'Imagen PNG obtenida correctamente',
    content: {
      'image/png': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @Get('productos/:nombre')
  @Header('Cache-Control', 'public, max-age=86400')
  @Header('X-Content-Type-Options', 'nosniff')
  async obtenerProducto(
    @Param('nombre') nombre: string,
  ): Promise<StreamableFile> {
    const contenido = await this.archivos.leer('productos', nombre);

    return new StreamableFile(contenido, {
      type: 'image/png',
    });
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
  @ApiOperation({ summary: 'Obtener una imagen de código QR' })
  @ApiProduces('image/png')
  @ApiOkResponse({
    description: 'Imagen PNG obtenida correctamente',
    content: {
      'image/png': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @Get('qr/:nombre')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin', 'vendedor', 'cliente'])
  @Roles('admin', 'vendedor', 'cliente')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async obtenerQr(@Param('nombre') nombre: string): Promise<StreamableFile> {
    const contenido = await this.archivos.leer('qr', nombre);

    return new StreamableFile(contenido, {
      type: 'image/png',
    });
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
  @ApiOperation({ summary: 'Obtener un comprobante de pago' })
  @ApiProduces('image/png')
  @ApiOkResponse({
    description: 'Imagen PNG obtenida correctamente',
    content: {
      'image/png': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @Get('comprobantes/:usuarioId/:nombre')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin', 'vendedor', 'cliente'])
  @Roles('admin', 'vendedor', 'cliente')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async obtenerComprobante(
    @Req() request: AuthRequest,
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
    @Param('nombre') nombre: string,
  ): Promise<StreamableFile> {
    if (request.user.rol === 'cliente' && request.user.sub !== usuarioId) {
      throw new ForbiddenException('Acceso al archivo denegado');
    }

    const contenido = await this.archivos.leer(
      'comprobantes',
      nombre,
      usuarioId,
    );

    return new StreamableFile(contenido, {
      type: 'image/png',
    });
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
  @ApiOperation({ summary: 'Obtener una evidencia' })
  @ApiProduces('image/png')
  @ApiOkResponse({
    description: 'Imagen PNG obtenida correctamente',
    content: {
      'image/png': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @Get('evidencias/:usuarioId/:nombre')
  @ApiBearerAuth('jwt-auth')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiExtension('x-roles', ['admin', 'vendedor'])
  @Roles('admin', 'vendedor')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async obtenerEvidencia(
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
    @Param('nombre') nombre: string,
  ): Promise<StreamableFile> {
    const contenido = await this.archivos.leer('evidencias', nombre, usuarioId);

    return new StreamableFile(contenido, {
      type: 'image/png',
    });
  }
}
