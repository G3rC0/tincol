import { ApiProperty } from '@nestjs/swagger';
import {
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AutorizarIncidenciaDto {
  @ApiProperty({
    description: 'Monto a devolver',
    required: true,
    minimum: 0,
    maximum: 9999999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  monto_a_devolver!: number;

  @ApiProperty({
    description: 'Motivo de la operación',
    required: true,
    maxLength: 2000,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  motivo!: string;
}
