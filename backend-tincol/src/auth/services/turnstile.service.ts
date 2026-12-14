import {
  Injectable,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

interface TurnstileResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
}

@Injectable()
export class TurnstileService {
  async verificar(token: string): Promise<void> {
    if (!token || token.length > 2048) {
      throw new ForbiddenException('CAPTCHA inválido');
    }

    const secret = process.env.TURNSTILE_SECRET_KEY;

    if (!secret) {
      throw new ServiceUnavailableException('Servicio CAPTCHA no configurado');
    }

    let resultado: TurnstileResponse;

    try {
      const respuesta = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            secret,
            response: token,
          }),
          signal: AbortSignal.timeout(10000),
        },
      );

      if (!respuesta.ok) {
        throw new Error('Error de comunicación');
      }

      resultado = (await respuesta.json()) as TurnstileResponse;
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo verificar el CAPTCHA. Intenta nuevamente.',
      );
    }

    if (resultado?.success !== true) {
      throw new ForbiddenException('CAPTCHA inválido o expirado');
    }

    const hostname = process.env.TURNSTILE_EXPECTED_HOSTNAME;

    if (hostname && resultado.hostname !== hostname) {
      throw new ForbiddenException('Origen CAPTCHA inválido');
    }
  }
}
