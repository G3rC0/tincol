import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';

export class SolicitarTokenDto {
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
}
