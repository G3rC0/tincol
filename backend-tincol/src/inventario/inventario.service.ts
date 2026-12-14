import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import type { AjusteStockDto } from './dto/ajuste-stock.dto';

import type {
  Existencia,
  MovimientoInventario,
  MovimientoId,
} from './interfaces/inventario.interface';

@Injectable()
export class InventarioService {
  constructor(private readonly database: DatabaseService) {}

  async listarExistencias(soloAlertas = false): Promise<Existencia[]> {
    const resultado = await this.database.api.query<Existencia>(
      `
        SELECT
          v.id AS variante_id,
          p.id AS producto_id,
          p.nombre AS producto,
          c.nombre AS categoria,
          t.nombre AS talla,
          v.sku,
          v.stock,
          v.activo,
          p.activo AS producto_activo,
          t.activo AS talla_activa,
          c.activo AS categoria_activa,

          (
            v.stock > 0
            AND v.activo
            AND p.activo
            AND t.activo
            AND c.activo
          ) AS disponible,

          CASE
            WHEN v.stock = 0 THEN 'agotado'
            WHEN v.stock <= 3 THEN 'bajo'
            ELSE 'normal'
          END AS estado_stock

        FROM tincol.variante v
        JOIN tincol.producto p
          ON p.id = v.producto_id
        JOIN tincol.categoria c
          ON c.id = p.categoria_id
        JOIN tincol.talla t
          ON t.id = v.talla_id

        WHERE (
          NOT $1::boolean
          OR (
            v.stock <= 3
            AND v.activo
            AND p.activo
            AND t.activo
            AND c.activo
          )
        )

        ORDER BY p.nombre, t.orden
        `,
      [soloAlertas],
    );

    return resultado.rows;
  }

  async listarAlertas(): Promise<Existencia[]> {
    return this.listarExistencias(true);
  }

  async listarMovimientos(): Promise<MovimientoInventario[]> {
    const resultado = await this.database.api.query<MovimientoInventario>(
      `
        SELECT
          id,
          variante_id,
          sku,
          usuario_id,
          pedido_id,
          tipo,
          cantidad,
          stock_anterior,
          stock_posterior,
          motivo,
          fecha,
          recuperacion_id
        FROM tincol.v_reporte_movimientos
        ORDER BY fecha DESC, id DESC
        `,
    );

    return resultado.rows;
  }

  async ajustarStock(
    usuario: AuthUser,
    dto: AjusteStockDto,
  ): Promise<MovimientoInventario> {
    const esSalida = dto.tipo === 'SALIDA' || dto.tipo === 'AJUSTE_NEGATIVO';

    const cantidad = esSalida ? -dto.cantidad : dto.cantidad;

    try {
      const resultado = await this.database.api.query<MovimientoId>(
        `
          SELECT tincol.api_ajuste_stock(
            $1, $2, $3, $4, $5, $6
          ) AS id
          `,
        [
          usuario.sub,
          usuario.sid,
          dto.variante_id,
          dto.tipo,
          cantidad,
          dto.motivo.trim(),
        ],
      );

      const movimiento = await this.database.api.query<MovimientoInventario>(
        `
          SELECT *
          FROM tincol.v_reporte_movimientos
          WHERE id = $1
          `,
        [resultado.rows[0].id],
      );

      return movimiento.rows[0];
    } catch (error) {
      this.manejarError(error);
    }
  }

  private manejarError(error: unknown): never {
    const dbError = error as { code?: string };

    switch (dbError.code) {
      case '23514':
      case '22003':
      case 'P0001':
        throw new BadRequestException('Stock insuficiente o ajuste inválido');

      case '23503':
      case 'P0002':
        throw new NotFoundException('Variante no encontrada');

      case '42501':
        throw new ForbiddenException('Operación no autorizada');

      default:
        throw error;
    }
  }
}
