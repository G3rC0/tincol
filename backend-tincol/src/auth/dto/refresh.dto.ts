import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RefreshDto {
  @IsString()
  @MinLength(100)
  @MaxLength(150)
  @ApiProperty({
    description: 'Token de renovacion de la sesion',
    writeOnly: true,
  })
  refresh_token!: string;
}
