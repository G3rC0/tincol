import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

export class IniciarPagoDto {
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
    description: 'Identificador de metodo pago',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  metodo_pago_id!: number;

  @ApiProperty({
    description:
      'Identificador de ultimo intento. Sujeto a las validaciones condicionales de la operación.',
    required: true,
    nullable: true,
    type: Number,
    minimum: 1,
    maximum: 2147483647,
  })
  @ValidateIf((_: object, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  ultimo_intento_id!: number | null;
}
