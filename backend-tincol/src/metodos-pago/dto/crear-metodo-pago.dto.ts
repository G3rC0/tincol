import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import type { TipoMetodoPago } from '../interfaces/metodo-pago.interface';

export class CrearMetodoPagoDto {
  @ApiProperty({
    description: 'Tipo',
    required: true,
    enum: ['QR', 'TRANSFERENCIA'],
  })
  @IsIn(['QR', 'TRANSFERENCIA'])
  tipo!: TipoMetodoPago;

  @ApiProperty({
    description: 'Nombre del registro',
    required: true,
    maxLength: 100,
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  nombre!: string;

  @ApiProperty({ description: 'Titular', required: true, maxLength: 150 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  titular!: string;

  @ApiProperty({
    description: 'Banco',
    required: false,
    nullable: true,
    type: String,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  banco?: string | null;

  @ApiProperty({
    description: 'Numero cuenta',
    required: false,
    nullable: true,
    type: String,
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  numero_cuenta?: string | null;

  @ApiProperty({
    description: 'Imagen qr',
    required: false,
    nullable: true,
    type: String,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @Matches(
    /^\/archivos\/qr\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png(?![\s\S])/,
  )
  @MaxLength(500)
  imagen_qr?: string | null;

  @ApiProperty({
    description: 'Instrucciones',
    required: false,
    nullable: true,
    type: String,
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(5000)
  instrucciones?: string | null;

  @ApiProperty({
    description: 'Indica si el registro se encuentra activo',
    required: true,
  })
  @IsBoolean()
  activo!: boolean;
}
