import { Injectable, NotFoundException } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';

import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { ejecutarTransaccion } from '../common/database/transaccion';

import type { FiltroNotificacionDto } from './dto/filtro-notificacion.dto';
import type { ReactivarNotificacionDto } from './dto/reactivar-notificacion.dto';

import type {
  Notificacion,
  NotificacionAdmin,
  ResumenNotificacion,
} from './interfaces/notificacion.interface';

const CAMPOS_PUBLICOS = `
  id,
  usuario_id,
  pedido_id,
  tipo,
  estado,
  fecha_creacion,
  fecha_envio,
  fecha_actualizacion
`;

const CAMPOS_ADMINISTRATIVOS = `
  ${CAMPOS_PUBLICOS},
  intentos,
  max_intentos,
  intentos_ciclo,
  ultimo_error,
  fecha_disponible,
  fecha_expiracion,
  fecha_ultimo_intento,
  reactivaciones,
  usuario_reactivador_id,
  fecha_reactivacion,
  motivo_reactivacion
`;

@Injectable()
export class NotificacionesService {
  constructor(private readonly database: DatabaseService) {}

  async listar(
    usuario: AuthUser,
    filtro: FiltroNotificacionDto,
  ): Promise<Notificacion[]> {
    const resultado = await this.database.api.query<Notificacion>(
      `
        SELECT ${CAMPOS_PUBLICOS}
        FROM tincol.notificacion
        WHERE usuario_id = $1
          AND pedido_id IS NOT NULL
          AND ($2::text IS NULL OR estado = $2)
          AND ($3::text IS NULL OR tipo = $3)
          AND ($4::integer IS NULL OR pedido_id = $4)
        ORDER BY fecha_creacion DESC, id DESC
        LIMIT $5 OFFSET $6
        `,
      [
        usuario.sub,
        filtro.estado ?? null,
        filtro.tipo ?? null,
        filtro.pedido_id ?? null,
        filtro.limite ?? 50,
        filtro.offset ?? 0,
      ],
    );

    return resultado.rows;
  }

  async obtener(usuario: AuthUser, id: string): Promise<Notificacion> {
    const resultado = await this.database.api.query<Notificacion>(
      `
        SELECT ${CAMPOS_PUBLICOS}
        FROM tincol.notificacion
        WHERE id = $1::uuid
          AND usuario_id = $2
          AND pedido_id IS NOT NULL
        `,
      [id, usuario.sub],
    );

    const notificacion = resultado.rows[0];

    if (!notificacion) {
      throw new NotFoundException('Notificacion no encontrada');
    }

    return notificacion;
  }

  async listarAdmin(
    filtro: FiltroNotificacionDto,
  ): Promise<NotificacionAdmin[]> {
    const resultado = await this.database.api.query<NotificacionAdmin>(
      `
        SELECT ${CAMPOS_ADMINISTRATIVOS}
        FROM tincol.notificacion
        WHERE ($1::text IS NULL OR estado = $1)
          AND ($2::text IS NULL OR tipo = $2)
          AND ($3::integer IS NULL OR pedido_id = $3)
        ORDER BY fecha_creacion DESC, id DESC
        LIMIT $4 OFFSET $5
        `,
      [
        filtro.estado ?? null,
        filtro.tipo ?? null,
        filtro.pedido_id ?? null,
        filtro.limite ?? 50,
        filtro.offset ?? 0,
      ],
    );

    return resultado.rows;
  }

  async obtenerAdmin(id: string): Promise<NotificacionAdmin> {
    const resultado = await this.database.api.query<NotificacionAdmin>(
      `
        SELECT ${CAMPOS_ADMINISTRATIVOS}
        FROM tincol.notificacion
        WHERE id = $1::uuid
        `,
      [id],
    );

    const notificacion = resultado.rows[0];

    if (!notificacion) {
      throw new NotFoundException('Notificacion no encontrada');
    }

    return notificacion;
  }

  async resumen(): Promise<ResumenNotificacion[]> {
    const resultado = await this.database.api.query<ResumenNotificacion>(
      `
        WITH estados AS (
          SELECT *
          FROM (
            VALUES
              ('pendiente', 1),
              ('procesando', 2),
              ('enviada', 3),
              ('fallida', 4),
              ('expirada', 5),
              ('cancelada', 6)
          ) AS e(estado, orden)
        )
        SELECT
          e.estado,
          COUNT(n.id)::integer AS cantidad
        FROM estados e
        LEFT JOIN tincol.notificacion n
          ON n.estado = e.estado
        GROUP BY e.estado, e.orden
        ORDER BY e.orden
        `,
    );

    return resultado.rows;
  }

  async reactivar(
    usuario: AuthUser,
    id: string,
    dto: ReactivarNotificacionDto,
  ): Promise<NotificacionAdmin> {
    return ejecutarTransaccion(this.database.api, async (db) => {
      const existente = await db.query<{ id: string }>(
        `
          SELECT id
          FROM tincol.notificacion
          WHERE id = $1::uuid
          `,
        [id],
      );

      if (existente.rows.length === 0) {
        throw new NotFoundException('Notificacion no encontrada');
      }

      await db.query(
        `
          SELECT tincol.api_reactivar_notificacion(
            $1::integer,
            $2::uuid,
            $3::uuid,
            $4::text,
            false
          )
          `,
        [usuario.sub, usuario.sid, id, dto.motivo.trim()],
      );

      const resultado = await db.query<NotificacionAdmin>(
        `
            SELECT ${CAMPOS_ADMINISTRATIVOS}
            FROM tincol.notificacion
            WHERE id = $1::uuid
            `,
        [id],
      );

      return resultado.rows[0];
    });
  }
}
