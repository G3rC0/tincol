import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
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

export class VerificarIncidenciaDto {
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

  @ApiProperty({ description: 'Evidencia url', required: true, maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  evidencia_url!: string;
}
