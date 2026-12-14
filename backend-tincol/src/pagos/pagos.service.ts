import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { ArchivosService } from '../archivos/archivos.service';
import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import type { IniciarPagoDto } from './dto/iniciar-pago.dto';
import type { PresentarPagoDto } from './dto/presentar-pago.dto';
import type { VerificarPagoDto } from './dto/verificar-pago.dto';
import type { RechazarPagoDto } from './dto/rechazar-pago.dto';

import type { MetodoPago } from './interfaces/metodo-pago.interface';
import type { Pago, PagoAdministrativo } from './interfaces/pago.interface';

interface PagoId {
  id: number;
}

interface IdentidadBancaria {
  clave: string;
}

const SELECT_PAGO = `
  SELECT
    pa.id,
    pa.pedido_id,
    pe.codigo AS codigo_pedido,
    pe.usuario_id,
    pa.metodo_pago_id,
    mp.nombre AS metodo_pago_nombre,
    mp.tipo AS tipo_metodo_pago,
    pa.monto_esperado::float8 AS monto_esperado,
    pa.monto_declarado::float8 AS monto_declarado,
    pa.monto_verificado::float8 AS monto_verificado,
    pa.monto_aplicado::float8 AS monto_aplicado,
    pa.referencia_transaccion,
    pa.comprobante_url,
    pa.estado,
    pa.usuario_verificador_id,
    pa.motivo_rechazo,
    pa.fecha_creacion,
    pa.fecha_presentacion,
    pa.fecha_revision,
    pa.fecha_transaccion,
    pa.fecha_verificacion
`;

const FROM_PAGO = `
  FROM tincol.pago pa

  JOIN tincol.pedido pe
    ON pe.id = pa.pedido_id

  JOIN tincol.metodo_pago mp
    ON mp.id = pa.metodo_pago_id
`;

@Injectable()
export class PagosService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async metodos(): Promise<MetodoPago[]> {
    const resultado = await this.database.api.query<MetodoPago>(
      `
      SELECT
        id,
        nombre,
        tipo,
        banco,
        titular,
        numero_cuenta,
        imagen_qr,
        instrucciones,
        activo,
        fecha_creacion,
        fecha_actualizacion
      FROM tincol.metodo_pago
      WHERE activo = true
      ORDER BY id
      `,
    );

