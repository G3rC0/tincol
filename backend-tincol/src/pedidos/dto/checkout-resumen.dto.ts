import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import type { TipoEntrega } from '../interfaces/pedido.interface';

export class CheckoutResumenDto {
  @ApiProperty({
    description: 'Tipo entrega',
    required: true,
    enum: ['DOMICILIO', 'RECOJO_TIENDA'],
  })
  @IsIn(['DOMICILIO', 'RECOJO_TIENDA'])
  tipo_entrega!: TipoEntrega;

  @ApiProperty({
    description: 'Identificador de direccion',
    required: false,
    nullable: true,
    type: Number,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  direccion_id?: number | null;
}
