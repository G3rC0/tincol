import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class IdentidadBancariaDto {
  @ApiProperty({ description: 'Banco codigo', required: true })
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,39}$/)
  banco_codigo!: string;

  @ApiProperty({ description: 'Cuenta ref', required: true, maxLength: 150 })
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  cuenta_ref!: string;

  @ApiProperty({
    description: 'Ambito operacion',
    required: true,
    maxLength: 100,
  })
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(100)
  ambito_operacion!: string;

  @ApiProperty({
    description: 'Numero operacion',
    required: true,
    maxLength: 150,
  })
  @IsString()
  @Matches(/^\S(?:.*\S)?$/)
  @MaxLength(150)
  numero_operacion!: string;
}