    return resultado.rows;
  }

  async listar(usuario: AuthUser): Promise<Pago[]> {
    const resultado = await this.database.api.query<Pago>(
      `
      ${SELECT_PAGO}
      ${FROM_PAGO}

      WHERE pe.usuario_id = $1

      ORDER BY pa.fecha_creacion DESC, pa.id DESC
      `,
      [usuario.sub],
    );

    return resultado.rows;
  }

  async listarPorPedido(usuario: AuthUser, pedidoId: number): Promise<Pago[]> {
    const pedido = await this.database.api.query<PagoId>(
      `
      SELECT id
      FROM tincol.pedido
      WHERE id = $1
        AND usuario_id = $2
      `,
      [pedidoId, usuario.sub],
    );

    if (pedido.rows.length === 0) {
      throw new NotFoundException('Pedido no encontrado');
    }

    const resultado = await this.database.api.query<Pago>(
      `
      ${SELECT_PAGO}
      ${FROM_PAGO}

      WHERE pe.usuario_id = $1
        AND pa.pedido_id = $2

      ORDER BY pa.id DESC
      `,
      [usuario.sub, pedidoId],
    );

    return resultado.rows;
  }

  async obtener(usuario: AuthUser, id: number): Promise<Pago> {
    const db = await this.database.api.connect();

    try {
      return await this.consultarCliente(db, usuario.sub, id);
    } finally {
      db.release();
    }
  }

  async listarAdmin(): Promise<PagoAdministrativo[]> {
    const resultado = await this.database.api.query<PagoAdministrativo>(
      `
      ${SELECT_PAGO},
      pa.clave_transferencia
      ${FROM_PAGO}

      ORDER BY pa.fecha_creacion DESC, pa.id DESC
      `,
    );

    return resultado.rows;
  }

  async obtenerAdmin(id: number): Promise<PagoAdministrativo> {
    const db = await this.database.api.connect();

    try {
      return await this.consultarAdmin(db, id);
    } finally {
      db.release();
    }
  }

  private async consultarCliente(
    db: PoolClient,
    usuarioId: number,
    id: number,
  ): Promise<Pago> {
    const resultado = await db.query<Pago>(
      `
      ${SELECT_PAGO}
      ${FROM_PAGO}

      WHERE pa.id = $1
        AND pe.usuario_id = $2
      `,
      [id, usuarioId],
    );

    const pago = resultado.rows[0];

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    return pago;
  }

  private async consultarAdmin(
    db: PoolClient,
    id: number,
  ): Promise<PagoAdministrativo> {
    const resultado = await db.query<PagoAdministrativo>(
      `
      ${SELECT_PAGO},
      pa.clave_transferencia
      ${FROM_PAGO}

      WHERE pa.id = $1
      `,
      [id],
    );

    const pago = resultado.rows[0];

    if (!pago) {
      throw new NotFoundException('Pago no encontrado');
    }

    return pago;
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

  async iniciar(usuario: AuthUser, dto: IniciarPagoDto): Promise<Pago> {
    return this.transaccion(async (db) => {
      const pedido = await db.query<PagoId>(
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

      const resultado = await db.query<PagoId>(
        `
        SELECT tincol.api_iniciar_pago(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::integer,
          $5::integer
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.pedido_id,
          dto.metodo_pago_id,
          dto.ultimo_intento_id,
        ],
      );

      return this.consultarCliente(db, usuario.sub, resultado.rows[0].id);
    });
  }

  async presentar(
    usuario: AuthUser,
    id: number,
    dto: PresentarPagoDto,
  ): Promise<Pago> {
    return this.transaccion(async (db) => {
      await this.consultarCliente(db, usuario.sub, id);
      await this.archivos.validarReferencia(
        'comprobantes',
        dto.comprobante_url,
        usuario.sub,
      );

      await db.query(
        `
        SELECT tincol.api_presentar_pago(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::numeric,
          $5::text,
          $6::text
        )
        `,
        [
          usuario.sub,
          usuario.sid,
          id,
          dto.monto_declarado,
          dto.comprobante_url,
          dto.referencia_transaccion ?? null,
        ],
      );

      return this.consultarCliente(db, usuario.sub, id);
    });
  }

  private async generarIdentidadBancaria(
    db: PoolClient,
    dto: VerificarPagoDto,
  ): Promise<string | null> {
    if (dto.monto_recibido === 0) {
      return null;
    }

    const resultado = await db.query<IdentidadBancaria>(
      `
      SELECT tincol.identidad_bancaria(
        $1::text,
        $2::text,
        $3::text,
        $4::text
      ) AS clave
      `,
      [
        dto.banco_codigo,
        dto.cuenta_destino,
        dto.ambito_operacion,
        dto.numero_operacion,
      ],
    );

    return resultado.rows[0].clave;
  }

  async verificar(
    usuario: AuthUser,
    id: number,
    dto: VerificarPagoDto,
  ): Promise<PagoAdministrativo> {
    return this.transaccion(async (db) => {
      const pago = await this.consultarAdmin(db, id);

      if (dto.monto_recibido < pago.monto_esperado && !dto.motivo?.trim()) {
        throw new BadRequestException(
          'El motivo es obligatorio cuando el importe es insuficiente',
        );
      }

      if (dto.monto_recibido > pago.monto_esperado && usuario.rol !== 'admin') {
        throw new ForbiddenException(
          'Solo el administrador puede verificar pagos excedentes',
        );
      }

      if (dto.monto_recibido > 0 && !dto.fecha_transaccion) {
        throw new BadRequestException(
          'La fecha de la transaccion es obligatoria',
        );
      }

      const clave = await this.generarIdentidadBancaria(db, dto);

      await db.query(
        `
        SELECT tincol.api_verificar_pago(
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
          dto.monto_recibido > 0 ? dto.fecha_transaccion : null,
          dto.motivo ?? null,
        ],
      );

      return this.consultarAdmin(db, id);
    });
  }

  async rechazar(
    usuario: AuthUser,
    id: number,
    dto: RechazarPagoDto,
  ): Promise<PagoAdministrativo> {
    return this.transaccion(async (db) => {
      await this.consultarAdmin(db, id);

      await db.query(
        `
        SELECT tincol.api_rechazar_pago(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text
        )
        `,
        [usuario.sub, usuario.sid, id, dto.motivo],
      );

      return this.consultarAdmin(db, id);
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
      case '22003':
      case '22001':
      case '22007':
      case '22008':
      case '22P02':
      case 'P0001':
        throw new BadRequestException(
          'Datos invalidos o el pago no permite esta operacion',
        );

      case '23505':
      case '40001':
      case '40P01':
        throw new ConflictException(
          'Conflicto de pago o transaccion bancaria duplicada',
        );

      case 'P0002':
        throw new NotFoundException('Pago o registro no encontrado');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      case '28000':
        throw new UnauthorizedException('Sesion no valida');

      default:
        throw error;
    }
  }
}
