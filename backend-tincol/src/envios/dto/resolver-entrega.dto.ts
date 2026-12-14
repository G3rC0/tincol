import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class ResolverEntregaDto {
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
    description: 'Fecha fisica',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  fecha_fisica?: string | null;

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

  @ApiProperty({ description: 'Custodia y retiro', required: false })
  @IsOptional()
  @IsBoolean()
  custodia_y_retiro?: boolean;
}
