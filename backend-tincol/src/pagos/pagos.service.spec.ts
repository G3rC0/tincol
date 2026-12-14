import { BadRequestException, ForbiddenException } from '@nestjs/common';

import type { DatabaseService } from '../database/database.service';
import type { ArchivosService } from '../archivos/archivos.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import { PagosService } from './pagos.service';

jest.mock('../database/database.service', () => ({
  DatabaseService: jest.fn(),
}));

describe('A.3 - Integracion de pagos', () => {
  const usuario: AuthUser = {
    sub: 15,
    sid: 'sesion',
    rol: 'cliente',
  };

  const dto = {
    monto_declarado: 100,
    comprobante_url:
      '/archivos/comprobantes/15/550e8400-e29b-41d4-a716-446655440000.png',
  };

  const pago = {
    id: 1,
    estado: 'en_revision',
  };

  const query = jest.fn<Promise<{ rows: object[] }>, [string, unknown[]?]>();

  const release = jest.fn();

  const validarReferencia = jest.fn<Promise<void>, [string, string, number]>();

  let servicio: PagosService;

  beforeEach(() => {
    jest.clearAllMocks();

    query.mockResolvedValue({
      rows: [pago],
    });

    validarReferencia.mockResolvedValue(undefined);

    const database = {
      api: {
        connect: () => Promise.resolve({ query, release }),
      },
    } as unknown as DatabaseService;

    const archivos = {
      validarReferencia,
    } as unknown as ArchivosService;

    servicio = new PagosService(database, archivos);
  });

  it('valida comprobante y conserva la funcion SQL', async () => {
    await expect(servicio.presentar(usuario, 1, dto)).resolves.toEqual(pago);

    expect(validarReferencia).toHaveBeenCalledWith(
      'comprobantes',
      dto.comprobante_url,
      15,
    );

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('tincol.api_presentar_pago'),
      [15, 'sesion', 1, 100, dto.comprobante_url, null],
    );

    expect(query).toHaveBeenCalledWith('COMMIT');

    expect(release).toHaveBeenCalled();
  });

  it.each([new BadRequestException(), new ForbiddenException()])(
    'revierte cuando la referencia no es valida',
    async (error) => {
      validarReferencia.mockRejectedValue(error);

      await expect(servicio.presentar(usuario, 1, dto)).rejects.toBe(error);

      expect(query).not.toHaveBeenCalledWith(
        expect.stringContaining('tincol.api_presentar_pago'),
        expect.anything(),
      );

      expect(query).toHaveBeenCalledWith('ROLLBACK');

      expect(release).toHaveBeenCalled();
    },
  );
});
