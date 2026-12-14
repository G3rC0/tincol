import { TurnstileService } from './services/turnstile.service';
import type { ClientInfo } from './utils/client-info';
import {
  Injectable,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, createHash } from 'node:crypto';
import * as argon2 from 'argon2';

import { DatabaseService } from '../database/database.service';
import { LoginDto } from './dto/login.dto';
import { AuthUser, RolUsuario } from './interfaces/auth-user.interface';

export interface Cuenta {
  id: number;
  nombre: string;
  email: string;
  password_hash: string;
  rol: RolUsuario;
  activo: boolean;
  intentos_fallidos: number;
  bloqueado_hasta: Date | null;
}
@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwt: JwtService,
    private readonly turnstile: TurnstileService,
  ) {}

  async login(dto: LoginDto, cliente: ClientInfo) {
    await this.turnstile.verificar(dto.captcha_token);

    const email = dto.email.trim().toLowerCase();

    const client = await this.database.auth.connect();

    let transaccionActiva = false;
    let descartarConexion = false;

    const confirmar = async () => {
      await client.query('COMMIT');
      transaccionActiva = false;
    };

    const errorBloqueo = (hasta: Date | string) => {
      const segundos = Math.max(
        1,
        Math.ceil((new Date(hasta).getTime() - Date.now()) / 1000),
      );

      return new HttpException(
        {
          statusCode: 429,
          message:
            'Cuenta bloqueada temporalmente. Intenta nuevamente en ' +
            segundos +
            ' segundos.',
          codigo: 'CUENTA_BLOQUEADA',
          bloqueado_hasta: hasta,
          retry_after: segundos,
          intentos_restantes: 0,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    };

    try {
      await client.query('BEGIN');
      transaccionActiva = true;

      const resultado = await client.query<Cuenta>(
        `SELECT *
         FROM tincol.auth_preparar_login($1)
         WHERE id IS NOT NULL`,
        [email],
      );

      const usuario = resultado.rows[0];

      if (!usuario || !usuario.activo) {
        await confirmar();

        throw new UnauthorizedException('Credenciales incorrectas');
      }

      if (usuario.bloqueado_hasta !== null) {
        await confirmar();

        throw errorBloqueo(usuario.bloqueado_hasta);
      }

      const passwordValida = await argon2.verify(
        usuario.password_hash,
        dto.password,
      );

      if (!passwordValida) {
        const consulta = await client.query<{
          resultado: {
            intentos_fallidos: number;
            intentos_restantes: number;
            bloqueado: boolean;
            bloqueado_hasta: string | null;
          };
        }>(
          `SELECT tincol.auth_registrar_fallo_login($1)
           AS resultado`,
          [usuario.id],
        );

        const fallo = consulta.rows[0].resultado;

        await confirmar();

        if (fallo.bloqueado && fallo.bloqueado_hasta) {
          throw errorBloqueo(fallo.bloqueado_hasta);
        }

        const restantes = fallo.intentos_restantes;

        throw new UnauthorizedException({
          statusCode: 401,
          message: 'Credenciales incorrectas. Intentos restantes: ' + restantes,
          codigo: 'CREDENCIALES_INCORRECTAS',
          intentos_restantes: restantes,
        });
      }

      await client.query('SELECT tincol.auth_reiniciar_intentos_login($1)', [
        usuario.id,
      ]);

      const refreshSecret = randomBytes(32).toString('hex');

      const refreshHash = createHash('sha256')
        .update(refreshSecret)
        .digest('hex');

      const sesion = await client.query<{ sid: string }>(
        `SELECT tincol.auth_crear_sesion($1, $2, $3) AS sid`,
        [usuario.id, usuario.password_hash, refreshHash],
      );

      const payload: AuthUser = {
        sub: usuario.id,
        sid: sesion.rows[0].sid,
        rol: usuario.rol,
      };

      const accessToken = await this.jwt.signAsync(payload);

      await client.query(
        `SELECT tincol.auth_registrar_ingreso(
          $1, $2, $3::inet, $4, $5
        )`,
        [
          usuario.id,
          payload.sid,
          cliente.ip,
          cliente.navegador,
          cliente.userAgent,
        ],
      );

      await confirmar();

      return {
        access_token: accessToken,
        refresh_token: `${usuario.id}.${payload.sid}.${refreshSecret}`,
        expires_in: 900,
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          email: usuario.email,
          rol: usuario.rol,
        },
      };
    } catch (error) {
      if (transaccionActiva) {
        try {
          await client.query('ROLLBACK');
        } catch {
          descartarConexion = true;
        }
      }

      throw error;
    } finally {
      client.release(descartarConexion);
    }
  }

  async refresh(token: string) {
    const partes = /^(\d+)\.([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(token);

    if (!partes) {
      throw new UnauthorizedException('Refresh token inválido');
    }

    const sub = Number(partes[1]);
    const sid = partes[2];
    const secreto = partes[3];

    if (
      !Number.isInteger(sub) ||
      sub < 1 ||
      sub > 2147483647 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        sid,
      )
    ) {
      throw new UnauthorizedException('Refresh token inválido');
    }

    const nuevo = randomBytes(32).toString('hex');

    const actualHash = createHash('sha256').update(secreto).digest('hex');

    const nuevoHash = createHash('sha256').update(nuevo).digest('hex');

    const resultado = await this.database.auth.query<{ rotado: boolean }>(
      'SELECT tincol.auth_rotar_sesion($1, $2, $3, $4) AS rotado',
      [sub, sid, actualHash, nuevoHash],
    );

    if (!resultado.rows[0]?.rotado) {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    const consulta = await this.database.auth.query<{
      contexto: { rol: AuthUser['rol'] } | null;
    }>('SELECT tincol.auth_contexto($1, $2) AS contexto', [sub, sid]);

    const contexto = consulta.rows[0]?.contexto;

    if (!contexto) {
      throw new UnauthorizedException('Sesión inválida o revocada');
    }

    const payload: AuthUser = {
      sub,
      sid,
      rol: contexto.rol,
    };

    return {
      access_token: await this.jwt.signAsync(payload),
      refresh_token: `${sub}.${sid}.${nuevo}`,
      expires_in: 900,
    };
  }

  async me(usuario: AuthUser) {
    const resultado = await this.database.api.query<
      Omit<Cuenta, 'password_hash'>
    >(
      `SELECT id, nombre, email, rol, activo
       FROM tincol.usuario
       WHERE id = $1 AND activo = true`,
      [usuario.sub],
    );

    if (!resultado.rows[0]) {
      throw new UnauthorizedException('Usuario no disponible');
    }

    return resultado.rows[0];
  }

  async logout(usuario: AuthUser, cliente: ClientInfo) {
    const resultado = await this.database.auth.query<{
      cerrada: boolean;
    }>(
      `SELECT tincol.auth_cerrar_sesion_auditada(
        $1, $2, $3::inet, $4, $5
      ) AS cerrada`,
      [
        usuario.sub,
        usuario.sid,
        cliente.ip,
        cliente.navegador,
        cliente.userAgent,
      ],
    );

    if (!resultado.rows[0]?.cerrada) {
      throw new UnauthorizedException('La sesion ya no se encuentra activa');
    }

    return {
      mensaje: 'Sesión cerrada correctamente',
    };
  }
}
