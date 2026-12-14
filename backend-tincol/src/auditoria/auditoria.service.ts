import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { ConsultarAccesosDto } from './dto/consultar-accesos.dto';

export interface RegistroAcceso {
  id: number;
  usuario_id: number;
  usuario: string;
  rol: string;
  evento: 'INGRESO' | 'SALIDA';
  ip: string;
  navegador: string;
  fecha_hora: string;
}

export interface ResultadoAuditoria {
  registros: RegistroAcceso[];
  total: number;
  pagina: number;
  limite: number;
  total_paginas: number;
}

@Injectable()
export class AuditoriaService {
  constructor(private readonly database: DatabaseService) {}

  async listarAccesos(
    usuario: AuthUser,
    filtros: ConsultarAccesosDto,
  ): Promise<ResultadoAuditoria> {
    if (usuario.rol !== 'admin') {
      throw new ForbiddenException(
        'No tienes permisos para consultar la auditoría',
      );
    }

    if (
      filtros.desde &&
      filtros.hasta &&
      Date.parse(filtros.desde) >= Date.parse(filtros.hasta)
    ) {
      throw new BadRequestException('El rango de fechas es inválido');
    }

    try {
      const resultado = await this.database.auth.query<{
        resultado: ResultadoAuditoria;
      }>(
        `SELECT tincol.auth_listar_accesos(
            $1::integer,
            $2::uuid,
            $3::integer,
            $4::text,
            $5::timestamptz,
            $6::timestamptz,
            $7::integer,
            $8::integer
          ) AS resultado`,
        [
          usuario.sub,
          usuario.sid,
          filtros.usuario_id ?? null,
          filtros.evento ?? null,
          filtros.desde ?? null,
          filtros.hasta ?? null,
          filtros.pagina,
          filtros.limite,
        ],
      );

      return resultado.rows[0].resultado;
    } catch (error: unknown) {
      if (typeof error === 'object' && error !== null && 'code' in error) {
        if (error.code === '42501') {
          throw new ForbiddenException('Acceso no autorizado');
        }

        if (error.code === '22023') {
          throw new BadRequestException('Filtros de auditoría inválidos');
        }
      }

      throw error;
    }
  }
}
