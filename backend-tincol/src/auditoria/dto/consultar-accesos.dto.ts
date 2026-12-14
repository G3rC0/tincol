import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsIn,
  IsISO8601,
  Min,
  Max,
  Matches,
} from 'class-validator';

export class ConsultarAccesosDto {
  @ApiProperty({
    description: 'Identificador de usuario',
    required: false,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  usuario_id?: number;

  @ApiProperty({
    description: 'Evento',
    required: false,
    enum: ['INGRESO', 'SALIDA'],
  })
  @IsOptional()
  @IsIn(['INGRESO', 'SALIDA'])
  evento?: 'INGRESO' | 'SALIDA';

  @ApiProperty({ description: 'Desde', required: false })
  @IsOptional()
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  @Matches(/(?:Z|[+-]\d{2}:\d{2})$/)
  desde?: string;

  @ApiProperty({ description: 'Hasta', required: false })
  @IsOptional()
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  @Matches(/(?:Z|[+-]\d{2}:\d{2})$/)
  hasta?: string;

  @ApiProperty({
    description: 'Número de página',
    required: false,
    minimum: 1,
    maximum: 100000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  pagina: number = 1;

  @ApiProperty({
    description: 'Cantidad máxima de registros',
    required: false,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite: number = 20;
}
