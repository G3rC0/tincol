import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { AgregarItemDto } from './dto/agregar-item.dto';
import { ActualizarCantidadDto } from './dto/actualizar-cantidad.dto';
import type { Carrito, ItemCarrito } from './interfaces/carrito.interface';

interface CarritoId {
  id: number;
}

interface CantidadItem {
  cantidad: number;
}

interface VarianteId {
  variante_id: number;
}

@Injectable()
export class CarritoService {
  constructor(private readonly database: DatabaseService) {}

  async obtener(usuario: AuthUser): Promise<Carrito> {
    const db = await this.database.api.connect();

    try {
      return await this.consultar(db, usuario.sub);
    } finally {
      db.release();
    }
  }

  private async consultar(db: PoolClient, usuarioId: number): Promise<Carrito> {
    const carrito = await db.query<CarritoId>(
      `
      SELECT id
      FROM tincol.carrito
      WHERE usuario_id = $1
      `,
      [usuarioId],
    );

    const carritoId = carrito.rows[0]?.id ?? null;

    const resultado = await db.query<ItemCarrito>(
      `
      SELECT
        i.id,
        v.id AS variante_id,
        p.id AS producto_id,
        p.nombre,
        v.sku,
        t.nombre AS talla,

        (
          SELECT pi.url_imagen
          FROM tincol.producto_imagen pi
          WHERE pi.producto_id = p.id
          ORDER BY pi.orden
          LIMIT 1
        ) AS imagen,

        i.cantidad,
        v.stock,

        p.precio::float8 AS precio,

        p.precio_oferta::float8 AS precio_oferta,

        COALESCE(
          p.precio_oferta,
          p.precio
        )::float8 AS precio_efectivo,

        (
          COALESCE(p.precio_oferta, p.precio)
          * i.cantidad
        )::float8 AS subtotal,

        (
          p.activo
          AND v.activo
          AND t.activo
          AND c.activo
          AND v.stock >= i.cantidad
        ) AS disponible

      FROM tincol.item_carrito i

      JOIN tincol.carrito ca
        ON ca.id = i.carrito_id

      JOIN tincol.variante v
        ON v.id = i.variante_id

      JOIN tincol.producto p
        ON p.id = v.producto_id

      JOIN tincol.talla t
        ON t.id = v.talla_id

      JOIN tincol.categoria c
        ON c.id = p.categoria_id

      WHERE ca.usuario_id = $1

      ORDER BY i.id
      `,
      [usuarioId],
    );

    const items = resultado.rows;

    const subtotalCentavos = items.reduce(
      (total, item) => total + Math.round(item.subtotal * 100),
      0,
    );

    return {
      id: carritoId,
      usuario_id: usuarioId,
      items,
      total_items: items.length,
      total_unidades: items.reduce((total, item) => total + item.cantidad, 0),
      subtotal: subtotalCentavos / 100,
      puede_comprar: items.length > 0 && items.every((item) => item.disponible),
    };
  }

  private async transaccion(
    usuario: AuthUser,
    operacion: (db: PoolClient) => Promise<void>,
  ): Promise<Carrito> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Serializa las modificaciones del mismo carrito.
      await db.query(
        `
        SELECT pg_advisory_xact_lock(
          5505,
          $1::integer
        )
        `,
        [usuario.sub],
      );

      await operacion(db);

      const carrito = await this.consultar(db, usuario.sub);

      await db.query('COMMIT');

      return carrito;
    } catch (error: unknown) {
      await db.query('ROLLBACK');
      this.procesarError(error);
    } finally {
      db.release();
    }
  }

  private async establecerCantidad(
    db: PoolClient,
    usuario: AuthUser,
    varianteId: number,
    cantidad: number,
  ): Promise<void> {
    await db.query(
      `
      SELECT tincol.api_carrito_cantidad(
        $1::integer,
        $2::uuid,
        $3::integer,
        $4::integer
      )
      `,
      [usuario.sub, usuario.sid, varianteId, cantidad],
    );
  }

  async agregar(usuario: AuthUser, dto: AgregarItemDto): Promise<Carrito> {
    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<CantidadItem>(
        `
        SELECT i.cantidad
        FROM tincol.item_carrito i
        JOIN tincol.carrito c
          ON c.id = i.carrito_id
        WHERE c.usuario_id = $1
          AND i.variante_id = $2
        `,
        [usuario.sub, dto.variante_id],
      );

      const cantidadActual = resultado.rows[0]?.cantidad ?? 0;

      const nuevaCantidad = cantidadActual + dto.cantidad;

      if (nuevaCantidad > 2147483647) {
        throw new BadRequestException('Cantidad fuera del limite permitido');
      }

      await this.establecerCantidad(
        db,
        usuario,
        dto.variante_id,
        nuevaCantidad,
      );
    });
  }

  async actualizar(
    usuario: AuthUser,
    varianteId: number,
    dto: ActualizarCantidadDto,
  ): Promise<Carrito> {
    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<CantidadItem>(
        `
        SELECT i.cantidad
        FROM tincol.item_carrito i
        JOIN tincol.carrito c
          ON c.id = i.carrito_id
        WHERE c.usuario_id = $1
          AND i.variante_id = $2
        `,
        [usuario.sub, varianteId],
      );

      if (resultado.rows.length === 0) {
        throw new NotFoundException('Articulo no encontrado en el carrito');
      }

      await this.establecerCantidad(db, usuario, varianteId, dto.cantidad);
    });
  }

  async eliminar(usuario: AuthUser, varianteId: number): Promise<Carrito> {
    return this.transaccion(usuario, async (db) => {
      await this.establecerCantidad(db, usuario, varianteId, 0);
    });
  }

  async vaciar(usuario: AuthUser): Promise<Carrito> {
    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<VarianteId>(
        `
        SELECT i.variante_id
        FROM tincol.item_carrito i
        JOIN tincol.carrito c
          ON c.id = i.carrito_id
        WHERE c.usuario_id = $1
        ORDER BY i.variante_id
        `,
        [usuario.sub],
      );

      for (const item of resultado.rows) {
        await this.establecerCantidad(db, usuario, item.variante_id, 0);
      }
    });
  }

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    switch (codigo) {
      case '23514':
      case '22003':
      case '23503':
        throw new BadRequestException(
          'Cantidad invalida, stock insuficiente o variante no disponible',
        );

      case 'P0002':
        throw new NotFoundException('Variante no encontrada');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      default:
        throw error;
    }
  }
}
