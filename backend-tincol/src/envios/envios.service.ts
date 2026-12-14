import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import type { IniciarEntregaDto } from './dto/iniciar-entrega.dto';
import type { ResolverEntregaDto } from './dto/resolver-entrega.dto';
import type { ConfirmarEntregaDto } from './dto/confirmar-entrega.dto';
import type { IncidenciaEnvioDto } from './dto/incidencia-envio.dto';
import type { GestionarEnvioDto } from './dto/gestionar-envio.dto';

import type {
  AutorizacionEntrega,
  DatosEntrega,
  DetalleEnvioAdministrativo,
  Envio,
  EnvioAdministrativo,
  EnvioCliente,
  IncidenciaEnvio,
  IntentoEntrega,
} from './interfaces/envio.interface';

interface AutorizacionRow {
  resultado: AutorizacionEntrega;
}

interface IncidenciaId {
  id: string;
}

const SELECT_ENVIO = `
  SELECT
    p.id,
    p.codigo,
    p.estado,
    p.tipo_entrega,
    e.id AS envio_id,
    e.estado AS estado_envio,
    e.transportista,
    e.numero_seguimiento,
    e.fecha_despacho,
    e.fecha_entrega
`;

const FROM_ENVIO = `
  FROM tincol.pedido p

  LEFT JOIN tincol.envio e
    ON e.pedido_id = p.id
`;

@Injectable()
export class EnviosService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async listar(usuario: AuthUser): Promise<EnvioCliente[]> {
    const resultado = await this.database.api.query<EnvioCliente>(
      `
      ${SELECT_ENVIO}
      ${FROM_ENVIO}
      WHERE p.usuario_id = $1
        AND p.estado IN ('pagado', 'enviado', 'entregado', 'cancelado')
      ORDER BY p.id DESC
      `,
      [usuario.sub],
    );

