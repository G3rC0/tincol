import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

export function procesarErrorPostgres(error: unknown): never {
  const codigo =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : undefined;

  switch (codigo) {
    case '23514':
    case '23503':
    case '22001':
    case '22003':
    case '22007':
    case '22008':
    case '22P02':
    case 'P0001':
      throw new BadRequestException(
        'Datos invalidos o la operacion no esta permitida',
      );

    case '23505':
    case '40001':
    case '40P01':
      throw new ConflictException(
        'La operacion presenta un conflicto con otro registro',
      );

    case 'P0002':
      throw new NotFoundException('Registro no encontrado');

    case '42501':
      throw new ForbiddenException('Operacion no autorizada');

    case '28000':
      throw new UnauthorizedException('Sesion no valida');

    default:
      throw error;
  }
}
