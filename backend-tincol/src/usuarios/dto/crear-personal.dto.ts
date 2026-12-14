import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';

export class CrearPersonalDto {
  @ApiProperty({
    description: 'Nombre del registro',
    required: true,
    minLength: 2,
    maxLength: 100,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombre!: string;

  @ApiProperty({
    description: 'Correo electrónico del usuario',
    required: true,
    format: 'email',
    maxLength: 254,
  })
  @IsEmail()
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

  @ApiProperty({
    description: 'Rol',
    required: true,
    enum: ['admin', 'vendedor'],
  })
  @IsIn(['admin', 'vendedor'])
  rol!: 'admin' | 'vendedor';
}
