import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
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

export class ResolverReembolsoDto {
  @ApiProperty({
    description: 'Resultado',
    required: true,
    enum: ['confirmado', 'incierto', 'no_ejecutado'],
  })
  @IsIn(['confirmado', 'incierto', 'no_ejecutado'])
  resultado!: 'confirmado' | 'incierto' | 'no_ejecutado';

  @ApiProperty({
    description: 'Motivo de la operación',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  motivo!: string;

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
    description: 'Referencia transaccion',
    required: false,
    nullable: true,
    type: String,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  referencia_transaccion?: string | null;

  @ApiProperty({ description: 'Identidad bancaria', required: false })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => IdentidadBancariaDto)
  identidad_bancaria?: IdentidadBancariaDto;

  @ApiProperty({
    description: 'Monto comprobado',
    required: false,
    nullable: true,
    type: Number,
    minimum: 0.01,
    maximum: 9999999999.99,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  monto_comprobado?: number | null;

  @ApiProperty({
    description: 'Cuenta destino ref',
    required: false,
    nullable: true,
    type: String,
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  cuenta_destino_ref?: string | null;

  @ApiProperty({ description: 'Autorizacion retirada', required: false })
  @IsOptional()
  @IsBoolean()
  autorizacion_retirada?: boolean;
}
