import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';
import type {
  Categoria,
  Talla,
  Producto,
} from './interfaces/catalogo.interface';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

import type {
  CategoriaAdmin,
  TallaAdmin,
  RegistroId,
} from './interfaces/catalogo.interface';

import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import type { CategoriaDto } from './dto/categoria.dto';
import type { TallaDto } from './dto/talla.dto';
import type { ProductoAdmin } from './interfaces/catalogo.interface';

import type {
  CrearProductoDto,
  ActualizarProductoDto,
} from './dto/producto.dto';
import type { VarianteAdmin } from './interfaces/catalogo.interface';

import type {
  CrearVarianteDto,
  ActualizarVarianteDto,
} from './dto/variante.dto';

@Injectable()
export class CatalogoService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  private async validarImagenesProducto(
    imagenes: readonly string[],
  ): Promise<void> {
    if (
      !Array.isArray(imagenes) ||
      imagenes.length < 1 ||
      imagenes.length > 5
    ) {
      throw new BadRequestException(
        'El producto debe tener entre 1 y 5 imagenes',
      );
    }

    for (const imagen of imagenes) {
      if (typeof imagen !== 'string') {
        throw new BadRequestException(
          'La referencia de imagen debe ser una cadena',
        );
      }

      await this.archivos.validarReferencia('productos', imagen);
    }
  }

  async listarCategorias(): Promise<Categoria[]> {
    const resultado = await this.database.api.query<Categoria>(`
        SELECT id, nombre, descripcion
        FROM tincol.categoria
        WHERE activo = true
        ORDER BY nombre
    `);

    return resultado.rows;
  }

  async listarTallas(): Promise<Talla[]> {
    const resultado = await this.database.api.query<Talla>(`
        SELECT id, nombre, orden
        FROM tincol.talla
        WHERE activo = true
        ORDER BY orden
    `);

    return resultado.rows;
  }

  async listarProductos(id?: number): Promise<Producto[]> {
    const resultado = await this.database.api.query<Producto>(
      `
      SELECT
        p.id,
        p.nombre,
        p.descripcion,
        p.precio::float8 AS precio,
        p.precio_oferta::float8 AS precio_oferta,
        COALESCE(p.precio_oferta, p.precio)::float8
          AS precio_efectivo,
        p.es_nuevo,
        p.destacado,
        c.id AS categoria_id,
        c.nombre AS categoria,

        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', i.id,
                'url', i.url_imagen,
                'orden', i.orden
              )
              ORDER BY i.orden
            )
            FROM tincol.producto_imagen i
            WHERE i.producto_id = p.id
          ),
          '[]'::jsonb
        ) AS imagenes,

        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id', v.id,
                'sku', v.sku,
                'talla_id', t.id,
                'talla', t.nombre,
                'stock', v.stock,
                'disponible', v.stock > 0
              )
              ORDER BY t.orden
            )
            FROM tincol.variante v
            JOIN tincol.talla t ON t.id = v.talla_id
            WHERE v.producto_id = p.id
              AND v.activo = true
              AND t.activo = true
          ),
          '[]'::jsonb
        ) AS variantes

      FROM tincol.producto p
      JOIN tincol.categoria c
        ON c.id = p.categoria_id

      WHERE p.activo = true
        AND c.activo = true
        AND ($1::integer IS NULL OR p.id = $1)

      ORDER BY p.id
      `,
      [id ?? null],
    );

    return resultado.rows;
  }

  async obtenerProducto(id: number): Promise<Producto> {
    const productos = await this.listarProductos(id);

    if (productos.length === 0) {
      throw new NotFoundException('Producto no encontrado');
    }

    return productos[0];
  }

  async listarCategoriasAdmin(): Promise<CategoriaAdmin[]> {
    const resultado = await this.database.api.query<CategoriaAdmin>(`
        SELECT id, nombre, descripcion, activo
        FROM tincol.categoria
        ORDER BY nombre
    `);

    return resultado.rows;
  }

  async listarTallasAdmin(): Promise<TallaAdmin[]> {
    const resultado = await this.database.api.query<TallaAdmin>(`
        SELECT id, nombre, orden, activo
        FROM tincol.talla
        ORDER BY orden
    `);

    return resultado.rows;
  }

  async guardarCategoria(
    usuario: AuthUser,
    dto: CategoriaDto,
    id: number | null = null,
  ): Promise<CategoriaAdmin> {
    try {
      const resultado = await this.database.api.query<RegistroId>(
        `
        SELECT tincol.api_categoria(
            $1, $2, $3, $4, $5, $6
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          id,
          dto.nombre,
          dto.descripcion ?? null,
          dto.activo,
        ],
      );

      const guardado = await this.database.api.query<CategoriaAdmin>(
        `
            SELECT id, nombre, descripcion, activo
            FROM tincol.categoria
            WHERE id = $1
            `,
        [resultado.rows[0].id],
      );

      return guardado.rows[0];
    } catch (error) {
      this.manejarError(error);
    }
  }

  async guardarTalla(
    usuario: AuthUser,
    dto: TallaDto,
    id: number | null = null,
  ): Promise<TallaAdmin> {
    try {
      const resultado = await this.database.api.query<RegistroId>(
        `
        SELECT tincol.api_talla(
            $1, $2, $3, $4, $5, $6
        ) AS id
        `,
        [usuario.sub, usuario.sid, id, dto.nombre, dto.orden, dto.activo],
      );

      const guardado = await this.database.api.query<TallaAdmin>(
        `

            SELECT id, nombre, orden, activo
            FROM tincol.talla
            WHERE id = $1
            `,
        [resultado.rows[0].id],
      );

      return guardado.rows[0];
    } catch (error) {
      this.manejarError(error);
    }
  }

  private manejarError(error: unknown): never {
    const dbError = error as {
      code?: string;
      message?: string;
    };

    switch (dbError.code) {
      case '23505':
        throw new ConflictException('El registro ya existe');

      case '23514':
      case '23502':
      case '23503':
      case '22001':
      case '22003':
        throw new BadRequestException(
          'La operación incumple las reglas del catálogo',
        );

      case '42501':
        throw new ForbiddenException('Operación no autorizada');

      case 'P0001':
        throw new BadRequestException(
          'No se pudo realizar la operación solicitada',
        );
      case 'P0002':
        throw new NotFoundException('Registro no encontrado');
      case '22P02':
        throw new BadRequestException('Datos inválidos');
      default:
        throw error;
    }
  }
  async listarProductosAdmin(id?: number): Promise<ProductoAdmin[]> {
    const resultado = await this.database.api.query<ProductoAdmin>(
      `
        SELECT
            p.id,
            p.nombre,
            p.descripcion,
            p.precio::float8 AS precio,
            p.precio_oferta::float8 AS precio_oferta,
            COALESCE(
            p.precio_oferta, p.precio
            )::float8 AS precio_efectivo,
            p.es_nuevo,
            p.destacado,
            p.activo,
            p.fecha_creacion,
            p.fecha_actualizacion,
            c.id AS categoria_id,
            c.nombre AS categoria,

            COALESCE(
            (
                SELECT jsonb_agg(
                jsonb_build_object(
                    'id', i.id,
                    'url', i.url_imagen,
                    'orden', i.orden
                )
                ORDER BY i.orden
                )
                FROM tincol.producto_imagen i
                WHERE i.producto_id = p.id
            ),
            '[]'::jsonb
            ) AS imagenes,

            COALESCE(
            (
                SELECT jsonb_agg(
                jsonb_build_object(
                    'id', v.id,
                    'sku', v.sku,
                    'talla_id', t.id,
                    'talla', t.nombre,
                    'stock', v.stock,
                    'activo', v.activo,
                    'disponible',
                    v.stock > 0
                    AND v.activo
                    AND t.activo
                    AND p.activo
                    AND c.activo
                )
                ORDER BY t.orden
                )
                FROM tincol.variante v
                JOIN tincol.talla t
                ON t.id = v.talla_id
                WHERE v.producto_id = p.id
            ),
            '[]'::jsonb
            ) AS variantes

        FROM tincol.producto p
        JOIN tincol.categoria c
            ON c.id = p.categoria_id

        WHERE ($1::integer IS NULL OR p.id = $1)

        ORDER BY p.id
        `,
      [id ?? null],
    );

    return resultado.rows;
  }
  async obtenerProductoAdmin(id: number): Promise<ProductoAdmin> {
    const productos = await this.listarProductosAdmin(id);

    if (productos.length === 0) {
      throw new NotFoundException('Producto no encontrado');
    }

    return productos[0];
  }
  async crearProducto(
    usuario: AuthUser,
    dto: CrearProductoDto,
  ): Promise<ProductoAdmin> {
    await this.validarImagenesProducto(dto.imagenes);

    try {
      const resultado = await this.database.api.query<RegistroId>(
        `
            SELECT tincol.api_producto(
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12::jsonb, $13::jsonb
            ) AS id
            `,
        [
          usuario.sub,
          usuario.sid,
          null,
          dto.categoria_id,
          dto.nombre,
          dto.descripcion,
          dto.precio,
          dto.precio_oferta ?? null,
          dto.es_nuevo,
          dto.destacado,
          dto.activo,
          JSON.stringify(dto.imagenes),
          JSON.stringify(dto.variantes),
        ],
      );

      return await this.obtenerProductoAdmin(resultado.rows[0].id);
    } catch (error) {
      this.manejarError(error);
    }
  }
  async actualizarProducto(
    usuario: AuthUser,
    id: number,
    dto: ActualizarProductoDto,
  ): Promise<ProductoAdmin> {
    await this.obtenerProductoAdmin(id);

    if (dto.imagenes !== undefined) {
      await this.validarImagenesProducto(dto.imagenes);
    }

    try {
      await this.database.api.query<RegistroId>(
        `
        SELECT tincol.api_producto(
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12::jsonb, $13::jsonb
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          id,
          dto.categoria_id,
          dto.nombre,
          dto.descripcion,
          dto.precio,
          dto.precio_oferta ?? null,
          dto.es_nuevo,
          dto.destacado,
          dto.activo,
          dto.imagenes ? JSON.stringify(dto.imagenes) : null,
          null,
        ],
      );

      return await this.obtenerProductoAdmin(id);
    } catch (error) {
      this.manejarError(error);
    }
  }
  async obtenerVarianteAdmin(id: number): Promise<VarianteAdmin> {
    const resultado = await this.database.api.query<VarianteAdmin>(
      `
        SELECT
            v.id,
            v.producto_id,
            v.talla_id,
            v.sku,
            v.stock,
            v.activo,
            t.nombre AS talla,
            (
            v.stock > 0
            AND v.activo
            AND p.activo
            AND t.activo
            AND c.activo
            ) AS disponible
        FROM tincol.variante v
        JOIN tincol.talla t ON t.id = v.talla_id
        JOIN tincol.producto p ON p.id = v.producto_id
        JOIN tincol.categoria c ON c.id = p.categoria_id
        WHERE v.id = $1
        `,
      [id],
    );

    if (resultado.rows.length === 0) {
      throw new NotFoundException('Variante no encontrada');
    }

    return resultado.rows[0];
  }

  async crearVariante(
    usuario: AuthUser,
    productoId: number,
    dto: CrearVarianteDto,
  ): Promise<VarianteAdmin> {
    await this.obtenerProductoAdmin(productoId);

    try {
      const resultado = await this.database.api.query<RegistroId>(
        `
            SELECT tincol.api_variante(
            $1, $2, $3, $4, $5, $6, $7
            ) AS id
            `,
        [
          usuario.sub,
          usuario.sid,
          null,
          productoId,
          dto.talla_id,
          dto.activo,
          dto.stock,
        ],
      );

      return await this.obtenerVarianteAdmin(resultado.rows[0].id);
    } catch (error) {
      this.manejarError(error);
    }
  }
  async actualizarVariante(
    usuario: AuthUser,
    id: number,
    dto: ActualizarVarianteDto,
  ): Promise<VarianteAdmin> {
    const variante = await this.obtenerVarianteAdmin(id);

    try {
      await this.database.api.query<RegistroId>(
        `
        SELECT tincol.api_variante(
            $1, $2, $3, $4, $5, $6, $7
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          variante.id,
          variante.producto_id,
          variante.talla_id,
          dto.activo,
          0,
        ],
      );

      return await this.obtenerVarianteAdmin(id);
    } catch (error) {
      this.manejarError(error);
    }
  }
}
