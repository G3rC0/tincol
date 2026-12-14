import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { IdentidadBancariaDto } from '../../common/dto/identidad-bancaria.dto';

import { TIPOS_INCIDENCIA_PAGO } from '../interfaces/incidencia.interface';

import type { TipoIncidenciaPago } from '../interfaces/incidencia.interface';

export class RegistrarIncidenciaDto {
  @ApiProperty({
    description: 'Identificador de pedido',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pedido_id!: number;

  @ApiProperty({
    description: 'Identificador de metodo pago',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  metodo_pago_id!: number;

  @ApiProperty({
    description: 'Tipo',
    required: true,
    enum: TIPOS_INCIDENCIA_PAGO,
  })
  @IsIn(TIPOS_INCIDENCIA_PAGO)
  tipo!: TipoIncidenciaPago;

  @ApiProperty({
    description: 'Monto recibido',
    required: true,
    minimum: 0,
    maximum: 9999999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  monto_recibido!: number;

  @ApiProperty({ description: 'Identidad bancaria', required: false })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => IdentidadBancariaDto)
  identidad_bancaria?: IdentidadBancariaDto;

  @ApiProperty({
    description: 'Fecha transaccion',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  fecha_transaccion?: string | null;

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
    description: 'Descripción del registro',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  descripcion!: string;
}
