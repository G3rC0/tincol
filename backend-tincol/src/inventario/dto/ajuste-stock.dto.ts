import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  Matches,
} from 'class-validator';

export type TipoAjuste =
  'ENTRADA' | 'SALIDA' | 'AJUSTE_POSITIVO' | 'AJUSTE_NEGATIVO';

export class AjusteStockDto {
  @ApiProperty({
    description: 'Identificador de variante',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  variante_id!: number;

  @ApiProperty({
    description: 'Tipo',
    required: true,
    enum: ['ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'],
  })
  @IsIn(['ENTRADA', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'])
  tipo!: TipoAjuste;

  @ApiProperty({
    description: 'Cantidad de unidades',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cantidad!: number;

  @ApiProperty({
    description: 'Motivo de la operación',
    required: true,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(500)
  motivo!: string;
}
