import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { argon2id, hash } from 'argon2';

import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';

import {
  generarToken,
  interpretarToken,
  obtenerClaveTokens,
} from '../common/security/token-seguro';

import type { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import type { SolicitarTokenDto } from './dto/solicitar-token.dto';
import type { ConfirmarTokenDto } from './dto/confirmar-token.dto';

import type {
  CuentaAutenticacion,
  CuentaRegistrada,
  MensajeCuenta,
  TipoToken,
} from './interfaces/cuenta.interface';

@Injectable()
export class CuentasService {
  constructor(private readonly database: DatabaseService) {}

  private codigoError(error: unknown): string | undefined {
    return typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : undefined;
  }

  private async crearHash(password: string): Promise<string> {
    return hash(password, {
      type: argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  private comprobarConfiguracion(): void {
    try {
      obtenerClaveTokens();
    } catch {
      throw new ServiceUnavailableException(
        'Servicio de cuentas temporalmente no disponible',
      );
    }
  }

  private async emitirToken(
    db: PoolClient,
    usuarioId: number,
    tipo: TipoToken,
  ): Promise<void> {
    const token = generarToken(usuarioId, tipo);

    await db.query(
      `
      SELECT tincol.auth_emitir_token(
        $1::integer,
        $2::uuid,
        $3::uuid,
        $4::text,
        $5::text,
        $6::bytea
      )
      `,
      [
        usuarioId,
        token.tokenId,
        token.notificacionId,
        tipo,
        token.hash,
        token.cifrado,
      ],
    );
  }

  async registrar(dto: RegistrarClienteDto): Promise<CuentaRegistrada> {
    this.comprobarConfiguracion();

    const passwordHash = await this.crearHash(dto.password);
    const db = await this.database.auth.connect();

    try {
      await db.query('BEGIN');

      const resultado = await db.query<{ id: number }>(
        `
        SELECT tincol.auth_registrar_cliente(
          $1::text,
          $2::text,
          $3::text
        ) AS id
        `,
        [dto.nombre, dto.email, passwordHash],
      );

      const id = resultado.rows[0]?.id;

      if (!id) {
        throw new InternalServerErrorException(
          'No se pudo registrar la cuenta',
        );
      }

      await this.emitirToken(db, id, 'VERIFICACION_EMAIL');

      await db.query('COMMIT');

      return {
        id,
        nombre: dto.nombre,
        email: dto.email,
        rol: 'cliente',
        email_verificado: false,
      };
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      switch (this.codigoError(error)) {
        case '23505':
          throw new ConflictException('El correo no esta disponible');

        case '23514':
        case '22001':
          throw new BadRequestException('Datos de registro invalidos');

        default:
          throw error;
      }
    } finally {
      db.release();
    }
  }

  private async solicitar(
    dto: SolicitarTokenDto,
    tipoSolicitud: 'verificacion' | 'recuperacion',
  ): Promise<MensajeCuenta> {
    this.comprobarConfiguracion();

    const respuesta: MensajeCuenta = {
      mensaje:
        'Si la cuenta es elegible, recibiras las instrucciones por correo electronico',
    };

    const db = await this.database.auth.connect();

    try {
      await db.query('BEGIN');

      const resultado = await db.query<CuentaAutenticacion>(
        `
          SELECT
            id,
            nombre,
            email,
            activo,
            rol,
            fecha_verificacion_email
          FROM tincol.auth_buscar_cuenta($1::text)
          `,
        [dto.email],
      );

      const cuenta = resultado.rows[0];

      if (!cuenta?.id || !cuenta.activo) {
        await db.query('COMMIT');
        return respuesta;
      }

      if (
        tipoSolicitud === 'verificacion' &&
        cuenta.fecha_verificacion_email !== null
      ) {
        await db.query('COMMIT');
        return respuesta;
      }

      const tipo: TipoToken = cuenta.fecha_verificacion_email
        ? 'RECUPERACION_PASSWORD'
        : 'VERIFICACION_EMAIL';

      await this.emitirToken(db, cuenta.id, tipo);

      await db.query('COMMIT');

      return respuesta;
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      const codigo = this.codigoError(error);

      if (codigo === '23514' || codigo === 'P0002') {
        return respuesta;
      }

      throw error;
    } finally {
      db.release();
    }
  }

  solicitarVerificacion(dto: SolicitarTokenDto): Promise<MensajeCuenta> {
    return this.solicitar(dto, 'verificacion');
  }

  solicitarRecuperacion(dto: SolicitarTokenDto): Promise<MensajeCuenta> {
    return this.solicitar(dto, 'recuperacion');
  }

  private async confirmar(
    dto: ConfirmarTokenDto,
    tipo: TipoToken,
  ): Promise<MensajeCuenta> {
    let token: ReturnType<typeof interpretarToken>;

    try {
      token = interpretarToken(dto.token);
    } catch {
      throw new BadRequestException('Token invalido o expirado');
    }

    const passwordHash = await this.crearHash(dto.password);
    const db = await this.database.auth.connect();

    try {
      await db.query('BEGIN');

      await db.query(
        `
        SELECT tincol.auth_consumir_token(
          $1::uuid,
          $2::text,
          $3::text,
          $4::text
        )
        `,
        [token.id, token.hash, tipo, passwordHash],
      );

      await db.query('COMMIT');

      return {
        mensaje:
          tipo === 'VERIFICACION_EMAIL'
            ? 'Correo verificado y contrasena establecida correctamente'
            : 'Contrasena actualizada correctamente',
      };
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      const codigo = this.codigoError(error);

      if (codigo === '23514' || codigo === 'P0002' || codigo === '28000') {
        throw new BadRequestException('Token invalido o expirado');
      }

      throw error;
    } finally {
      db.release();
    }
  }

  confirmarVerificacion(dto: ConfirmarTokenDto): Promise<MensajeCuenta> {
    return this.confirmar(dto, 'VERIFICACION_EMAIL');
  }

  confirmarRecuperacion(dto: ConfirmarTokenDto): Promise<MensajeCuenta> {
    return this.confirmar(dto, 'RECUPERACION_PASSWORD');
  }
}
