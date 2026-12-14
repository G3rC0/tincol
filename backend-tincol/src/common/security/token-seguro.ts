import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

import type { TipoToken } from '../../cuentas/interfaces/cuenta.interface';

interface ContextoToken {
  usuarioId: number;
  tokenId: string;
  notificacionId: string;
  tipo: TipoToken;
}

interface TokenGenerado {
  tokenId: string;
  notificacionId: string;
  hash: string;
  cifrado: Buffer;
}

export function obtenerClaveTokens(): Buffer {
  const valor = process.env.TOKEN_ENCRYPTION_KEY;

  if (!valor || !/^[a-fA-F0-9]{64}$/.test(valor)) {
    throw new Error('TOKEN_ENCRYPTION_KEY invalida');
  }

  return Buffer.from(valor, 'hex');
}

function contextoAutenticado(contexto: ContextoToken): Buffer {
  return Buffer.from(
    JSON.stringify([
      1,
      contexto.usuarioId,
      contexto.tokenId,
      contexto.notificacionId,
      contexto.tipo,
    ]),
    'utf8',
  );
}

function hashSecreto(secreto: string): string {
  return createHash('sha256').update(secreto, 'utf8').digest('hex');
}

export function generarToken(
  usuarioId: number,
  tipo: TipoToken,
): TokenGenerado {
  const tokenId = randomUUID();
  const notificacionId = randomUUID();
  const secreto = randomBytes(32).toString('base64url');

  const contexto: ContextoToken = {
    usuarioId,
    tokenId,
    notificacionId,
    tipo,
  };

  const nonce = randomBytes(12);

  const cifrador = createCipheriv('aes-256-gcm', obtenerClaveTokens(), nonce);

  cifrador.setAAD(contextoAutenticado(contexto));

  const contenido = Buffer.concat([
    cifrador.update(secreto, 'utf8'),
    cifrador.final(),
  ]);

  const cifrado = Buffer.concat([
    Buffer.from([1]),
    nonce,
    cifrador.getAuthTag(),
    contenido,
  ]);

  return {
    tokenId,
    notificacionId,
    hash: hashSecreto(secreto),
    cifrado,
  };
}

export function descifrarToken(
  cifrado: Buffer,
  contexto: ContextoToken,
): string {
  if (cifrado.length !== 72 || cifrado[0] !== 1) {
    throw new Error('Formato de token invalido');
  }

  const nonce = cifrado.subarray(1, 13);
  const tag = cifrado.subarray(13, 29);
  const contenido = cifrado.subarray(29);

  const descifrador = createDecipheriv(
    'aes-256-gcm',
    obtenerClaveTokens(),
    nonce,
  );

  descifrador.setAAD(contextoAutenticado(contexto));
  descifrador.setAuthTag(tag);

  const secreto = Buffer.concat([
    descifrador.update(contenido),
    descifrador.final(),
  ]).toString('utf8');

  if (!/^[A-Za-z0-9_-]{43}$/.test(secreto)) {
    throw new Error('Secreto de token invalido');
  }

  return `${contexto.tokenId}.${secreto}`;
}

export function interpretarToken(token: string): {
  id: string;
  hash: string;
} {
  const separador = token.indexOf('.');
  const id = token.slice(0, separador);
  const secreto = token.slice(separador + 1);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      id,
    ) ||
    !/^[A-Za-z0-9_-]{43}$/.test(secreto)
  ) {
    throw new Error('Token invalido');
  }

  return {
    id,
    hash: hashSecreto(secreto),
  };
}
