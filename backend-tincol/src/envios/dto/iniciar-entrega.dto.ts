import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import type { TipoEntrega } from '../interfaces/envio.interface';

export class IniciarEntregaDto {
  @ApiProperty({
    description: 'Identificador de intento',
    required: true,
    format: 'uuid',
  })
  @IsUUID('4')
  intento_id!: string;

  @ApiProperty({
    description: 'Identificador de pedido',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pedido_id!: number;

  @ApiProperty({
    description: 'Tipo entrega',
    required: true,
    enum: ['DOMICILIO', 'RECOJO_TIENDA'],
  })
  @IsIn(['DOMICILIO', 'RECOJO_TIENDA'])
  tipo_entrega!: TipoEntrega;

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
    description: 'Numero seguimiento',
    required: false,
    nullable: true,
    type: String,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  numero_seguimiento?: string | null;

  @ApiProperty({
    description: 'Observaciones',
    required: false,
    nullable: true,
    type: String,
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  observaciones?: string | null;
}
