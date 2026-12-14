import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { CrearPersonalDto } from './dto/crear-personal.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';

export interface UsuarioPublico {
  id: number;
  nombre: string;
  email: string;
  rol: 'admin' | 'vendedor' | 'cliente';
  activo: boolean;
  fecha_registro: Date;
  fecha_actualizacion: Date;
}

@Injectable()
export class UsuariosService {
  constructor(private readonly database: DatabaseService) {}

  async listar(): Promise<UsuarioPublico[]> {
    const resultado = await this.database.api.query<UsuarioPublico>(
      `SELECT
        id,
        nombre,
        email,
        rol,
        activo,
        fecha_registro,
        fecha_actualizacion
      FROM tincol.usuario
      ORDER BY id`,
    );

    return resultado.rows;
  }

  async obtener(id: number): Promise<UsuarioPublico> {
    const resultado = await this.database.api.query<UsuarioPublico>(
      `SELECT
        id,
        nombre,
        email,
        rol,
        activo,
        fecha_registro,
        fecha_actualizacion
      FROM tincol.usuario
      WHERE id = $1`,
      [id],
    );

    if (!resultado.rows[0]) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return resultado.rows[0];
  }

  async crearPersonal(actor: AuthUser, dto: CrearPersonalDto) {
    const nombre = dto.nombre.trim();
    const email = dto.email.trim().toLowerCase();

    if (nombre.length < 2) {
      throw new BadRequestException('Nombre inválido');
    }

    const hash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    try {
      const resultado = await this.database.api.query<{ id: number }>(
        `SELECT tincol.api_crear_personal(
          $1, $2, $3, $4, $5, $6
        ) AS id`,
        [actor.sub, actor.sid, nombre, email, hash, dto.rol],
      );

      return await this.obtener(resultado.rows[0].id);
    } catch (error: unknown) {
      this.procesarError(error);
    }
  }

  async actualizar(actor: AuthUser, id: number, dto: ActualizarUsuarioDto) {
    if (actor.sub === id) {
      throw new BadRequestException(
        'No puedes modificar tus propios privilegios',
      );
    }

    try {
      await this.database.api.query(
        `SELECT tincol.api_administrar_usuario(
          $1, $2, $3, $4, $5
        )`,
        [actor.sub, actor.sid, id, dto.rol, dto.activo],
      );

      return await this.obtener(id);
    } catch (error: unknown) {
      this.procesarError(error);
    }
  }

  private procesarError(error: unknown): never {
    const codigo = (error as { code?: string })?.code;

    switch (codigo) {
      case '23505':
        throw new ConflictException('El correo ya está registrado');

      case '23514':
        throw new BadRequestException(
          'La operación incumple una regla de negocio',
        );

      case 'P0002':
        throw new NotFoundException('Usuario no encontrado');

      default:
        throw error;
    }
  }
}
