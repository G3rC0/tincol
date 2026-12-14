import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Max, Min } from 'class-validator';

export class CrearVarianteDto {
  @ApiProperty({
    description: 'Identificador de talla',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  talla_id!: number;

  @ApiProperty({
    description: 'Existencias disponibles',
    required: true,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  stock!: number;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}

export class ActualizarVarianteDto {
  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}