    return resultado.rows;
  }

  async obtener(usuario: AuthUser, pedidoId: number): Promise<EnvioCliente> {
    const resultado = await this.database.api.query<EnvioCliente>(
      `
      ${SELECT_ENVIO}
      ${FROM_ENVIO}
      WHERE p.id = $1
        AND p.usuario_id = $2
      `,
      [pedidoId, usuario.sub],
    );

    const pedido = resultado.rows[0];

    if (!pedido) {
      throw new NotFoundException('Pedido no encontrado');
    }

    return pedido;
  }

  async listarAdmin(): Promise<EnvioAdministrativo[]> {
    const resultado = await this.database.api.query<EnvioAdministrativo>(
      `
        ${SELECT_ENVIO},
        p.usuario_id
        ${FROM_ENVIO}
        WHERE p.estado IN ('pagado', 'enviado', 'entregado', 'cancelado')
        ORDER BY p.id DESC
        `,
    );

    return resultado.rows;
  }

  async obtenerAdmin(pedidoId: number): Promise<DetalleEnvioAdministrativo> {
    const db = await this.database.api.connect();

    try {
      return await this.consultarAdmin(db, pedidoId);
    } finally {
      db.release();
    }
  }

  private async consultarAdmin(
    db: PoolClient,
    pedidoId: number,
  ): Promise<DetalleEnvioAdministrativo> {
    const resultado = await db.query<EnvioAdministrativo>(
      `
      ${SELECT_ENVIO},
      p.usuario_id
      ${FROM_ENVIO}
      WHERE p.id = $1
      `,
      [pedidoId],
    );

    const pedido = resultado.rows[0];

    if (!pedido) {
      throw new NotFoundException('Pedido no encontrado');
    }

    const envios = await db.query<Envio>(
      `
      SELECT *
      FROM tincol.envio
      WHERE pedido_id = $1
      `,
      [pedidoId],
    );

    const intentos = await db.query<IntentoEntrega>(
      `
      SELECT *
      FROM tincol.intento_entrega
      WHERE pedido_id = $1
      ORDER BY fecha_inicio DESC
      `,
      [pedidoId],
    );

    const incidencias = await db.query<IncidenciaEnvio>(
      `
      SELECT i.*
      FROM tincol.incidencia_envio i
      JOIN tincol.envio e
        ON e.id = i.envio_id
      WHERE e.pedido_id = $1
      ORDER BY i.id DESC
      `,
      [pedidoId],
    );

    return {
      pedido,
      envio: envios.rows[0] ?? null,
      intentos: intentos.rows,
      incidencias: incidencias.rows,
    };
  }

  private async transaccion<T>(
    operacion: (db: PoolClient) => Promise<T>,
  ): Promise<T> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      const resultado = await operacion(db);

      await db.query('COMMIT');

      return resultado;
    } catch (error: unknown) {
      await db.query('ROLLBACK');
      this.procesarError(error);
    } finally {
      db.release();
    }
  }

  async iniciar(
    usuario: AuthUser,
    dto: IniciarEntregaDto,
  ): Promise<AutorizacionEntrega> {
    if (dto.tipo_entrega === 'DOMICILIO' && !dto.transportista?.trim()) {
      throw new BadRequestException(
        'El transportista es obligatorio para envios a domicilio',
      );
    }

    if (
      dto.tipo_entrega === 'RECOJO_TIENDA' &&
      (dto.transportista != null || dto.numero_seguimiento != null)
    ) {
      throw new BadRequestException(
        'El recojo en tienda no requiere transportista ni seguimiento',
      );
    }

    const datos: DatosEntrega = {
      version: 1,
      tipo_entrega: dto.tipo_entrega,
      transportista: dto.transportista ?? null,
      numero_seguimiento: dto.numero_seguimiento ?? null,
      observaciones: dto.observaciones ?? null,
    };

    return this.transaccion(async (db) => {
      const resultado = await db.query<AutorizacionRow>(
        `
        SELECT tincol.api_iniciar_entrega(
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
          dto.pedido_id,
          JSON.stringify(datos),
        ],
      );

      return resultado.rows[0].resultado;
    });
  }

  async resolver(
    usuario: AuthUser,
    intentoId: string,
    dto: ResolverEntregaDto,
  ): Promise<DetalleEnvioAdministrativo> {
    if (dto.resultado === 'confirmado' && !dto.fecha_fisica) {
      throw new BadRequestException(
        'La fecha fisica es obligatoria para confirmar la entrega',
      );
    }

    if (dto.resultado === 'no_ejecutado') {
      if (usuario.rol !== 'admin') {
        throw new ForbiddenException(
          'Solo el administrador puede conciliar una entrega no ejecutada',
        );
      }

      if (
        !dto.custodia_y_retiro ||
        !dto.evidencia_url ||
        dto.fecha_fisica != null
      ) {
        throw new BadRequestException(
          'Se requiere evidencia, custodia y retiro de autorizacion sin fecha fisica',
        );
      }
    }

    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return this.transaccion(async (db) => {
      const resultado = await db.query<IntentoEntrega>(
        `
        SELECT *
        FROM tincol.intento_entrega
        WHERE id = $1::uuid
        `,
        [intentoId],
      );

      const intento = resultado.rows[0];

      if (!intento) {
        throw new NotFoundException('Intento de entrega no encontrado');
      }

      if (
        intento.estado === 'incierto' &&
        dto.resultado !== 'incierto' &&
        usuario.rol !== 'admin'
      ) {
        throw new ForbiddenException(
          'Solo el administrador puede conciliar una entrega incierta',
        );
      }

      await db.query(
        `
        SELECT tincol.api_resolver_entrega(
          $1::integer,
          $2::uuid,
          $3::uuid,
          $4::text,
          $5::text,
          $6::timestamptz,
          $7::text,
          $8::boolean
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          intentoId,
          dto.resultado,
          dto.motivo,
          dto.fecha_fisica ?? null,
          dto.evidencia_url ?? null,
          dto.custodia_y_retiro ?? false,
        ],
      );

      return this.consultarAdmin(db, intento.pedido_id);
    });
  }

  async confirmarEntrega(
    usuario: AuthUser,
    pedidoId: number,
    dto: ConfirmarEntregaDto,
  ): Promise<DetalleEnvioAdministrativo> {
    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return this.transaccion(async (db) => {
      await db.query(
        `
        SELECT tincol.api_confirmar_entrega_final(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::timestamptz,
          $5::text,
          $6::text
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          pedidoId,
          dto.fecha_entrega,
          dto.evidencia_url ?? null,
          dto.correccion ?? null,
        ],
      );

      return this.consultarAdmin(db, pedidoId);
    });
  }

  async registrarIncidencia(
    usuario: AuthUser,
    pedidoId: number,
    dto: IncidenciaEnvioDto,
  ): Promise<IncidenciaEnvio> {
    if (dto.estado === 'resuelta' && !dto.resolucion?.trim()) {
      throw new BadRequestException(
        'La resolucion es obligatoria para resolver la incidencia',
      );
    }

    if (dto.estado !== 'resuelta' && dto.resolucion != null) {
      throw new BadRequestException(
        'La incidencia debe estar resuelta para registrar una resolucion',
      );
    }

    if (dto.tipo === 'EXTRAVIO_MERCADERIA' && dto.estado === 'resuelta') {
      throw new BadRequestException(
        'La perdida definitiva requiere una cancelacion administrativa',
      );
    }

    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return this.transaccion(async (db) => {
      const resultado = await db.query<IncidenciaId>(
        `
        SELECT tincol.api_incidencia_envio(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::bigint,
          $5::text,
          $6::text,
          $7::timestamptz,
          $8::timestamptz,
          $9::text,
          $10::text,
          $11::text
        )::text AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          pedidoId,
          dto.incidencia_id ?? null,
          dto.tipo,
          dto.descripcion,
          dto.fecha_incidente,
          dto.fecha_reintento ?? null,
          dto.evidencia_url ?? null,
          dto.estado,
          dto.resolucion ?? null,
        ],
      );

      const incidencia = await db.query<IncidenciaEnvio>(
        `
        SELECT *
        FROM tincol.incidencia_envio
        WHERE id = $1::bigint
        `,
        [resultado.rows[0].id],
      );

      return incidencia.rows[0];
    });
  }

  async gestionar(
    usuario: AuthUser,
    pedidoId: number,
    dto: GestionarEnvioDto,
  ): Promise<DetalleEnvioAdministrativo> {
    if (dto.evidencia_url != null) {
      await this.archivos.validarEvidencia(dto.evidencia_url, usuario.sub);
    }

    return this.transaccion(async (db) => {
      await db.query(
        `
        SELECT tincol.api_gestionar_envio(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text,
          $5::text,
          $6::text,
          $7::text,
          $8::text
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          pedidoId,
          dto.estado,
          dto.transportista ?? null,
          dto.numero_seguimiento,
          dto.motivo,
          dto.evidencia_url ?? null,
        ],
      );

      return this.consultarAdmin(db, pedidoId);
    });
  }

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    switch (codigo) {
      case '23514':
      case '23503':
      case '22001':
      case '22003':
      case '22007':
      case '22008':
      case '22P02':
      case 'P0001':
        throw new BadRequestException(
          'Datos invalidos o el envio no permite esta operacion',
        );

      case '23505':
      case '40001':
      case '40P01':
        throw new ConflictException('Conflicto con otro intento de entrega');

      case 'P0002':
        throw new NotFoundException('Pedido, envio o intento no encontrado');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      case '28000':
        throw new UnauthorizedException('Sesion no valida');

      default:
        throw error;
    }
  }
}
