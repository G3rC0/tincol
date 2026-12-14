import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class RegistrarRecuperacionDto {
  @ApiProperty({ description: 'Id', required: true, format: 'uuid' })
  @IsUUID('4')
  id!: string;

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
    description: 'Clave evidencia',
    required: true,
    maxLength: 200,
  })
  @IsString()
  @Matches(/^\S(?:[\s\S]*\S)?$/)
  @MaxLength(200)
  clave_evidencia!: string;

  @ApiProperty({
    description: 'Cantidad recuperada',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cantidad_recuperada!: number;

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

  @ApiProperty({ description: 'Evidencia url', required: true, maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @Matches(
    /^\/archivos\/evidencias\/[1-9][0-9]*\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png$/,
  )
  evidencia_url!: string;

  @ApiProperty({
    description: 'Motivo de la operación',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  motivo!: string;

  @ApiProperty({ description: 'Fecha recuperacion', required: true })
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  fecha_recuperacion!: string;
}
