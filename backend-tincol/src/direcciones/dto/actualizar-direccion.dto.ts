import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import type { CiudadEnvio } from '../interfaces/direccion.interface';

export class ActualizarDireccionDto {
  @ApiProperty({
    description: 'Alias',
    required: false,
    nullable: true,
    type: String,
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/\S/)
  alias?: string | null;

  @ApiProperty({
    description:
      'Destinatario. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    maxLength: 150,
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== undefined)
  @IsString()
  @MaxLength(150)
  @Matches(/\S/)
  destinatario?: string;

  @ApiProperty({
    description:
      'Número telefónico de contacto. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    maxLength: 20,
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== undefined)
  @IsString()
  @MaxLength(20)
  @Matches(/\S/)
  telefono?: string;

  @ApiProperty({
    description:
      'Ciudad. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    enum: ['LA_PAZ', 'EL_ALTO'],
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== undefined)
  @IsString()
  @IsIn(['LA_PAZ', 'EL_ALTO'])
  ciudad?: CiudadEnvio;

  @ApiProperty({
    description:
      'Zona. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    maxLength: 100,
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== undefined)
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  zona?: string;

  @ApiProperty({
    description:
      'Direccion. Sujeto a las validaciones condicionales de la operación.',
    required: false,
    maxLength: 255,
  })
  @ValidateIf((_objeto: unknown, valor: unknown) => valor !== undefined)
  @IsString()
  @MaxLength(255)
  @Matches(/\S/)
  direccion?: string;

  @ApiProperty({
    description: 'Referencia',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  referencia?: string | null;
}
