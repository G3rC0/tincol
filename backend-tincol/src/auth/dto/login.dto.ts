import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  @ApiProperty({
    description: 'Correo electronico registrado',
    example: 'cliente@example.com',
    format: 'email',
  })
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({
    description: 'Contrasena de la cuenta',
    format: 'password',
    writeOnly: true,
  })
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  @ApiProperty({
    description: 'Token temporal generado por Cloudflare Turnstile',
    writeOnly: true,
  })
  captcha_token!: string;
}
