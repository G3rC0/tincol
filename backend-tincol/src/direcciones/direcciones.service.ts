import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import type { CrearDireccionDto } from './dto/crear-direccion.dto';
import type { ActualizarDireccionDto } from './dto/actualizar-direccion.dto';
import type {
  Direccion,
  DireccionDatos,
} from './interfaces/direccion.interface';

interface DireccionId {
  id: number;
}

@Injectable()
export class DireccionesService {
  constructor(private readonly database: DatabaseService) {}

  async listar(usuario: AuthUser): Promise<Direccion[]> {
    const db = await this.database.api.connect();

    try {
      const resultado = await db.query<Direccion>(
        `
        SELECT
          id,
          usuario_id,
          alias,
          destinatario,
          telefono,
          departamento,
          ciudad,
          zona,
          direccion,
          referencia,
          predeterminada,
          activo,
          fecha_creacion,
          fecha_actualizacion
        FROM tincol.direccion_envio
        WHERE usuario_id = $1
          AND activo = true
        ORDER BY predeterminada DESC, id
        `,
        [usuario.sub],
      );

      return resultado.rows;
    } finally {
      db.release();
    }
  }

  async obtener(usuario: AuthUser, id: number): Promise<Direccion> {
    this.validarId(id);

    const db = await this.database.api.connect();

    try {
      return await this.buscarDireccion(db, usuario.sub, id);
    } finally {
      db.release();
    }
  }

  private async buscarDireccion(
    db: PoolClient,
    usuarioId: number,
    id: number,
    soloActivas = true,
  ): Promise<Direccion> {
    const resultado = await db.query<Direccion>(
      `
      SELECT
        id,
        usuario_id,
        alias,
        destinatario,
        telefono,
        departamento,
        ciudad,
        zona,
        direccion,
        referencia,
        predeterminada,
        activo,
        fecha_creacion,
        fecha_actualizacion
      FROM tincol.direccion_envio
      WHERE id = $1
        AND usuario_id = $2
        AND ($3::boolean = false OR activo = true)
      `,
      [id, usuarioId, soloActivas],
    );

    const direccion = resultado.rows[0];

    if (!direccion) {
      throw new NotFoundException('Direccion no encontrada');
    }

    return direccion;
  }

  async crear(usuario: AuthUser, dto: CrearDireccionDto): Promise<Direccion> {
    return this.transaccion(usuario, async (db) => {
      const datos: DireccionDatos = {
        alias: dto.alias?.trim() ?? null,
        destinatario: dto.destinatario.trim(),
        telefono: dto.telefono.trim(),
        ciudad: dto.ciudad,
        zona: dto.zona.trim(),
        direccion: dto.direccion.trim(),
        referencia: dto.referencia?.trim() ?? null,
      };

      const id = await this.guardarDireccion(db, usuario, null, datos, true);

      await this.asegurarPredeterminada(db, usuario);

      return this.buscarDireccion(db, usuario.sub, id);
    });
  }

  async actualizar(
    usuario: AuthUser,
    id: number,
    dto: ActualizarDireccionDto,
  ): Promise<Direccion> {
    this.validarId(id);

    if (Object.values(dto).every((valor: unknown) => valor === undefined)) {
      throw new BadRequestException('No se enviaron datos para actualizar');
    }

    return this.transaccion(usuario, async (db) => {
      const actual = await this.buscarDireccion(db, usuario.sub, id);

      const datos: DireccionDatos = {
        alias:
          dto.alias === undefined ? actual.alias : (dto.alias?.trim() ?? null),

        destinatario: dto.destinatario?.trim() ?? actual.destinatario,

        telefono: dto.telefono?.trim() ?? actual.telefono,

        ciudad: dto.ciudad ?? actual.ciudad,

        zona: dto.zona?.trim() ?? actual.zona,

        direccion: dto.direccion?.trim() ?? actual.direccion,

        referencia:
          dto.referencia === undefined
            ? actual.referencia
            : (dto.referencia?.trim() ?? null),
      };

      await this.guardarDireccion(db, usuario, id, datos, true);

      return this.buscarDireccion(db, usuario.sub, id);
    });
  }

