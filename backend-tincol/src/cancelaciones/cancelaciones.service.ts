import { Injectable, NotFoundException } from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { ejecutarTransaccion } from '../common/database/transaccion';

import type { SolicitarCancelacionDto } from './dto/solicitar-cancelacion.dto';
import type { RechazarCancelacionDto } from './dto/rechazar-cancelacion.dto';
import type { CancelarPedidoDto } from './dto/cancelar-pedido.dto';

import type {
  PedidoCancelado,
  SolicitudCancelacion,
} from './interfaces/cancelacion.interface';

interface RegistroId {
  id: number;
}

const SELECT_SOLICITUD = `
  SELECT
    s.*,
    p.codigo AS codigo_pedido
  FROM tincol.solicitud_cancelacion s
  JOIN tincol.pedido p
    ON p.id = s.pedido_id
`;

@Injectable()
export class CancelacionesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async listar(usuario: AuthUser): Promise<SolicitudCancelacion[]> {
    const resultado = await this.database.api.query<SolicitudCancelacion>(
      `
        ${SELECT_SOLICITUD}
        WHERE s.usuario_id = $1
        ORDER BY s.id DESC
        `,
      [usuario.sub],
    );

    return resultado.rows;
  }

  async obtener(usuario: AuthUser, id: number): Promise<SolicitudCancelacion> {
    const resultado = await this.database.api.query<SolicitudCancelacion>(
      `
        ${SELECT_SOLICITUD}
        WHERE s.id = $1
          AND s.usuario_id = $2
        `,
      [id, usuario.sub],
    );

    const solicitud = resultado.rows[0];

    if (!solicitud) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    return solicitud;
  }

  async listarAdmin(): Promise<SolicitudCancelacion[]> {
    const resultado = await this.database.api.query<SolicitudCancelacion>(
      `
        ${SELECT_SOLICITUD}
        ORDER BY s.id DESC
        `,
    );

    return resultado.rows;
  }

  private async consultar(
    db: PoolClient,
    id: number,
  ): Promise<SolicitudCancelacion> {
    const resultado = await db.query<SolicitudCancelacion>(
      `
      ${SELECT_SOLICITUD}
      WHERE s.id = $1
      `,
      [id],
    );

    const solicitud = resultado.rows[0];

    if (!solicitud) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    return solicitud;
  }

  async solicitar(
    usuario: AuthUser,
    dto: SolicitarCancelacionDto,
  ): Promise<SolicitudCancelacion> {
    return ejecutarTransaccion(this.database.api, async (db) => {
      const pedido = await db.query<RegistroId>(
        `
        SELECT id
        FROM tincol.pedido
        WHERE id = $1
          AND usuario_id = $2
        `,
        [dto.pedido_id, usuario.sub],
      );

      if (pedido.rows.length === 0) {
        throw new NotFoundException('Pedido no encontrado');
      }

      const resultado = await db.query<RegistroId>(
        `
        SELECT tincol.api_solicitar_cancelacion(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text
        ) AS id
        `,
        [usuario.sub, usuario.sid, dto.pedido_id, dto.motivo],
      );

      return this.consultar(db, resultado.rows[0].id);
    });
  }

  async rechazar(
    usuario: AuthUser,
    id: number,
    dto: RechazarCancelacionDto,
  ): Promise<SolicitudCancelacion> {
    return ejecutarTransaccion(this.database.api, async (db) => {
      await this.consultar(db, id);

      await db.query(
        `
        SELECT tincol.api_rechazar_cancelacion(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text
        )
        `,
        [usuario.sub, usuario.sid, id, dto.motivo],
      );

      return this.consultar(db, id);
    });
  }

  async cancelar(
    usuario: AuthUser,
    pedidoId: number,
    dto: CancelarPedidoDto,
  ): Promise<PedidoCancelado> {
    if (dto.evidencia_retorno != null) {
      await this.archivos.validarEvidencia(dto.evidencia_retorno, usuario.sub);
    }

    if (dto.evidencia_perdida != null) {
      await this.archivos.validarEvidencia(dto.evidencia_perdida, usuario.sub);
    }

    return ejecutarTransaccion(this.database.api, async (db) => {
      await db.query(
        `
        SELECT tincol.api_cancelar_pedido(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text,
          $5::text,
          $6::jsonb,
          $7::timestamptz,
          $8::text,
          $9::text
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          pedidoId,
          dto.motivo,
          dto.resultado_logistico ?? null,
          dto.inspeccion ? JSON.stringify(dto.inspeccion) : null,
          dto.fecha_retorno ?? null,
          dto.evidencia_retorno ?? null,
          dto.evidencia_perdida ?? null,
        ],
      );

      const resultado = await db.query<PedidoCancelado>(
        `
        SELECT
          id,
          codigo,
          estado,
          total::float8 AS total,
          fecha_actualizacion
        FROM tincol.pedido
        WHERE id = $1
        `,
        [pedidoId],
      );

      return resultado.rows[0];
    });
  }
}
