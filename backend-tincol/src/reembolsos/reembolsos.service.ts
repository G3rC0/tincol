import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { ejecutarTransaccion } from '../common/database/transaccion';
import { generarIdentidadBancaria } from '../common/database/identidad-bancaria';

import type { IniciarReembolsoDto } from './dto/iniciar-reembolso.dto';
import type { ResolverReembolsoDto } from './dto/resolver-reembolso.dto';

import type {
  AutorizacionReembolso,
  DatosOperacion,
  DetalleReembolso,
  IntentoReembolso,
  Reembolso,
  ReembolsoAdministrativo,
  ResolucionReembolso,
} from './interfaces/reembolso.interface';

interface MontoRow {
  monto: string;
}

interface AutorizacionRow {
  resultado: AutorizacionReembolso;
}

interface ResolucionRow {
  resultado: ResolucionReembolso;
}

const SELECT_REEMBOLSO = `
  SELECT
    r.id,
    p.id AS pedido_id,
    p.codigo AS codigo_pedido,
    r.pago_id,
    r.incidencia_pago_id,
    r.monto::float8 AS monto,
    r.motivo,
    r.estado,
    r.comprobante_url,
    r.referencia_transaccion,
    r.fecha_creacion,
    r.fecha_confirmacion
`;

const FROM_REEMBOLSO = `
  FROM tincol.reembolso r
  LEFT JOIN tincol.pago pa
    ON pa.id = r.pago_id
  LEFT JOIN tincol.incidencia_pago i
    ON i.id = r.incidencia_pago_id
  JOIN tincol.pedido p
    ON p.id = COALESCE(pa.pedido_id, i.pedido_id)
`;

const CAMPOS_ADMIN = `
  p.usuario_id,
  r.usuario_registro_id,
  r.usuario_confirmador_id,
  r.clave_transferencia
`;

@Injectable()
export class ReembolsosService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async listar(usuario: AuthUser): Promise<Reembolso[]> {
    const resultado = await this.database.api.query<Reembolso>(
      `
      ${SELECT_REEMBOLSO}
      ${FROM_REEMBOLSO}
      WHERE p.usuario_id = $1
      ORDER BY r.id DESC
      `,
      [usuario.sub],
    );

    return resultado.rows;
  }

  async obtener(usuario: AuthUser, id: number): Promise<Reembolso> {
    const resultado = await this.database.api.query<Reembolso>(
      `
      ${SELECT_REEMBOLSO}
      ${FROM_REEMBOLSO}
      WHERE r.id = $1
        AND p.usuario_id = $2
      `,
      [id, usuario.sub],
    );

    const reembolso = resultado.rows[0];

    if (!reembolso) {
      throw new NotFoundException('Reembolso no encontrado');
    }

    return reembolso;
  }

  async listarAdmin(): Promise<ReembolsoAdministrativo[]> {
    const resultado = await this.database.api.query<ReembolsoAdministrativo>(
      `
        ${SELECT_REEMBOLSO},
        ${CAMPOS_ADMIN}
        ${FROM_REEMBOLSO}
        ORDER BY r.id DESC
        `,
    );

    return resultado.rows;
  }

  private async consultarAdmin(
    db: PoolClient,
    id: number,
  ): Promise<DetalleReembolso> {
    const resultado = await db.query<ReembolsoAdministrativo>(
      `
      ${SELECT_REEMBOLSO},
      ${CAMPOS_ADMIN}
      ${FROM_REEMBOLSO}
      WHERE r.id = $1
      `,
      [id],
    );

    const reembolso = resultado.rows[0];

    if (!reembolso) {
      throw new NotFoundException('Reembolso no encontrado');
    }

    const intentos = await db.query<IntentoReembolso>(
      `
      SELECT *
      FROM tincol.intento_reembolso
      WHERE reembolso_id = $1
      ORDER BY fecha_inicio DESC
      `,
      [id],
    );

    return {
      reembolso,
      intentos: intentos.rows,
    };
  }

  async obtenerAdmin(id: number): Promise<DetalleReembolso> {
    const db = await this.database.api.connect();

    try {
      return await this.consultarAdmin(db, id);
    } finally {
      db.release();
    }
  }

  async iniciar(
    usuario: AuthUser,
    dto: IniciarReembolsoDto,
  ): Promise<AutorizacionReembolso> {
    return ejecutarTransaccion(this.database.api, async (db) => {
      const consulta = await db.query<MontoRow>(
        `
        SELECT monto::text AS monto
        FROM tincol.reembolso
        WHERE id = $1
        `,
        [dto.reembolso_id],
      );

      const reembolso = consulta.rows[0];

      if (!reembolso) {
        throw new NotFoundException('Reembolso no encontrado');
      }

      const datos: DatosOperacion = {
        version: 1,
        moneda: 'BOB',
        monto: reembolso.monto,
        cuenta_origen_ref: dto.cuenta_origen_ref,
        cuenta_destino_ref: dto.cuenta_destino_ref,
      };

      const resultado = await db.query<AutorizacionRow>(
        `
        SELECT tincol.api_iniciar_reembolso(
          $1::integer,
          $2::uuid,
          $3::uuid,
          $4::integer,
          $5::jsonb
        ) AS resultado
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.intento_id,
          dto.reembolso_id,
          JSON.stringify(datos),
        ],
      );

      return resultado.rows[0].resultado;
    });
  }

  async resolver(
    usuario: AuthUser,
    intentoId: string,
    dto: ResolverReembolsoDto,
  ): Promise<ResolucionReembolso> {
    if (dto.resultado !== 'incierto' && !dto.evidencia_url) {
      throw new BadRequestException('La resolucion requiere evidencia');
    }

    if (
      dto.resultado === 'no_ejecutado' &&
      (!dto.autorizacion_retirada ||
        dto.identidad_bancaria != null ||
        dto.monto_comprobado != null)
    ) {
      throw new BadRequestException(
        'Se requiere retirar la autorizacion sin registrar una transferencia',
      );
    }

    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return ejecutarTransaccion(this.database.api, async (db) => {
      const clave = dto.identidad_bancaria
        ? await generarIdentidadBancaria(db, dto.identidad_bancaria)
        : null;

      const resultado = await db.query<ResolucionRow>(
        `
        SELECT tincol.api_resolver_reembolso(
          $1::integer,
          $2::uuid,
          $3::uuid,
          $4::text,
          $5::text,
          $6::text,
          $7::text,
          $8::text,
          $9::numeric,
          $10::text,
          $11::boolean
        ) AS resultado
        `,
        [
          usuario.sub,
          usuario.sid,
          intentoId,
          dto.resultado,
          dto.motivo,
          dto.evidencia_url ?? null,
          dto.referencia_transaccion ?? null,
          clave,
          dto.monto_comprobado ?? null,
          dto.cuenta_destino_ref ?? null,
          dto.autorizacion_retirada ?? false,
        ],
      );

      return resultado.rows[0].resultado;
    });
  }
}
