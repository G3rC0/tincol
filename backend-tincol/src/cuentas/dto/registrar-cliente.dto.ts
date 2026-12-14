import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegistrarClienteDto {
  @ApiProperty({
    description: 'Nombre del registro',
    required: true,
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  nombre!: string;

  @ApiProperty({
    description: 'Correo electrónico del usuario',
    required: true,
    format: 'email',
    maxLength: 254,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEmail({ allow_utf8_local_part: false })
  @Matches(/^[\x21-\x7E]+$/)
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    description: 'Contraseña de la cuenta',
    required: true,
    format: 'password',
    writeOnly: true,
    minLength: 12,
    maxLength: 128,
  })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}
