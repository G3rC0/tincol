import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ValidateIf,
} from 'class-validator';

export class VarianteInicialDto {
  @ApiProperty({
    description: 'Identificador de talla',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  talla_id!: number;

  @ApiProperty({
    description: 'Existencias disponibles',
    required: true,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  stock!: number;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}

export class ProductoDto {
  @ApiProperty({
    description: 'Identificador de categoria',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  categoria_id!: number;

  @ApiProperty({
    description: 'Nombre del registro',
    required: true,
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  @ApiProperty({ description: 'Descripción del registro', required: true })
  @IsString()
  @IsNotEmpty()
  descripcion!: string;

  @ApiProperty({
    description: 'Precio expresado en bolivianos',
    required: true,
    minimum: 0.01,
    maximum: 99999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  precio!: number;

  @ApiProperty({
    description: 'Precio de oferta en bolivianos',
    required: false,
    nullable: true,
    type: Number,
    minimum: 0.01,
    maximum: 99999999.99,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  precio_oferta?: number | null;

  @ApiProperty({ description: 'Es nuevo', required: true })
  @IsBoolean()
  es_nuevo!: boolean;

  @ApiProperty({ description: 'Destacado', required: true })
  @IsBoolean()
  destacado!: boolean;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}

export class CrearProductoDto extends ProductoDto {
  @ApiProperty({
    description: 'Imagenes',
    required: true,
    minItems: 1,
    maxItems: 5,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(500, { each: true })
  imagenes!: string[];

  @ApiProperty({ description: 'Variantes', required: true, minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => VarianteInicialDto)
  variantes!: VarianteInicialDto[];
}

export class ActualizarProductoDto extends ProductoDto {
  @ApiProperty({
    description:
      'Imagenes. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    minItems: 1,
    maxItems: 5,
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(500, { each: true })
  imagenes?: string[];
}
