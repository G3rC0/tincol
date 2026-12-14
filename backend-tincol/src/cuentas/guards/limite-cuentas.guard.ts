import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

import type { Request } from 'express';

interface RegistroLimite {
  solicitudes: number;
  expira: number;
}

@Injectable()
export class LimiteCuentasGuard implements CanActivate {
  private readonly registros = new Map<string, RegistroLimite>();

  private readonly ventana = 60_000;
  private readonly maxSolicitudes = 10;
  private readonly maxRegistros = 10_000;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    const ip = request.ip ?? request.socket.remoteAddress ?? 'desconocida';
    const ahora = Date.now();

    const registro = this.registros.get(ip);

    if (registro && registro.expira > ahora) {
      if (registro.solicitudes >= this.maxSolicitudes) {
        throw new HttpException(
          'Demasiadas solicitudes. Intenta nuevamente mas tarde',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      registro.solicitudes += 1;
      return true;
    }

    if (this.registros.size >= this.maxRegistros) {
      for (const [clave, valor] of this.registros) {
        if (valor.expira <= ahora) {
          this.registros.delete(clave);
        }
      }

      if (this.registros.size >= this.maxRegistros) {
        throw new HttpException(
          'Demasiadas solicitudes',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    this.registros.set(ip, {
      solicitudes: 1,
      expira: ahora + this.ventana,
    });

    return true;
  }
}
