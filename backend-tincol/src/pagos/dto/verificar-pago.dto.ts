import { ApiProperty } from '@nestjs/swagger';
import {
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class VerificarPagoDto {
  @ApiProperty({
    description: 'Monto recibido',
    required: true,
    minimum: 0,
    maximum: 9999999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  monto_recibido!: number;

  @ApiProperty({
    description:
      'Banco codigo. Obligatorio cuando monto_recibido es mayor a cero.',
    required: false,
  })
  @ValidateIf((dto: VerificarPagoDto) => dto.monto_recibido > 0)
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,39}$/)
  banco_codigo?: string;

  @ApiProperty({
    description:
      'Cuenta destino. Obligatorio cuando monto_recibido es mayor a cero.',
    required: false,
    maxLength: 150,
  })
  @ValidateIf((dto: VerificarPagoDto) => dto.monto_recibido > 0)
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  cuenta_destino?: string;

  @ApiProperty({
    description:
      'Ambito operacion. Obligatorio cuando monto_recibido es mayor a cero.',
    required: false,
    maxLength: 100,
  })
  @ValidateIf((dto: VerificarPagoDto) => dto.monto_recibido > 0)
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(100)
  ambito_operacion?: string;

  @ApiProperty({
    description:
      'Numero operacion. Obligatorio cuando monto_recibido es mayor a cero.',
    required: false,
    maxLength: 150,
  })
  @ValidateIf((dto: VerificarPagoDto) => dto.monto_recibido > 0)
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  numero_operacion?: string;

  @ApiProperty({
    description:
      'Fecha transaccion. Obligatorio cuando monto_recibido es mayor a cero.',
    required: false,
  })
  @ValidateIf((dto: VerificarPagoDto) => dto.monto_recibido > 0)
  @IsISO8601({ strict: true })
  fecha_transaccion?: string;

  @ApiProperty({
    description: 'Motivo de la operación',
    required: false,
    nullable: true,
    type: String,
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  motivo?: string | null;
}
