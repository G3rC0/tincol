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

import type { RegistrarIncidenciaDto } from './dto/registrar-incidencia.dto';
import type { IncidenciaVinculadaDto } from './dto/incidencia-vinculada.dto';
import type { VerificarIncidenciaDto } from './dto/verificar-incidencia.dto';
import type { AutorizarIncidenciaDto } from './dto/autorizar-incidencia.dto';

import type {
  IncidenciaAutorizada,
  IncidenciaPago,
} from './interfaces/incidencia.interface';

interface IncidenciaId {
  id: number;
}

interface ReembolsoId {
  id: number | null;
}

const SELECT_INCIDENCIA = `
  SELECT
    i.id,
    i.pedido_id,
    p.codigo AS codigo_pedido,
    i.pago_id,
    i.metodo_pago_id,
    i.usuario_registro_id,
    i.usuario_resolutor_id,
    i.tipo,
    i.estado,
    i.monto_recibido::float8 AS monto_recibido,
    i.monto_a_devolver::float8 AS monto_a_devolver,
    i.referencia_transaccion,
    i.clave_transferencia,
    i.evidencia_url,
    i.descripcion,
    i.resolucion,
    i.fecha_transaccion,
    i.fecha_verificacion,
    i.fecha_registro,
    i.fecha_resolucion
  FROM tincol.incidencia_pago i
  JOIN tincol.pedido p
    ON p.id = i.pedido_id
`;

@Injectable()
export class IncidenciasService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async listar(): Promise<IncidenciaPago[]> {
    const resultado = await this.database.api.query<IncidenciaPago>(
      `
        ${SELECT_INCIDENCIA}
        ORDER BY i.id DESC
        `,
    );

    return resultado.rows;
  }

  async obtener(id: number): Promise<IncidenciaPago> {
    const db = await this.database.api.connect();

    try {
      return await this.consultar(db, id);
    } finally {
      db.release();
    }
  }

  private async consultar(db: PoolClient, id: number): Promise<IncidenciaPago> {
    const resultado = await db.query<IncidenciaPago>(
      `
      ${SELECT_INCIDENCIA}
      WHERE i.id = $1
      `,
      [id],
    );

    const incidencia = resultado.rows[0];

    if (!incidencia) {
      throw new NotFoundException('Incidencia no encontrada');
    }

    return incidencia;
  }

  async registrar(
    usuario: AuthUser,
    dto: RegistrarIncidenciaDto,
  ): Promise<IncidenciaPago> {
    if (
      dto.identidad_bancaria &&
      (dto.monto_recibido <= 0 || !dto.fecha_transaccion || !dto.evidencia_url)
    ) {
      throw new BadRequestException(
        'La identidad bancaria requiere importe positivo, fecha y evidencia',
      );
    }

    if (!dto.identidad_bancaria && dto.fecha_transaccion != null) {
      throw new BadRequestException(
        'La fecha bancaria requiere una identidad bancaria',
      );
    }

    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return ejecutarTransaccion(this.database.api, async (db) => {
      const clave = dto.identidad_bancaria
        ? await generarIdentidadBancaria(db, dto.identidad_bancaria)
        : null;

      const resultado = await db.query<IncidenciaId>(
        `
        SELECT tincol.api_registrar_incidencia_pago(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::integer,
          $5::text,
          $6::numeric,
          $7::text,
          $8::timestamptz,
          $9::text,
          $10::text
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.pedido_id,
          dto.metodo_pago_id,
          dto.tipo,
          dto.monto_recibido,
          clave,
          dto.fecha_transaccion ?? null,
          dto.evidencia_url ?? null,
          dto.descripcion,
        ],
      );

      return this.consultar(db, resultado.rows[0].id);
    });
  }

  async registrarVinculada(
    usuario: AuthUser,
    dto: IncidenciaVinculadaDto,
  ): Promise<IncidenciaPago> {
    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return ejecutarTransaccion(this.database.api, async (db) => {
      const resultado = await db.query<IncidenciaId>(
        `
        SELECT tincol.api_registrar_incidencia_vinculada(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text,
          $5::text,
          $6::text
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.pago_id,
          dto.tipo,
          dto.descripcion,
          dto.evidencia_url ?? null,
        ],
      );

      return this.consultar(db, resultado.rows[0].id);
    });
  }

  async verificar(
    usuario: AuthUser,
    id: number,
    dto: VerificarIncidenciaDto,
  ): Promise<IncidenciaPago> {
    if (
      dto.monto_recibido > 0 &&
      (!dto.identidad_bancaria || !dto.fecha_transaccion)
    ) {
      throw new BadRequestException(
        'Se requiere identidad bancaria y fecha de transaccion',
      );
    }

    if (
      dto.monto_recibido === 0 &&
      (dto.identidad_bancaria || dto.fecha_transaccion)
    ) {
      throw new BadRequestException(
        'Un importe cero no debe registrar una transferencia',
      );
    }

    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return ejecutarTransaccion(this.database.api, async (db) => {
      await this.consultar(db, id);

      const clave = dto.identidad_bancaria
        ? await generarIdentidadBancaria(db, dto.identidad_bancaria)
        : null;

      await db.query(
        `
        SELECT tincol.api_verificar_incidencia(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::numeric,
          $5::text,
          $6::timestamptz,
          $7::text
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          id,
          dto.monto_recibido,
          clave,
          dto.fecha_transaccion ?? null,
          dto.evidencia_url,
        ],
      );

      return this.consultar(db, id);
    });
  }

  async autorizar(
    usuario: AuthUser,
    id: number,
    dto: AutorizarIncidenciaDto,
  ): Promise<IncidenciaAutorizada> {
    return ejecutarTransaccion(this.database.api, async (db) => {
      await this.consultar(db, id);

      const resultado = await db.query<ReembolsoId>(
        `
        SELECT tincol.api_autorizar_incidencia(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::numeric,
          $5::text
        ) AS id
        `,
        [usuario.sub, usuario.sid, id, dto.monto_a_devolver, dto.motivo],
      );

      const incidencia = await this.consultar(db, id);

      return {
        incidencia,
        reembolso_id: resultado.rows[0].id,
      };
    });
  }
}
