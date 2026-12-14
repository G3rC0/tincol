import {
  BadRequestException,
  Injectable,
  ForbiddenException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import sharp from 'sharp';

import type {
  ArchivoGuardado,
  TipoArchivo,
} from './interfaces/archivo.interface';

@Injectable()
export class ArchivosService {
  private readonly directorio = resolve(
    process.env.ARCHIVOS_DIR || './storage',
  );

  private readonly maximoBytes = 5 * 1024 * 1024;

  private readonly maximoPixeles = 12_000_000;

  private readonly patronNombre =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png(?![\s\S])/;

  private esPrivado(tipo: TipoArchivo): boolean {
    return tipo === 'comprobantes' || tipo === 'evidencias';
  }

  private carpeta(tipo: TipoArchivo, usuarioId?: number): string {
    if (!this.esPrivado(tipo)) {
      return join(this.directorio, tipo);
    }

    if (
      usuarioId === undefined ||
      !Number.isSafeInteger(usuarioId) ||
      usuarioId <= 0
    ) {
      throw new BadRequestException('Usuario invalido');
    }

    return join(this.directorio, tipo, String(usuarioId));
  }

  async guardar(
    tipo: TipoArchivo,
    archivo: Express.Multer.File | undefined,
    usuarioId: number,
  ): Promise<ArchivoGuardado> {
    if (!archivo?.buffer?.length) {
      throw new BadRequestException('Debes seleccionar un archivo');
    }

    if (archivo.buffer.length > this.maximoBytes) {
      throw new PayloadTooLargeException('El archivo supera el limite de 5 MB');
    }

    let contenido: Buffer;

    try {
      const imagen = sharp(archivo.buffer, {
        failOn: 'warning',
        limitInputPixels: this.maximoPixeles,
      });

      const metadata = await imagen.metadata();

      if (
        !metadata.format ||
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        (metadata.pages ?? 1) > 1
      ) {
        throw new UnsupportedMediaTypeException(
          'Solo se permiten imagenes JPEG, PNG y WebP estaticas',
        );
      }

      contenido = await imagen
        .rotate()
        .png({
          compressionLevel: 6,
        })
        .toBuffer();
    } catch (error: unknown) {
      if (error instanceof UnsupportedMediaTypeException) {
        throw error;
      }

      throw new UnsupportedMediaTypeException(
        'El archivo no contiene una imagen valida',
      );
    }

    if (contenido.length > 20 * 1024 * 1024) {
      throw new PayloadTooLargeException(
        'La imagen procesada supera el limite permitido',
      );
    }

    const nombre = `${randomUUID()}.png`;

    const directorio = this.carpeta(tipo, usuarioId);

    await mkdir(directorio, {
      recursive: true,
      mode: 0o700,
    });

    await writeFile(join(directorio, nombre), contenido, {
      flag: 'wx',
      mode: 0o600,
    });

    const url = this.esPrivado(tipo)
      ? `/archivos/${tipo}/${usuarioId}/${nombre}`
      : `/archivos/${tipo}/${nombre}`;

    return {
      nombre,
      url,
      tipo,
      mime: 'image/png',
      tamanio: contenido.length,
    };
  }

  async validarReferencia(
    tipo: 'productos' | 'qr' | 'comprobantes',
    url: string,
    usuarioId?: number,
  ): Promise<void> {
    const segmentos = url.split('/');
    const nombre = segmentos.at(-1);
    const privado = tipo === 'comprobantes';

    if (
      segmentos.length !== (privado ? 5 : 4) ||
      segmentos[0] !== '' ||
      segmentos[1] !== 'archivos' ||
      segmentos[2] !== tipo ||
      !nombre ||
      !this.patronNombre.test(nombre) ||
      nombre.length !== 40
    ) {
      throw new BadRequestException('Ruta de archivo invalida');
    }

    if (privado && segmentos[3] !== String(usuarioId)) {
      throw new ForbiddenException('El comprobante no pertenece al cliente');
    }

    try {
      await this.leer(tipo, nombre, usuarioId);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException('El archivo referenciado no existe');
      }

      throw error;
    }
  }

  async validarEvidencia(url: string, usuarioId: number): Promise<void> {
    const segmentos = url.split('/');
    const nombre = segmentos.at(-1);

    if (
      segmentos.length !== 5 ||
      segmentos[0] !== '' ||
      segmentos[1] !== 'archivos' ||
      segmentos[2] !== 'evidencias' ||
      !/^[1-9][0-9]*$/.test(segmentos[3]) ||
      !nombre ||
      nombre.length !== 40 ||
      !this.patronNombre.test(nombre)
    ) {
      throw new BadRequestException('Ruta de evidencia invalida');
    }

    if (segmentos[3] !== String(usuarioId)) {
      throw new ForbiddenException('La evidencia no pertenece al usuario');
    }

    try {
      await this.leer('evidencias', nombre, usuarioId);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw new BadRequestException('El archivo de evidencia no existe');
      }

      throw error;
    }
  }

  async leer(
    tipo: TipoArchivo,
    nombre: string,
    usuarioId?: number,
  ): Promise<Buffer> {
    if (!this.patronNombre.test(nombre)) {
      throw new NotFoundException('Archivo no encontrado');
    }

    const ruta = join(this.carpeta(tipo, usuarioId), nombre);

    try {
      return await readFile(ruta);
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Archivo no encontrado');
      }

      throw error;
    }
  }
}
