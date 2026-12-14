import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class GestionarEnvioDto {
  @ApiProperty({
    description: 'Estado',
    required: true,
    enum: ['en_transito', 'retorno_pendiente'],
  })
  @IsIn(['en_transito', 'retorno_pendiente'])
  estado!: 'en_transito' | 'retorno_pendiente';

  @ApiProperty({
    description: 'Transportista',
    required: false,
    nullable: true,
    type: String,
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  transportista?: string | null;

  @ApiProperty({
    description:
      'Numero seguimiento. Sujeto a las validaciones condicionales de la operación.',
    required: true,
    nullable: true,
    type: String,
    maxLength: 100,
  })
  @ValidateIf((_: object, value: unknown) => value !== null)
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  numero_seguimiento!: string | null;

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
}
