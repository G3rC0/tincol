import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import type { CiudadEnvio } from '../interfaces/direccion.interface';

export class CrearDireccionDto {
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
    description: 'Ciudad',
    required: true,
    enum: ['LA_PAZ', 'EL_ALTO'],
  })
  @IsString()
  @IsIn(['LA_PAZ', 'EL_ALTO'], {
    message: 'La ciudad debe ser LA_PAZ o EL_ALTO',
  })
  ciudad!: CiudadEnvio;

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
