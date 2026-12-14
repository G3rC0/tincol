import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { TIPOS_INCIDENCIA_PAGO } from '../interfaces/incidencia.interface';

import type { TipoIncidenciaPago } from '../interfaces/incidencia.interface';

export class IncidenciaVinculadaDto {
  @ApiProperty({
    description: 'Identificador de pago',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pago_id!: number;

  @ApiProperty({
    description: 'Tipo',
    required: true,
    enum: TIPOS_INCIDENCIA_PAGO.filter((tipo) => tipo !== 'PAGO_DUPLICADO'),
  })
  @IsIn(TIPOS_INCIDENCIA_PAGO.filter((tipo) => tipo !== 'PAGO_DUPLICADO'))
  tipo!: TipoIncidenciaPago;

  @ApiProperty({
    description: 'Descripción del registro',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  descripcion!: string;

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
}
