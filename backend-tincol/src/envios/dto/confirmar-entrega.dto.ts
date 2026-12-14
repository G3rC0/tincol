import { ApiProperty } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class ConfirmarEntregaDto {
  @ApiProperty({ description: 'Fecha entrega', required: true })
  @IsISO8601({ strict: true })
  fecha_entrega!: string;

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
    description: 'Correccion',
    required: false,
    nullable: true,
    type: String,
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  correccion?: string | null;
}