  async establecerPredeterminada(
    usuario: AuthUser,
    id: number,
  ): Promise<Direccion> {
    this.validarId(id);

    return this.transaccion(usuario, async (db) => {
      await this.buscarDireccion(db, usuario.sub, id);

      await this.marcarPredeterminada(db, usuario, id);

      return this.buscarDireccion(db, usuario.sub, id);
    });
  }

  async desactivar(usuario: AuthUser, id: number): Promise<Direccion> {
    this.validarId(id);

    return this.transaccion(usuario, async (db) => {
      const actual = await this.buscarDireccion(db, usuario.sub, id);

      const datos: DireccionDatos = {
        alias: actual.alias,
        destinatario: actual.destinatario,
        telefono: actual.telefono,
        ciudad: actual.ciudad,
        zona: actual.zona,
        direccion: actual.direccion,
        referencia: actual.referencia,
      };

      await this.guardarDireccion(db, usuario, id, datos, false);

      if (actual.predeterminada) {
        await this.asegurarPredeterminada(db, usuario);
      }

      return this.buscarDireccion(db, usuario.sub, id, false);
    });
  }

  private async guardarDireccion(
    db: PoolClient,
    usuario: AuthUser,
    id: number | null,
    datos: DireccionDatos,
    activo: boolean,
  ): Promise<number> {
    const resultado = await db.query<DireccionId>(
      `
      SELECT tincol.api_direccion(
        $1::integer,
        $2::uuid,
        $3::integer,
        $4::jsonb,
        $5::boolean
      ) AS id
      `,
      [usuario.sub, usuario.sid, id, JSON.stringify(datos), activo],
    );

    const direccionId = resultado.rows[0]?.id;

    if (!direccionId) {
      throw new ConflictException('No se pudo guardar la direccion');
    }

    return direccionId;
  }

  private async marcarPredeterminada(
    db: PoolClient,
    usuario: AuthUser,
    id: number,
  ): Promise<void> {
    await db.query(
      `
      SELECT tincol.api_direccion_predeterminada(
        $1::integer,
        $2::uuid,
        $3::integer
      )
      `,
      [usuario.sub, usuario.sid, id],
    );
  }

  private async asegurarPredeterminada(
    db: PoolClient,
    usuario: AuthUser,
  ): Promise<void> {
    const resultado = await db.query<DireccionId>(
      `
      SELECT id
      FROM tincol.direccion_envio
      WHERE usuario_id = $1
        AND activo = true
      ORDER BY predeterminada DESC, id
      LIMIT 1
      `,
      [usuario.sub],
    );

    const id = resultado.rows[0]?.id;

    if (id !== undefined) {
      await this.marcarPredeterminada(db, usuario, id);
    }
  }

  private async transaccion<T>(
    usuario: AuthUser,
    operacion: (db: PoolClient) => Promise<T>,
  ): Promise<T> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Serializa las modificaciones de direcciones del mismo cliente.
      await db.query(
        `
        SELECT pg_advisory_xact_lock(
          5506,
          $1::integer
        )
        `,
        [usuario.sub],
      );

      const resultado = await operacion(db);

      await db.query('COMMIT');

      return resultado;
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      return this.procesarError(error);
    } finally {
      db.release();
    }
  }

  private validarId(id: number): void {
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
      throw new BadRequestException('ID de direccion invalido');
    }
  }

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    switch (codigo) {
      case '23514':
      case '23502':
      case '22001':
      case '22003':
      case '22P02':
        throw new BadRequestException('Datos de direccion invalidos');

      case '23505':
        throw new ConflictException('Conflicto al guardar la direccion');

      case 'P0002':
        throw new NotFoundException('Direccion no encontrada');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      default:
        throw error;
    }
  }
}
