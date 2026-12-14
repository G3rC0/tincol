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
import { Type } from 'class-transformer';

export class FiltroReporteDto {
  @ApiProperty({
    description: 'Periodo',
    required: false,
    enum: ['hoy', 'semana', '7d', '30d', 'mes', 'anio', 'rango'],
  })
  @IsOptional()
  @IsIn(['hoy', 'semana', '7d', '30d', 'mes', 'anio', 'rango'])
  periodo?: string;

  @ApiProperty({ description: 'Desde', required: false })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  desde?: string;

  @ApiProperty({ description: 'Hasta', required: false })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  hasta?: string;

  @ApiProperty({ description: 'Estado', required: false, maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  estado?: string;

  @ApiProperty({
    description: 'Identificador de categoria',
    required: false,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  categoria_id?: number;

  @ApiProperty({
    description: 'Identificador de variante',
    required: false,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  variante_id?: number;

  @ApiProperty({
    description: 'Identificador de metodo pago',
    required: false,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  metodo_pago_id?: number;

  @ApiProperty({
    description: 'Cantidad máxima de registros',
    required: false,
    minimum: 1,
    maximum: 500,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limite?: number;

  @ApiProperty({
    description: 'Cantidad de registros que se omiten',
    required: false,
    minimum: 0,
    maximum: 10000000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000000)
  offset?: number;
}
