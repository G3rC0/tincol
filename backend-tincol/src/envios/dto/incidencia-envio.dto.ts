import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { TIPOS_INCIDENCIA } from '../interfaces/envio.interface';

import type {
  EstadoIncidencia,
  TipoIncidencia,
} from '../interfaces/envio.interface';

export class IncidenciaEnvioDto {
  @ApiProperty({
    description: 'Identificador de incidencia',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]{0,18}$/)
  incidencia_id?: string | null;

  @ApiProperty({ description: 'Tipo', required: true, enum: TIPOS_INCIDENCIA })
  @IsIn(TIPOS_INCIDENCIA)
  tipo!: TipoIncidencia;

  @ApiProperty({
    description: 'Estado',
    required: true,
    enum: ['pendiente', 'en_gestion', 'resuelta'],
  })
  @IsIn(['pendiente', 'en_gestion', 'resuelta'])
  estado!: EstadoIncidencia;

  @ApiProperty({
    description: 'Descripción del registro',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  descripcion!: string;

  @ApiProperty({ description: 'Fecha incidente', required: true })
  @IsISO8601({ strict: true })
  fecha_incidente!: string;

  @ApiProperty({
    description: 'Fecha reintento',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  fecha_reintento?: string | null;

  @ApiProperty({
    description: 'Evidencia url',
    required: false,
    nullable: true,
    type: String,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  evidencia_url?: string | null;

  @ApiProperty({
    description: 'Resolucion',
    required: false,
    nullable: true,
    type: String,
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  resolucion?: string | null;
}
