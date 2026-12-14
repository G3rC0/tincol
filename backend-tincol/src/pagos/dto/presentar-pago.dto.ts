import { ApiProperty } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PresentarPagoDto {
  @ApiProperty({
    description: 'Monto declarado',
    required: true,
    minimum: 0.01,
    maximum: 9999999999.99,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  monto_declarado!: number;

  @ApiProperty({
    description: 'Comprobante url',
    required: true,
    maxLength: 500,
  })
  @IsString()
  @Matches(
    /^\/archivos\/comprobantes\/[1-9][0-9]*\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png(?![\s\S])/,
    { message: 'La ruta del comprobante no es valida' },
  )
  @MaxLength(500)
  comprobante_url!: string;

  @ApiProperty({
    description: 'Referencia transaccion',
    required: false,
    nullable: true,
    type: String,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  referencia_transaccion?: string | null;
}
