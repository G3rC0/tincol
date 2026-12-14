import { BadRequestException } from '@nestjs/common';

import type { DatabaseService } from '../database/database.service';
import type { ArchivosService } from '../archivos/archivos.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import type { CrearMetodoPagoDto } from './dto/crear-metodo-pago.dto';

import { MetodosPagoService } from './metodos-pago.service';

jest.mock('../database/database.service', () => ({
  DatabaseService: jest.fn(),
}));

describe('A.3 - Metodos de pago', () => {
  const usuario: AuthUser = {
    sub: 1,
    sid: 'sesion',
    rol: 'admin',
  };

  const qr = '/archivos/qr/550e8400-e29b-41d4-a716-446655440000.png';

  const dto: CrearMetodoPagoDto = {
    tipo: 'QR',
    nombre: 'QR',
    titular: 'Tincol',
    imagen_qr: qr,
    activo: true,
  };

  const metodo = {
    ...dto,
    id: 1,
  };

  const query = jest.fn<Promise<{ rows: object[] }>, [string, unknown[]?]>();

  const validarReferencia = jest.fn<Promise<void>, [string, string]>();

  let servicio: MetodosPagoService;

  beforeEach(() => {
    jest.clearAllMocks();

    query.mockResolvedValue({
      rows: [metodo],
    });

    validarReferencia.mockResolvedValue(undefined);

    const database = {
      api: {
        connect: () =>
          Promise.resolve({
            query,
            release: jest.fn(),
          }),
      },
    } as unknown as DatabaseService;

    const archivos = {
      validarReferencia,
    } as unknown as ArchivosService;

    servicio = new MetodosPagoService(database, archivos);
  });

  it('crea QR existente', async () => {
    await expect(servicio.crear(usuario, dto)).resolves.toEqual(metodo);

    expect(validarReferencia).toHaveBeenCalledWith('qr', qr);
  });

  it('rechaza QR inexistente antes de escribir', async () => {
    validarReferencia.mockRejectedValue(new BadRequestException());

    await expect(servicio.crear(usuario, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(query).not.toHaveBeenCalled();
  });

  it('valida QR al activar', async () => {
    await servicio.cambiarEstado(usuario, 1, {
      activo: true,
    });

    expect(validarReferencia).toHaveBeenCalledWith('qr', qr);

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('tincol.api_activar_metodo'),
      [1, 'sesion', 1, true],
    );
  });

  it('no activa QR inexistente', async () => {
    validarReferencia.mockRejectedValue(new BadRequestException());

    await expect(
      servicio.cambiarEstado(usuario, 1, {
        activo: true,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('permite desactivar QR aunque el archivo no exista', async () => {
    await servicio.cambiarEstado(usuario, 1, {
      activo: false,
    });

    expect(validarReferencia).not.toHaveBeenCalled();
  });

  it('acepta transferencia sin QR', async () => {
    await servicio.crear(usuario, {
      ...dto,
      tipo: 'TRANSFERENCIA',
      imagen_qr: null,
      banco: 'Banco',
      numero_cuenta: '123',
    });

    expect(validarReferencia).not.toHaveBeenCalled();
  });

  it('rechaza transferencia con QR', async () => {
    await expect(
      servicio.crear(usuario, {
        ...dto,
        tipo: 'TRANSFERENCIA',
        banco: 'Banco',
        numero_cuenta: '123',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(query).not.toHaveBeenCalled();
  });
});
