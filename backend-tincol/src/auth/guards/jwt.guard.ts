import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

import { DatabaseService } from '../../database/database.service';
import { AuthUser } from '../interfaces/auth-user.interface';

export interface AuthRequest extends Request {
  user: AuthUser;
}

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly database: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [tipo, token] = request.headers.authorization?.split(' ') ?? [];

    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token requerido');
    }

    let payload: AuthUser;

    try {
      payload = await this.jwt.verifyAsync<AuthUser>(token, {
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }

    const resultado = await this.database.api.query<{
      contexto: { rol: AuthUser['rol'] } | null;
    }>('SELECT tincol.auth_contexto($1, $2) AS contexto', [
      payload.sub,
      payload.sid,
    ]);

    const sesion = resultado.rows[0]?.contexto;

    if (!sesion) {
      throw new UnauthorizedException('Sesión inválida o revocada');
    }

    request.user = {
      sub: payload.sub,
      sid: payload.sid,
      rol: sesion.rol,
    };

    return true;
  }
}
