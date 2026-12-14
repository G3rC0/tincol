import { ApiProperty } from '@nestjs/swagger';
import { ApiSchema } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { InspeccionRetornoDto } from './inspeccion-retorno.dto';

@ApiSchema({ name: 'CancelarPedidoLogisticoDto' })
export class CancelarPedidoDto {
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
    description: 'Resultado logistico',
    required: false,
    enum: ['retornado', 'perdida_confirmada'],
  })
  @IsOptional()
  @IsIn(['retornado', 'perdida_confirmada'])
  resultado_logistico?: 'retornado' | 'perdida_confirmada';

  @ApiProperty({
    description: 'Inspeccion',
    required: false,
    nullable: true,
    type: () => InspeccionRetornoDto,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => InspeccionRetornoDto)
  inspeccion?: InspeccionRetornoDto | null;

  @ApiProperty({
    description: 'Fecha retorno',
    required: false,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  fecha_retorno?: string | null;

  @ApiProperty({
    description: 'Evidencia retorno',
    required: false,
    nullable: true,
    type: String,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  evidencia_retorno?: string | null;

  @ApiProperty({
    description: 'Evidencia perdida',
    required: false,
    nullable: true,
    type: String,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  evidencia_perdida?: string | null;
}
