import { ApiResponse } from '@nestjs/swagger';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { CatalogoService } from './catalogo.service';

@ApiTags('06. Catálogo público')
@Controller('catalogo')
export class CatalogoController {
  constructor(private readonly catalogoService: CatalogoService) {}

  @ApiOperation({ summary: 'Consultar las categorías del catálogo' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('categorias')
  listarCategorias() {
    return this.catalogoService.listarCategorias();
  }

  @ApiOperation({ summary: 'Consultar las tallas disponibles' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('tallas')
  listarTallas() {
    return this.catalogoService.listarTallas();
  }

  @ApiOperation({ summary: 'Consultar el catálogo de productos' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: {
      'application/json': {
        schema: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  @Get('productos')
  listarProductos() {
    return this.catalogoService.listarProductos();
  }

  @ApiResponse({
    status: 400,
    description: 'Datos de entrada o parámetros inválidos',
  })
  @ApiResponse({ status: 404, description: 'Registro o recurso no encontrado' })
  @ApiOperation({ summary: 'Consultar el detalle público de un producto' })
  @ApiResponse({
    status: 200,
    description: 'Operación realizada correctamente',
    content: { 'application/json': { schema: { type: 'object' } } },
  })
  @Get('productos/:id')
  obtenerProducto(@Param('id', ParseIntPipe) id: number) {
    return this.catalogoService.obtenerProducto(id);
  }
}
