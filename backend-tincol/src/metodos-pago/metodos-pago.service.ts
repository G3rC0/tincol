import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { ArchivosService } from '../archivos/archivos.service';

import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { CrearMetodoPagoDto } from './dto/crear-metodo-pago.dto';
import { EstadoMetodoPagoDto } from './dto/estado-metodo-pago.dto';

import type { MetodoPago } from './interfaces/metodo-pago.interface';

interface MetodoId {
  id: number;
}

@Injectable()
export class MetodosPagoService {
  constructor(
    private readonly database: DatabaseService,
    private readonly archivos: ArchivosService,
  ) {}

  async listar(): Promise<MetodoPago[]> {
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
      ORDER BY tipo, activo DESC, id DESC
      `,
    );

    return resultado.rows;
  }

  async obtener(id: number): Promise<MetodoPago> {
    const db = await this.database.api.connect();

    try {
      return await this.buscar(db, id);
    } finally {
      db.release();
    }
  }

  private async buscar(db: PoolClient, id: number): Promise<MetodoPago> {
    const resultado = await db.query<MetodoPago>(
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
      WHERE id = $1
      `,
      [id],
    );

    const metodo = resultado.rows[0];

    if (!metodo) {
      throw new NotFoundException('Metodo de pago no encontrado');
    }

    return metodo;
  }

  private async validarMetodo(dto: CrearMetodoPagoDto): Promise<void> {
    if (dto.tipo === 'QR') {
      if (!dto.imagen_qr) {
        throw new BadRequestException('La imagen QR es obligatoria');
      }

      await this.archivos.validarReferencia('qr', dto.imagen_qr);
    }

    if (dto.tipo === 'TRANSFERENCIA') {
      if (!dto.banco || !dto.numero_cuenta) {
        throw new BadRequestException(
          'El banco y el numero de cuenta son obligatorios',
        );
      }

      if (dto.imagen_qr) {
        throw new BadRequestException(
          'Una transferencia no debe incluir una imagen QR',
        );
      }
    }
  }

  async crear(usuario: AuthUser, dto: CrearMetodoPagoDto): Promise<MetodoPago> {
    await this.validarMetodo(dto);

    return this.transaccion(async (db) => {
      const resultado = await db.query<MetodoId>(
        `
        SELECT tincol.api_metodo_pago(
          $1::integer,
          $2::uuid,
          $3::text,
          $4::text,
          $5::text,
          $6::text,
          $7::text,
          $8::text,
          $9::text,
          $10::boolean
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.tipo,
          dto.nombre.trim(),
          dto.banco?.trim() ?? null,
          dto.titular.trim(),
          dto.numero_cuenta?.trim() ?? null,
          dto.imagen_qr ?? null,
          dto.instrucciones?.trim() ?? null,
          dto.activo,
        ],
      );

      return this.buscar(db, resultado.rows[0].id);
    });
  }

  async cambiarEstado(
    usuario: AuthUser,
    id: number,
    dto: EstadoMetodoPagoDto,
  ): Promise<MetodoPago> {
    return this.transaccion(async (db) => {
      const metodo = await this.buscar(db, id);

      if (dto.activo && metodo.tipo === 'QR') {
        if (!metodo.imagen_qr) {
          throw new BadRequestException('La imagen QR es obligatoria');
        }

        await this.archivos.validarReferencia('qr', metodo.imagen_qr);
      }

      await db.query(
        `
        SELECT tincol.api_activar_metodo(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::boolean
        )
        `,
        [usuario.sub, usuario.sid, id, dto.activo],
      );

      return this.buscar(db, id);
    });
  }

  private async transaccion<T>(
    operacion: (db: PoolClient) => Promise<T>,
  ): Promise<T> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN');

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

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    switch (codigo) {
      case '23514':
      case '22001':
      case '23502':
        throw new BadRequestException('Datos del metodo de pago invalidos');

      case '23505':
        throw new ConflictException(
          'Conflicto con un metodo de pago existente',
        );

      case 'P0002':
        throw new NotFoundException('Metodo de pago no encontrado');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      default:
        throw error;
    }
  }
}
