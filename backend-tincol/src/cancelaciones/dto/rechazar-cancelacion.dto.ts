import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class RechazarCancelacionDto {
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
