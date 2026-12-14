import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  Equals,
  IsArray,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class DetalleInspeccionDto {
  @ApiProperty({
    description: 'Identificador de detalle pedido',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  detalle_pedido_id!: number;

  @ApiProperty({
    description: 'Código único de la variante',
    required: true,
    maxLength: 100,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  sku!: string;

  @ApiProperty({
    description: 'Cantidad comprada',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cantidad_comprada!: number;

  @ApiProperty({
    description: 'Cantidad retornada',
    required: true,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cantidad_retornada!: number;

  @ApiProperty({
    description: 'Cantidad danada',
    required: true,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cantidad_danada!: number;

  @ApiProperty({
    description: 'Cantidad perdida',
    required: true,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cantidad_perdida!: number;
}

export class InspeccionRetornoDto {
  @ApiProperty({ description: 'Version', required: true, enum: [1] })
  @Equals(1)
  version!: number;

  @ApiProperty({ description: 'Detalles', required: true })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => DetalleInspeccionDto)
  detalles!: DetalleInspeccionDto[];
}
