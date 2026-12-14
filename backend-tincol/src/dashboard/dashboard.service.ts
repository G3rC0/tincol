import { Injectable } from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';

import type {
  Dashboard,
  DashboardFinanciero,
  DashboardOperativo,
} from './interfaces/dashboard.interface';

@Injectable()
export class DashboardService {
  constructor(private readonly database: DatabaseService) {}

  async obtener(administrador: boolean): Promise<Dashboard> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');

      const operativo = await this.consultarOperativo(db);

      if (administrador) {
        const financiero = await this.consultarFinanciero(db);

        await db.query('COMMIT');

        return {
          ...operativo,
          ...financiero,
          accesoFinanciero: true,
        };
      }

      await db.query('COMMIT');

      return {
        ...operativo,
        accesoFinanciero: false,
      };
    } catch (error: unknown) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  }

  private async consultarOperativo(
    db: PoolClient,
  ): Promise<DashboardOperativo> {
    const resultado = await db.query<DashboardOperativo>(
      `
      WITH fechas AS (
        SELECT
          DATE_TRUNC(
            'month',
            CURRENT_TIMESTAMP AT TIME ZONE 'America/La_Paz'
          ) AT TIME ZONE 'America/La_Paz' AS inicio_mes
      ),
      estados AS (
        SELECT *
        FROM (
          VALUES
            ('pendiente', 'Pendiente', 1),
            ('pagado', 'Pagado', 2),
            ('enviado', 'Enviado', 3),
            ('entregado', 'Entregado', 4),
            ('cancelado', 'Cancelado', 5)
        ) AS e(codigo, etiqueta, orden)
      ),
      pedidos_mes AS (
        SELECT p.*
        FROM tincol.pedido p
        CROSS JOIN fechas f
        WHERE p.fecha_pedido >= f.inicio_mes
          AND p.fecha_pedido <= CURRENT_TIMESTAMP
      )
      SELECT
        (
          SELECT COUNT(*)::integer
          FROM pedidos_mes
        ) AS "pedidosMes",

        (
          SELECT COUNT(*)::integer
          FROM tincol.pedido
          WHERE estado = 'pendiente'
        ) AS "pedidosPendientes",

        (
          SELECT COUNT(*)::integer
          FROM tincol.v_pedidos_antiguos
        ) AS "pedidosAntiguos",

        (
          SELECT COUNT(DISTINCT producto_id)::integer
          FROM tincol.v_catalogo_variantes
        ) AS "publicacionesActivas",

        (
          SELECT COUNT(*)::integer
          FROM tincol.v_catalogo_variantes
        ) AS "variantesActivas",

        (
          SELECT COALESCE(SUM(stock), 0)::integer
          FROM tincol.v_catalogo_variantes
        ) AS "unidadesStock",

        (
          SELECT COUNT(*)::integer
          FROM tincol.v_catalogo_variantes
          WHERE stock = 0
        ) AS "sinStock",

        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'estado', e.etiqueta,
              'cantidad', (
                SELECT COUNT(*)::integer
                FROM pedidos_mes p
                WHERE p.estado = e.codigo
              )
            )
            ORDER BY e.orden
          )
          FROM estados e
        ) AS "pedidosPorEstado",

        (
          SELECT COALESCE(
            jsonb_agg(
              TO_JSONB(t)
              ORDER BY t.vendidos DESC, t.nombre
            ),
            '[]'::jsonb
          )
          FROM (
            SELECT
              d.nombre_producto AS nombre,
              SUM(d.cantidad)::integer AS vendidos
            FROM tincol.v_ventas_detalle d
            CROSS JOIN fechas f
            WHERE d.fecha_venta >= f.inicio_mes
              AND d.fecha_venta <= CURRENT_TIMESTAMP
            GROUP BY d.nombre_producto
            ORDER BY vendidos DESC, nombre
            LIMIT 5
          ) t
        ) AS "topProductos",

        (
          SELECT COALESCE(
            jsonb_agg(
              TO_JSONB(s)
              ORDER BY s.stock, s.id
            ),
            '[]'::jsonb
          )
          FROM (
            SELECT
              variante_id AS id,
              nombre AS producto,
              sku,
              talla,
              stock
            FROM tincol.v_stock_bajo
          ) s
        ) AS "stockBajo",

        (
          SELECT COALESCE(
            jsonb_agg(
              TO_JSONB(a)
              ORDER BY a.fecha_actualizacion DESC, a.id DESC
            ),
            '[]'::jsonb
          )
          FROM (
            SELECT
              id,
              codigo,
              estado,
              fecha_pedido,
              fecha_actualizacion
            FROM tincol.pedido
            ORDER BY fecha_actualizacion DESC, id DESC
            LIMIT 10
          ) a
        ) AS "actividadReciente"
      `,
    );

    return resultado.rows[0];
  }

  private async consultarFinanciero(
    db: PoolClient,
  ): Promise<DashboardFinanciero> {
    const resultado = await db.query<DashboardFinanciero>(
      `
      WITH fechas AS (
        SELECT
          DATE_TRUNC(
            'month',
            CURRENT_TIMESTAMP AT TIME ZONE 'America/La_Paz'
          ) AT TIME ZONE 'America/La_Paz' AS inicio_mes,
          (
            CURRENT_TIMESTAMP AT TIME ZONE 'America/La_Paz'
          )::date AS hoy
      ),
      ventas_mes AS (
        SELECT v.*
        FROM tincol.v_ventas_validas v
        CROSS JOIN fechas f
        WHERE v.fecha_venta >= f.inicio_mes
          AND v.fecha_venta <= CURRENT_TIMESTAMP
      ),
      dias AS (
        SELECT generate_series(
          (hoy - 6)::timestamp,
          hoy::timestamp,
          interval '1 day'
        )::date AS fecha
        FROM fechas
      ),
      ventas_diarias AS (
        SELECT
          (
            v.fecha_venta AT TIME ZONE 'America/La_Paz'
          )::date AS fecha,
          SUM(v.total)::float8 AS total
        FROM tincol.v_ventas_validas v
        CROSS JOIN fechas f
        WHERE v.fecha_venta >= (
          (f.hoy - 6)::timestamp AT TIME ZONE 'America/La_Paz'
        )
          AND v.fecha_venta <= CURRENT_TIMESTAMP
        GROUP BY 1
      )
      SELECT
        (
          SELECT COALESCE(SUM(total), 0)::float8
          FROM ventas_mes
        ) AS "ventasMes",

        (
          SELECT COALESCE(SUM(subtotal), 0)::float8
          FROM ventas_mes
        ) AS "ventasProductosMes",

        (
          SELECT COALESCE(SUM(costo_envio), 0)::float8
          FROM ventas_mes
        ) AS "ventasEnviosMes",

        (
          SELECT COALESCE(SUM(i.monto), 0)::float8
          FROM tincol.v_ingresos_verificados i
          CROSS JOIN fechas f
          WHERE i.fecha_verificacion >= f.inicio_mes
            AND i.fecha_verificacion <= CURRENT_TIMESTAMP
        ) AS "ingresosVerificadosMes",

        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'clave', d.fecha::text,
              'dia',
              (
                ARRAY[
                  'Dom', 'Lun', 'Mar', 'Mie',
                  'Jue', 'Vie', 'Sab'
                ]
              )[EXTRACT(DOW FROM d.fecha)::integer + 1],
              'total', COALESCE(v.total, 0)
            )
            ORDER BY d.fecha
          )
          FROM dias d
          LEFT JOIN ventas_diarias v ON v.fecha = d.fecha
        ) AS "ventasPorDia",

        (
          SELECT COALESCE(SUM(r.monto), 0)::float8
          FROM tincol.v_reembolsos r
          CROSS JOIN fechas f
          WHERE r.fecha_confirmacion >= f.inicio_mes
            AND r.fecha_confirmacion <= CURRENT_TIMESTAMP
        ) AS "reembolsosConfirmadosMes",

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
            FROM tincol.v_reembolsos
            GROUP BY estado_operativo
          ) r
        ) AS "reembolsosPorEstado"
      `,
    );

    return resultado.rows[0];
  }
}
