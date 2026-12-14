import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { ArchivosService } from './archivos.service';

const nombre = '550e8400-e29b-41d4-a716-446655440000.png';
const ruta = '/archivos/comprobantes/15/' + nombre;

describe('A.3 - Referencias de archivos', () => {
  let servicio: ArchivosService;

  let leerSpy: jest.SpyInstance<
    Promise<Buffer>,
    Parameters<ArchivosService['leer']>
  >;

  beforeEach(() => {
    servicio = new ArchivosService();

    leerSpy = jest
      .spyOn(servicio, 'leer')
      .mockResolvedValue(Buffer.from('png'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // COMPROBANTES DE PAGO

  it('acepta comprobante propio existente', async () => {
    await expect(
      servicio.validarReferencia('comprobantes', ruta, 15),
    ).resolves.toBeUndefined();

    expect(leerSpy).toHaveBeenCalledWith('comprobantes', nombre, 15);
  });

  it('rechaza comprobante ajeno antes de leer', async () => {
    await expect(
      servicio.validarReferencia('comprobantes', ruta, 16),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(leerSpy).not.toHaveBeenCalled();
  });

  it('rechaza archivo inexistente', async () => {
    leerSpy.mockRejectedValue(new NotFoundException());

    await expect(
      servicio.validarReferencia('comprobantes', ruta, 15),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // IMAGENES QR

  it.each([
    'https://example.com/archivos/qr/' + nombre,
    '/archivos/productos/' + nombre,
    '/archivos/qr/../' + nombre,
    '/archivos/qr/' + nombre + '?x=1',
    '/archivos/qr/' + nombre + '\n',
  ])('rechaza ruta QR invalida: %s', async (url) => {
    await expect(servicio.validarReferencia('qr', url)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(leerSpy).not.toHaveBeenCalled();
  });

  it('acepta QR existente', async () => {
    await expect(
      servicio.validarReferencia('qr', '/archivos/qr/' + nombre),
    ).resolves.toBeUndefined();
  });

  // IMAGENES DE PRODUCTOS - REGRESION A.2

  it('acepta imagen de producto existente', async () => {
    await expect(
      servicio.validarReferencia('productos', '/archivos/productos/' + nombre),
    ).resolves.toBeUndefined();

    expect(leerSpy).toHaveBeenCalledWith('productos', nombre, undefined);
  });

  it('rechaza imagen de producto inexistente', async () => {
    leerSpy.mockRejectedValue(new NotFoundException());

    await expect(
      servicio.validarReferencia('productos', '/archivos/productos/' + nombre),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza un QR como imagen de producto', async () => {
    await expect(
      servicio.validarReferencia('productos', '/archivos/qr/' + nombre),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(leerSpy).not.toHaveBeenCalled();
  });

  // ERRORES DE ALMACENAMIENTO

  it('propaga errores inesperados de almacenamiento', async () => {
    const error = new Error('EACCES');

    leerSpy.mockRejectedValue(error);

    await expect(
      servicio.validarReferencia('comprobantes', ruta, 15),
    ).rejects.toBe(error);
  });
});
