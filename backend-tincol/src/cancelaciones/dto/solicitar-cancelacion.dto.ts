import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class SolicitarCancelacionDto {
  @ApiProperty({
    description: 'Identificador de pedido',
    required: true,
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pedido_id!: number;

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
