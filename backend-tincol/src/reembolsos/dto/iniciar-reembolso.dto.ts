import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class IniciarReembolsoDto {
  @ApiProperty({
    description: 'Identificador de intento',
    required: true,
    format: 'uuid',
  })
  @IsUUID('4')
  intento_id!: string;

  @ApiProperty({
    description: 'Identificador de reembolso',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  reembolso_id!: number;

  @ApiProperty({
    description: 'Cuenta origen ref',
    required: true,
    maxLength: 150,
  })
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  cuenta_origen_ref!: string;

  @ApiProperty({
    description: 'Cuenta destino ref',
    required: true,
    maxLength: 150,
  })
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  cuenta_destino_ref!: string;
}
