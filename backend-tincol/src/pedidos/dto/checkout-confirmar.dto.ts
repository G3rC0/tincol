import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ValidateIf,
} from 'class-validator';

import { CheckoutResumenDto } from './checkout-resumen.dto';

export class LineaCheckoutDto {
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
    description: 'Precio unitario',
    required: true,
    minimum: 0.01,
    maximum: 99999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  precio_unitario!: number;

  @ApiProperty({
    description: 'Precio normal unitario',
    required: true,
    minimum: 0.01,
    maximum: 99999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999.99)
  precio_normal_unitario!: number;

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
    description: 'Código único de la variante',
    required: true,
    maxLength: 30,
  })
  @IsString()
  @MaxLength(30)
  @Matches(/\S/)
  sku!: string;

  @ApiProperty({
    description: 'Nombre producto',
    required: true,
    maxLength: 150,
  })
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  nombre_producto!: string;

  @ApiProperty({ description: 'Talla', required: true, maxLength: 20 })
  @IsString()
  @MaxLength(20)
  @Matches(/\S/)
  talla!: string;

  @ApiProperty({
    description: 'Nombre categoria',
    required: true,
    maxLength: 60,
  })
  @IsString()
  @MaxLength(60)
  @Matches(/\S/)
  nombre_categoria!: string;
}

export class DireccionCheckoutDto {
  @ApiProperty({
    description: 'Id',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id!: number;

  @ApiProperty({ description: 'Destinatario', required: true, maxLength: 150 })
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  destinatario!: string;

  @ApiProperty({
    description: 'Número telefónico de contacto',
    required: true,
    maxLength: 20,
  })
  @IsString()
  @MaxLength(20)
  @Matches(/\S/)
  telefono!: string;

  @ApiProperty({
    description: 'Departamento',
    required: true,
    enum: ['LA_PAZ'],
  })
  @IsIn(['LA_PAZ'])
  departamento!: string;

  @ApiProperty({
    description: 'Ciudad',
    required: true,
    enum: ['LA_PAZ', 'EL_ALTO'],
  })
  @IsIn(['LA_PAZ', 'EL_ALTO'])
  ciudad!: string;

  @ApiProperty({ description: 'Zona', required: true, maxLength: 100 })
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  zona!: string;

  @ApiProperty({ description: 'Direccion', required: true, maxLength: 255 })
  @IsString()
  @MaxLength(255)
  @Matches(/\S/)
  direccion!: string;

  @ApiProperty({
    description:
      'Referencia. Sujeto a las validaciones condicionales de la operación.',
    required: true,
    nullable: true,
    type: String,
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== null)
  @IsString()
  @Matches(/\S/)
  referencia!: string | null;
}

export class CheckoutConfirmarDto extends CheckoutResumenDto {
  @ApiProperty({
    description: 'Identificador único de la solicitud',
    required: true,
    format: 'uuid',
  })
  @IsUUID('4')
  clave_idempotencia!: string;

  @ApiProperty({ description: 'Lineas', required: true, minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((linea: LineaCheckoutDto) => linea?.variante_id)
  @ValidateNested({ each: true })
  @Type(() => LineaCheckoutDto)
  lineas!: LineaCheckoutDto[];

  @ApiProperty({
    description:
      'Direccion aceptada. Obligatoria para entrega a domicilio; admite null para recojo cuando corresponde.',
    required: true,
    nullable: true,
    type: () => DireccionCheckoutDto,
  })
  @ValidateIf(
    (dto: CheckoutConfirmarDto) =>
      dto.tipo_entrega === 'DOMICILIO' || dto.direccion_aceptada !== null,
  )
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DireccionCheckoutDto)
  direccion_aceptada!: DireccionCheckoutDto | null;

  @ApiProperty({
    description: 'Observaciones',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  observaciones?: string | null;
}
