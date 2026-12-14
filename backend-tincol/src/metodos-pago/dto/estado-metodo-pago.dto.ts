import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class EstadoMetodoPagoDto {
  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}
