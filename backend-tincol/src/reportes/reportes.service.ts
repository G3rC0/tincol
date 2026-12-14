import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';

import type { FiltroReporteDto } from './dto/filtro-reporte.dto';

import { obtenerPeriodo } from './utils/periodo';

type FilaReporte = Record<string, unknown>;
type Parametro = string | number | null;

@Injectable()
export class ReportesService {
  constructor(private readonly database: DatabaseService) {}

  private async consultar(
    sql: string,
    parametros: Parametro[] = [],
  ): Promise<FilaReporte[]> {
    const resultado = await this.database.api.query<FilaReporte>(
      sql,
      parametros,
    );

    return resultado.rows;
  }

  async ventas(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const filas = await this.consultar(
      `
      WITH ventas AS (
        SELECT
          v.*,
          u.nombre AS cliente,
          COALESCE(d.unidades, 0) AS unidades
        FROM tincol.v_ventas_validas v
        JOIN tincol.pedido p
          ON p.id = v.pedido_id
        JOIN tincol.usuario u
          ON u.id = p.usuario_id
        LEFT JOIN LATERAL (
          SELECT SUM(dp.cantidad)::integer AS unidades
          FROM tincol.detalle_pedido dp
          WHERE dp.pedido_id = v.pedido_id
        ) d ON true
        WHERE v.fecha_venta >=
          ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
          AND v.fecha_venta <
          (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
          AND ($3::text IS NULL OR v.estado = $3)
      ),
      dias AS (
        SELECT generate_series(
          $1::date::timestamp,
          $2::date::timestamp,
          interval '1 day'
        )::date AS fecha
      ),
      resumen_diario AS (
        SELECT
          (fecha_venta AT TIME ZONE 'America/La_Paz')::date AS fecha,
          COUNT(*)::integer AS pedidos,
          SUM(total)::float8 AS total
        FROM ventas
        GROUP BY 1
      )
      SELECT
        (
          SELECT jsonb_build_object(
            'ingresos', COALESCE(SUM(total), 0)::float8,
            'subtotalProductos', COALESCE(SUM(subtotal), 0)::float8,
            'costoEnvio', COALESCE(SUM(costo_envio), 0)::float8,
            'pedidos', COUNT(*)::integer,
            'unidades', COALESCE(SUM(unidades), 0)::integer,
            'ticketPromedio', COALESCE(ROUND(AVG(total), 2), 0)::float8
          )
          FROM ventas
        ) AS resumen,
        (
          SELECT COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'clave', d.fecha::text,
                'dia', TO_CHAR(d.fecha, 'DD/MM'),
                'pedidos', COALESCE(r.pedidos, 0),
                'total', COALESCE(r.total, 0)
              )
              ORDER BY d.fecha
            ),
            '[]'::jsonb
          )
          FROM dias d
          LEFT JOIN resumen_diario r ON r.fecha = d.fecha
        ) AS "porDia",
        (
          SELECT COALESCE(
            jsonb_agg(TO_JSONB(f) ORDER BY f.fecha DESC, f.id DESC),
            '[]'::jsonb
          )
          FROM (
            SELECT
              pedido_id AS id,
              codigo,
              fecha_venta AS fecha,
              cliente,
              estado,
              unidades,
              subtotal,
              costo_envio,
              total
            FROM ventas
            ORDER BY fecha_venta DESC, pedido_id DESC
            LIMIT $4 OFFSET $5
          ) f
        ) AS filas
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.estado ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return {
      periodo,
      ...filas[0],
      limite: filtro.limite ?? 100,
      offset: filtro.offset ?? 0,
    };
  }

  async detalleVentas(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const filas = await this.consultar(
      `
      SELECT
        d.pedido_id,
        d.fecha_venta,
        d.variante_id,
        d.sku,
        d.nombre_producto,
        d.talla,
        d.categoria_id,
        d.nombre_categoria,
        d.cantidad,
        d.precio_unitario::float8 AS precio_unitario,
        d.importe::float8 AS importe
      FROM tincol.v_ventas_detalle d
      WHERE d.fecha_venta >=
        ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
        AND d.fecha_venta <
        (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
        AND ($3::integer IS NULL OR d.categoria_id = $3)
        AND ($4::integer IS NULL OR d.variante_id = $4)
      ORDER BY d.fecha_venta DESC, d.pedido_id DESC, d.variante_id
      LIMIT $5 OFFSET $6
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.categoria_id ?? null,
        filtro.variante_id ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, filas };
  }

  async ingresos(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const resultado = await this.consultar(
      `
      WITH ingresos AS (
        SELECT
          origen,
          origen_id,
          pedido_id,
          monto,
          fecha_verificacion,
          fecha_transaccion
        FROM tincol.v_ingresos_verificados
        WHERE fecha_verificacion >=
          ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
          AND fecha_verificacion <
          (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
      )
      SELECT
        (
          SELECT jsonb_build_object(
            'total', COALESCE(SUM(monto), 0)::float8,
            'registros', COUNT(*)::integer
          )
          FROM ingresos
        ) AS resumen,
        (
          SELECT COALESCE(
            jsonb_agg(
              TO_JSONB(f)
              ORDER BY f.fecha_verificacion DESC, f.origen, f.origen_id
            ),
            '[]'::jsonb
          )
          FROM (
            SELECT *
            FROM ingresos
            ORDER BY fecha_verificacion DESC, origen, origen_id
            LIMIT $3 OFFSET $4
          ) f
        ) AS filas
      `,
      [periodo.desde, periodo.hasta, filtro.limite ?? 100, filtro.offset ?? 0],
    );

    return { periodo, ...resultado[0] };
  }

  async inventario(filtro: FiltroReporteDto) {
    const resultado = await this.consultar(
      `
      WITH inventario AS (
        SELECT
          variante_id,
          producto_id,
          nombre AS producto,
          categoria_id,
          categoria,
          sku,
          talla,
          stock,
          CASE
            WHEN stock = 0 THEN 'Sin stock'
            WHEN stock <= 3 THEN 'Bajo'
            ELSE 'Normal'
          END AS estado
        FROM tincol.v_catalogo_variantes
        WHERE ($1::integer IS NULL OR categoria_id = $1)
          AND ($2::integer IS NULL OR variante_id = $2)
      ),
      filtrado AS (
        SELECT *
        FROM inventario
        WHERE ($3::text IS NULL OR estado = $3)
      )
      SELECT
        (
          SELECT jsonb_build_object(
            'productos', COUNT(DISTINCT producto_id)::integer,
            'variantes', COUNT(*)::integer,
            'unidades', COALESCE(SUM(stock), 0)::integer,
            'bajos', COUNT(*) FILTER (
              WHERE stock BETWEEN 1 AND 3
            )::integer,
            'sinStock', COUNT(*) FILTER (
              WHERE stock = 0
            )::integer
          )
          FROM filtrado
        ) AS resumen,
        (
          SELECT COALESCE(
            jsonb_agg(TO_JSONB(f) ORDER BY f.stock, f.variante_id),
            '[]'::jsonb
          )
          FROM (
            SELECT *
            FROM filtrado
            ORDER BY stock, variante_id
            LIMIT $4 OFFSET $5
          ) f
        ) AS filas
      `,
      [
        filtro.categoria_id ?? null,
        filtro.variante_id ?? null,
        filtro.estado ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return resultado[0];
  }

  async stockBajo(filtro: FiltroReporteDto) {
    return this.consultar(
      `
      SELECT
        variante_id AS id,
        producto_id,
        nombre AS producto,
        sku,
        categoria,
        talla,
        stock,
        CASE
          WHEN stock = 0 THEN 'Sin stock'
          ELSE 'Bajo'
        END AS estado
      FROM tincol.v_stock_bajo
      WHERE ($1::integer IS NULL OR categoria_id = $1)
        AND ($2::integer IS NULL OR variante_id = $2)
      ORDER BY stock, nombre, variante_id
      LIMIT $3 OFFSET $4
      `,
      [
        filtro.categoria_id ?? null,
        filtro.variante_id ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );
  }

  async movimientos(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const filas = await this.consultar(
      `
      SELECT
        m.id,
        m.variante_id,
        m.sku,
        m.usuario_id,
        m.pedido_id,
        m.tipo,
        m.cantidad,
        m.stock_anterior,
        m.stock_posterior,
        m.motivo,
        m.fecha,
        m.recuperacion_id
      FROM tincol.v_reporte_movimientos m
      WHERE m.fecha >=
        ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
        AND m.fecha <
        (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
        AND ($3::integer IS NULL OR m.variante_id = $3)
        AND ($4::text IS NULL OR m.tipo = $4)
      ORDER BY m.fecha DESC, m.id DESC
      LIMIT $5 OFFSET $6
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.variante_id ?? null,
        filtro.estado ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, filas };
  }

  async pedidos(filtro: FiltroReporteDto, administrador: boolean) {
    const periodo = obtenerPeriodo(filtro);

    const campos = administrador ? 'p.subtotal, p.costo_envio, p.total,' : '';

    const filas = await this.consultar(
      `
      SELECT
        p.id,
        p.codigo,
        p.estado,
        p.tipo_entrega,
        ${campos}
        p.fecha_pedido,
        p.fecha_actualizacion,
        p.estado_envio
      FROM tincol.v_reporte_pedidos p
      WHERE p.fecha_pedido >=
        ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
        AND p.fecha_pedido <
        (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
        AND ($3::text IS NULL OR p.estado = $3)
      ORDER BY p.fecha_pedido DESC, p.id DESC
      LIMIT $4 OFFSET $5
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.estado ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, filas };
  }

  async pagos(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const filas = await this.consultar(
      `
      SELECT *
      FROM tincol.v_reporte_pagos
      WHERE fecha_creacion >=
        ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
        AND fecha_creacion <
        (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
        AND ($3::text IS NULL OR estado = $3)
        AND ($4::integer IS NULL OR metodo_pago_id = $4)
      ORDER BY fecha_creacion DESC, id DESC
      LIMIT $5 OFFSET $6
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.estado ?? null,
        filtro.metodo_pago_id ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, filas };
  }

  async reembolsos(filtro: FiltroReporteDto) {
    const periodo = obtenerPeriodo(filtro);

    const resultado = await this.consultar(
      `
      WITH pendientes AS (
        SELECT *
        FROM tincol.v_reembolsos
        WHERE fecha_creacion >=
          ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
          AND fecha_creacion <
          (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
      ),
      filtrado AS (
        SELECT *
        FROM pendientes
        WHERE ($3::text IS NULL OR estado_operativo = $3)
      )
      SELECT
        (
          SELECT COALESCE(
            jsonb_agg(TO_JSONB(r) ORDER BY r.estado),
            '[]'::jsonb
          )
          FROM (
            SELECT
              estado_operativo AS estado,
              COUNT(*)::integer AS cantidad,
              COALESCE(SUM(monto), 0)::float8 AS monto
            FROM pendientes
            GROUP BY estado_operativo
          ) r
        ) AS resumen,
        (
          SELECT COALESCE(
            jsonb_agg(
              TO_JSONB(f)
              ORDER BY f.fecha_creacion DESC, f.id DESC
            ),
            '[]'::jsonb
          )
          FROM (
            SELECT *
            FROM filtrado
            ORDER BY fecha_creacion DESC, id DESC
            LIMIT $4 OFFSET $5
          ) f
        ) AS filas
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.estado ?? null,
        filtro.limite ?? 100,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, ...resultado[0] };
  }

  async masVendidos(filtro: FiltroReporteDto, administrador: boolean) {
    const periodo = obtenerPeriodo(filtro);

    const campos = administrador ? ', SUM(d.importe)::float8 AS ingresos' : '';

    const filas = await this.consultar(
      `
      SELECT
        d.nombre_producto AS nombre,
        SUM(d.cantidad)::integer AS vendidos
        ${campos}
      FROM tincol.v_ventas_detalle d
      WHERE d.fecha_venta >=
        ($1::date::timestamp AT TIME ZONE 'America/La_Paz')
        AND d.fecha_venta <
        (($2::date + 1)::timestamp AT TIME ZONE 'America/La_Paz')
        AND ($3::integer IS NULL OR d.categoria_id = $3)
      GROUP BY d.nombre_producto
      ORDER BY vendidos DESC, nombre
      LIMIT $4 OFFSET $5
      `,
      [
        periodo.desde,
        periodo.hasta,
        filtro.categoria_id ?? null,
        filtro.limite ?? 10,
        filtro.offset ?? 0,
      ],
    );

    return { periodo, filas };
  }

  async pedidosAntiguos(filtro: FiltroReporteDto, administrador: boolean) {
    const campos = administrador ? ', total' : '';

    return this.consultar(
      `
      SELECT
        id,
        codigo,
        fecha_pedido,
        estado,
        EXTRACT(
          EPOCH FROM (CURRENT_TIMESTAMP - fecha_pedido)
        )::float8 / 3600 AS horas_pendiente
        ${campos}
      FROM tincol.v_pedidos_antiguos
      ORDER BY fecha_pedido, id
      LIMIT $1 OFFSET $2
      `,
      [filtro.limite ?? 100, filtro.offset ?? 0],
    );
  }
}
