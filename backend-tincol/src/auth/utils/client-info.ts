import type { Request } from 'express';
import { isIP } from 'node:net';

export interface ClientInfo {
  ip: string;
  navegador: string;
  userAgent: string;
}

export function identificarNavegador(userAgent: string): string {
  if (/Edg(?:A|iOS)?\//i.test(userAgent)) {
    return 'Microsoft Edge';
  }

  if (/OPR\/|Opera|OPiOS\//i.test(userAgent)) {
    return 'Opera';
  }

  if (/SamsungBrowser\//i.test(userAgent)) {
    return 'Samsung Internet';
  }

  if (/Firefox\/|FxiOS\//i.test(userAgent)) {
    return 'Mozilla Firefox';
  }

  if (/Chrome\/|CriOS\//i.test(userAgent)) {
    return 'Google Chrome';
  }

  if (/Safari\//i.test(userAgent)) {
    return 'Safari';
  }

  if (/curl\//i.test(userAgent)) {
    return 'cURL';
  }

  if (/PostmanRuntime/i.test(userAgent)) {
    return 'Postman';
  }

  return 'Desconocido';
}

export function obtenerClientInfo(request: Request): ClientInfo {
  const direccion = request.ip ?? request.socket.remoteAddress ?? '';

  const normalizada = direccion.replace(/^::ffff:/i, '');

  const ip = isIP(normalizada)
    ? normalizada
    : isIP(direccion)
      ? direccion
      : '0.0.0.0';

  const userAgent = (request.get('user-agent') ?? '')
    .split('')
    .map((caracter) => {
      const codigo = caracter.charCodeAt(0);
      return codigo <= 31 || codigo === 127 ? ' ' : caracter;
    })
    .join('')
    .slice(0, 1024);

  return {
    ip,
    navegador: identificarNavegador(userAgent),
    userAgent,
  };
}
