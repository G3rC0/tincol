import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { createHash } from 'node:crypto';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';

import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import type { RegistrarRecuperacionDto } from './dto/registrar-recuperacion.dto';

import type {
  MovimientoRecuperacion,
  Recuperacion,
  RecuperacionDetalle,
  RecuperacionPendiente,
} from './interfaces/recuperacion.interface';

interface RecuperacionId {
  id: string;
}

@Injectable()
export class RecuperacionesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  private readonly consultaBase = `
    SELECT
      r.id,
      r.detalle_pedido_id,
      d.pedido_id,
      p.codigo AS codigo_pedido,
      d.variante_id,
      d.sku,
      d.nombre_producto,
      d.talla,
      r.usuario_id,
      r.clave_evidencia,
      r.cantidad_recuperada,
      r.cantidad_danada,
      (
        r.cantidad_recuperada - r.cantidad_danada
      ) AS cantidad_reincorporada,
      r.evidencia_url,
      r.motivo,
      r.fecha_recuperacion,
      r.fecha_registro
    FROM tincol.recuperacion_mercancia r
    JOIN tincol.detalle_pedido d
      ON d.id = r.detalle_pedido_id
    JOIN tincol.pedido p
      ON p.id = d.pedido_id
  `;

  async pendientes(): Promise<RecuperacionPendiente[]> {
    const resultado = await this.database.api.query<RecuperacionPendiente>(
      `
        WITH perdidas AS (
          SELECT
            p.id AS pedido_id,
            p.codigo AS codigo_pedido,
            e.id AS envio_id,
            d.id AS detalle_pedido_id,
            d.variante_id,
            d.sku,
            d.nombre_producto,
            d.talla,
            d.cantidad AS cantidad_original,
            (
              linea.datos->>'cantidad_perdida'
            )::integer AS cantidad_perdida
          FROM tincol.pedido p
          JOIN tincol.envio e
            ON e.pedido_id = p.id
          CROSS JOIN LATERAL jsonb_array_elements(
            COALESCE(
              e.inspeccion_retorno->'detalles',
              '[]'::jsonb
            )
          ) AS linea(datos)
          JOIN tincol.detalle_pedido d
            ON d.id = (
              linea.datos->>'detalle_pedido_id'
            )::integer
            AND d.pedido_id = p.id
          WHERE p.estado = 'cancelado'
            AND e.estado = 'perdida_confirmada'
        ),
        acumuladas AS (
          SELECT
            detalle_pedido_id,
            SUM(cantidad_recuperada)::integer
              AS cantidad_recuperada,
            SUM(cantidad_danada)::integer
              AS cantidad_danada
          FROM tincol.recuperacion_mercancia
          GROUP BY detalle_pedido_id
        )
        SELECT
          pe.pedido_id,
          pe.codigo_pedido,
          pe.envio_id,
          pe.detalle_pedido_id,
          pe.variante_id,
          pe.sku,
          pe.nombre_producto,
          pe.talla,
          pe.cantidad_original,
          pe.cantidad_perdida,

          COALESCE(
            ac.cantidad_recuperada,
            0
          ) AS cantidad_recuperada,

          COALESCE(
            ac.cantidad_danada,
            0
          ) AS cantidad_danada,

          (
            COALESCE(ac.cantidad_recuperada, 0)
            - COALESCE(ac.cantidad_danada, 0)
          ) AS cantidad_reincorporada,

          (
            pe.cantidad_perdida
            - COALESCE(ac.cantidad_recuperada, 0)
          ) AS cantidad_pendiente

        FROM perdidas pe

        LEFT JOIN acumuladas ac
          ON ac.detalle_pedido_id = pe.detalle_pedido_id

        WHERE pe.cantidad_perdida
          > COALESCE(ac.cantidad_recuperada, 0)

        ORDER BY
          pe.pedido_id DESC,
          pe.detalle_pedido_id
        `,
    );

    return resultado.rows;
  }

  async listar(): Promise<Recuperacion[]> {
    const resultado = await this.database.api.query<Recuperacion>(
      `
        ${this.consultaBase}
        ORDER BY
          r.fecha_registro DESC,
          r.id DESC
        `,
    );

    return resultado.rows;
  }

  async listarPorPedido(pedidoId: number): Promise<Recuperacion[]> {
    if (
      !Number.isSafeInteger(pedidoId) ||
      pedidoId <= 0 ||
      pedidoId > 2147483647
    ) {
      throw new BadRequestException('Pedido invalido');
    }

    const db = await this.database.api.connect();

    try {
      const pedido = await db.query<{ id: number }>(
        `
        SELECT id
        FROM tincol.pedido
        WHERE id = $1
        `,
        [pedidoId],
      );

      if (!pedido.rows.length) {
        throw new NotFoundException('Pedido no encontrado');
      }

      const resultado = await db.query<Recuperacion>(
        `
        ${this.consultaBase}
        WHERE d.pedido_id = $1
        ORDER BY
          r.fecha_registro DESC,
          r.id DESC
        `,
        [pedidoId],
      );

      return resultado.rows;
    } finally {
      db.release();
    }
  }

  async obtener(id: string): Promise<RecuperacionDetalle> {
    const db = await this.database.api.connect();

    try {
      return await this.consultarDetalle(db, id);
    } finally {
      db.release();
    }
  }

  private async consultarDetalle(
    db: PoolClient,
    id: string,
  ): Promise<RecuperacionDetalle> {
    const resultado = await db.query<Recuperacion>(
      `
      ${this.consultaBase}
      WHERE r.id = $1::uuid
      `,
      [id],
    );

    const recuperacion = resultado.rows[0];

    if (!recuperacion) {
      throw new NotFoundException('Recuperacion no encontrada');
    }

    const movimientos = await db.query<MovimientoRecuperacion>(
      `
        SELECT
          id::text AS id,
          variante_id,
          usuario_id,
          pedido_id,
          tipo,
          cantidad,
          stock_anterior,
          stock_posterior,
          motivo,
          fecha,
          recuperacion_id
        FROM tincol.movimiento_inventario
        WHERE recuperacion_id = $1::uuid
        ORDER BY id
        `,
      [id],
    );

    return {
      ...recuperacion,
      movimientos: movimientos.rows,
    };
  }

  private generarHash(dto: RegistrarRecuperacionDto, fecha: string): string {
    const datos = JSON.stringify([
      'RECUPERACION_MERCANCIA_V1',
      dto.detalle_pedido_id,
      dto.clave_evidencia,
      dto.cantidad_recuperada,
      dto.cantidad_danada,
      dto.evidencia_url,
      dto.motivo.trim(),
      fecha,
    ]);

    return createHash('sha256').update(datos, 'utf8').digest('hex');
  }

  async registrar(
    usuario: AuthUser,
    dto: RegistrarRecuperacionDto,
  ): Promise<RecuperacionDetalle> {
    if (dto.cantidad_danada > dto.cantidad_recuperada) {
      throw new BadRequestException(
        'La cantidad danada no puede superar la recuperada',
      );
    }

    const fecha = new Date(dto.fecha_recuperacion);

    if (!Number.isFinite(fecha.getTime()) || fecha.getTime() > Date.now()) {
      throw new BadRequestException('Fecha de recuperacion invalida o futura');
    }

    await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);

    const fechaNormalizada = fecha.toISOString();

    const hash = this.generarHash(dto, fechaNormalizada);

    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN');

      const resultado = await db.query<RecuperacionId>(
        `
          SELECT tincol.api_recuperar_mercancia(
            $1::integer,
            $2::uuid,
            $3::uuid,
            $4::integer,
            $5::text,
            $6::text,
            $7::integer,
            $8::integer,
            $9::text,
            $10::text,
            $11::timestamptz
          ) AS id
          `,
        [
          usuario.sub,
          usuario.sid,
          dto.id,
          dto.detalle_pedido_id,
          dto.clave_evidencia,
          hash,
          dto.cantidad_recuperada,
          dto.cantidad_danada,
          dto.evidencia_url,
          dto.motivo.trim(),
          fechaNormalizada,
        ],
      );

      const id = resultado.rows[0].id;

      const recuperacion = await this.consultarDetalle(db, id);

      await db.query('COMMIT');

      return recuperacion;
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      this.procesarError(error);
    } finally {
      db.release();
    }
  }

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    switch (codigo) {
      case '23514':
      case '22003':
      case '22007':
      case '22001':
      case '23502':
        throw new BadRequestException(
          'Recuperacion no elegible, cantidades invalidas o datos incompatibles',
        );

      case '23505':
        throw new ConflictException('Conflicto con una recuperacion existente');

      case 'P0002':
      case '23503':
        throw new NotFoundException('Detalle del pedido o envio no encontrado');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      default:
        throw error;
    }
  }
}
